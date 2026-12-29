import type { MinhasContasApi } from '@shared/ipc';

export function getApi(): MinhasContasApi {
  if (typeof window === 'undefined' || !window.api) {
    throw new Error(
      'Ponte IPC (window.api) indisponível. Verifique se o script preload foi carregado no Electron.'
    );
  }

  return window.api;
}

export const api: MinhasContasApi = {
  system: {
    getAppInfo: () => getApi().system.getAppInfo(),
    ping: (input) => getApi().system.ping(input),
    getDbHealth: () => getApi().system.getDbHealth(),
    getStorageInfo: () => getApi().system.getStorageInfo(),
  },
};
