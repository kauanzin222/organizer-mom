import { SystemService } from '@main/application/system.service';
import { registerSystemIpc } from '@main/ipc/system.ipc';

export function registerAllIpcHandlers(): void {
  const systemService = new SystemService();
  registerSystemIpc(systemService);
}
