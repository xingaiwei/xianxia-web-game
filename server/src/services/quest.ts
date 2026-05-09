import { and, eq } from 'drizzle-orm';
import type {
  NpcConfig,
  NpcDialogue,
  NpcQuestOffer,
  QuestConfig,
  QuestProgress,
  QuestSnapshot,
} from '@xianxia/shared';
import { db, schema } from '../db/client.js';
import {
  findNpcConfig,
  findQuestConfig,
  getQuestsConfig,
} from '../config/registry.js';
import { addItem } from './inventory.js';
import {
  QuestEngineError,
  acceptQuest,
  applyEvent,
  initialProgress,
  offerKindFor,
  submitQuest,
} from './questEngine.js';
import type { QuestEvent } from './questEngine.js';

export class QuestServiceError extends Error {
  code: string;
  http: number;
  constructor(code: string, message: string, http = 400) {
    super(message);
    this.code = code;
    this.http = http;
  }
}

function loadProgress(characterId: number, questId: string): QuestProgress | null {
  const row = db
    .select()
    .from(schema.questProgress)
    .where(
      and(
        eq(schema.questProgress.characterId, characterId),
        eq(schema.questProgress.questId, questId),
      ),
    )
    .get();
  if (!row) return null;
  return {
    questId: row.questId,
    status: row.status as QuestProgress['status'],
    stepIndex: row.stepIndex,
    counter: row.counter,
  };
}

function loadAllProgress(characterId: number): Map<string, QuestProgress> {
  const rows = db
    .select()
    .from(schema.questProgress)
    .where(eq(schema.questProgress.characterId, characterId))
    .all();
  const map = new Map<string, QuestProgress>();
  for (const r of rows) {
    map.set(r.questId, {
      questId: r.questId,
      status: r.status as QuestProgress['status'],
      stepIndex: r.stepIndex,
      counter: r.counter,
    });
  }
  return map;
}

function persistProgress(characterId: number, progress: QuestProgress): void {
  const now = Date.now();
  const existing = db
    .select()
    .from(schema.questProgress)
    .where(
      and(
        eq(schema.questProgress.characterId, characterId),
        eq(schema.questProgress.questId, progress.questId),
      ),
    )
    .get();
  if (existing) {
    db.update(schema.questProgress)
      .set({
        status: progress.status,
        stepIndex: progress.stepIndex,
        counter: progress.counter,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.questProgress.characterId, characterId),
          eq(schema.questProgress.questId, progress.questId),
        ),
      )
      .run();
  } else {
    db.insert(schema.questProgress)
      .values({
        characterId,
        questId: progress.questId,
        status: progress.status,
        stepIndex: progress.stepIndex,
        counter: progress.counter,
        updatedAt: now,
      })
      .run();
  }
}

function snapshotForCharacter(
  characterId: number,
  quest: QuestConfig,
  progressMap: Map<string, QuestProgress>,
): QuestSnapshot {
  const progress = progressMap.get(quest.id) ?? initialProgress(quest.id);
  return { config: quest, progress };
}

export function listQuestsForCharacter(characterId: number): QuestSnapshot[] {
  const all = getQuestsConfig();
  const progress = loadAllProgress(characterId);
  return all.map((q) => snapshotForCharacter(characterId, q, progress));
}

export function acceptQuestForCharacter(
  characterId: number,
  characterLevel: number,
  questId: string,
): QuestSnapshot {
  const quest = findQuestConfig(questId);
  if (!quest) {
    throw new QuestServiceError('UNKNOWN_QUEST', '未知任务', 404);
  }
  if (characterLevel < quest.prerequisites.minLevel) {
    throw new QuestServiceError('LEVEL_TOO_LOW', `等级不足，需 ${quest.prerequisites.minLevel} 级`);
  }
  const current = loadProgress(characterId, questId);
  let next: QuestProgress;
  try {
    next = acceptQuest(quest, current);
  } catch (err) {
    if (err instanceof QuestEngineError) {
      throw new QuestServiceError(err.code, err.message);
    }
    throw err;
  }
  persistProgress(characterId, next);
  return { config: quest, progress: next };
}

export function submitQuestForCharacter(
  characterId: number,
  questId: string,
): { snapshot: QuestSnapshot; granted: boolean; reward: QuestConfig['rewards'] | null } {
  const quest = findQuestConfig(questId);
  if (!quest) {
    throw new QuestServiceError('UNKNOWN_QUEST', '未知任务', 404);
  }
  const current = loadProgress(characterId, questId);
  if (!current) {
    throw new QuestServiceError('NOT_ACCEPTED', '尚未接取该任务');
  }

  return db.transaction(() => {
    let result;
    try {
      result = submitQuest(quest, current);
    } catch (err) {
      if (err instanceof QuestEngineError) {
        throw new QuestServiceError(err.code, err.message);
      }
      throw err;
    }
    persistProgress(characterId, result.progress);

    if (!result.granted) {
      return {
        snapshot: { config: quest, progress: result.progress },
        granted: false,
        reward: null,
      };
    }

    // Grant rewards
    const character = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.id, characterId))
      .get();
    if (character) {
      const now = Date.now();
      db.update(schema.characters)
        .set({
          exp: character.exp + quest.rewards.exp,
          gold: character.gold + quest.rewards.gold,
          updatedAt: now,
        })
        .where(eq(schema.characters.id, characterId))
        .run();
    }
    for (const item of quest.rewards.items) {
      addItem(characterId, item.itemId, item.quantity);
    }

    return {
      snapshot: { config: quest, progress: result.progress },
      granted: true,
      reward: quest.rewards,
    };
  });
}

/**
 * Apply a game event (e.g. battle win) to every in-progress quest of a character.
 * Persists changes; safe to call from battle service.
 */
export function dispatchEvent(characterId: number, event: QuestEvent): void {
  const quests = getQuestsConfig();
  const progressMap = loadAllProgress(characterId);
  for (const quest of quests) {
    const current = progressMap.get(quest.id);
    if (!current || current.status !== 'in_progress') continue;
    const next = applyEvent(quest, current, event);
    if (next === current) continue;
    persistProgress(characterId, next);
  }
}

/**
 * Build the dialogue payload for an NPC, taking current quest progress into
 * account so the UI can render accept / progress / submit buttons.
 */
export function buildDialogue(npcId: string, characterId: number): NpcDialogue {
  const npc: NpcConfig | undefined = findNpcConfig(npcId);
  if (!npc) {
    throw new QuestServiceError('UNKNOWN_NPC', '未知 NPC', 404);
  }
  const progressMap = loadAllProgress(characterId);
  const offers: NpcQuestOffer[] = [];

  for (const questId of npc.questIds) {
    const quest = findQuestConfig(questId);
    if (!quest) continue;
    const progress = progressMap.get(quest.id) ?? null;
    const kind = offerKindFor(quest, progress, npc.id);
    if (!kind) continue;

    const offer: NpcQuestOffer = {
      questId: quest.id,
      questName: quest.name,
      kind,
      text: dialogueLineFor(quest, progress, kind),
      progress: null,
    };

    if (kind === 'progress' && progress) {
      const step = quest.steps[progress.stepIndex];
      if (step?.type === 'kill') {
        offer.progress = {
          stepKind: 'kill',
          counter: progress.counter,
          goal: step.count,
          monsterId: step.monsterId,
        };
      } else if (step?.type === 'talk') {
        offer.progress = {
          stepKind: 'talk',
          counter: 0,
          goal: 1,
        };
      }
    }

    offers.push(offer);
  }

  return {
    npcId: npc.id,
    npcName: npc.name,
    greeting: greetingFor(npc),
    offers,
  };
}

function greetingFor(npc: NpcConfig): string {
  if (npc.id === 'village_chief') {
    return '村正抚须而立，目光温和地望向你。';
  }
  return `${npc.name}向你颔首致意。`;
}

function dialogueLineFor(
  quest: QuestConfig,
  progress: QuestProgress | null,
  kind: NpcQuestOffer['kind'],
): string {
  switch (kind) {
    case 'accept': {
      const step0 = quest.steps[0];
      if (step0 && step0.type === 'talk' && step0.text) return step0.text;
      return quest.description;
    }
    case 'progress': {
      const step = progress ? quest.steps[progress.stepIndex] : undefined;
      if (step?.type === 'kill') {
        return `事情办得如何？（已击毙 ${progress?.counter ?? 0} / ${step.count}）`;
      }
      return '事情办得如何？';
    }
    case 'submit': {
      const last = quest.steps[quest.steps.length - 1];
      if (last && last.type === 'talk' && last.text) return last.text;
      return '功成事遂，请收下这份谢礼。';
    }
    case 'rewarded': {
      return '多谢道友义举，村中老幼皆得以安寝。';
    }
  }
}
