import { sqliteTable, integer, text, uniqueIndex, primaryKey } from 'drizzle-orm/sqlite-core';

export const accounts = sqliteTable('accounts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const characters = sqliteTable(
  'characters',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    accountId: integer('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    name: text('name').notNull().unique(),
    gender: text('gender').notNull(),
    sect: text('sect').notNull(),
    level: integer('level').notNull().default(1),
    exp: integer('exp').notNull().default(0),
    hp: integer('hp').notNull(),
    hpMax: integer('hp_max').notNull(),
    mp: integer('mp').notNull(),
    mpMax: integer('mp_max').notNull(),
    attrAtk: integer('attr_atk').notNull(),
    attrDef: integer('attr_def').notNull(),
    attrSpd: integer('attr_spd').notNull(),
    gold: integer('gold').notNull().default(0),
    gem: integer('gem').notNull().default(0),
    equippedOutfitId: text('equipped_outfit_id'),
    equippedMountId: text('equipped_mount_id'),
    equippedPetId: text('equipped_pet_id'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => ({
    accountIdx: uniqueIndex('characters_account_id_unique').on(t.accountId),
  }),
);

export const inventoryItems = sqliteTable(
  'inventory_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    characterId: integer('character_id')
      .notNull()
      .references(() => characters.id, { onDelete: 'cascade' }),
    slot: integer('slot').notNull(),
    itemId: text('item_id').notNull(),
    quantity: integer('quantity').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => ({
    slotUnique: uniqueIndex('inventory_character_slot_unique').on(t.characterId, t.slot),
  }),
);

export const ownedOutfits = sqliteTable(
  'owned_outfits',
  {
    characterId: integer('character_id')
      .notNull()
      .references(() => characters.id, { onDelete: 'cascade' }),
    configId: text('config_id').notNull(),
    acquiredAt: integer('acquired_at').notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.characterId, t.configId] }),
  }),
);

export const ownedMounts = sqliteTable(
  'owned_mounts',
  {
    characterId: integer('character_id')
      .notNull()
      .references(() => characters.id, { onDelete: 'cascade' }),
    configId: text('config_id').notNull(),
    acquiredAt: integer('acquired_at').notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.characterId, t.configId] }),
  }),
);

export const ownedPets = sqliteTable(
  'owned_pets',
  {
    characterId: integer('character_id')
      .notNull()
      .references(() => characters.id, { onDelete: 'cascade' }),
    configId: text('config_id').notNull(),
    acquiredAt: integer('acquired_at').notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.characterId, t.configId] }),
  }),
);

export const battleSessions = sqliteTable('battle_sessions', {
  id: text('id').primaryKey(),
  characterId: integer('character_id')
    .notNull()
    .references(() => characters.id, { onDelete: 'cascade' }),
  monsterId: text('monster_id').notNull(),
  status: text('status').notNull(),
  stateJson: text('state_json').notNull(),
  rewardJson: text('reward_json'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const questProgress = sqliteTable(
  'quest_progress',
  {
    characterId: integer('character_id')
      .notNull()
      .references(() => characters.id, { onDelete: 'cascade' }),
    questId: text('quest_id').notNull(),
    status: text('status').notNull(),
    stepIndex: integer('step_index').notNull(),
    counter: integer('counter').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.characterId, t.questId] }),
  }),
);

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  characterId: integer('character_id')
    .notNull()
    .references(() => characters.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  payloadJson: text('payload_json').notNull(),
  createdAt: integer('created_at').notNull(),
});

export type AccountRow = typeof accounts.$inferSelect;
export type CharacterRow = typeof characters.$inferSelect;
export type InventoryItemRow = typeof inventoryItems.$inferSelect;
export type BattleSessionRow = typeof battleSessions.$inferSelect;
export type QuestProgressRow = typeof questProgress.$inferSelect;
export type OwnedOutfitRow = typeof ownedOutfits.$inferSelect;
export type OwnedMountRow = typeof ownedMounts.$inferSelect;
export type OwnedPetRow = typeof ownedPets.$inferSelect;
export type TransactionRow = typeof transactions.$inferSelect;
