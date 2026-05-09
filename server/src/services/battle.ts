import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { BattleStateSchema } from '@xianxia/shared';
import type {
  BattleAction,
  BattleReward,
  BattleSnapshot,
  BattleState,
} from '@xianxia/shared';
import { db, schema } from '../db/client.js';
import type { CharacterRow } from '../db/schema.js';
import { findMonsterConfig } from '../config/registry.js';
import { applyAction, makeInitialState } from './battleEngine.js';
import { computeBattleStats } from './characterStats.js';
import { dispatchEvent as dispatchQuestEvent } from './quest.js';

export class BattleError extends Error {
  code: string;
  http: number;
  constructor(code: string, message: string, http = 400) {
    super(message);
    this.code = code;
    this.http = http;
  }
}

function loadActiveSession(characterId: number) {
  return db
    .select()
    .from(schema.battleSessions)
    .where(
      and(
        eq(schema.battleSessions.characterId, characterId),
        eq(schema.battleSessions.status, 'active'),
      ),
    )
    .get();
}

function loadSession(sessionId: string, characterId: number) {
  return db
    .select()
    .from(schema.battleSessions)
    .where(
      and(
        eq(schema.battleSessions.id, sessionId),
        eq(schema.battleSessions.characterId, characterId),
      ),
    )
    .get();
}

function parseState(raw: string): BattleState {
  const parsed = BattleStateSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    throw new BattleError('CORRUPT_STATE', '战斗状态损坏', 500);
  }
  return parsed.data;
}

function snapshotFromRow(row: typeof schema.battleSessions.$inferSelect): BattleSnapshot {
  const reward = row.rewardJson ? (JSON.parse(row.rewardJson) as BattleReward) : null;
  return {
    sessionId: row.id,
    state: parseState(row.stateJson),
    reward,
  };
}

/** Start a new battle. Refuses if an active session exists for this character. */
export function startBattle(character: CharacterRow, monsterId: string): BattleSnapshot {
  const monster = findMonsterConfig(monsterId);
  if (!monster) {
    throw new BattleError('UNKNOWN_MONSTER', '未知的怪物', 404);
  }

  const existing = loadActiveSession(character.id);
  if (existing) {
    return snapshotFromRow(existing);
  }

  if (character.hp <= 0) {
    throw new BattleError('NOT_RECOVERED', '气血未复，无法出战');
  }

  const stats = computeBattleStats(character);
  const initial = makeInitialState(
    {
      hp: stats.hp,
      hpMax: stats.hpMax,
      mp: stats.mp,
      mpMax: stats.mpMax,
      atk: stats.atk,
      def: stats.def,
      petDamage: stats.petDamage,
      petName: stats.petName,
    },
    {
      id: monster.id,
      name: monster.name,
      hp: monster.hpMax,
      hpMax: monster.hpMax,
      atk: monster.atk,
      def: monster.def,
    },
  );

  const id = randomUUID();
  const now = Date.now();

  db.insert(schema.battleSessions)
    .values({
      id,
      characterId: character.id,
      monsterId: monster.id,
      status: 'active',
      stateJson: JSON.stringify(initial),
      rewardJson: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return { sessionId: id, state: initial, reward: null };
}

/** Read current snapshot of a session. */
export function getBattle(sessionId: string, characterId: number): BattleSnapshot {
  const row = loadSession(sessionId, characterId);
  if (!row) {
    throw new BattleError('NOT_FOUND', '战斗会话不存在', 404);
  }
  return snapshotFromRow(row);
}

/** Apply an action to a session, persist, distribute rewards on win. */
export function actBattle(
  sessionId: string,
  characterId: number,
  action: BattleAction,
): BattleSnapshot {
  const row = loadSession(sessionId, characterId);
  if (!row) {
    throw new BattleError('NOT_FOUND', '战斗会话不存在', 404);
  }
  if (row.status !== 'active') {
    throw new BattleError('BATTLE_ENDED', '战斗已结束', 409);
  }

  const state = parseState(row.stateJson);
  const result = applyAction(state, action);

  if (!result.ok) {
    if (result.error === 'mp_insufficient') {
      throw new BattleError('MP_INSUFFICIENT', '灵力不足，无法施展', 400);
    }
    throw new BattleError('BATTLE_ENDED', '战斗已结束', 409);
  }

  const next = result.state;
  const now = Date.now();
  let reward: BattleReward | null = null;

  return db.transaction(() => {
    if (next.status === 'won') {
      const monster = findMonsterConfig(row.monsterId);
      if (monster) {
        reward = { exp: monster.expReward, gold: monster.goldReward };
      } else {
        reward = { exp: 0, gold: 0 };
      }
      const character = db
        .select()
        .from(schema.characters)
        .where(eq(schema.characters.id, characterId))
        .get();
      if (character) {
        db.update(schema.characters)
          .set({
            exp: character.exp + reward.exp,
            gold: character.gold + reward.gold,
            hp: next.player.hp,
            mp: next.player.mp,
            updatedAt: now,
          })
          .where(eq(schema.characters.id, characterId))
          .run();
      }
      // 触发任务系统的 kill 事件（不发掉落表，仅推进 in_progress 任务的 kill 计数）
      dispatchQuestEvent(characterId, { type: 'kill', monsterId: row.monsterId });
    } else if (next.status === 'lost') {
      // 败北：自动复活，满血归村
      const character = db
        .select()
        .from(schema.characters)
        .where(eq(schema.characters.id, characterId))
        .get();
      if (character) {
        db.update(schema.characters)
          .set({
            hp: character.hpMax,
            mp: character.mpMax,
            updatedAt: now,
          })
          .where(eq(schema.characters.id, characterId))
          .run();
      }
    } else if (next.status === 'fled') {
      // 逃跑：保留剩余血量与灵力
      db.update(schema.characters)
        .set({
          hp: next.player.hp,
          mp: next.player.mp,
          updatedAt: now,
        })
        .where(eq(schema.characters.id, characterId))
        .run();
    }
    // active: do not write character row; stay in battle.

    db.update(schema.battleSessions)
      .set({
        status: next.status,
        stateJson: JSON.stringify(next),
        rewardJson: reward ? JSON.stringify(reward) : null,
        updatedAt: now,
      })
      .where(eq(schema.battleSessions.id, sessionId))
      .run();

    return { sessionId, state: next, reward };
  });
}
