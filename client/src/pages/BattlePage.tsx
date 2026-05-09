import { useEffect, useMemo, useRef } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BATTLE_SKILL_MP_COST, BATTLE_SKILL_NAME } from '@xianxia/shared';
import type { BattleAction } from '@xianxia/shared';
import { useBattleStore } from '../stores/battleStore';
import { useCharacterStore } from '../stores/characterStore';
import { useQuestStore } from '../stores/questStore';

function pct(cur: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, (cur / max) * 100));
}

const STATUS_LABEL: Record<string, string> = {
  active: '激战中',
  won: '胜',
  lost: '败',
  fled: '撤',
};

export function BattlePage(): ReactElement {
  const navigate = useNavigate();
  const { sessionId } = useParams();
  const snapshot = useBattleStore((s) => s.snapshot);
  const status = useBattleStore((s) => s.status);
  const errorMessage = useBattleStore((s) => s.errorMessage);
  const hydrate = useBattleStore((s) => s.hydrate);
  const clear = useBattleStore((s) => s.clear);
  const act = useBattleStore((s) => s.act);
  const refreshCharacter = useCharacterStore((s) => s.refresh);
  const refreshQuests = useQuestStore((s) => s.refresh);

  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionId) return;
    if (snapshot?.sessionId !== sessionId) {
      void hydrate(sessionId);
    }
  }, [sessionId, snapshot?.sessionId, hydrate]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [snapshot?.state.log.length]);

  const ended = useMemo(() => {
    const s = snapshot?.state.status;
    return s === 'won' || s === 'lost' || s === 'fled';
  }, [snapshot?.state.status]);

  if (!snapshot) {
    return (
      <main className="xx-center-page">
        {status === 'error' ? (
          <section className="xx-card xx-form-card">
            <p className="xx-error">{errorMessage}</p>
            <button
              type="button"
              className="xx-btn xx-btn--ghost"
              onClick={() => navigate('/village', { replace: true })}
              style={{ width: '100%' }}
            >
              回村庄
            </button>
          </section>
        ) : (
          <p className="xx-subtitle">沙场聚气中…</p>
        )}
      </main>
    );
  }

  const { player, monster, log } = snapshot.state;
  const acting = status === 'loading';

  async function handleAction(action: BattleAction): Promise<void> {
    if (acting || ended) return;
    await act(action);
  }

  async function handleReturn(): Promise<void> {
    await Promise.all([refreshCharacter(), refreshQuests()]);
    clear();
    navigate('/village', { replace: true });
  }

  return (
    <main className="xx-battle">
      <header className="xx-battle__header">
        <h2 className="xx-title" style={{ fontSize: 18, margin: 0 }}>
          {monster.name}
        </h2>
        <span className="xx-hud__sub">
          回合 {snapshot.state.turn} · {STATUS_LABEL[snapshot.state.status] ?? '?'}
        </span>
      </header>

      <section className="xx-battle__stage">
        <div className="xx-battle__side xx-battle__side--monster">
          <div className="xx-battle__avatar xx-battle__avatar--monster" aria-hidden />
          <div className="xx-battle__name">{monster.name}</div>
          <div className="xx-bar" style={{ width: 220 }}>
            <div
              className="xx-bar__fill xx-bar__fill--hp"
              style={{ width: `${pct(monster.hp, monster.hpMax)}%` }}
            />
            <div className="xx-bar__label">气血 {monster.hp}/{monster.hpMax}</div>
          </div>
        </div>

        <div className="xx-battle__vs">VS</div>

        <div className="xx-battle__side xx-battle__side--player">
          <div className="xx-battle__avatar xx-battle__avatar--player" aria-hidden />
          <div className="xx-battle__name">道友</div>
          <div className="xx-bar" style={{ width: 220 }}>
            <div
              className="xx-bar__fill xx-bar__fill--hp"
              style={{ width: `${pct(player.hp, player.hpMax)}%` }}
            />
            <div className="xx-bar__label">气血 {player.hp}/{player.hpMax}</div>
          </div>
          <div className="xx-bar" style={{ width: 220, marginTop: 4 }}>
            <div
              className="xx-bar__fill xx-bar__fill--mp"
              style={{ width: `${pct(player.mp, player.mpMax)}%` }}
            />
            <div className="xx-bar__label">灵力 {player.mp}/{player.mpMax}</div>
          </div>
        </div>
      </section>

      <section className="xx-battle__log" ref={logRef}>
        {log.map((line, idx) => (
          <div key={idx} className="xx-battle__log-line">
            {line}
          </div>
        ))}
      </section>

      {errorMessage && !ended && <div className="xx-error">{errorMessage}</div>}

      <footer className="xx-battle__actions">
        {!ended ? (
          <>
            <button
              type="button"
              className="xx-btn"
              disabled={acting}
              onClick={() => handleAction('attack')}
            >
              普 攻
            </button>
            <button
              type="button"
              className="xx-btn"
              disabled={acting || player.mp < BATTLE_SKILL_MP_COST}
              onClick={() => handleAction('skill')}
              title={`消耗灵力 ${BATTLE_SKILL_MP_COST}`}
            >
              {BATTLE_SKILL_NAME}（−{BATTLE_SKILL_MP_COST}）
            </button>
            <button
              type="button"
              className="xx-btn xx-btn--ghost"
              disabled={acting}
              onClick={() => handleAction('flee')}
            >
              逃 跑
            </button>
          </>
        ) : (
          <div className="xx-battle__result">
            <div className="xx-battle__verdict">
              {snapshot.state.status === 'won' && '胜！'}
              {snapshot.state.status === 'lost' && '败！'}
              {snapshot.state.status === 'fled' && '已撤离战场。'}
            </div>
            {snapshot.reward && (
              <div className="xx-hud__sub">
                经验 +{snapshot.reward.exp} · 金币 +{snapshot.reward.gold}
              </div>
            )}
            {snapshot.state.status === 'lost' && (
              <div className="xx-hud__sub">气血已尽，自动归村调息。</div>
            )}
            <button type="button" className="xx-btn" onClick={handleReturn}>
              回 村 庄
            </button>
          </div>
        )}
      </footer>
    </main>
  );
}
