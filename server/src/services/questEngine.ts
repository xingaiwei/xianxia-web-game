import type { QuestConfig, QuestProgress } from '@xianxia/shared';

export type QuestEvent =
  | { type: 'kill'; monsterId: string }
  | { type: 'talk'; npcId: string };

export class QuestEngineError extends Error {
  code: 'ALREADY_ACCEPTED' | 'NOT_AVAILABLE' | 'NOT_COMPLETED';
  constructor(code: 'ALREADY_ACCEPTED' | 'NOT_AVAILABLE' | 'NOT_COMPLETED', message: string) {
    super(message);
    this.code = code;
  }
}

export interface SubmitResult {
  progress: QuestProgress;
  /** true only the first time rewards are issued for this quest. */
  granted: boolean;
}

/**
 * Initial progress for a fresh character / unseen quest.
 */
export function initialProgress(questId: string): QuestProgress {
  return { questId, status: 'available', stepIndex: 0, counter: 0 };
}

/**
 * Move from `available` (or null) to `in_progress`.
 *
 * Auto-fulfills any leading `talk` step that points at the giver,
 * because the act of accepting IS that talk.
 */
export function acceptQuest(quest: QuestConfig, current: QuestProgress | null): QuestProgress {
  if (current && current.status !== 'available') {
    throw new QuestEngineError('ALREADY_ACCEPTED', '该任务已经接取或已完成');
  }
  let stepIndex = 0;
  const first = quest.steps[0];
  if (first && first.type === 'talk' && first.npcId === quest.giverNpcId) {
    stepIndex = 1;
  }
  let progress: QuestProgress = {
    questId: quest.id,
    status: 'in_progress',
    stepIndex,
    counter: 0,
  };
  progress = bubbleStatus(quest, progress);
  return progress;
}

/**
 * Apply an arbitrary game event to a progress.
 * Pure: returns a new progress, never mutates.
 * Events that don't match the current step are no-ops.
 */
export function applyEvent(
  quest: QuestConfig,
  progress: QuestProgress,
  event: QuestEvent,
): QuestProgress {
  if (progress.status !== 'in_progress') return progress;
  const step = quest.steps[progress.stepIndex];
  if (!step) return progress;

  if (step.type === 'kill' && event.type === 'kill' && step.monsterId === event.monsterId) {
    const counter = progress.counter + 1;
    if (counter >= step.count) {
      return bubbleStatus(quest, {
        ...progress,
        counter: 0,
        stepIndex: progress.stepIndex + 1,
      });
    }
    return { ...progress, counter };
  }

  if (step.type === 'talk' && event.type === 'talk' && step.npcId === event.npcId) {
    return bubbleStatus(quest, {
      ...progress,
      counter: 0,
      stepIndex: progress.stepIndex + 1,
    });
  }

  return progress;
}

/**
 * Submit attempt. Idempotent: returns granted=false on already-rewarded.
 *
 * Will refuse if the quest is not in `completed` status.
 * Successful submit drops trailing talk-to-submit steps and grants reward.
 */
export function submitQuest(quest: QuestConfig, progress: QuestProgress): SubmitResult {
  if (progress.status === 'rewarded') {
    return { progress, granted: false };
  }
  if (progress.status !== 'completed') {
    throw new QuestEngineError('NOT_COMPLETED', '尚未完成，无法交付');
  }
  let stepIndex = progress.stepIndex;
  while (stepIndex < quest.steps.length) {
    const s = quest.steps[stepIndex];
    if (s && s.type === 'talk' && s.npcId === quest.submitNpcId) {
      stepIndex += 1;
    } else {
      break;
    }
  }
  return {
    progress: { ...progress, stepIndex, status: 'rewarded' },
    granted: true,
  };
}

/**
 * If the only remaining steps are trailing "talk to submitter" beats,
 * mark the quest as `completed` so the UI can offer 提交.
 */
function bubbleStatus(quest: QuestConfig, progress: QuestProgress): QuestProgress {
  if (progress.stepIndex >= quest.steps.length) {
    return { ...progress, status: 'completed' };
  }
  const remaining = quest.steps.slice(progress.stepIndex);
  const allSubmitTalk = remaining.every(
    (s) => s.type === 'talk' && s.npcId === quest.submitNpcId,
  );
  if (allSubmitTalk) {
    return { ...progress, status: 'completed' };
  }
  return progress;
}

/**
 * Helper: describe what an NPC can offer for a single quest given progress.
 * Used by the dialogue endpoint.
 */
export function offerKindFor(
  quest: QuestConfig,
  progress: QuestProgress | null,
  npcId: string,
): 'accept' | 'progress' | 'submit' | 'rewarded' | null {
  // Only show offers from giver/submitter NPCs.
  if (npcId !== quest.giverNpcId && npcId !== quest.submitNpcId) return null;

  if (!progress || progress.status === 'available') {
    return npcId === quest.giverNpcId ? 'accept' : null;
  }
  if (progress.status === 'in_progress') {
    return 'progress';
  }
  if (progress.status === 'completed') {
    return npcId === quest.submitNpcId ? 'submit' : 'progress';
  }
  if (progress.status === 'rewarded') {
    return 'rewarded';
  }
  return null;
}
