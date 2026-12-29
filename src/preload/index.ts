import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS, type MinhasContasApi } from '@shared/ipc';

const api: MinhasContasApi = {
  system: {
    getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_GET_APP_INFO),
    ping: (input) => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_PING, input ?? {}),
  },
};

if (!process.contextIsolated) {
  throw new Error('contextIsolation must be enabled to expose the preload API.');
}

contextBridge.exposeInMainWorld('api', api);
