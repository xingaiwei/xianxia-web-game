import type { Sect } from '@xianxia/shared';

export interface BaseStats {
  hpMax: number;
  mpMax: number;
  attrAtk: number;
  attrDef: number;
  attrSpd: number;
}

const BASE: BaseStats = {
  hpMax: 100,
  mpMax: 50,
  attrAtk: 12,
  attrDef: 8,
  attrSpd: 10,
};

export function statsForSect(sect: Sect): BaseStats {
  switch (sect) {
    case 'qingyun':
      return { ...BASE, attrAtk: Math.round(BASE.attrAtk * 1.1) };
    case 'tianjian':
      return { ...BASE, attrSpd: Math.round(BASE.attrSpd * 1.1) };
    case 'wanhua':
      return { ...BASE, attrDef: Math.round(BASE.attrDef * 1.1), hpMax: Math.round(BASE.hpMax * 1.05) };
  }
}
