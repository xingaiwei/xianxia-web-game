import type { BattleAction, BattleState } from '@xianxia/shared';
import {
  BATTLE_SKILL_DAMAGE_MUL,
  BATTLE_SKILL_MP_COST,
  BATTLE_SKILL_NAME,
} from '@xianxia/shared';

/** Errors raised by the engine for the route layer to translate to HTTP. */
export type EngineError = 'battle_ended' | 'mp_insufficient';

export interface ApplyOk {
  ok: true;
  state: BattleState;
}
export interface ApplyErr {
  ok: false;
  error: EngineError;
}
export type ApplyResult = ApplyOk | ApplyErr;

function calcDamage(atk: number, def: number, mul = 1): number {
  return Math.max(1, Math.floor(atk * mul) - def);
}

function appendLog(state: BattleState, line: string): string[] {
  return [...state.log, line];
}

/**
 * Apply one player action and (if the monster survives) the monster's counter.
 *
 * Pure function: same input → same output. No DB, no time, no rng.
 * The caller is responsible for persistence and reward distribution.
 */
export function applyAction(state: BattleState, action: BattleAction): ApplyResult {
  if (state.status !== 'active') {
    return { ok: false, error: 'battle_ended' };
  }

  if (action === 'flee') {
    const log = appendLog(state, `第 ${state.turn + 1} 回合：你 拂袖远遁，撤出战局。`);
    return {
      ok: true,
      state: { ...state, turn: state.turn + 1, log, status: 'fled' },
    };
  }

  let player = state.player;
  let monster = state.monster;
  const turn = state.turn + 1;
  let log = state.log;

  if (action === 'skill') {
    if (player.mp < BATTLE_SKILL_MP_COST) {
      return { ok: false, error: 'mp_insufficient' };
    }
    player = { ...player, mp: player.mp - BATTLE_SKILL_MP_COST };
    const dmg = calcDamage(player.atk, monster.def, BATTLE_SKILL_DAMAGE_MUL);
    monster = { ...monster, hp: Math.max(0, monster.hp - dmg) };
    log = appendLog(
      state,
      `第 ${turn} 回合：你 引剑御灵，施展【${BATTLE_SKILL_NAME}】，对 ${monster.name} 造成 ${dmg} 点伤害。`,
    );
  } else {
    // attack
    const dmg = calcDamage(player.atk, monster.def);
    monster = { ...monster, hp: Math.max(0, monster.hp - dmg) };
    log = appendLog(
      state,
      `第 ${turn} 回合：你 挥剑直刺，对 ${monster.name} 造成 ${dmg} 点伤害。`,
    );
  }

  // 玩家本招就把怪打死了 → 不触发宠物补刀也不挨反扑
  if (monster.hp <= 0) {
    log = [...log, `${monster.name} 哀鸣倒地，化作一道残影。`];
    return {
      ok: true,
      state: { ...state, player, monster, turn, log, status: 'won' },
    };
  }

  // 宠物补刀（无视防御的固定伤害；玩家未杀死才触发）
  if (player.petDamage > 0) {
    const petDmg = player.petDamage;
    monster = { ...monster, hp: Math.max(0, monster.hp - petDmg) };
    const petName = player.petName || '灵兽';
    log = [...log, `${petName} 紧随出袭，对 ${monster.name} 造成 ${petDmg} 点伤害。`];
    if (monster.hp <= 0) {
      log = [...log, `${monster.name} 哀鸣倒地，化作一道残影。`];
      return {
        ok: true,
        state: { ...state, player, monster, turn, log, status: 'won' },
      };
    }
  }

  // Monster counter
  const counterDmg = calcDamage(monster.atk, player.def);
  player = { ...player, hp: Math.max(0, player.hp - counterDmg) };
  log = [...log, `${monster.name} 反扑，对你造成 ${counterDmg} 点伤害。`];

  if (player.hp <= 0) {
    log = [...log, `你 力竭倒地，败于 ${monster.name} 之口。`];
    return {
      ok: true,
      state: { ...state, player, monster, turn, log, status: 'lost' },
    };
  }

  return {
    ok: true,
    state: { ...state, player, monster, turn, log, status: 'active' },
  };
}

export function makeInitialState(
  player: BattleState['player'],
  monster: BattleState['monster'],
): BattleState {
  return {
    player,
    monster,
    turn: 0,
    log: [`遭遇 ${monster.name}！战意涌动。`],
    status: 'active',
  };
}
