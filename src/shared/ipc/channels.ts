export const IPC_CHANNELS = {
  SYSTEM_GET_APP_INFO: 'system:get-app-info',
  SYSTEM_PING: 'system:ping',
  SYSTEM_GET_DB_HEALTH: 'system:get-db-health',
  SYSTEM_GET_STORAGE_INFO: 'system:get-storage-info',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];
