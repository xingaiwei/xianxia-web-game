export const SECTS = ['qingyun', 'tianjian', 'wanhua'] as const;
export type Sect = (typeof SECTS)[number];

export const SECT_LABELS: Record<Sect, string> = {
  qingyun: '青云宗',
  tianjian: '天剑门',
  wanhua: '万花谷',
};

export const SECT_DESCRIPTIONS: Record<Sect, string> = {
  qingyun: '攻击见长，剑出如雷',
  tianjian: '身法迅捷，先发制人',
  wanhua: '防御稳固，疗愈众生',
};

export const GENDERS = ['male', 'female'] as const;
export type Gender = (typeof GENDERS)[number];

export const GENDER_LABELS: Record<Gender, string> = {
  male: '男',
  female: '女',
};

export const INVENTORY_CAPACITY = 30;
