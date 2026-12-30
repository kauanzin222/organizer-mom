import type { GroupIconToken } from '@shared/types';

export interface GroupIconDefinition {
  label: string;
  viewBox: '0 0 24 24';
  paths: readonly string[];
  circles?: readonly { cx: number; cy: number; r: number; fill?: boolean }[];
  rects?: readonly { x: number; y: number; width: number; height: number; rx?: number }[];
}

export const GROUP_ICON_DEFINITIONS: Record<GroupIconToken, GroupIconDefinition> = {
  home: {
    label: 'Casa',
    viewBox: '0 0 24 24',
    paths: ['M3 10.5L12 3L21 10.5V20C21 20.6 20.6 21 20 21H15V14.5H9V21H4C3.4 21 3 20.6 3 20V10.5Z'],
  },
  truck: {
    label: 'Caminhão',
    viewBox: '0 0 24 24',
    paths: ['M2 6H15V16H2V6ZM15 10H19.5L22 13V16H15V10Z'],
    circles: [
      { cx: 6.5, cy: 18, r: 2 },
      { cx: 18.5, cy: 18, r: 2 },
    ],
  },
  car: {
    label: 'Carro',
    viewBox: '0 0 24 24',
    paths: ['M5 13L7 7H17L19 13M3 13H21V18H3V13Z'],
    circles: [
      { cx: 7, cy: 18, r: 1.8 },
      { cx: 17, cy: 18, r: 1.8 },
    ],
  },
  cart: {
    label: 'Mercado',
    viewBox: '0 0 24 24',
    paths: ['M3 4H5.5L7.8 14.5H18.5L20.5 7.5H6.5'],
    circles: [
      { cx: 9, cy: 19, r: 1.6, fill: true },
      { cx: 17.5, cy: 19, r: 1.6, fill: true },
    ],
  },
  heart: {
    label: 'Saúde',
    viewBox: '0 0 24 24',
    paths: [
      'M12 20.5C12 20.5 4 15.2 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.2 4.5 11.4 5.3 12 6.5C12.6 5.3 13.8 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 15.2 12 20.5 12 20.5Z',
    ],
  },
  wallet: {
    label: 'Finanças',
    viewBox: '0 0 24 24',
    rects: [{ x: 3, y: 6, width: 18, height: 13, rx: 2.5 }],
    paths: ['M16 12.5H21'],
  },
  wrench: {
    label: 'Oficina',
    viewBox: '0 0 24 24',
    paths: [
      'M14.7 6.3A4.5 4.5 0 0 0 8.5 12.5L4 17L7 20L11.5 15.5A4.5 4.5 0 0 0 17.7 9.3L15 12L12 9L14.7 6.3Z',
    ],
  },
  star: {
    label: 'Outros',
    viewBox: '0 0 24 24',
    paths: [
      'M12 3.5L14.6 8.8L20.4 9.6L16.2 13.7L17.2 19.5L12 16.7L6.8 19.5L7.8 13.7L3.6 9.6L9.4 8.8L12 3.5Z',
    ],
  },
};
