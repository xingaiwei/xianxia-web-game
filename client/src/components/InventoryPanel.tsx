import { useEffect, useMemo } from 'react';
import type { ReactElement } from 'react';
import type { ItemConfig } from '@xianxia/shared';
import { INVENTORY_CAPACITY } from '@xianxia/shared';
import { useConfigStore } from '../stores/configStore';
import { useInventoryStore } from '../stores/inventoryStore';

interface InventoryPanelProps {
  open: boolean;
  onClose: () => void;
}

const RARITY_LABEL: Record<ItemConfig['rarity'], string> = {
  common: '凡品',
  fine: '良品',
  rare: '精品',
  epic: '极品',
  legend: '仙品',
};

const CATEGORY_LABEL: Record<ItemConfig['category'], string> = {
  consumable: '丹药',
  material: '材料',
  quest: '任务',
  equipment: '装备',
  misc: '杂物',
};

export function InventoryPanel({ open, onClose }: InventoryPanelProps): ReactElement | null {
  const inventory = useInventoryStore((s) => s.inventory);
  const refresh = useInventoryStore((s) => s.refresh);
  const inventoryStatus = useInventoryStore((s) => s.status);

  const items = useConfigStore((s) => s.items);
  const loadConfig = useConfigStore((s) => s.loadAll);
  const configStatus = useConfigStore((s) => s.status);

  useEffect(() => {
    if (!open) return;
    if (inventoryStatus === 'idle' || inventoryStatus === 'error') void refresh();
    if (configStatus === 'idle' || configStatus === 'error') void loadConfig();
  }, [open, inventoryStatus, configStatus, refresh, loadConfig]);

  const slots = useMemo(() => {
    const occupied = new Map<number, { itemId: string; quantity: number }>();
    for (const s of inventory?.slots ?? []) occupied.set(s.slot, s);
    return Array.from({ length: INVENTORY_CAPACITY }, (_, i) => ({
      slot: i,
      data: occupied.get(i),
    }));
  }, [inventory]);

  if (!open) return null;

  const isLoading = inventoryStatus === 'loading' || configStatus === 'loading';
  const usedCount = inventory?.slots.length ?? 0;

  return (
    <div className="xx-modal-mask" onClick={onClose}>
      <div className="xx-modal xx-card" onClick={(e) => e.stopPropagation()}>
        <header className="xx-modal__header">
          <h3 className="xx-title" style={{ fontSize: 18, margin: 0 }}>
            乾 坤 袋
          </h3>
          <span className="xx-hud__sub">
            {usedCount}/{INVENTORY_CAPACITY}
          </span>
          <button type="button" className="xx-btn xx-btn--ghost" onClick={onClose}>
            关 闭
          </button>
        </header>

        {isLoading && <p className="xx-subtitle">载入中…</p>}

        <div className="xx-inv-grid">
          {slots.map(({ slot, data }) => {
            const cfg = data ? items.get(data.itemId) : undefined;
            return (
              <div
                key={slot}
                className={`xx-inv-cell${data ? ' xx-inv-cell--filled' : ''}${
                  cfg ? ` xx-rarity-${cfg.rarity}` : ''
                }`}
                title={cfg ? `${cfg.name} · ${RARITY_LABEL[cfg.rarity]}\n${cfg.description}` : ''}
              >
                {data && (
                  <>
                    <span className="xx-inv-cell__icon">{cfg?.name.charAt(0) ?? '?'}</span>
                    <span className="xx-inv-cell__qty">{data.quantity}</span>
                    <span className="xx-inv-cell__name">{cfg?.name ?? data.itemId}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {inventory && inventory.slots.length > 0 && (
          <ul className="xx-inv-legend">
            {inventory.slots.map((s) => {
              const cfg = items.get(s.itemId);
              if (!cfg) return null;
              return (
                <li key={s.slot}>
                  <span className={`xx-rarity-tag xx-rarity-${cfg.rarity}`}>
                    {RARITY_LABEL[cfg.rarity]}
                  </span>
                  <span>{cfg.name}</span>
                  <span className="xx-hud__sub">×{s.quantity}</span>
                  <span className="xx-hud__sub">{CATEGORY_LABEL[cfg.category]}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
