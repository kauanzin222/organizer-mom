export const COLOR_TOKENS = [
  'blue',
  'amber',
  'emerald',
  'rose',
  'violet',
  'slate',
  'cyan',
  'orange',
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];
