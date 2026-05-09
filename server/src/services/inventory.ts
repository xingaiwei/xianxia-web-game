import { and, eq, asc } from 'drizzle-orm';
import type { Inventory, InventorySlot } from '@xianxia/shared';
import { INVENTORY_CAPACITY } from '@xianxia/shared';
import { db, schema } from '../db/client.js';
import { getItemsConfig } from '../config/registry.js';

export class InventoryFullError extends Error {
  constructor() {
    super('背包已满');
    this.name = 'InventoryFullError';
  }
}

/** Read inventory snapshot for a character. */
export function loadInventory(characterId: number): Inventory {
  const rows = db
    .select()
    .from(schema.inventoryItems)
    .where(eq(schema.inventoryItems.characterId, characterId))
    .orderBy(asc(schema.inventoryItems.slot))
    .all();

  const slots: InventorySlot[] = rows.map((r) => ({
    slot: r.slot,
    itemId: r.itemId,
    quantity: r.quantity,
  }));

  return { capacity: INVENTORY_CAPACITY, slots };
}

/**
 * Add `quantity` of `itemId` to a character's inventory.
 * Will stack into existing slots up to the item's stackMax,
 * then occupy empty slots. Throws InventoryFullError if no room.
 */
export function addItem(characterId: number, itemId: string, quantity: number): void {
  if (quantity <= 0) return;
  const items = getItemsConfig();
  const config = items.find((i) => i.id === itemId);
  if (!config) throw new Error(`unknown item: ${itemId}`);

  const now = Date.now();
  let remaining = quantity;

  const existing = db
    .select()
    .from(schema.inventoryItems)
    .where(
      and(
        eq(schema.inventoryItems.characterId, characterId),
        eq(schema.inventoryItems.itemId, itemId),
      ),
    )
    .all();

  for (const row of existing) {
    if (remaining <= 0) return;
    const room = config.stackMax - row.quantity;
    if (room <= 0) continue;
    const add = Math.min(room, remaining);
    db.update(schema.inventoryItems)
      .set({ quantity: row.quantity + add, updatedAt: now })
      .where(eq(schema.inventoryItems.id, row.id))
      .run();
    remaining -= add;
  }

  if (remaining <= 0) return;

  const usedSlotsRows = db
    .select({ slot: schema.inventoryItems.slot })
    .from(schema.inventoryItems)
    .where(eq(schema.inventoryItems.characterId, characterId))
    .all();
  const usedSlots = new Set(usedSlotsRows.map((r) => r.slot));

  for (let slot = 0; slot < INVENTORY_CAPACITY && remaining > 0; slot += 1) {
    if (usedSlots.has(slot)) continue;
    const add = Math.min(config.stackMax, remaining);
    db.insert(schema.inventoryItems)
      .values({
        characterId,
        slot,
        itemId,
        quantity: add,
        updatedAt: now,
      })
      .run();
    remaining -= add;
  }

  if (remaining > 0) {
    throw new InventoryFullError();
  }
}

/** Seed every starterQty>0 item from config into a fresh character's inventory. */
export function seedStarterItems(characterId: number): void {
  for (const item of getItemsConfig()) {
    if (item.starterQty > 0) {
      addItem(characterId, item.id, item.starterQty);
    }
  }
}
