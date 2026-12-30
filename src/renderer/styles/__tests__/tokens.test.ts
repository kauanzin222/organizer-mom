// Este teste executa no Vitest (environment: 'node'), fora do bundle do Renderer.
// eslint-disable-next-line no-restricted-imports
import { readFileSync } from 'node:fs';
// eslint-disable-next-line no-restricted-imports
import { dirname, resolve } from 'node:path';
// eslint-disable-next-line no-restricted-imports
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { COLOR_TOKENS, GROUP_ICON_TOKENS } from '@shared/types';
import { COLOR_TOKEN_STYLES } from '@renderer/styles/color-tokens';
import { GROUP_ICON_DEFINITIONS } from '@renderer/styles/group-icons';
import { BILL_STATUSES, BILL_STATUS_STYLES } from '@renderer/styles/status-tokens';

const currentDir = dirname(fileURLToPath(import.meta.url));
const globalsCssPath = resolve(currentDir, '..', 'globals.css');

describe('tokens visuais', () => {
  it('mapeia todos os 8 COLOR_TOKENS com todos os campos de estilo preenchidos', () => {
    expect(COLOR_TOKENS).toHaveLength(8);

    const requiredFields = [
      'badge',
      'dot',
      'icon',
      'sidebarHover',
      'sidebarActiveBg',
      'sidebarActiveBar',
      'sidebarActiveText',
    ] as const;

    for (const token of COLOR_TOKENS) {
      const style = COLOR_TOKEN_STYLES[token];
      expect(style).toBeDefined();

      for (const field of requiredFields) {
        expect(style[field].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('mapeia todos os 8 GROUP_ICON_TOKENS com label, viewBox e ao menos uma forma SVG', () => {
    expect(GROUP_ICON_TOKENS).toHaveLength(8);

    for (const token of GROUP_ICON_TOKENS) {
      const definition = GROUP_ICON_DEFINITIONS[token];
      expect(definition).toBeDefined();
      expect(definition.label.trim().length).toBeGreaterThan(0);
      expect(definition.viewBox).toBe('0 0 24 24');

      const totalShapes =
        definition.paths.length +
        (definition.rects?.length ?? 0) +
        (definition.circles?.length ?? 0);

      expect(totalShapes).toBeGreaterThan(0);
    }
  });

  it('mapeia todos os 4 BILL_STATUSES com regras de destaque consistentes', () => {
    expect(BILL_STATUSES).toHaveLength(4);

    for (const status of BILL_STATUSES) {
      const style = BILL_STATUS_STYLES[status];
      expect(style).toBeDefined();
      expect(style.label.trim().length).toBeGreaterThan(0);
      expect(style.badge.trim().length).toBeGreaterThan(0);
      expect(style.amountText.trim().length).toBeGreaterThan(0);
    }

    expect(BILL_STATUS_STYLES.overdue.accentBorder.trim().length).toBeGreaterThan(0);
    expect(BILL_STATUS_STYLES.due_today.accentBorder.trim().length).toBeGreaterThan(0);
    expect(BILL_STATUS_STYLES.overdue.amountText).not.toBe(
      BILL_STATUS_STYLES.due_today.amountText,
    );

    expect(BILL_STATUS_STYLES.pending.accentBorder).toBe('');
    expect(BILL_STATUS_STYLES.paid.accentBorder).toBe('');
  });

  it('mantém os tokens críticos sincronizados do Paper em globals.css', () => {
    const css = readFileSync(globalsCssPath, 'utf-8');

    const requiredEntries = [
      '--color-action-primary: #3D4EAC;',
      '--color-bg-canvas: #F7F6F3;',
      '--color-bg-surface: #FFFFFF;',
      '--color-bg-sidebar: #F5F5F4;',
      '--color-status-paid-solid: #1B5E37;',
      '--color-status-due-today-text: #764505;',
      '--color-status-overdue-text: #8A1F16;',
      '--color-status-pending-bg: #F0EFEA;',
      'IBM Plex Sans',
    ];

    for (const entry of requiredEntries) {
      expect(css).toContain(entry);
    }

    expect(css).not.toContain('--spacing-1:');
  });
});
