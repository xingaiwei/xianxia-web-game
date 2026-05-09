import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Hud } from '../components/Hud';
import { CharacterPanel } from '../components/CharacterPanel';
import { DialogueModal } from '../components/DialogueModal';
import { InventoryPanel } from '../components/InventoryPanel';
import { MapHotspot } from '../components/MapHotspot';
import { QuestPanel } from '../components/QuestPanel';
import { Toaster } from '../components/Toaster';
import { ApiError } from '../api/client';
import { useAuthStore } from '../stores/authStore';
import { useBattleStore } from '../stores/battleStore';
import { useCharacterStore } from '../stores/characterStore';
import { useCollectionStore } from '../stores/collectionStore';
import { useConfigStore } from '../stores/configStore';
import { useInventoryStore } from '../stores/inventoryStore';
import { useQuestStore } from '../stores/questStore';
import { useShopStore } from '../stores/shopStore';
import { useToastStore } from '../stores/toastStore';

export function VillagePage(): ReactElement {
  const navigate = useNavigate();
  const character = useCharacterStore((s) => s.character);
  const resetCharacter = useCharacterStore((s) => s.reset);
  const email = useAuthStore((s) => s.email) ?? '';
  const logout = useAuthStore((s) => s.logout);
  const resetInventory = useInventoryStore((s) => s.reset);
  const resetConfig = useConfigStore((s) => s.reset);
  const resetQuests = useQuestStore((s) => s.reset);
  const refreshQuests = useQuestStore((s) => s.refresh);
  const resetCollection = useCollectionStore((s) => s.reset);
  const resetShop = useShopStore((s) => s.reset);
  const pushToast = useToastStore((s) => s.push);
  const startBattle = useBattleStore((s) => s.start);
  const clearBattle = useBattleStore((s) => s.clear);

  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [questOpen, setQuestOpen] = useState(false);
  const [characterOpen, setCharacterOpen] = useState(false);
  const [dialogueNpc, setDialogueNpc] = useState<string | null>(null);
  const [enteringBattle, setEnteringBattle] = useState(false);

  // 战斗回村后任务进度可能变化（kill 事件已在后端推进），刷新一次。
  useEffect(() => {
    void refreshQuests();
  }, [refreshQuests]);

  if (!character) return <></>;

  function handleLogout(): void {
    logout();
    resetCharacter();
    resetInventory();
    resetConfig();
    resetQuests();
    resetCollection();
    resetShop();
    clearBattle();
    navigate('/login', { replace: true });
  }

  async function handleEnterBattle(): Promise<void> {
    if (enteringBattle) return;
    setEnteringBattle(true);
    try {
      const snapshot = await startBattle('wild_wolf');
      navigate(`/battle/${snapshot.sessionId}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : '入战失败';
      pushToast(msg, 'warn');
    } finally {
      setEnteringBattle(false);
    }
  }

  return (
    <div className="app-shell">
      <Hud character={character} email={email} onLogout={handleLogout} />

      <section className="xx-village">
        <div className="xx-village__bg" />

        <div className="xx-village__title">
          <h2 className="xx-title">青 云 山 · 新 手 村</h2>
          <p className="xx-village__hint">钟声悠远，山雾未散。点亮处可去。</p>
        </div>

        <MapHotspot
          label="村 口"
          hint="村外有野狼出没"
          pos={{ x: 18, y: 70 }}
          tone="crimson"
          onClick={() => void handleEnterBattle()}
        />
        <MapHotspot
          label="村 正"
          hint="任务发布人"
          pos={{ x: 42, y: 38 }}
          tone="gold"
          onClick={() => setDialogueNpc('village_chief')}
        />
        <MapHotspot
          label="商 人"
          hint="坊市商人"
          pos={{ x: 70, y: 55 }}
          tone="jade"
          onClick={() => navigate('/shop')}
        />
        <MapHotspot
          label="传 送 阵"
          hint="等级不足"
          pos={{ x: 86, y: 28 }}
          tone="mist"
          onClick={() => pushToast('传送阵符箓未启，等级不足。', 'warn')}
        />

        <div className="xx-side-panel">
          <button
            type="button"
            className="xx-btn xx-btn--ghost"
            onClick={() => setCharacterOpen(true)}
          >
            道友录
          </button>
          <button
            type="button"
            className="xx-btn xx-btn--ghost"
            onClick={() => setQuestOpen(true)}
          >
            任务录
          </button>
          <button
            type="button"
            className="xx-btn xx-btn--ghost"
            onClick={() => setInventoryOpen(true)}
          >
            乾坤袋
          </button>
        </div>
      </section>

      <InventoryPanel open={inventoryOpen} onClose={() => setInventoryOpen(false)} />
      <QuestPanel open={questOpen} onClose={() => setQuestOpen(false)} />
      <CharacterPanel open={characterOpen} onClose={() => setCharacterOpen(false)} />
      <DialogueModal npcId={dialogueNpc} onClose={() => setDialogueNpc(null)} />
      <Toaster />
    </div>
  );
}
