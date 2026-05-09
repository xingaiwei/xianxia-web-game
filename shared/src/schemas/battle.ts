import { z } from 'zod';

export const BATTLE_ACTIONS = ['attack', 'skill', 'flee'] as const;
export type BattleAction = (typeof BATTLE_ACTIONS)[number];

export const BATTLE_STATUSES = ['active', 'won', 'lost', 'fled'] as const;
export type BattleStatus = (typeof BATTLE_STATUSES)[number];

export const BattlePlayerSchema = z.object({
  hp: z.number().int().min(0),
  hpMax: z.number().int().min(1),
  mp: z.number().int().min(0),
  mpMax: z.number().int().min(0),
  atk: z.number().int().min(0),
  def: z.number().int().min(0),
  /** 装备宠物后每回合附加固定伤害（0 = 无宠物） */
  petDamage: z.number().int().min(0).default(0),
  petName: z.string().default(''),
});
export type BattlePlayer = z.infer<typeof BattlePlayerSchema>;

export const BattleMonsterSchema = z.object({
  id: z.string(),
  name: z.string(),
  hp: z.number().int().min(0),
  hpMax: z.number().int().min(1),
  atk: z.number().int().min(0),
  def: z.number().int().min(0),
});
export type BattleMonster = z.infer<typeof BattleMonsterSchema>;

export const BattleStateSchema = z.object({
  player: BattlePlayerSchema,
  monster: BattleMonsterSchema,
  turn: z.number().int().min(0),
  log: z.array(z.string()),
  status: z.enum(BATTLE_STATUSES),
});
export type BattleState = z.infer<typeof BattleStateSchema>;

export const BattleRewardSchema = z.object({
  exp: z.number().int(),
  gold: z.number().int(),
});
export type BattleReward = z.infer<typeof BattleRewardSchema>;

export const BattleSnapshotSchema = z.object({
  sessionId: z.string(),
  state: BattleStateSchema,
  reward: BattleRewardSchema.nullable(),
});
export type BattleSnapshot = z.infer<typeof BattleSnapshotSchema>;

export const BATTLE_SKILL_MP_COST = 5;
export const BATTLE_SKILL_DAMAGE_MUL = 1.8;
export const BATTLE_SKILL_NAME = '御剑诀';
