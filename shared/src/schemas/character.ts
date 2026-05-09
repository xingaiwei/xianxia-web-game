import { z } from 'zod';
import { GENDERS, SECTS } from '../constants.js';

export const CharacterCreateSchema = z.object({
  name: z
    .string()
    .min(2, '角色名 2~12 个字符')
    .max(12, '角色名 2~12 个字符')
    .regex(/^[一-龥A-Za-z0-9_]+$/, '仅支持中英文、数字、下划线'),
  gender: z.enum(GENDERS),
  sect: z.enum(SECTS),
});
export type CharacterCreate = z.infer<typeof CharacterCreateSchema>;

export const CharacterSchema = z.object({
  id: z.number().int(),
  accountId: z.number().int(),
  name: z.string(),
  gender: z.enum(GENDERS),
  sect: z.enum(SECTS),
  level: z.number().int(),
  exp: z.number().int(),
  hp: z.number().int(),
  hpMax: z.number().int(), // 基础值（不含装备加成）
  mp: z.number().int(),
  mpMax: z.number().int(), // 基础值
  attrAtk: z.number().int(), // 基础值
  attrDef: z.number().int(),
  attrSpd: z.number().int(),
  // 装备加成后的最终展示值（HUD/面板用）
  finalHpMax: z.number().int(),
  finalMpMax: z.number().int(),
  finalAtk: z.number().int(),
  finalDef: z.number().int(),
  finalSpd: z.number().int(),
  /** 战斗中宠物每回合附加伤害（0 = 未装备宠物） */
  petDamage: z.number().int().min(0),
  gold: z.number().int(),
  gem: z.number().int(),
  equippedOutfitId: z.string().nullable(),
  equippedMountId: z.string().nullable(),
  equippedPetId: z.string().nullable(),
  createdAt: z.number().int(),
});
export type Character = z.infer<typeof CharacterSchema>;
