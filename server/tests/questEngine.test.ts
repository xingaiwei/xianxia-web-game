import { describe, expect, it } from 'vitest';
import type { QuestConfig, QuestProgress } from '@xianxia/shared';
import {
  QuestEngineError,
  acceptQuest,
  applyEvent,
  initialProgress,
  submitQuest,
} from '../src/services/questEngine.js';

const quest: QuestConfig = {
  id: 'MAIN_001_wolf_hunt',
  name: '村口的危机',
  description: '',
  giverNpcId: 'village_chief',
  submitNpcId: 'village_chief',
  prerequisites: { minLevel: 1 },
  steps: [
    { type: 'talk', npcId: 'village_chief', text: '' },
    { type: 'kill', monsterId: 'wild_wolf', count: 5 },
    { type: 'talk', npcId: 'village_chief', text: '' },
  ],
  rewards: {
    exp: 80,
    gold: 20,
    items: [{ itemId: 'potion_qi_minor', quantity: 3 }],
  },
};

function killN(start: QuestProgress, monsterId: string, n: number): QuestProgress {
  let p = start;
  for (let i = 0; i < n; i += 1) {
    p = applyEvent(quest, p, { type: 'kill', monsterId });
  }
  return p;
}

describe('questEngine', () => {
  it('accept: 从空状态进入 in_progress 并跳过开头的 talk-to-giver step', () => {
    const p = acceptQuest(quest, null);
    expect(p.status).toBe('in_progress');
    expect(p.stepIndex).toBe(1); // 跳过 step 0
    expect(p.counter).toBe(0);
  });

  it('accept: 已接受过会抛 ALREADY_ACCEPTED', () => {
    const p1 = acceptQuest(quest, null);
    expect(() => acceptQuest(quest, p1)).toThrowError(QuestEngineError);
  });

  it('kill 事件命中当前 step → counter+1', () => {
    const p = applyEvent(quest, acceptQuest(quest, null), {
      type: 'kill',
      monsterId: 'wild_wolf',
    });
    expect(p.counter).toBe(1);
    expect(p.stepIndex).toBe(1);
    expect(p.status).toBe('in_progress');
  });

  it('累计 5 次 kill 后 → status=completed（剩下 trailing talk-to-submit step 被 bubble 完成）', () => {
    const p = killN(acceptQuest(quest, null), 'wild_wolf', 5);
    expect(p.status).toBe('completed');
    expect(p.counter).toBe(0);
    expect(p.stepIndex).toBe(2);
  });

  it('submit 在 completed 时发奖励，granted=true 且状态变 rewarded', () => {
    const after5 = killN(acceptQuest(quest, null), 'wild_wolf', 5);
    const r = submitQuest(quest, after5);
    expect(r.granted).toBe(true);
    expect(r.progress.status).toBe('rewarded');
    expect(r.progress.stepIndex).toBe(quest.steps.length); // 所有 step 推完
  });

  it('rewarded 后再次 submit 是幂等的，granted=false 且状态不变', () => {
    const after5 = killN(acceptQuest(quest, null), 'wild_wolf', 5);
    const first = submitQuest(quest, after5);
    expect(first.granted).toBe(true);
    const second = submitQuest(quest, first.progress);
    expect(second.granted).toBe(false);
    expect(second.progress.status).toBe('rewarded');
    expect(second.progress).toEqual(first.progress); // 完全相等
  });

  it('未到 completed 就 submit → 抛 NOT_COMPLETED 错误', () => {
    const p = applyEvent(quest, acceptQuest(quest, null), {
      type: 'kill',
      monsterId: 'wild_wolf',
    });
    expect(() => submitQuest(quest, p)).toThrowError(QuestEngineError);
  });

  it('非当前 step 的事件不推进（kill 错怪物 / talk 错 NPC）', () => {
    const accepted = acceptQuest(quest, null); // 当前 step=kill wild_wolf
    const wrongMonster = applyEvent(quest, accepted, {
      type: 'kill',
      monsterId: 'wild_bear',
    });
    expect(wrongMonster).toEqual(accepted);

    const wrongTalk = applyEvent(quest, accepted, {
      type: 'talk',
      npcId: 'village_chief',
    });
    expect(wrongTalk).toEqual(accepted);
  });

  it('已 rewarded 状态下 kill 事件无副作用（防越界）', () => {
    const after5 = killN(acceptQuest(quest, null), 'wild_wolf', 5);
    const rewarded = submitQuest(quest, after5).progress;
    const noop = applyEvent(quest, rewarded, { type: 'kill', monsterId: 'wild_wolf' });
    expect(noop).toEqual(rewarded);
  });

  it('initialProgress 给出 available 起始态', () => {
    const ip = initialProgress('MAIN_001_wolf_hunt');
    expect(ip).toEqual({
      questId: 'MAIN_001_wolf_hunt',
      status: 'available',
      stepIndex: 0,
      counter: 0,
    });
  });
});
