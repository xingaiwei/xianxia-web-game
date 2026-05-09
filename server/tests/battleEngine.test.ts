import { describe, expect, it } from 'vitest';
import type { BattleState } from '@xianxia/shared';
import { BATTLE_SKILL_MP_COST } from '@xianxia/shared';
import { applyAction, makeInitialState } from '../src/services/battleEngine.js';

function freshState(overrides: Partial<{
  playerHp: number;
  playerMp: number;
  playerAtk: number;
  playerDef: number;
  monsterHp: number;
  monsterAtk: number;
  monsterDef: number;
  petDamage: number;
  petName: string;
}> = {}): BattleState {
  return makeInitialState(
    {
      hp: overrides.playerHp ?? 100,
      hpMax: 100,
      mp: overrides.playerMp ?? 50,
      mpMax: 50,
      atk: overrides.playerAtk ?? 13,
      def: overrides.playerDef ?? 8,
      petDamage: overrides.petDamage ?? 0,
      petName: overrides.petName ?? '',
    },
    {
      id: 'wild_wolf',
      name: '野狼',
      hp: overrides.monsterHp ?? 35,
      hpMax: 35,
      atk: overrides.monsterAtk ?? 9,
      def: overrides.monsterDef ?? 4,
    },
  );
}

describe('battleEngine.applyAction', () => {
  it('普攻 reduces monster hp and triggers monster counter', () => {
    const before = freshState();
    const result = applyAction(before, 'attack');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // damage = max(1, 13 - 4) = 9 → monster 35 - 9 = 26
    expect(result.state.monster.hp).toBe(26);
    // counter = max(1, 9 - 8) = 1 → player 100 - 1 = 99
    expect(result.state.player.hp).toBe(99);
    expect(result.state.turn).toBe(1);
    expect(result.state.status).toBe('active');
    // log grew
    expect(result.state.log.length).toBeGreaterThan(before.log.length);
  });

  it('技能 consumes MP and deals 1.8x damage', () => {
    const before = freshState({ playerMp: 10 });
    const result = applyAction(before, 'skill');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.player.mp).toBe(10 - BATTLE_SKILL_MP_COST);
    // damage = max(1, floor(13 * 1.8) - 4) = max(1, 23 - 4) = 19 → 35 - 19 = 16
    expect(result.state.monster.hp).toBe(16);
  });

  it('MP 不足时技能不可用，返回错误且状态不变', () => {
    const before = freshState({ playerMp: BATTLE_SKILL_MP_COST - 1 });
    const result = applyAction(before, 'skill');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe('mp_insufficient');
  });

  it('击杀怪物 → status=won，怪物不再反击', () => {
    // monster 1 hp, player atk vs monster def: 13-4=9 dmg, kills
    const before = freshState({ monsterHp: 1, playerHp: 50 });
    const result = applyAction(before, 'attack');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.status).toBe('won');
    expect(result.state.monster.hp).toBe(0);
    expect(result.state.player.hp).toBe(50); // counter skipped
  });

  it('被怪物打死 → status=lost', () => {
    // player 1 hp, monster atk-def damages, player dies
    const before = freshState({ playerHp: 1 });
    const result = applyAction(before, 'attack');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.status).toBe('lost');
    expect(result.state.player.hp).toBe(0);
  });

  it('逃跑 → status=fled，立即结束', () => {
    const before = freshState();
    const result = applyAction(before, 'flee');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.status).toBe('fled');
    expect(result.state.monster.hp).toBe(before.monster.hp); // monster untouched
    expect(result.state.player.hp).toBe(before.player.hp); // player untouched
  });

  it('在已结束的战斗里再发动作返回 battle_ended 错误', () => {
    const fled = applyAction(freshState(), 'flee');
    if (!fled.ok) throw new Error('precondition: flee should ok');
    const second = applyAction(fled.state, 'attack');
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe('battle_ended');
  });

  // ========== M5: 宠物附加伤害 ==========

  it('普攻后宠物追加固定伤害（无视防御），日志含宠物名', () => {
    const before = freshState({ petDamage: 4, petName: '灵狐' });
    const result = applyAction(before, 'attack');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // 玩家普攻 13-4=9，宠物 +4，怪物 35-9-4=22
    expect(result.state.monster.hp).toBe(22);
    expect(result.state.log.some((l) => l.includes('灵狐'))).toBe(true);
  });

  it('技能后宠物追加固定伤害', () => {
    const before = freshState({ playerMp: 10, petDamage: 4, petName: '灵狐' });
    const result = applyAction(before, 'skill');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // 技能 23-4=19；宠物 +4；怪物 35-19-4=12
    expect(result.state.monster.hp).toBe(12);
  });

  it('玩家本招杀死怪物 → 宠物不再补刀，无反扑', () => {
    // monster 5 hp，玩家普攻 9 一击致死
    const before = freshState({ monsterHp: 5, petDamage: 4, petName: '灵狐', playerHp: 50 });
    const result = applyAction(before, 'attack');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.status).toBe('won');
    expect(result.state.player.hp).toBe(50);
    // 宠物补刀的日志不应出现
    expect(result.state.log.some((l) => l.includes('紧随出袭'))).toBe(false);
  });

  it('玩家未杀死、宠物补刀杀死 → won，跳过怪物反扑', () => {
    // monster 12 hp；普攻 -9 → 3 → 宠物 -4 → 0
    const before = freshState({ monsterHp: 12, petDamage: 4, petName: '灵狐', playerHp: 50 });
    const result = applyAction(before, 'attack');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.status).toBe('won');
    expect(result.state.monster.hp).toBe(0);
    expect(result.state.player.hp).toBe(50); // counter skipped
    expect(result.state.log.some((l) => l.includes('紧随出袭'))).toBe(true);
  });

  it('逃跑不触发宠物伤害，怪物 HP 不变', () => {
    const before = freshState({ petDamage: 999, petName: '灵狐' });
    const result = applyAction(before, 'flee');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.monster.hp).toBe(before.monster.hp);
  });
});
