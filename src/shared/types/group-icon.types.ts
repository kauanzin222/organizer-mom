export const GROUP_ICON_TOKENS = [
  'home',
  'truck',
  'car',
  'cart',
  'heart',
  'wallet',
  'wrench',
  'star',
] as const;

export type GroupIconToken = (typeof GROUP_ICON_TOKENS)[number];
