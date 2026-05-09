import { useEffect } from 'react';
import type { ReactElement } from 'react';
import type { QuestSnapshot } from '@xianxia/shared';
import { useQuestStore } from '../stores/questStore';

interface QuestPanelProps {
  open: boolean;
  onClose: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  available: '未接取',
  in_progress: '进行中',
  completed: '可交付',
  rewarded: '已完成',
};

const STATUS_TONE: Record<string, string> = {
  available: 'mist',
  in_progress: 'jade',
  completed: 'gold',
  rewarded: 'crimson',
};

export function QuestPanel({ open, onClose }: QuestPanelProps): ReactElement | null {
  const quests = useQuestStore((s) => s.quests);
  const status = useQuestStore((s) => s.status);
  const refresh = useQuestStore((s) => s.refresh);

  useEffect(() => {
    if (!open) return;
    if (status === 'idle' || status === 'error') void refresh();
  }, [open, status, refresh]);

  if (!open) return null;

  return (
    <div className="xx-modal-mask" onClick={onClose}>
      <div className="xx-modal xx-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <header className="xx-modal__header">
          <h3 className="xx-title" style={{ fontSize: 18, margin: 0 }}>
            任 务 录
          </h3>
          <button type="button" className="xx-btn xx-btn--ghost" onClick={onClose}>
            关 闭
          </button>
        </header>

        {status === 'loading' && <p className="xx-subtitle">载入中…</p>}
        {status === 'ready' && quests.length === 0 && (
          <p className="xx-hud__sub">暂无任务。</p>
        )}

        {quests.map((q) => (
          <QuestRow key={q.config.id} snapshot={q} />
        ))}
      </div>
    </div>
  );
}

function QuestRow({ snapshot }: { snapshot: QuestSnapshot }): ReactElement {
  const { config, progress } = snapshot;
  const tone = STATUS_TONE[progress.status] ?? 'mist';
  const currentStep = config.steps[progress.stepIndex];

  return (
    <div className="xx-quest-row">
      <div className="xx-quest-row__head">
        <span className="xx-quest-row__name">{config.name}</span>
        <span className={`xx-rarity-tag xx-quest-tag--${tone}`}>
          {STATUS_LABEL[progress.status] ?? progress.status}
        </span>
      </div>
      <div className="xx-quest-row__desc">{config.description}</div>

      {progress.status === 'in_progress' && currentStep && (
        <div className="xx-quest-row__progress">
          {currentStep.type === 'kill' && (
            <>击杀 {currentStep.monsterId}：{progress.counter} / {currentStep.count}</>
          )}
          {currentStep.type === 'talk' && <>前往与 {currentStep.npcId} 对话</>}
        </div>
      )}

      {progress.status === 'completed' && (
        <div className="xx-quest-row__progress">回村正处交付任务</div>
      )}

      <div className="xx-quest-row__reward">
        奖励：经验 +{config.rewards.exp} · 金币 +{config.rewards.gold}
        {config.rewards.items.length > 0 &&
          ` · 道具 ${config.rewards.items
            .map((i) => `${i.itemId}×${i.quantity}`)
            .join('、')}`}
      </div>
    </div>
  );
}
