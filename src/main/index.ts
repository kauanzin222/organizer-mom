import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, shell } from 'electron';
import type { MigrationReport } from '@shared/types';
import { BackupService } from '@main/application/backup.service';
import { StorageService } from '@main/application/storage.service';
import { SystemService } from '@main/application/system.service';
import { DatabaseClient, MigrationRunner } from '@main/infrastructure/db';
import { registerAllIpcHandlers } from '@main/ipc';

app.setName('Minhas Contas');

let dbClient: DatabaseClient | null = null;

function createMainWindow(): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'Minhas Contas',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  const devServerUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return mainWindow;
}

function resolveMigrationsFolder(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'drizzle');
  }

  const fromAppPath = join(app.getAppPath(), 'drizzle');
  if (existsSync(join(fromAppPath, 'meta', '_journal.json'))) {
    return fromAppPath;
  }

  return join(__dirname, '../../drizzle');
}

void app
  .whenReady()
  .then(async () => {
    const userDataDir = app.getPath('userData');
    const migrationsFolder = resolveMigrationsFolder();

    const systemService = new SystemService();
    const storageService = new StorageService(userDataDir);
    await storageService.ensureDirectories();

    const client = new DatabaseClient(storageService.getDatabasePath());
    client.initialize();
    dbClient = client;

    const backupService = new BackupService(client, storageService);
    const migrationRunner = new MigrationRunner(client, backupService, migrationsFolder);
    const migrationReport: MigrationReport = await migrationRunner.runPendingMigrations(
      app.getVersion(),
    );

    registerAllIpcHandlers({
      systemService,
      dbClient: client,
      storageService,
      getMigrationReport: () => migrationReport,
    });

    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  })
  .catch((error: unknown) => {
    console.error('Falha ao inicializar o aplicativo Minhas Contas:', error);
    app.quit();
  });

app.on('before-quit', () => {
  dbClient?.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
