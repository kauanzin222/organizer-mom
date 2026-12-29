import { ipcMain } from 'electron';
import { IPC_CHANNELS } from '@shared/ipc';
import { pingRequestSchema } from '@shared/schemas';
import type { SystemService } from '@main/application/system.service';

export function registerSystemIpc(systemService: SystemService): void {
  ipcMain.handle(IPC_CHANNELS.SYSTEM_GET_APP_INFO, () => systemService.getAppInfo());

  ipcMain.handle(IPC_CHANNELS.SYSTEM_PING, (_event, rawPayload: unknown) => {
    pingRequestSchema.parse(rawPayload ?? {});
    return systemService.ping();
  });
}
