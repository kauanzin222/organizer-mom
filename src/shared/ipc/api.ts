import type { AppInfo, PingResponse } from '@shared/types';
import type { PingRequest } from '@shared/schemas';

export interface SystemIpcContract {
  getAppInfo: () => Promise<AppInfo>;
  ping: (input?: PingRequest) => Promise<PingResponse>;
}

export interface MinhasContasApi {
  system: SystemIpcContract;
}
