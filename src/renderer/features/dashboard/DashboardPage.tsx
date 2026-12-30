import { useEffect, useState } from 'react';
import type {
  AppInfo,
  ColorToken,
  DatabaseHealth,
  GroupIconToken,
  PingResponse,
  StorageInfo,
} from '@shared/types';
import {
  Button,
  GroupIcon,
  StatusBadge,
  SummaryStrip,
  type SummaryStripItem,
} from '@renderer/components/ui';
import { api } from '@renderer/services/api';
import { COLOR_TOKEN_STYLES } from '@renderer/styles/color-tokens';

interface DefaultGroupPreview {
  id: string;
  name: string;
  description: string;
  colorToken: ColorToken;
  icon: GroupIconToken;
}

const DEFAULT_GROUPS: readonly DefaultGroupPreview[] = [
  {
    id: 'home',
    name: 'Casa',
    description: 'Contas residenciais, mercado, água, luz, internet e despesas da família.',
    colorToken: 'emerald',
    icon: 'home',
  },
  {
    id: 'truck',
    name: 'Caminhão',
    description: 'Abastecimentos, manutenção, pedágios, parcelas e despesas de viagem.',
    colorToken: 'blue',
    icon: 'truck',
  },
];

function formatErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return 'Não foi possível concluir a comunicação com o processo principal.';
}

function formatTimestamp(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);

  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(parsed);
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const;
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const unit = units[unitIndex] ?? 'B';
  if (unitIndex === 0) {
    return `${Math.round(value)} ${unit}`;
  }

  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }).format(value);

  return `${formatted} ${unit}`;
}

export function DashboardPage() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [appInfoLoading, setAppInfoLoading] = useState<boolean>(true);
  const [appInfoError, setAppInfoError] = useState<string | null>(null);

  const [pingResult, setPingResult] = useState<PingResponse | null>(null);
  const [pingLoading, setPingLoading] = useState<boolean>(false);
  const [pingError, setPingError] = useState<string | null>(null);

  const [dbHealth, setDbHealth] = useState<DatabaseHealth | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [dbLoading, setDbLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadAppInfo(): Promise<void> {
      try {
        const info = await api.system.getAppInfo();
        if (isMounted) {
          setAppInfo(info);
          setAppInfoError(null);
        }
      } catch (error: unknown) {
        if (isMounted) {
          setAppInfoError(formatErrorMessage(error));
        }
      } finally {
        if (isMounted) {
          setAppInfoLoading(false);
        }
      }
    }

    void loadAppInfo();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadDatabaseMetrics(): Promise<void> {
      try {
        const [health, storage] = await Promise.all([
          api.system.getDbHealth(),
          api.system.getStorageInfo(),
        ]);

        if (isMounted) {
          setDbHealth(health);
          setStorageInfo(storage);
          setDbError(null);
        }
      } catch (error: unknown) {
        if (isMounted) {
          setDbError(formatErrorMessage(error));
        }
      } finally {
        if (isMounted) {
          setDbLoading(false);
        }
      }
    }

    void loadDatabaseMetrics();

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleTestPing(): Promise<void> {
    setPingLoading(true);
    setPingError(null);

    try {
      const response = await api.system.ping({ message: 'renderer-check' });
      setPingResult(response);
    } catch (error: unknown) {
      setPingResult(null);
      setPingError(formatErrorMessage(error));
    } finally {
      setPingLoading(false);
    }
  }

  async function handleRefreshDatabaseMetrics(): Promise<void> {
    setDbLoading(true);
    setDbError(null);

    try {
      const [health, storage] = await Promise.all([
        api.system.getDbHealth(),
        api.system.getStorageInfo(),
      ]);
      setDbHealth(health);
      setStorageInfo(storage);
    } catch (error: unknown) {
      setDbError(formatErrorMessage(error));
    } finally {
      setDbLoading(false);
    }
  }

  const summaryItems: SummaryStripItem[] =
    dbHealth && storageInfo
      ? [
          {
            id: 'migrations',
            label: 'Migrations aplicadas',
            value: String(dbHealth.appliedMigrationsCount),
            meta: dbHealth.lastMigrationTag ?? 'Nenhuma aplicada',
          },
          {
            id: 'db-size',
            label: 'Tamanho do .db',
            value: formatBytes(storageInfo.dbSizeBytes),
            meta: `${storageInfo.totalRecords} ${
              storageInfo.totalRecords === 1 ? 'registro salvo' : 'registros salvos'
            }`,
          },
          {
            id: 'free-disk',
            label: 'Espaço livre',
            value:
              storageInfo.freeDiskBytes !== null
                ? formatBytes(storageInfo.freeDiskBytes)
                : 'Indisponível',
            meta:
              storageInfo.totalDiskBytes !== null
                ? `Total: ${formatBytes(storageInfo.totalDiskBytes)}`
                : 'Capacidade indisponível',
            valueTone: storageInfo.lowDiskSpace ? 'due_today' : 'default',
            metaTone: storageInfo.lowDiskSpace ? 'due_today' : 'default',
          },
          {
            id: 'backups',
            label: 'Backups automáticos',
            value: String(storageInfo.autoBackupCount),
            meta: 'Pré-migration preservados',
          },
        ]
      : [];

  return (
    <div className="min-h-screen bg-bg-canvas px-6 py-10 text-text-primary">
      <main className="mx-auto flex w-full max-w-content flex-col gap-8">
        <header className="rounded-lg border border-border-subtle bg-bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-status-paid-border bg-status-paid-bg px-3 py-1 text-sm font-medium text-status-paid-text">
                <span className="h-2 w-2 rounded-full bg-status-paid-solid" aria-hidden="true" />
                Aplicativo offline local
              </span>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-text-primary">
                Minhas Contas
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
                Organize offline as contas da casa e do caminhão com acompanhamento claro de
                vencimentos, parcelas, cartões e abastecimentos direto no seu computador.
              </p>
            </div>
          </div>
        </header>

        <section aria-labelledby="groups-preview-heading" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2
              id="groups-preview-heading"
              className="text-lg font-semibold tracking-tight text-text-primary"
            >
              Grupos padrão
            </h2>
            <span className="text-sm font-medium text-text-muted">Prévia visual</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DEFAULT_GROUPS.map((group) => {
              const tokenStyle = COLOR_TOKEN_STYLES[group.colorToken];

              return (
                <article
                  key={group.id}
                  className="rounded-lg border border-border-subtle bg-bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${tokenStyle.badge}`}
                    >
                      <GroupIcon icon={group.icon} size={18} className={tokenStyle.icon} />
                      {group.name}
                    </span>
                    <span className="text-sm text-text-muted">Ativo</span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-text-secondary">
                    {group.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="desktop-env-heading"
          className="rounded-lg border border-border-subtle bg-bg-surface p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2
                id="desktop-env-heading"
                className="text-lg font-semibold tracking-tight text-text-primary"
              >
                Ambiente Desktop (IPC)
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Diagnóstico da ponte segura entre interface e processo principal do Electron.
              </p>
            </div>

            <Button
              variant="primary"
              loading={pingLoading}
              onClick={() => {
                void handleTestPing();
              }}
            >
              {pingLoading ? 'Testando ponte IPC...' : 'Testar ponte IPC'}
            </Button>
          </div>

          <div className="mt-6">
            {appInfoLoading ? (
              <p className="rounded-md border border-border-subtle bg-bg-sidebar px-4 py-3 text-sm text-text-secondary">
                Carregando informações do ambiente desktop...
              </p>
            ) : appInfoError ? (
              <div
                role="alert"
                className="rounded-md border border-status-overdue-border bg-status-overdue-bg px-4 py-3 text-sm text-status-overdue-text"
              >
                Erro ao consultar informações do aplicativo: {appInfoError}
              </div>
            ) : appInfo ? (
              <div className="flex flex-col gap-4">
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-md border border-border-subtle bg-bg-sidebar p-3.5">
                    <dt className="text-sm font-medium text-text-secondary">Versão do app</dt>
                    <dd className="tabular-money mt-1 text-base font-semibold text-text-primary">
                      v{appInfo.version}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border-subtle bg-bg-sidebar p-3.5">
                    <dt className="text-sm font-medium text-text-secondary">Electron</dt>
                    <dd className="tabular-money mt-1 text-base font-semibold text-text-primary">
                      {appInfo.versions.electron}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border-subtle bg-bg-sidebar p-3.5">
                    <dt className="text-sm font-medium text-text-secondary">Node.js</dt>
                    <dd className="tabular-money mt-1 text-base font-semibold text-text-primary">
                      {appInfo.versions.node}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border-subtle bg-bg-sidebar p-3.5">
                    <dt className="text-sm font-medium text-text-secondary">Chrome</dt>
                    <dd className="tabular-money mt-1 text-base font-semibold text-text-primary">
                      {appInfo.versions.chrome}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-md border border-border-subtle bg-bg-sidebar p-3.5">
                  <p className="text-sm font-medium text-text-secondary">
                    Diretório local de dados (%APPDATA%)
                  </p>
                  <p className="mt-1 break-all font-mono text-sm text-text-primary">
                    {appInfo.userDataPath}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          {pingResult ? (
            <div
              role="status"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-status-paid-border bg-status-paid-bg px-4 py-3 text-sm text-status-paid-text"
            >
              <span className="inline-flex items-center gap-2 font-semibold">
                <span className="h-2 w-2 rounded-full bg-status-paid-solid" aria-hidden="true" />
                Status IPC: OK
              </span>
              <span className="tabular-money text-sm text-status-paid-text">
                Resposta do processo Main em {formatTimestamp(pingResult.timestamp)}
              </span>
            </div>
          ) : null}

          {pingError ? (
            <div
              role="alert"
              className="mt-4 rounded-md border border-status-overdue-border bg-status-overdue-bg px-4 py-3 text-sm text-status-overdue-text"
            >
              Falha no teste IPC: {pingError}
            </div>
          ) : null}
        </section>

        <section
          aria-labelledby="local-db-heading"
          className="rounded-lg border border-border-subtle bg-bg-surface p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2
                id="local-db-heading"
                className="text-lg font-semibold tracking-tight text-text-primary"
              >
                Banco Local e Armazenamento (SQLite + Drizzle)
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Saúde do banco local, migrations aplicadas, backups automáticos e espaço em disco.
              </p>
            </div>

            <Button
              variant="secondary"
              loading={dbLoading}
              onClick={() => {
                void handleRefreshDatabaseMetrics();
              }}
            >
              {dbLoading ? 'Atualizando métricas...' : 'Atualizar métricas'}
            </Button>
          </div>

          <div className="mt-6">
            {dbLoading && dbHealth === null && storageInfo === null ? (
              <p className="rounded-md border border-border-subtle bg-bg-sidebar px-4 py-3 text-sm text-text-secondary">
                Carregando métricas do banco local e do armazenamento...
              </p>
            ) : dbError ? (
              <div
                role="alert"
                className="rounded-md border border-status-overdue-border bg-status-overdue-bg px-4 py-3 text-sm text-status-overdue-text"
              >
                Erro ao consultar saúde do banco local: {dbError}
              </div>
            ) : dbHealth && storageInfo ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    status={dbHealth.status === 'ok' ? 'paid' : 'overdue'}
                    label={`SQLite ${dbHealth.sqliteVersion}`}
                  />

                  <span className="inline-flex items-center rounded-full border border-border-interactive bg-bg-sidebar px-3 py-1 text-sm font-medium text-text-secondary">
                    Modo {dbHealth.journalMode.toUpperCase()}
                  </span>

                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${
                      dbHealth.foreignKeysEnabled
                        ? 'border-status-paid-border bg-status-paid-bg text-status-paid-text'
                        : 'border-status-due-today-border bg-status-due-today-bg text-status-due-today-text'
                    }`}
                  >
                    foreign_keys {dbHealth.foreignKeysEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>

                {storageInfo.lowDiskSpace ? (
                  <div
                    role="alert"
                    className="rounded-md border border-status-due-today-border bg-status-due-today-bg px-4 py-3 text-sm text-status-due-today-text"
                  >
                    Atenção: espaço livre em disco abaixo do recomendado. Libere espaço no
                    computador para garantir o salvamento das contas e dos backups automáticos.
                  </div>
                ) : null}

                <SummaryStrip items={summaryItems} />

                <div className="rounded-md border border-border-subtle bg-bg-sidebar p-3.5">
                  <p className="text-sm font-medium text-text-secondary">
                    Caminho completo do banco local (.db)
                  </p>
                  <p className="mt-1 break-all font-mono text-sm text-text-primary">
                    {storageInfo.dbPath}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </main>
    </div>
  );
}
