import { useEffect, useState } from 'react';
import type {
  AppInfo,
  ColorToken,
  DatabaseHealth,
  PingResponse,
  StorageInfo,
} from '@shared/types';
import { api } from '@renderer/services/api';
import { COLOR_TOKEN_STYLES } from '@renderer/styles/color-tokens';

interface DefaultGroupPreview {
  id: string;
  name: string;
  description: string;
  colorToken: ColorToken;
}

const DEFAULT_GROUPS: readonly DefaultGroupPreview[] = [
  {
    id: 'home',
    name: 'Casa',
    description: 'Contas residenciais, mercado, água, luz, internet e despesas da família.',
    colorToken: 'emerald',
  },
  {
    id: 'truck',
    name: 'Caminhão',
    description: 'Abastecimentos, manutenção, pedágios, parcelas e despesas de viagem.',
    colorToken: 'blue',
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

  return (
    <div className="min-h-screen bg-slate-50 px-6 py-10 text-slate-900">
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Aplicativo offline local
              </span>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
                Minhas Contas
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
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
              className="text-lg font-semibold tracking-tight text-slate-900"
            >
              Grupos padrão
            </h2>
            <span className="text-xs font-medium text-slate-500">Prévia visual</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DEFAULT_GROUPS.map((group) => {
              const tokenStyle = COLOR_TOKEN_STYLES[group.colorToken];

              return (
                <article
                  key={group.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${tokenStyle.badge}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${tokenStyle.dot}`}
                        aria-hidden="true"
                      />
                      {group.name}
                    </span>
                    <span className="text-xs text-slate-400">Ativo</span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{group.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="desktop-env-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2
                id="desktop-env-heading"
                className="text-lg font-semibold tracking-tight text-slate-900"
              >
                Ambiente Desktop (IPC)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Diagnóstico da ponte segura entre interface e processo principal do Electron.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                void handleTestPing();
              }}
              disabled={pingLoading}
              className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pingLoading ? 'Testando ponte IPC...' : 'Testar ponte IPC'}
            </button>
          </div>

          <div className="mt-6">
            {appInfoLoading ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                Carregando informações do ambiente desktop...
              </p>
            ) : appInfoError ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                Erro ao consultar informações do aplicativo: {appInfoError}
              </div>
            ) : appInfo ? (
              <div className="flex flex-col gap-4">
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">Versão do app</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      v{appInfo.version}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">Electron</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {appInfo.versions.electron}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">Node.js</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {appInfo.versions.node}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">Chrome</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {appInfo.versions.chrome}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">
                    Diretório local de dados (%APPDATA%)
                  </p>
                  <p className="mt-1 break-all font-mono text-xs text-slate-800">
                    {appInfo.userDataPath}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          {pingResult ? (
            <div
              role="status"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Status IPC: OK
              </span>
              <span className="text-xs text-emerald-700">
                Resposta do processo Main em {formatTimestamp(pingResult.timestamp)}
              </span>
            </div>
          ) : null}

          {pingError ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              Falha no teste IPC: {pingError}
            </div>
          ) : null}
        </section>

        <section
          aria-labelledby="local-db-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2
                id="local-db-heading"
                className="text-lg font-semibold tracking-tight text-slate-900"
              >
                Banco Local e Armazenamento (SQLite + Drizzle)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Saúde do banco local, migrations aplicadas, backups automáticos e espaço em disco.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                void handleRefreshDatabaseMetrics();
              }}
              disabled={dbLoading}
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {dbLoading ? 'Atualizando métricas...' : 'Atualizar métricas'}
            </button>
          </div>

          <div className="mt-6">
            {dbLoading && dbHealth === null && storageInfo === null ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                Carregando métricas do banco local e do armazenamento...
              </p>
            ) : dbError ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                Erro ao consultar saúde do banco local: {dbError}
              </div>
            ) : dbHealth && storageInfo ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                      dbHealth.status === 'ok'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        dbHealth.status === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                      aria-hidden="true"
                    />
                    SQLite {dbHealth.sqliteVersion}
                  </span>

                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                    Modo {dbHealth.journalMode.toUpperCase()}
                  </span>

                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${
                      dbHealth.foreignKeysEnabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    foreign_keys {dbHealth.foreignKeysEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>

                {storageInfo.lowDiskSpace ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                  >
                    Atenção: espaço livre em disco abaixo do recomendado. Libere espaço no
                    computador para garantir o salvamento das contas e dos backups automáticos.
                  </div>
                ) : null}

                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">Migrations aplicadas</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {dbHealth.appliedMigrationsCount}
                    </dd>
                    <dd className="mt-1 truncate font-mono text-xs text-slate-500">
                      {dbHealth.lastMigrationTag ?? 'Nenhuma aplicada'}
                    </dd>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">Tamanho do arquivo .db</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {formatBytes(storageInfo.dbSizeBytes)}
                    </dd>
                    <dd className="mt-1 text-xs text-slate-500">
                      {storageInfo.totalRecords}{' '}
                      {storageInfo.totalRecords === 1 ? 'registro salvo' : 'registros salvos'}
                    </dd>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">Espaço livre em disco</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {storageInfo.freeDiskBytes !== null
                        ? formatBytes(storageInfo.freeDiskBytes)
                        : 'Indisponível'}
                    </dd>
                    <dd className="mt-1 text-xs text-slate-500">
                      {storageInfo.totalDiskBytes !== null
                        ? `Total: ${formatBytes(storageInfo.totalDiskBytes)}`
                        : 'Capacidade total indisponível'}
                    </dd>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">
                      Backups pré-migration
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-900">
                      {storageInfo.autoBackupCount}
                    </dd>
                    <dd className="mt-1 text-xs text-slate-500">Automáticos preservados</dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-500">
                    Caminho completo do banco local (.db)
                  </p>
                  <p className="mt-1 break-all font-mono text-xs text-slate-800">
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
