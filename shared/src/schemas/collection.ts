import { z } from 'zod';
import { OutfitConfigSchema } from './outfit.js';
import { MountConfigSchema } from './mount.js';
import { PetConfigSchema } from './pet.js';

export const COLLECTION_KINDS = ['outfit', 'mount', 'pet'] as const;
export type CollectionKind = (typeof COLLECTION_KINDS)[number];

export const OutfitOwnedEntrySchema = z.object({
  config: OutfitConfigSchema,
  owned: z.boolean(),
  equipped: z.boolean(),
});
export type OutfitOwnedEntry = z.infer<typeof OutfitOwnedEntrySchema>;

export const MountOwnedEntrySchema = z.object({
  config: MountConfigSchema,
  owned: z.boolean(),
  equipped: z.boolean(),
});
export type MountOwnedEntry = z.infer<typeof MountOwnedEntrySchema>;

export const PetOwnedEntrySchema = z.object({
  config: PetConfigSchema,
  owned: z.boolean(),
  equipped: z.boolean(),
});
export type PetOwnedEntry = z.infer<typeof PetOwnedEntrySchema>;

export const CollectionSchema = z.object({
  outfits: z.array(OutfitOwnedEntrySchema),
  mounts: z.array(MountOwnedEntrySchema),
  pets: z.array(PetOwnedEntrySchema),
});
export type Collection = z.infer<typeof CollectionSchema>;

export const EquipRequestSchema = z.object({
  kind: z.enum(COLLECTION_KINDS),
  /** null = 卸下；non-null = 装备指定 config id（必须已拥有） */
  configId: z.string().nullable(),
});
export type EquipRequest = z.infer<typeof EquipRequestSchema>;
