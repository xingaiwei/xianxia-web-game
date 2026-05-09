import {
  ItemConfigListSchema,
  MonsterConfigListSchema,
  MountConfigListSchema,
  NpcConfigListSchema,
  OutfitConfigListSchema,
  PetConfigListSchema,
  QuestConfigListSchema,
  SkuConfigListSchema,
} from '@xianxia/shared';
import type {
  ItemConfig,
  MonsterConfig,
  MountConfig,
  NpcConfig,
  OutfitConfig,
  PetConfig,
  QuestConfig,
  SkuConfig,
} from '@xianxia/shared';
import { configRegistry } from './loader.js';

export const CONFIG_KEYS = {
  items: 'items',
  monsters: 'monsters',
  npcs: 'npcs',
  quests: 'quests',
  outfits: 'outfits',
  mounts: 'mounts',
  pets: 'pets',
  shop: 'shop',
} as const;

export function registerAllConfigs(): void {
  configRegistry.register({
    key: CONFIG_KEYS.items,
    file: 'items.json',
    schema: ItemConfigListSchema,
  });
  configRegistry.register({
    key: CONFIG_KEYS.monsters,
    file: 'monsters.json',
    schema: MonsterConfigListSchema,
  });
  configRegistry.register({
    key: CONFIG_KEYS.npcs,
    file: 'npcs.json',
    schema: NpcConfigListSchema,
  });
  configRegistry.register({
    key: CONFIG_KEYS.quests,
    file: 'quests.json',
    schema: QuestConfigListSchema,
  });
  configRegistry.register({
    key: CONFIG_KEYS.outfits,
    file: 'outfits.json',
    schema: OutfitConfigListSchema,
  });
  configRegistry.register({
    key: CONFIG_KEYS.mounts,
    file: 'mounts.json',
    schema: MountConfigListSchema,
  });
  configRegistry.register({
    key: CONFIG_KEYS.pets,
    file: 'pets.json',
    schema: PetConfigListSchema,
  });
  configRegistry.register({
    key: CONFIG_KEYS.shop,
    file: 'shop.json',
    schema: SkuConfigListSchema,
  });
}

export function getItemsConfig(): ItemConfig[] {
  return configRegistry.get<ItemConfig[]>(CONFIG_KEYS.items);
}

export function getItemConfigMap(): Map<string, ItemConfig> {
  const list = getItemsConfig();
  const map = new Map<string, ItemConfig>();
  for (const it of list) map.set(it.id, it);
  return map;
}

export function getMonstersConfig(): MonsterConfig[] {
  return configRegistry.get<MonsterConfig[]>(CONFIG_KEYS.monsters);
}

export function findMonsterConfig(id: string): MonsterConfig | undefined {
  return getMonstersConfig().find((m) => m.id === id);
}

export function getNpcsConfig(): NpcConfig[] {
  return configRegistry.get<NpcConfig[]>(CONFIG_KEYS.npcs);
}

export function findNpcConfig(id: string): NpcConfig | undefined {
  return getNpcsConfig().find((n) => n.id === id);
}

export function getQuestsConfig(): QuestConfig[] {
  return configRegistry.get<QuestConfig[]>(CONFIG_KEYS.quests);
}

export function findQuestConfig(id: string): QuestConfig | undefined {
  return getQuestsConfig().find((q) => q.id === id);
}

export function getOutfitsConfig(): OutfitConfig[] {
  return configRegistry.get<OutfitConfig[]>(CONFIG_KEYS.outfits);
}

export function findOutfitConfig(id: string): OutfitConfig | undefined {
  return getOutfitsConfig().find((o) => o.id === id);
}

export function getMountsConfig(): MountConfig[] {
  return configRegistry.get<MountConfig[]>(CONFIG_KEYS.mounts);
}

export function findMountConfig(id: string): MountConfig | undefined {
  return getMountsConfig().find((m) => m.id === id);
}

export function getPetsConfig(): PetConfig[] {
  return configRegistry.get<PetConfig[]>(CONFIG_KEYS.pets);
}

export function findPetConfig(id: string): PetConfig | undefined {
  return getPetsConfig().find((p) => p.id === id);
}

export function getShopConfig(): SkuConfig[] {
  return configRegistry.get<SkuConfig[]>(CONFIG_KEYS.shop);
}

export function findSkuConfig(sku: string): SkuConfig | undefined {
  return getShopConfig().find((s) => s.sku === sku);
}

/**
 * Verify every shop SKU's configId points to an existing outfit/mount/pet
 * config. Throws on first miss; called once after configRegistry.loadAll().
 */
export function validateShopReferences(): void {
  for (const sku of getShopConfig()) {
    let found = false;
    if (sku.kind === 'outfit') found = !!findOutfitConfig(sku.configId);
    else if (sku.kind === 'mount') found = !!findMountConfig(sku.configId);
    else if (sku.kind === 'pet') found = !!findPetConfig(sku.configId);
    if (!found) {
      throw new Error(`shop sku ${sku.sku}: 引用了不存在的 ${sku.kind} configId=${sku.configId}`);
    }
  }
}
