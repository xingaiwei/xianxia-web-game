import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import type { NpcDialogue, NpcQuestOffer, QuestReward } from '@xianxia/shared';
import { ApiError } from '../api/client';
import { fetchDialogue } from '../api/quest';
import { useCharacterStore } from '../stores/characterStore';
import { useInventoryStore } from '../stores/inventoryStore';
import { useQuestStore } from '../stores/questStore';
import { useToastStore } from '../stores/toastStore';

interface DialogueModalProps {
  npcId: string | null;
  onClose: () => void;
}

export function DialogueModal({ npcId, onClose }: DialogueModalProps): ReactElement | null {
  const [dialogue, setDialogue] = useState<NpcDialogue | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const acceptQuest = useQuestStore((s) => s.accept);
  const submitQuestAction = useQuestStore((s) => s.submit);
  const refreshCharacter = useCharacterStore((s) => s.refresh);
  const refreshInventory = useInventoryStore((s) => s.refresh);
  const pushToast = useToastStore((s) => s.push);

  useEffect(() => {
    if (!npcId) return;
    let cancelled = false;
    setBusy(true);
    setError(null);
    setDialogue(null);
    fetchDialogue(npcId)
      .then((d) => {
        if (!cancelled) setDialogue(d);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : '对话加载失败');
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [npcId]);

  if (!npcId) return null;

  async function handleAccept(offer: NpcQuestOffer): Promise<void> {
    setBusy(true);
    try {
      await acceptQuest(offer.questId);
      pushToast(`接到任务：${offer.questName}`);
      const refreshed = await fetchDialogue(npcId!);
      setDialogue(refreshed);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : '接取失败';
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(offer: NpcQuestOffer): Promise<void> {
    setBusy(true);
    try {
      const result = await submitQuestAction(offer.questId);
      if (result.granted && result.reward) {
        const r: QuestReward = result.reward;
        const itemPart = r.items
          .map((i) => `${i.itemId}×${i.quantity}`)
          .join('、');
        const lines = [`经验 +${r.exp} · 金币 +${r.gold}`];
        if (itemPart) lines.push(`道具：${itemPart}`);
        pushToast(`任务完成！${lines.join('；')}`);
        await Promise.all([refreshCharacter(), refreshInventory()]);
      } else {
        pushToast('已经领过赏赐了。', 'warn');
      }
      const refreshed = await fetchDialogue(npcId!);
      setDialogue(refreshed);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : '提交失败';
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="xx-modal-mask" onClick={onClose}>
      <div className="xx-modal xx-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <header className="xx-modal__header">
          <h3 className="xx-title" style={{ fontSize: 18, margin: 0 }}>
            {dialogue?.npcName ?? '...'}
          </h3>
          <button type="button" className="xx-btn xx-btn--ghost" onClick={onClose}>
            告辞
          </button>
        </header>

        {busy && !dialogue && <p className="xx-subtitle">…</p>}
        {error && <div className="xx-error">{error}</div>}

        {dialogue && (
          <>
            <p className="xx-dialogue__greeting">{dialogue.greeting}</p>

            {dialogue.offers.length === 0 && (
              <p className="xx-hud__sub">（道友默然颔首，似无多言。）</p>
            )}

            {dialogue.offers.map((offer) => (
              <div key={offer.questId} className="xx-dialogue__offer">
                <div className="xx-dialogue__offer-name">{offer.questName}</div>
                <div className="xx-dialogue__offer-text">{offer.text}</div>
                {offer.kind === 'progress' && offer.progress?.stepKind === 'kill' && (
                  <div className="xx-dialogue__progress">
                    进度：{offer.progress.counter} / {offer.progress.goal}
                  </div>
                )}
                <div className="xx-dialogue__actions">
                  {offer.kind === 'accept' && (
                    <button
                      type="button"
                      className="xx-btn"
                      disabled={busy}
                      onClick={() => handleAccept(offer)}
                    >
                      接 取
                    </button>
                  )}
                  {offer.kind === 'submit' && (
                    <button
                      type="button"
                      className="xx-btn"
                      disabled={busy}
                      onClick={() => handleSubmit(offer)}
                    >
                      交 任 务
                    </button>
                  )}
                  {offer.kind === 'progress' && (
                    <span className="xx-hud__sub">（继续努力）</span>
                  )}
                  {offer.kind === 'rewarded' && (
                    <span className="xx-hud__sub">（已领赏）</span>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
