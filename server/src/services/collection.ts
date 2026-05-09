import { and, eq } from 'drizzle-orm';
import type { Collection, CollectionKind } from '@xianxia/shared';
import { db, schema } from '../db/client.js';
import {
  findMountConfig,
  findOutfitConfig,
  findPetConfig,
  getMountsConfig,
  getOutfitsConfig,
  getPetsConfig,
} from '../config/registry.js';

export class CollectionError extends Error {
  code: string;
  http: number;
  constructor(code: string, message: string, http = 400) {
    super(message);
    this.code = code;
    this.http = http;
  }
}

function ownedOutfitIds(characterId: number): Set<string> {
  const rows = db
    .select({ configId: schema.ownedOutfits.configId })
    .from(schema.ownedOutfits)
    .where(eq(schema.ownedOutfits.characterId, characterId))
    .all();
  return new Set(rows.map((r) => r.configId));
}
function ownedMountIds(characterId: number): Set<string> {
  const rows = db
    .select({ configId: schema.ownedMounts.configId })
    .from(schema.ownedMounts)
    .where(eq(schema.ownedMounts.characterId, characterId))
    .all();
  return new Set(rows.map((r) => r.configId));
}
function ownedPetIds(characterId: number): Set<string> {
  const rows = db
    .select({ configId: schema.ownedPets.configId })
    .from(schema.ownedPets)
    .where(eq(schema.ownedPets.characterId, characterId))
    .all();
  return new Set(rows.map((r) => r.configId));
}

export function listCollection(characterId: number): Collection {
  const character = db
    .select()
    .from(schema.characters)
    .where(eq(schema.characters.id, characterId))
    .get();
  const ownedO = ownedOutfitIds(characterId);
  const ownedM = ownedMountIds(characterId);
  const ownedP = ownedPetIds(characterId);

  return {
    outfits: getOutfitsConfig().map((cfg) => ({
      config: cfg,
      owned: ownedO.has(cfg.id),
      equipped: character?.equippedOutfitId === cfg.id,
    })),
    mounts: getMountsConfig().map((cfg) => ({
      config: cfg,
      owned: ownedM.has(cfg.id),
      equipped: character?.equippedMountId === cfg.id,
    })),
    pets: getPetsConfig().map((cfg) => ({
      config: cfg,
      owned: ownedP.has(cfg.id),
      equipped: character?.equippedPetId === cfg.id,
    })),
  };
}

function assertOwnedAndKnown(
  characterId: number,
  kind: CollectionKind,
  configId: string,
): void {
  const now = Date.now();
  void now;
  if (kind === 'outfit') {
    if (!findOutfitConfig(configId)) {
      throw new CollectionError('UNKNOWN_CONFIG', `outfit 不存在: ${configId}`, 404);
    }
    const owned = db
      .select()
      .from(schema.ownedOutfits)
      .where(
        and(
          eq(schema.ownedOutfits.characterId, characterId),
          eq(schema.ownedOutfits.configId, configId),
        ),
      )
      .get();
    if (!owned) throw new CollectionError('NOT_OWNED', '尚未拥有此时装');
  } else if (kind === 'mount') {
    if (!findMountConfig(configId)) {
      throw new CollectionError('UNKNOWN_CONFIG', `mount 不存在: ${configId}`, 404);
    }
    const owned = db
      .select()
      .from(schema.ownedMounts)
      .where(
        and(
          eq(schema.ownedMounts.characterId, characterId),
          eq(schema.ownedMounts.configId, configId),
        ),
      )
      .get();
    if (!owned) throw new CollectionError('NOT_OWNED', '尚未拥有此坐骑');
  } else if (kind === 'pet') {
    if (!findPetConfig(configId)) {
      throw new CollectionError('UNKNOWN_CONFIG', `pet 不存在: ${configId}`, 404);
    }
    const owned = db
      .select()
      .from(schema.ownedPets)
      .where(
        and(
          eq(schema.ownedPets.characterId, characterId),
          eq(schema.ownedPets.configId, configId),
        ),
      )
      .get();
    if (!owned) throw new CollectionError('NOT_OWNED', '尚未拥有此宠物');
  }
}

/** Equip / unequip; verifies ownership server-side. */
export function equipForCharacter(
  characterId: number,
  kind: CollectionKind,
  configId: string | null,
): void {
  if (configId !== null) {
    assertOwnedAndKnown(characterId, kind, configId);
  }
  const now = Date.now();
  if (kind === 'outfit') {
    db.update(schema.characters)
      .set({ equippedOutfitId: configId, updatedAt: now })
      .where(eq(schema.characters.id, characterId))
      .run();
  } else if (kind === 'mount') {
    db.update(schema.characters)
      .set({ equippedMountId: configId, updatedAt: now })
      .where(eq(schema.characters.id, characterId))
      .run();
  } else if (kind === 'pet') {
    db.update(schema.characters)
      .set({ equippedPetId: configId, updatedAt: now })
      .where(eq(schema.characters.id, characterId))
      .run();
  }
}

/**
 * Insert ownership rows for every starter:true config and equip them.
 * Called once at character creation.
 */
export function seedStarterCollection(characterId: number): void {
  const now = Date.now();
  const starterOutfit = getOutfitsConfig().find((o) => o.starter);
  const starterMount = getMountsConfig().find((m) => m.starter);
  const starterPet = getPetsConfig().find((p) => p.starter);

  if (starterOutfit) {
    db.insert(schema.ownedOutfits)
      .values({ characterId, configId: starterOutfit.id, acquiredAt: now })
      .run();
  }
  if (starterMount) {
    db.insert(schema.ownedMounts)
      .values({ characterId, configId: starterMount.id, acquiredAt: now })
      .run();
  }
  if (starterPet) {
    db.insert(schema.ownedPets)
      .values({ characterId, configId: starterPet.id, acquiredAt: now })
      .run();
  }

  db.update(schema.characters)
    .set({
      equippedOutfitId: starterOutfit?.id ?? null,
      equippedMountId: starterMount?.id ?? null,
      equippedPetId: starterPet?.id ?? null,
      updatedAt: now,
    })
    .where(eq(schema.characters.id, characterId))
    .run();
}
