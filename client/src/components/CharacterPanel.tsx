import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import type {
  Character,
  CollectionKind,
  MountConfig,
  MountOwnedEntry,
  OutfitConfig,
  OutfitOwnedEntry,
  PetConfig,
  PetOwnedEntry,
} from '@xianxia/shared';
import { SECT_LABELS } from '@xianxia/shared';
import { ApiError } from '../api/client';
import { useCharacterStore } from '../stores/characterStore';
import { useCollectionStore } from '../stores/collectionStore';
import { useToastStore } from '../stores/toastStore';

interface CharacterPanelProps {
  open: boolean;
  onClose: () => void;
}

const RARITY_LABEL = {
  common: '凡品',
  fine: '良品',
  rare: '精品',
  epic: '极品',
  legend: '仙品',
} as const;

type Tab = 'stats' | 'outfit' | 'mount' | 'pet';

export function CharacterPanel({ open, onClose }: CharacterPanelProps): ReactElement | null {
  const character = useCharacterStore((s) => s.character);
  const collection = useCollectionStore((s) => s.collection);
  const status = useCollectionStore((s) => s.status);
  const refresh = useCollectionStore((s) => s.refresh);
  const equip = useCollectionStore((s) => s.equip);
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<Tab>('stats');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (status === 'idle' || status === 'error') void refresh();
  }, [open, status, refresh]);

  if (!open || !character) return null;

  async function handleEquip(kind: CollectionKind, configId: string): Promise<void> {
    if (busyId) return;
    setBusyId(`${kind}:${configId}`);
    try {
      await equip(kind, configId);
      pushToast('已切换装备');
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : '装备失败', 'warn');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="xx-modal-mask" onClick={onClose}>
      <div className="xx-modal xx-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
        <header className="xx-modal__header">
          <h3 className="xx-title" style={{ fontSize: 18, margin: 0 }}>
            道 友 录
          </h3>
          <button type="button" className="xx-btn xx-btn--ghost" onClick={onClose}>
            关 闭
          </button>
        </header>

        <div className="xx-tabs" role="tablist">
          {(['stats', 'outfit', 'mount', 'pet'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              className="xx-tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
            >
              {t === 'stats' && '属 性'}
              {t === 'outfit' && '时 装'}
              {t === 'mount' && '坐 骑'}
              {t === 'pet' && '宠 物'}
            </button>
          ))}
        </div>

        {tab === 'stats' && <StatsTab character={character} />}
        {tab === 'outfit' && (
          <CollectionList
            kind="outfit"
            entries={collection?.outfits ?? []}
            busyId={busyId}
            onEquip={handleEquip}
          />
        )}
        {tab === 'mount' && (
          <CollectionList
            kind="mount"
            entries={collection?.mounts ?? []}
            busyId={busyId}
            onEquip={handleEquip}
          />
        )}
        {tab === 'pet' && (
          <CollectionList
            kind="pet"
            entries={collection?.pets ?? []}
            busyId={busyId}
            onEquip={handleEquip}
          />
        )}
      </div>
    </div>
  );
}

function StatsTab({ character }: { character: Character }): ReactElement {
  return (
    <div className="xx-stats">
      <div className="xx-stats__top">
        <div>
          <div className="xx-hud__name">{character.name}</div>
          <div className="xx-hud__sub">
            {SECT_LABELS[character.sect]} · 等级 {character.level} · 经验 {character.exp}
          </div>
        </div>
        <div className="xx-hud__sub">
          金 {character.gold} · 玉 {character.gem}
        </div>
      </div>

      <ul className="xx-stat-list">
        <StatRow label="气血" base={character.hpMax} final={character.finalHpMax} cur={character.hp} />
        <StatRow label="灵力" base={character.mpMax} final={character.finalMpMax} cur={character.mp} />
        <StatRow label="攻击" base={character.attrAtk} final={character.finalAtk} />
        <StatRow label="防御" base={character.attrDef} final={character.finalDef} />
        <StatRow label="速度" base={character.attrSpd} final={character.finalSpd} />
        {character.petDamage > 0 && (
          <li className="xx-stat-list__row">
            <span>宠物附伤</span>
            <span>+{character.petDamage}</span>
          </li>
        )}
      </ul>
    </div>
  );
}

function StatRow({
  label,
  base,
  final,
  cur,
}: {
  label: string;
  base: number;
  final: number;
  cur?: number;
}): ReactElement {
  const bonus = final - base;
  return (
    <li className="xx-stat-list__row">
      <span>{label}</span>
      <span>
        {cur !== undefined ? `${cur} / ` : ''}
        {final}
        {bonus > 0 && <span className="xx-stat-bonus"> （+{bonus}）</span>}
      </span>
    </li>
  );
}

type AnyEntry = OutfitOwnedEntry | MountOwnedEntry | PetOwnedEntry;
type AnyConfig = OutfitConfig | MountConfig | PetConfig;

function CollectionList({
  kind,
  entries,
  busyId,
  onEquip,
}: {
  kind: CollectionKind;
  entries: AnyEntry[];
  busyId: string | null;
  onEquip: (kind: CollectionKind, configId: string) => void;
}): ReactElement {
  if (entries.length === 0) {
    return <p className="xx-subtitle">载入中…</p>;
  }
  return (
    <div className="xx-collect-grid">
      {entries.map((e) => (
        <CollectCard
          key={e.config.id}
          kind={kind}
          entry={e}
          busy={busyId === `${kind}:${e.config.id}`}
          onEquip={() => onEquip(kind, e.config.id)}
        />
      ))}
    </div>
  );
}

function CollectCard({
  kind,
  entry,
  busy,
  onEquip,
}: {
  kind: CollectionKind;
  entry: AnyEntry;
  busy: boolean;
  onEquip: () => void;
}): ReactElement {
  const cfg: AnyConfig = entry.config;
  const bonusLine = formatBonus(kind, cfg);
  const lockedClass = entry.owned ? '' : ' xx-collect-card--locked';
  return (
    <div className={`xx-collect-card xx-rarity-${cfg.rarity}${lockedClass}`}>
      <div className="xx-collect-card__icon" aria-hidden>
        {cfg.name.charAt(0)}
      </div>
      <div className="xx-collect-card__name">{cfg.name}</div>
      <div className="xx-collect-card__rarity">{RARITY_LABEL[cfg.rarity]}</div>
      <div className="xx-collect-card__desc">{cfg.description}</div>
      {bonusLine && <div className="xx-collect-card__bonus">{bonusLine}</div>}
      <div className="xx-collect-card__action">
        {!entry.owned && <span className="xx-hud__sub">未 拥 有</span>}
        {entry.owned && entry.equipped && (
          <span className="xx-collect-card__active">已 装 备</span>
        )}
        {entry.owned && !entry.equipped && (
          <button
            type="button"
            className="xx-btn"
            disabled={busy}
            onClick={onEquip}
            style={{ padding: '6px 14px', letterSpacing: '0.1em' }}
          >
            {busy ? '...' : '装 备'}
          </button>
        )}
      </div>
    </div>
  );
}

function formatBonus(kind: CollectionKind, cfg: AnyConfig): string {
  const parts: string[] = [];
  if (kind === 'outfit') {
    const o = cfg as OutfitConfig;
    if (o.atkBonus) parts.push(`攻+${o.atkBonus}`);
    if (o.defBonus) parts.push(`防+${o.defBonus}`);
    if (o.spdBonus) parts.push(`速+${o.spdBonus}`);
  } else if (kind === 'mount') {
    const m = cfg as MountConfig;
    if (m.spdBonus) parts.push(`速+${m.spdBonus}`);
  } else if (kind === 'pet') {
    const p = cfg as PetConfig;
    if (p.petDamage) parts.push(`战 每回合附伤 ${p.petDamage}`);
  }
  return parts.join(' · ');
}
