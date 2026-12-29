import { app } from 'electron';
import type { AppInfo, PingResponse } from '@shared/types';

export class SystemService {
  getAppInfo(): AppInfo {
    return {
      name: 'Minhas Contas',
      version: app.getVersion(),
      platform: process.platform,
      userDataPath: app.getPath('userData'),
      versions: {
        electron: process.versions.electron,
        node: process.versions.node,
        chrome: process.versions.chrome,
      },
    };
  }

  ping(): PingResponse {
    return {
      ok: true,
      timestamp: new Date().toISOString(),
    };
  }
}
