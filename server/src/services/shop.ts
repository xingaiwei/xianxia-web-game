import { and, eq } from 'drizzle-orm';
import type {
  Character,
  CollectionKind,
  ShopOffering,
  ShopState,
  TopupTier,
} from '@xianxia/shared';
import { db, schema } from '../db/client.js';
import {
  findMountConfig,
  findOutfitConfig,
  findPetConfig,
  findSkuConfig,
  getShopConfig,
} from '../config/registry.js';
import { computeCharacterView } from './characterStats.js';

export class ShopError extends Error {
  code: string;
  http: number;
  constructor(code: string, message: string, http = 400) {
    super(message);
    this.code = code;
    this.http = http;
  }
}

const TOPUP_TIERS: TopupTier[] = [
  { id: 'tier_small', rmbLabel: '¥6', gem: 60, bonus: 0 },
  { id: 'tier_medium', rmbLabel: '¥30', gem: 300, bonus: 30 }, // 总计 330
  { id: 'tier_large', rmbLabel: '¥100', gem: 1000, bonus: 200 }, // 总计 1200
];

function isOwned(characterId: number, kind: CollectionKind, configId: string): boolean {
  if (kind === 'outfit') {
    return !!db
      .select()
      .from(schema.ownedOutfits)
      .where(
        and(
          eq(schema.ownedOutfits.characterId, characterId),
          eq(schema.ownedOutfits.configId, configId),
        ),
      )
      .get();
  }
  if (kind === 'mount') {
    return !!db
      .select()
      .from(schema.ownedMounts)
      .where(
        and(
          eq(schema.ownedMounts.characterId, characterId),
          eq(schema.ownedMounts.configId, configId),
        ),
      )
      .get();
  }
  return !!db
    .select()
    .from(schema.ownedPets)
    .where(
      and(
        eq(schema.ownedPets.characterId, characterId),
        eq(schema.ownedPets.configId, configId),
      ),
    )
    .get();
}

function displayFor(kind: CollectionKind, configId: string) {
  if (kind === 'outfit') {
    const c = findOutfitConfig(configId);
    if (!c) return null;
    return { name: c.name, rarity: c.rarity, description: c.description };
  }
  if (kind === 'mount') {
    const c = findMountConfig(configId);
    if (!c) return null;
    return { name: c.name, rarity: c.rarity, description: c.description };
  }
  const c = findPetConfig(configId);
  if (!c) return null;
  return { name: c.name, rarity: c.rarity, description: c.description };
}

export function getShopState(characterId: number): ShopState {
  const offerings: ShopOffering[] = [];
  for (const sku of getShopConfig()) {
    const display = displayFor(sku.kind, sku.configId);
    if (!display) continue; // 启动期已校验，正常不会发生
    offerings.push({
      sku,
      display,
      owned: isOwned(characterId, sku.kind, sku.configId),
    });
  }
  return { offerings, topupTiers: TOPUP_TIERS };
}

interface MutationResult {
  character: Character;
  /** 仅 buy 用；topup 时为 null。 */
  granted?: { kind: CollectionKind; configId: string } | null;
}

/**
 * 模拟充值：加灵玉，不动金币。写一条 transaction 审计日志。
 */
export function mockTopup(characterId: number, tierId: string): MutationResult {
  const tier = TOPUP_TIERS.find((t) => t.id === tierId);
  if (!tier) {
    throw new ShopError('UNKNOWN_TIER', '充值档位不存在', 404);
  }
  const totalGem = tier.gem + tier.bonus;

  return db.transaction(() => {
    const character = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.id, characterId))
      .get();
    if (!character) {
      throw new ShopError('NO_CHARACTER', '角色不存在', 404);
    }
    const now = Date.now();
    db.update(schema.characters)
      .set({ gem: character.gem + totalGem, updatedAt: now })
      .where(eq(schema.characters.id, characterId))
      .run();
    db.insert(schema.transactions)
      .values({
        characterId,
        type: 'mock_topup',
        payloadJson: JSON.stringify({
          tierId: tier.id,
          rmbLabel: tier.rmbLabel,
          gemDelta: totalGem,
          baseGem: tier.gem,
          bonusGem: tier.bonus,
        }),
        createdAt: now,
      })
      .run();
    const after = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.id, characterId))
      .get()!;
    return { character: computeCharacterView(after), granted: null };
  });
}

/**
 * 购买商品：原子事务包住「校验余额→校验未拥有→扣款→写 owned→写 transaction」。
 * 任何一步抛错全部回滚。
 */
export function buy(characterId: number, sku: string): MutationResult {
  const skuConfig = findSkuConfig(sku);
  if (!skuConfig) {
    throw new ShopError('UNKNOWN_SKU', '商品不存在', 404);
  }

  return db.transaction(() => {
    // 1. 读角色（事务内读取，避免读到中间态）
    const character = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.id, characterId))
      .get();
    if (!character) {
      throw new ShopError('NO_CHARACTER', '角色不存在', 404);
    }

    // 2. 校验目标配置存在（防 shop.json 引用悬空）
    const display = displayFor(skuConfig.kind, skuConfig.configId);
    if (!display) {
      throw new ShopError('UNKNOWN_TARGET', '商品对应配置缺失', 500);
    }

    // 3. 校验未拥有
    if (isOwned(characterId, skuConfig.kind, skuConfig.configId)) {
      throw new ShopError('ALREADY_OWNED', '已拥有此商品');
    }

    // 4. 校验余额
    const balance = skuConfig.currency === 'gem' ? character.gem : character.gold;
    if (balance < skuConfig.price) {
      throw new ShopError(
        'INSUFFICIENT_FUNDS',
        skuConfig.currency === 'gem' ? '灵玉不足' : '金币不足',
      );
    }

    const now = Date.now();

    // 5. 扣款
    if (skuConfig.currency === 'gem') {
      db.update(schema.characters)
        .set({ gem: character.gem - skuConfig.price, updatedAt: now })
        .where(eq(schema.characters.id, characterId))
        .run();
    } else {
      db.update(schema.characters)
        .set({ gold: character.gold - skuConfig.price, updatedAt: now })
        .where(eq(schema.characters.id, characterId))
        .run();
    }

    // 6. 写 owned_*
    if (skuConfig.kind === 'outfit') {
      db.insert(schema.ownedOutfits)
        .values({ characterId, configId: skuConfig.configId, acquiredAt: now })
        .run();
    } else if (skuConfig.kind === 'mount') {
      db.insert(schema.ownedMounts)
        .values({ characterId, configId: skuConfig.configId, acquiredAt: now })
        .run();
    } else if (skuConfig.kind === 'pet') {
      db.insert(schema.ownedPets)
        .values({ characterId, configId: skuConfig.configId, acquiredAt: now })
        .run();
    }

    // 7. 写审计
    db.insert(schema.transactions)
      .values({
        characterId,
        type: 'shop_buy',
        payloadJson: JSON.stringify({
          sku: skuConfig.sku,
          kind: skuConfig.kind,
          configId: skuConfig.configId,
          currency: skuConfig.currency,
          price: skuConfig.price,
        }),
        createdAt: now,
      })
      .run();

    const after = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.id, characterId))
      .get()!;
    return {
      character: computeCharacterView(after),
      granted: { kind: skuConfig.kind, configId: skuConfig.configId },
    };
  });
}
