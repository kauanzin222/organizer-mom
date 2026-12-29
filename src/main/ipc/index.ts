import { registerSystemIpc, type SystemIpcDeps } from '@main/ipc/system.ipc';

export type { SystemIpcDeps } from '@main/ipc/system.ipc';

export function registerAllIpcHandlers(deps: SystemIpcDeps): void {
  registerSystemIpc(deps);
}
