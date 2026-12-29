# Arquitetura de Camadas e Diagrama de Classes — Organizer Mom (Minhas Contas)

Este documento define a arquitetura de camadas, as fronteiras de segurança do Electron, o modelo de classes (Domínio, Aplicação, Infraestrutura e Contrato IPC) e o mapa de paralelização por Git worktrees para o desenvolvimento a partir do Milestone 1.

---

## 1. Princípios Arquiteturais e Estrutura Canônica

A arquitetura adota uma separação pragmática em camadas com **dependência unidirecional** e isolamento estrito entre processos Electron:

1. **Segurança Electron por padrão:** `contextIsolation: true`, `nodeIntegration: false` e `sandbox: true`. O `Renderer` nunca importa módulos Node.js, `better-sqlite3`, Drizzle ORM ou filesystem.
2. **Validação na fronteira IPC:** todo payload enviado pelo `Renderer` atravessa o `Preload` (`contextBridge.exposeInMainWorld('api', ...)`) e é validado por schemas **Zod** no `Main` antes de atingir qualquer `Service`.
3. **Domínio puro e testável:** regras financeiras (`InstallmentCalculator`, `RecurrenceGenerator`, `InvoiceCycleCalculator`, `ExpenseAggregationPolicy`) vivem em `src/main/domain/` sem dependência de SQLite ou Electron, permitindo testes unitários rápidos e determinísticos.
4. **Atomicidade no SQLite local:** operações multi-tabela (parcelamentos, abastecimento com impacto em cartão/boleto, pagamento de fatura) executam dentro de transações síncronas do `better-sqlite3` orquestradas pela camada `Application`.
5. **Fatias verticais para paralelização:** cada domínio possui arquivos isolados em `shared/`, `main/` e `renderer/features/`, reduzindo ao mínimo os pontos de contenção em merge.

### Estrutura de Diretórios Canônica

```text
src/
├── shared/
│   ├── types/                  # DTOs e tipos de domínio (Group, Category, Bank, BillSeries, Bill,
│   │                           # CreditCard, CardInvoice, CardTransaction, FuelLog, DashboardSummary,
│   │                           # StorageInfo, BackupResult)
│   ├── schemas/                # Schemas Zod de entrada/saída por módulo
│   └── ipc/                    # IPC_CHANNELS e interface MinhasContasApi
├── main/
│   ├── domain/                 # Regras puras sem dependência de banco ou Electron
│   │   ├── installment-calculator.ts
│   │   ├── recurrence-generator.ts
│   │   ├── invoice-cycle-calculator.ts
│   │   └── expense-aggregation-policy.ts
│   ├── application/            # Services / UseCases que orquestram transações e políticas
│   │   ├── group.service.ts
│   │   ├── category.service.ts
│   │   ├── bank.service.ts
│   │   ├── bill.service.ts
│   │   ├── dashboard.service.ts
│   │   ├── credit-card.service.ts
│   │   ├── fuel-log.service.ts
│   │   ├── backup.service.ts
│   │   └── storage.service.ts
│   ├── infrastructure/
│   │   └── db/
│   │       ├── schema.ts       # Schema Drizzle alinhado às 9 tabelas do DER
│   │       ├── database-client.ts
│   │       ├── migration-runner.ts
│   │       └── repositories/   # GroupRepository, CategoryRepository, BankRepository,
│   │                           # BillRepository, CreditCardRepository, FuelLogRepository
│   └── ipc/                    # Handlers modulares + registro central
│       ├── index.ts
│       ├── groups.ipc.ts
│       ├── categories.ipc.ts
│       ├── banks.ipc.ts
│       ├── bills.ipc.ts
│       ├── dashboard.ipc.ts
│       ├── cards.ipc.ts
│       ├── fuel.ipc.ts
│       └── system.ipc.ts
├── preload/
│   └── index.ts                # Ponte contextBridge implementando MinhasContasApi
└── renderer/
    ├── services/
    │   └── api.ts              # Wrapper fino e tipado sobre window.api
    └── features/               # Fatias verticais de UI (React + Tailwind)
        ├── dashboard/
        ├── bills/
        ├── categories/
        ├── groups/
        ├── cards/
        ├── fuel/
        └── settings-backup/
```

---

## 2. Diagrama de Camadas e Fronteira Electron

O fluxo de chamadas segue rigorosamente a direção `Renderer -> Preload -> Main IPC -> Application -> Domain / Repositories -> SQLite`. O módulo `src/shared/` contém apenas contratos de tipos, constantes de canais IPC e schemas Zod, sendo importado pelos três processos sem carregar código de runtime do Electron ou do SQLite.

```mermaid
flowchart TB
    subgraph SHARED["src/shared (Contratos Compartilhados)"]
        SH_TYPES["types/ (Entidades e DTOs)"]
        SH_ZOD["schemas/ (Validação Zod)"]
        SH_IPC["ipc/ (IPC_CHANNELS e MinhasContasApi)"]
    end

    subgraph RENDERER["Processo Renderer (Sandbox: true / Node: false)"]
        R_FEAT["features/ (dashboard, bills, categories, groups, cards, fuel, settings-backup)"]
        R_API["services/api.ts (Wrapper sobre window.api)"]
        R_FEAT --> R_API
    end

    subgraph PRELOAD["Processo Preload (contextIsolation: true)"]
        P_BRIDGE["preload/index.ts (contextBridge.exposeInMainWorld)"]
    end

    subgraph MAIN["Processo Main (Node.js + Electron)"]
        subgraph M_IPC["Camada IPC (src/main/ipc)"]
            IPC_REG["ipc/index.ts (Registro de canais)"]
            IPC_MOD["Handlers Modulares (groups, categories, banks, bills, dashboard, cards, fuel, system)"]
            IPC_REG --> IPC_MOD
        end

        subgraph M_APP["Camada Application (src/main/application)"]
            APP_SVC["Services / UseCases (Orquestração e Transações SQLite)"]
        end

        subgraph M_DOM["Camada Domain (src/main/domain)"]
            DOM_RULES["Regras Puras (InstallmentCalculator, RecurrenceGenerator, InvoiceCycleCalculator, ExpenseAggregationPolicy)"]
        end

        subgraph M_INFRA["Camada Infrastructure (src/main/infrastructure/db)"]
            INF_CLIENT["DatabaseClient e MigrationRunner"]
            INF_REPO["Drizzle Repositories (por agregado)"]
            INF_FS["SQLite Local em %APPDATA% (better-sqlite3) e Backups .db"]
            INF_CLIENT --> INF_FS
            INF_REPO --> INF_CLIENT
        end

        IPC_MOD -->|"Payload validado"| APP_SVC
        APP_SVC --> DOM_RULES
        APP_SVC --> INF_REPO
        APP_SVC --> INF_CLIENT
    end

    R_API -->|"window.api.*"| P_BRIDGE
    P_BRIDGE -->|"ipcRenderer.invoke(channel, payload)"| IPC_MOD

    R_API -.->|"importa tipos"| SH_IPC
    P_BRIDGE -.->|"implementa"| SH_IPC
    IPC_MOD -.->|"valida com"| SH_ZOD
    IPC_MOD -.->|"usa canais"| SH_IPC
    APP_SVC -.->|"retorna DTOs"| SH_TYPES
```

### Regras de Dependência entre Camadas

| Camada | Pode importar de | Proibido importar de |
|---|---|---|
| `src/shared/` | Apenas `zod` e arquivos internos de `shared/` | `electron`, `better-sqlite3`, `drizzle-orm`, `react`, `main/`, `renderer/` |
| `src/renderer/` | `react`, libs de UI, `src/shared/types`, `src/shared/ipc` (apenas tipos) | `src/main/`, `src/preload/`, módulos Node (`fs`, `path`, etc.) |
| `src/preload/` | `electron` (`contextBridge`, `ipcRenderer`), `src/shared/ipc` | `src/main/`, `better-sqlite3`, `drizzle-orm` |
| `src/main/ipc/` | `electron` (`ipcMain`), `src/shared/`, `src/main/application/` | Acesso direto a `DatabaseClient` ou tabelas Drizzle |
| `src/main/application/` | `src/shared/`, `src/main/domain/`, `src/main/infrastructure/` | `src/renderer/`, `ipcMain` (exceto eventos de sistema encapsulados) |
| `src/main/domain/` | Apenas `src/shared/types/` e utilitários puros de data/dinheiro | `electron`, `drizzle-orm`, `better-sqlite3`, `fs` |
| `src/main/infrastructure/` | `better-sqlite3`, `drizzle-orm`, `fs`, `path`, `src/shared/types/` | `src/main/application/`, `src/main/ipc/`, `src/renderer/` |

---

## 3. Diagrama de Classes

Para manter a leitura clara no GitHub, o modelo de classes está dividido em duas visões complementares:
1. **Visão de Infraestrutura, Contrato IPC e Cadastros Base / Sistema**;
2. **Visão do Núcleo Financeiro e Transações Atômicas** (`BillService`, `CreditCardService`, `FuelLogService` e políticas de domínio).

### 3.1 Contrato IPC, Infraestrutura de Banco e Serviços de Suporte

```mermaid
classDiagram
    class MinhasContasApi {
        <<interface>>
        +groups GroupIpcContract
        +categories CategoryIpcContract
        +banks BankIpcContract
        +bills BillIpcContract
        +dashboard DashboardIpcContract
        +cards CreditCardIpcContract
        +fuel FuelLogIpcContract
        +system SystemIpcContract
    }

    class DatabaseClient {
        <<infra>>
        -sqlite BetterSqliteDatabase
        -db DrizzleDatabase
        -dbPath string
        +getDb() DrizzleDatabase
        +transaction(work: TransactionCallback~T~) T
        +backupTo(targetPath: string) Promise~void~
        +close() void
    }

    class MigrationRunner {
        <<infra>>
        -dbClient DatabaseClient
        -backupService BackupService
        +runPendingMigrations() Promise~MigrationReport~
        +hasPendingMigrations() boolean
    }

    class StorageService {
        <<service>>
        -appDataDir string
        +getDatabasePath() string
        +getBackupsDir() string
        +getStorageInfo() Promise~StorageInfo~
    }

    class BackupService {
        <<service>>
        -dbClient DatabaseClient
        -storageService StorageService
        +createPreMigrationBackup(versionTag: string) Promise~BackupResult~
        +exportManualBackup(destinationPath: string) Promise~BackupResult~
        +restoreBackup(sourcePath: string) Promise~BackupResult~
        +pruneOldAutoBackups(keepLast: number) Promise~number~
    }

    class GroupService {
        <<service>>
        -groupRepo GroupRepository
        +list() Promise~GroupList~
        +create(input: CreateGroupInput) Promise~Group~
        +update(id: number, input: UpdateGroupInput) Promise~Group~
        +archive(id: number) Promise~void~
    }

    class CategoryService {
        <<service>>
        -categoryRepo CategoryRepository
        +list(filters: CategoryFilter) Promise~CategoryList~
        +create(input: CreateCategoryInput) Promise~Category~
        +update(id: number, input: UpdateCategoryInput) Promise~Category~
        +archive(id: number) Promise~void~
    }

    class BankService {
        <<service>>
        -bankRepo BankRepository
        +list() Promise~BankList~
        +create(input: CreateBankInput) Promise~Bank~
        +update(id: number, input: UpdateBankInput) Promise~Bank~
        +archive(id: number) Promise~void~
    }

    class DashboardService {
        <<service>>
        -billRepo BillRepository
        -cardRepo CreditCardRepository
        -fuelRepo FuelLogRepository
        -aggregationPolicy ExpenseAggregationPolicy
        +getMonthlySummary(yearMonth: string, groupId: number) Promise~DashboardSummary~
        +getUpcomingAlerts(daysAhead: number) Promise~UpcomingItemList~
    }

    class GroupRepository {
        <<repository>>
        -dbClient DatabaseClient
        +findAll(includeArchived: boolean) GroupList
        +findById(id: number) Group
        +insert(data: NewGroupRow) Group
        +update(id: number, data: UpdateGroupRow) Group
    }

    class CategoryRepository {
        <<repository>>
        -dbClient DatabaseClient
        +findAll(filters: CategoryFilter) CategoryList
        +findById(id: number) Category
        +insert(data: NewCategoryRow) Category
        +update(id: number, data: UpdateCategoryRow) Category
    }

    class BankRepository {
        <<repository>>
        -dbClient DatabaseClient
        +findAll(includeArchived: boolean) BankList
        +findById(id: number) Bank
        +insert(data: NewBankRow) Bank
        +update(id: number, data: UpdateBankRow) Bank
    }

    class ExpenseAggregationPolicy {
        <<domain>>
        +calculateMonthlyTotals(bills: BillList, invoices: CardInvoiceList, transactions: CardTransactionList, directFuelLogs: FuelLogList) MonthlyTotals
        +groupByCategory(items: FinancialItemList) CategoryBreakdownList
        +groupByGroup(items: FinancialItemList) GroupBreakdownList
    }

    MigrationRunner --> DatabaseClient : executa SQL
    MigrationRunner --> BackupService : backup pre-migration
    BackupService --> DatabaseClient : hot backup
    BackupService --> StorageService : resolve caminhos
    GroupService --> GroupRepository
    CategoryService --> CategoryRepository
    BankService --> BankRepository
    DashboardService --> ExpenseAggregationPolicy : anti-contagem dupla
    GroupRepository --> DatabaseClient
    CategoryRepository --> DatabaseClient
    BankRepository --> DatabaseClient
```

### 3.2 Núcleo Financeiro: Contas, Cartões e Transação Atômica de Abastecimento

```mermaid
classDiagram
    class BillService {
        <<service>>
        -dbClient DatabaseClient
        -billRepo BillRepository
        -installmentCalc InstallmentCalculator
        -recurrenceGen RecurrenceGenerator
        +createSingleBill(input: CreateBillInput) Promise~Bill~
        +createInstallmentSeries(input: CreateInstallmentInput) Promise~BillSeriesWithBills~
        +createRecurringSeries(input: CreateRecurringInput) Promise~BillSeriesWithBills~
        +ensureMonthRecurrences(referenceMonth: string) Promise~number~
        +markAsPaid(id: number, paidAt: string, bankId: number) Promise~Bill~
        +updateBill(id: number, scope: SeriesEditScope, input: UpdateBillInput) Promise~BillList~
        +listByMonth(yearMonth: string, filters: BillFilter) Promise~BillList~
    }

    class CreditCardService {
        <<service>>
        -dbClient DatabaseClient
        -cardRepo CreditCardRepository
        -installmentCalc InstallmentCalculator
        -invoiceCalc InvoiceCycleCalculator
        +listCards() Promise~CreditCardList~
        +createCard(input: CreateCreditCardInput) Promise~CreditCard~
        +addTransaction(input: CreateCardTransactionInput) Promise~CardTransactionList~
        +getInvoiceDetail(cardId: number, referenceMonth: string) Promise~CardInvoiceDetail~
        +payInvoice(invoiceId: number, paidAt: string, paidBankId: number) Promise~CardInvoice~
    }

    class FuelLogService {
        <<service>>
        -dbClient DatabaseClient
        -fuelRepo FuelLogRepository
        -cardRepo CreditCardRepository
        -billRepo BillRepository
        -invoiceCalc InvoiceCycleCalculator
        +recordFuelLog(input: CreateFuelLogInput) Promise~FuelLogResult~
        +updateFuelLog(id: number, input: UpdateFuelLogInput) Promise~FuelLogResult~
        +deleteFuelLog(id: number) Promise~void~
        +listByMonth(referenceMonth: string, groupId: number) Promise~FuelLogList~
        +getConsumptionMetrics(period: DateRange) Promise~FuelMetrics~
    }

    class InstallmentCalculator {
        <<domain>>
        +splitAmountCents(totalCents: number, count: number) IntList
        +buildDueDates(firstDueDate: string, count: number) StringList
        +generateInstallments(input: InstallmentSpec) InstallmentDraftList
    }

    class RecurrenceGenerator {
        <<domain>>
        +clampDayOfMonth(year: number, month: number, targetDay: number) string
        +buildOccurrenceForMonth(series: BillSeries, referenceMonth: string) BillDraft
    }

    class InvoiceCycleCalculator {
        <<domain>>
        +resolveReferenceMonth(transactionDate: string, closingDay: number) string
        +resolveDueDate(referenceMonth: string, closingDay: number, dueDay: number) string
    }

    class BillRepository {
        <<repository>>
        -dbClient DatabaseClient
        +insertSeries(tx: DbTx, data: NewBillSeriesRow) BillSeries
        +insertBills(tx: DbTx, rows: NewBillRowList) BillList
        +insertIgnoreRecurring(tx: DbTx, rows: NewBillRowList) number
        +findByMonth(yearMonth: string, filters: BillFilter) BillList
        +findById(id: number) Bill
        +updateStatus(tx: DbTx, id: number, status: BillStatus, paidAt: string) Bill
        +deleteById(tx: DbTx, id: number) void
    }

    class CreditCardRepository {
        <<repository>>
        -dbClient DatabaseClient
        +findAll() CreditCardList
        +findById(id: number) CreditCard
        +findOrCreateInvoice(tx: DbTx, cardId: number, referenceMonth: string, closingDate: string, dueDate: string) CardInvoice
        +insertTransactions(tx: DbTx, rows: NewCardTransactionRowList) CardTransactionList
        +findInvoiceWithTransactions(cardId: number, referenceMonth: string) CardInvoiceDetail
        +markInvoicePaid(tx: DbTx, invoiceId: number, paidAt: string, paidBankId: number) CardInvoice
        +deleteTransaction(tx: DbTx, transactionId: number) void
    }

    class FuelLogRepository {
        <<repository>>
        -dbClient DatabaseClient
        +insert(tx: DbTx, row: NewFuelLogRow) FuelLog
        +findById(id: number) FuelLog
        +findByMonth(referenceMonth: string, groupId: number) FuelLogList
        +findDirectByMonth(referenceMonth: string, groupId: number) FuelLogList
        +deleteById(tx: DbTx, id: number) void
    }

    class DatabaseClient {
        <<infra>>
        +transaction(work: TransactionCallback~T~) T
    }

    BillService --> DatabaseClient : transacao atomica
    BillService --> BillRepository
    BillService --> InstallmentCalculator : parcelamento em centavos
    BillService --> RecurrenceGenerator : materializacao sob demanda

    CreditCardService --> DatabaseClient : transacao atomica
    CreditCardService --> CreditCardRepository
    CreditCardService --> InstallmentCalculator : parcelamento Nx em centavos
    CreditCardService --> InvoiceCycleCalculator : fecha ciclo de fatura

    FuelLogService --> DatabaseClient : transacao atomica
    FuelLogService --> FuelLogRepository : grava abastecimento
    FuelLogService --> CreditCardRepository : via cartao cria card_transaction
    FuelLogService --> BillRepository : via boleto cria bill vinculada
    FuelLogService --> InvoiceCycleCalculator : determina fatura alvo

    BillRepository --> DatabaseClient
    CreditCardRepository --> DatabaseClient
    FuelLogRepository --> DatabaseClient
```

> **Nota sobre tipagem no diagrama:** aliases como `BillList`, `CardTransactionList` e `IntList` representam arrays TypeScript (`Bill[]`, `CardTransaction[]`, `number[]`), usados para manter 100% de compatibilidade com o parser Mermaid `classDiagram` no GitHub.

### Decisões de Domínio e Invariantes

1. **Invariante Anti-Contagem Dupla (Abastecimento e Cartão de Crédito):**
   - `card_invoices` é gerenciada de forma independente de `bills` (sem boleto espelho em `bills`), e seu total é sempre calculado dinamicamente pela soma das `card_transactions` vinculadas — evitando qualquer dessincronização ou contagem dupla.
   - Ao chamar `FuelLogService.recordFuelLog(input)` dentro de uma única transação `dbClient.transaction(...)`:
     - **Se pago no cartão de crédito (`credit_card`):** o `InvoiceCycleCalculator` identifica o mês da fatura (`card_invoices`), `CreditCardRepository.findOrCreateInvoice` garante a fatura do ciclo, insere o lançamento em `card_transactions` e persiste `fuel_logs` referenciando `credit_card_id` e `card_transaction_id` (`bill_id = null`).
     - **Se pago via boleto (`boleto`):** `BillRepository.insertBills` cria o boleto em `bills` (`series_id = null`) e persiste `fuel_logs` referenciando `bill_id` (`credit_card_id = null`, `card_transaction_id = null`).
     - **Se pago à vista (`pix`, `debit`, `cash`):** grava **apenas** `fuel_logs` (`credit_card_id = null`, `card_transaction_id = null`, `bill_id = null`), sem poluir a lista de boletos a pagar.
   - Na tela dedicada de Abastecimentos, `FuelLogRepository.findByMonth` lista 100% dos registros de `fuel_logs`. Já nos totais mensais da Tela Inicial e nos Relatórios, `DashboardService` consulta `FuelLogRepository.findDirectByMonth` (`WHERE card_transaction_id IS NULL AND bill_id IS NULL`) e delega para `ExpenseAggregationPolicy`, somando `bills` + `card_transactions` (da `card_invoices` daquele mês) + `directFuelLogs`.
   - Ao excluir um abastecimento (`deleteFuelLog`), a transação remove primeiro `fuel_logs` e depois o registro espelho (`card_transactions` ou `bills`, respeitando `ON DELETE RESTRICT`), mantendo o histórico íntegro.
2. **Precisão Monetária em `InstallmentCalculator`:**
   - Todos os valores trafegam e são persistidos em **centavos inteiros** (`amount_cents: integer`), eliminando erros de ponto flutuante (`0.1 + 0.2`).
   - Na divisão `totalCents / count`, o resto (`totalCents % count`) é somado deterministicamente na primeira parcela (ex.: `R$ 100,00 / 3` -> `R$ 33,34`, `R$ 33,33`, `R$ 33,33`).
3. **Datas de Vencimento e Materialização Sob Demanda em `RecurrenceGenerator`:**
   - Recorrências usam `clampDayOfMonth` para ajustar vencimentos no dia 29, 30 ou 31 em meses mais curtos (ex.: dia 31 em fevereiro vence dia 28 ou 29 em ano bissexto) sem alterar o dia-base salvo em `bill_series`.
   - A geração de ocorrências recorrentes é **sob demanda e idempotente** (`ensureMonthRecurrences` com `INSERT OR IGNORE` protegido por `uq_bills_series_month`) sempre que a usuária abre um mês ou no startup para o mês atual, evitando linhas fantasmas em meses futuros nunca acessados.
4. **Edição de Séries (`SeriesEditScope`):**
   - `BillService.updateBill` aceita escopo explícito (`only_this`, `this_and_future`) para que ajustes em contas fixas/parceladas não reescrevam histórico já pago.

---

## 4. Fluxos de Operações Críticas

### 4.1 Registrar Abastecimento no Cartão de Crédito (Ponta a Ponta)

Ilustra a travessia completa pelas camadas de segurança do Electron e a transação atômica que garante consistência entre `fuel_logs`, `card_invoices` e `card_transactions`.

```mermaid
sequenceDiagram
    actor User as Usuario
    participant UI as Renderer FuelFeature
    participant Preload as Preload contextBridge
    participant IPC as Main fuel.ipc.ts
    participant Service as FuelLogService
    participant Calc as InvoiceCycleCalculator
    participant DB as DatabaseClient SQLite

    User->>UI: Preenche abastecimento (Cartao X, R$ 220,00, 38L)
    UI->>Preload: window.api.fuel.create(payload)
    Preload->>IPC: ipcRenderer.invoke("fuel:create", payload)
    IPC->>IPC: CreateFuelLogSchema.parse(payload)
    alt Payload invalido
        IPC-->>Preload: ValidationError padronizado
        Preload-->>UI: Rejeita Promise com erro de campo
    else Payload valido
        IPC->>Service: recordFuelLog(validInput)
        Service->>DB: transaction(tx)
        activate DB
        Service->>Calc: resolveReferenceMonth(date, card.closingDay)
        Calc-->>Service: referenceMonth e dueDate
        Service->>DB: CreditCardRepository.findOrCreateInvoice(tx)
        Service->>DB: CreditCardRepository.insertTransactions(tx)
        Service->>DB: FuelLogRepository.insert(tx, cardTransactionId)
        Note over Service,DB: Commit unico. Falha em qualquer etapa faz rollback completo.
        deactivate DB
        Service-->>IPC: FuelLogResult
        IPC-->>Preload: FuelLogResult
        Preload-->>UI: Atualiza lista de abastecimentos e resumo da fatura
    end
```

### 4.2 Startup do Aplicativo com Backup Automático e Migration

Garante proteção contra perda de dados em atualizações de versão (`.exe` NSIS) na máquina da usuária.

```mermaid
sequenceDiagram
    participant Boot as Main App Bootstrap
    participant Storage as StorageService
    participant DB as DatabaseClient
    participant Runner as MigrationRunner
    participant Backup as BackupService
    participant SQLite as SQLite em APPDATA

    Boot->>Storage: getDatabasePath() e getBackupsDir()
    Storage-->>Boot: Caminhos resolvidos em %APPDATA%
    Boot->>DB: initialize(dbPath)
    DB->>SQLite: Abre conexao (WAL mode + foreign_keys = ON)
    Boot->>Runner: runPendingMigrations()
    Runner->>Runner: hasPendingMigrations()
    alt Banco existente e ha migrations pendentes
        Runner->>Backup: createPreMigrationBackup(appVersion)
        Backup->>DB: backupTo(backupFilePath)
        DB->>SQLite: better-sqlite3 native hot backup
        Backup->>Backup: pruneOldAutoBackups(keepLast = 10)
        Backup-->>Runner: BackupResult ok
        Runner->>SQLite: Aplica migrations Drizzle em transacao
        Runner-->>Boot: MigrationReport sucesso
    else Banco ja atualizado
        Runner-->>Boot: Sem migrations pendentes
    end
    Boot->>Boot: Registra IPC handlers e cria BrowserWindow
```

---

## 5. Mapa de Fronteiras para Paralelização no Milestone 1 (Git Worktrees)

Para permitir que **2 a 3 subagentes trabalhem em paralelo em Git worktrees isoladas** a partir do Milestone 1 sem conflitos de merge, o fluxo de execução segue duas fases:

1. **Fase 0 (Foundation / PR 0 — sequencial e curto):** cria o esqueleto do projeto, `DatabaseClient`, `schema.ts` completo das tabelas do M1, contratos de `src/shared/ipc/channels.ts` e `api.ts`, e o registro vazio/modular de IPC.
2. **Fase 1 (Worktrees paralelas):** cada subagente atua apenas dentro dos arquivos exclusivos da sua fatia vertical.

### Divisão Recomendada de Worktrees no M1

| Worktree / Subagente | Escopo Funcional (M1) | Arquivos Exclusivos (Escrita Livre) | Dependências de Leitura |
|---|---|---|---|
| **Agente A** (`wt-catalogs`) | Cadastros base: `groups`, `categories`, `banks` (CRUD + arquivamento + UI de gestão) | `src/shared/schemas/group.schema.ts`, `category.schema.ts`, `bank.schema.ts`; `src/main/infrastructure/db/repositories/group.repository.ts`, `category.repository.ts`, `bank.repository.ts`; `src/main/application/group.service.ts`, `category.service.ts`, `bank.service.ts`; `src/main/ipc/groups.ipc.ts`, `categories.ipc.ts`, `banks.ipc.ts`; `src/renderer/features/groups/**`, `categories/**` | `src/shared/types/*`, `src/main/infrastructure/db/schema.ts`, `database-client.ts` |
| **Agente B** (`wt-bills`) | Contas avulsas, parceladas (`bill_series` + `bills`), recorrentes, filtros mensais e marcação de pagamento | `src/shared/schemas/bill.schema.ts`; `src/main/domain/installment-calculator.ts`, `recurrence-generator.ts`; `src/main/infrastructure/db/repositories/bill.repository.ts`; `src/main/application/bill.service.ts`; `src/main/ipc/bills.ipc.ts`; `src/renderer/features/bills/**` | `src/shared/types/*`, `schema.ts`, `database-client.ts` |
| **Agente C** (`wt-dashboard-system`) | Dashboard mensal, alertas de vencimento, `StorageService`, `BackupService` (manual + pré-migration) e tela de Configurações/Backup | `src/shared/schemas/dashboard.schema.ts`, `system.schema.ts`; `src/main/domain/expense-aggregation-policy.ts`; `src/main/application/dashboard.service.ts`, `backup.service.ts`, `storage.service.ts`; `src/main/infrastructure/db/migration-runner.ts`; `src/main/ipc/dashboard.ipc.ts`, `system.ipc.ts`; `src/renderer/features/dashboard/**`, `settings-backup/**` | `src/shared/types/*`, `schema.ts`, `database-client.ts` |

*(O mesmo padrão se repete no **Milestone 2** com `cards/` + `CreditCardService` e no **Milestone 3** com `fuel/` + `FuelLogService` e relatórios `Casa × Caminhão`, reutilizando os contratos estabilizados no M1.)*

### Arquivos Compartilhados e Protocolo de Integração

Os arquivos abaixo são **pontos de integração compartilhados** e não devem ser alterados livremente dentro de worktrees paralelas:

| Arquivo Compartilhado | Risco de Conflito | Estratégia de Mitigação |
|---|---|---|
| `src/main/infrastructure/db/schema.ts` | Alto (tabelas e FKs compartilhadas) | Congelar o schema das tabelas do M1 no PR 0 (Foundation). Alterações posteriores passam por PR curto antes de rebasear as worktrees. |
| `src/shared/types/index.ts` | Médio (exports centrais) | Separar tipos por arquivo de domínio (`bill.types.ts`, `group.types.ts`, etc.) e pré-declarar os barrels no PR 0. |
| `src/shared/ipc/channels.ts` e `api.ts` | Alto (contrato global `MinhasContasApi`) | Definir todos os canais e assinaturas planejadas do M1 no PR 0; agentes só implementam os módulos correspondentes. |
| `src/preload/index.ts` | Médio (exposição `contextBridge`) | Estruturar por sub-objetos delegados (`groups`, `categories`, `banks`, `bills`, `dashboard`, `system`) criados já no PR 0. |
| `src/main/ipc/index.ts` | Médio (registro de handlers no bootstrap) | Cada domínio exporta sua função `registerXxxIpc(deps)`. O `index.ts` é atualizado apenas no PR de integração final ou pré-registrado no PR 0. |
| `src/renderer/App.tsx` e navegação/rotas | Médio (menu lateral e rotas) | Pré-registrar as rotas das telas do M1 com placeholders no PR 0; cada worktree substitui apenas o componente dentro da sua pasta `features/<modulo>/`. |

### Contrato de Dependência entre Dashboard (Agente C) e Bills (Agente B)

Para impedir bloqueio do **Agente C** enquanto o **Agente B** constrói o `BillRepository`:
- A interface `IBillReadRepository` (ou métodos mínimos de leitura por mês) é declarada em `src/main/application/ports/` no PR 0, ou o `DashboardService` realiza consultas de leitura diretamente via Drizzle sobre `bills` definidas no `schema.ts` congelado do PR 0, delegando todas as regras de soma/agrupamento para `ExpenseAggregationPolicy`.
- Dessa forma, os três agentes podem implementar e testar suas fatias de ponta a ponta (incluindo testes unitários com SQLite `:memory:`) sem aguardar o merge uns dos outros.

---

## 6. Decisões Arquiteturais Consolidadas

As decisões abaixo foram revisadas e travadas em conjunto antes do PR 0 do Milestone 1 (ajustes futuros entram como novas tasks dedicadas):

1. **Competência de despesas do cartão (`ExpenseAggregationPolicy`):** tanto a Tela Inicial quanto os Relatórios `Casa × Caminhão` contabilizam gastos de cartão pelo mês da **fatura** (`card_invoices.reference_month`), rateando por grupo via `card_transactions.category_id → categories.group_id` quando o filtro `Casa` ou `Caminhão` está ativo. Não existe boleto espelho em `bills`.
2. **Resto da divisão em parcelamentos (`InstallmentCalculator`):** os centavos residuais são somados deterministicamente na **primeira parcela**.
3. **Geração de contas recorrentes (`RecurrenceGenerator`):** materialização **sob demanda e idempotente** ao abrir um mês (`ensureMonthRecurrences` com `INSERT OR IGNORE` em `uq_bills_series_month`).
4. **Arquivamento de cadastros base (`groups`, `categories`, `banks`):** **soft delete via `archived_at`** para preservar integridade referencial e histórico sem exclusões em cascata.
5. **Tokens visuais (`color_token`, `icon`):** o banco persiste apenas chaves semânticas de paleta fechada; o mapeamento para classes estáticas do Tailwind e ícones SVG vive exclusivamente no `Renderer`.
6. **Total de faturas e `paid_bank_id`:** o total de `card_invoices` é calculado dinamicamente pela soma de `card_transactions` (sem coluna cacheada), e `paid_bank_id` opcional registra por qual banco a fatura foi quitada.
