import type { Character } from '@xianxia/shared';
import type { ReactElement } from 'react';
import { SECT_LABELS } from '@xianxia/shared';

interface HudProps {
  character: Character;
  email: string;
  onLogout: () => void;
}

export function Hud({ character, email, onLogout }: HudProps): ReactElement {
  const hpPct = Math.max(0, Math.min(100, (character.hp / character.finalHpMax) * 100));
  const mpPct = Math.max(0, Math.min(100, (character.mp / character.finalMpMax) * 100));

  return (
    <header className="xx-hud">
      <div className="xx-hud__avatar" aria-hidden />
      <div>
        <div className="xx-hud__name">{character.name}</div>
        <div className="xx-hud__sub">
          {SECT_LABELS[character.sect]} · 等级 {character.level}
        </div>
      </div>

      <div className="xx-hud__bars">
        <div className="xx-bar">
          <div className="xx-bar__fill xx-bar__fill--hp" style={{ width: `${hpPct}%` }} />
          <div className="xx-bar__label">
            气血 {character.hp}/{character.finalHpMax}
          </div>
        </div>
        <div className="xx-bar">
          <div className="xx-bar__fill xx-bar__fill--mp" style={{ width: `${mpPct}%` }} />
          <div className="xx-bar__label">
            灵力 {character.mp}/{character.finalMpMax}
          </div>
        </div>
      </div>

      <div className="xx-currencies">
        <span className="xx-currency">金 {character.gold}</span>
        <span className="xx-currency">玉 {character.gem}</span>
        <span className="xx-hud__sub" title={email} style={{ marginLeft: 8 }}>
          {email}
        </span>
        <button type="button" className="xx-btn xx-btn--ghost" onClick={onLogout}>
          归 隐
        </button>
      </div>
    </header>
  );
}
