import type { MinhasContasApi } from '@shared/ipc';

declare global {
  interface Window {
    api: MinhasContasApi;
  }
}

export {};
