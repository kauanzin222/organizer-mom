export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  userDataPath: string;
  versions: {
    electron: string;
    node: string;
    chrome: string;
  };
}

export interface PingResponse {
  ok: true;
  timestamp: string;
}
