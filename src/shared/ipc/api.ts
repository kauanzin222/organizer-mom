import type { AppInfo, DatabaseHealth, PingResponse, StorageInfo } from '@shared/types';
import type { PingRequest } from '@shared/schemas';

export interface SystemIpcContract {
  getAppInfo: () => Promise<AppInfo>;
  ping: (input?: PingRequest) => Promise<PingResponse>;
  getDbHealth: () => Promise<DatabaseHealth>;
  getStorageInfo: () => Promise<StorageInfo>;
}

export interface MinhasContasApi {
  system: SystemIpcContract;
}
