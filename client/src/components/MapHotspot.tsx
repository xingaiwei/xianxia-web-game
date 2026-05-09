import type { ReactElement } from 'react';

export interface HotspotPos {
  /** 0~100 percent of map area */
  x: number;
  y: number;
}

export interface MapHotspotProps {
  label: string;
  hint: string;
  pos: HotspotPos;
  tone?: 'jade' | 'gold' | 'crimson' | 'mist';
  onClick: () => void;
}

export function MapHotspot({
  label,
  hint,
  pos,
  tone = 'jade',
  onClick,
}: MapHotspotProps): ReactElement {
  return (
    <button
      type="button"
      className={`xx-hotspot xx-hotspot--${tone}`}
      style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
      onClick={onClick}
      title={hint}
    >
      <span className="xx-hotspot__pulse" aria-hidden />
      <span className="xx-hotspot__label">{label}</span>
    </button>
  );
}
