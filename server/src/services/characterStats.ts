import type { Character } from '@xianxia/shared';
import type { CharacterRow } from '../db/schema.js';
import {
  findMountConfig,
  findOutfitConfig,
  findPetConfig,
} from '../config/registry.js';

export interface StatBonus {
  hpMax: number;
  mpMax: number;
  atk: number;
  def: number;
  spd: number;
  petDamage: number;
  petName: string;
}

const ZERO_BONUS: StatBonus = {
  hpMax: 0,
  mpMax: 0,
  atk: 0,
  def: 0,
  spd: 0,
  petDamage: 0,
  petName: '',
};

/** Sum bonuses from currently equipped outfit / mount / pet. */
export function bonusesFor(row: CharacterRow): StatBonus {
  const b: StatBonus = { ...ZERO_BONUS };

  if (row.equippedOutfitId) {
    const cfg = findOutfitConfig(row.equippedOutfitId);
    if (cfg) {
      b.atk += cfg.atkBonus;
      b.def += cfg.defBonus;
      b.spd += cfg.spdBonus;
    }
  }
  if (row.equippedMountId) {
    const cfg = findMountConfig(row.equippedMountId);
    if (cfg) {
      b.spd += cfg.spdBonus;
    }
  }
  if (row.equippedPetId) {
    const cfg = findPetConfig(row.equippedPetId);
    if (cfg) {
      b.petDamage += cfg.petDamage;
      b.petName = cfg.name;
    }
  }
  return b;
}

/**
 * Read-only view used by HUD / character panel.
 * Includes both base (stored) and computed final stats.
 */
export function computeCharacterView(row: CharacterRow): Character {
  const bonus = bonusesFor(row);
  return {
    id: row.id,
    accountId: row.accountId,
    name: row.name,
    gender: row.gender as Character['gender'],
    sect: row.sect as Character['sect'],
    level: row.level,
    exp: row.exp,
    hp: row.hp,
    hpMax: row.hpMax,
    mp: row.mp,
    mpMax: row.mpMax,
    attrAtk: row.attrAtk,
    attrDef: row.attrDef,
    attrSpd: row.attrSpd,
    finalHpMax: row.hpMax + bonus.hpMax,
    finalMpMax: row.mpMax + bonus.mpMax,
    finalAtk: row.attrAtk + bonus.atk,
    finalDef: row.attrDef + bonus.def,
    finalSpd: row.attrSpd + bonus.spd,
    petDamage: bonus.petDamage,
    gold: row.gold,
    gem: row.gem,
    equippedOutfitId: row.equippedOutfitId,
    equippedMountId: row.equippedMountId,
    equippedPetId: row.equippedPetId,
    createdAt: row.createdAt,
  };
}

export interface BattleStats {
  hp: number;
  hpMax: number;
  mp: number;
  mpMax: number;
  atk: number;
  def: number;
  petDamage: number;
  petName: string;
}

/** Stats fed into a fresh battle session. Combines base + equipped bonuses. */
export function computeBattleStats(row: CharacterRow): BattleStats {
  const bonus = bonusesFor(row);
  return {
    hp: row.hp,
    hpMax: row.hpMax + bonus.hpMax,
    mp: row.mp,
    mpMax: row.mpMax + bonus.mpMax,
    atk: row.attrAtk + bonus.atk,
    def: row.attrDef + bonus.def,
    petDamage: bonus.petDamage,
    petName: bonus.petName,
  };
}
