export const IPC_CHANNELS = {
  SYSTEM_GET_APP_INFO: 'system:get-app-info',
  SYSTEM_PING: 'system:ping',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];
