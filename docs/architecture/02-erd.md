# Diagrama de Entidades e Relacionamentos (DER) — Organizer Mom (Minhas Contas)

Este documento define o modelo relacional canônico do aplicativo desktop **Organizer Mom (Minhas Contas)**, estruturado por marcos de entrega (`M1`, `M2`, `M3`), com foco em integridade financeira, simplicidade operacional offline e zero duplicidade nos totalizadores mensais.

---

## 1. Visão Geral do Modelo e Convenções SQLite + Drizzle

O banco de dados roda localmente em **SQLite** embutido via `better-sqlite3`, manipulado com **Drizzle ORM** exclusivamente no processo **Main** do Electron.

### 1.1. Configurações obrigatórias de conexão (PRAGMAs)

Toda abertura de conexão no bootstrap do aplicativo deve aplicar:

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 5000;
```

- `foreign_keys = ON`: obrigatório em toda sessão SQLite; sem ele, chaves estrangeiras e políticas `ON DELETE` são ignoradas.
- `journal_mode = WAL`: garante leituras concorrentes rápidas e reduz risco de corrupção em desligamento inesperado.

### 1.2. Convenções de armazenamento

| Dado | Tipo SQLite | Mapeamento Drizzle | Convenção / Exemplo |
| --- | --- | --- | --- |
| Chave primária (`id`) | `INTEGER` | `integer('id').primaryKey({ autoIncrement: true })` | Inteiro sequencial positivo |
| Valores monetários (`*_cents`) | `INTEGER` | `integer('amount_cents')` | Centavos inteiros (`R$ 150,90` → `15090`). Nunca usar `REAL`/`FLOAT` para dinheiro |
| Datas de calendário | `TEXT` | `text('due_date')` | ISO-8601 estrito `YYYY-MM-DD` (ordenável lexicograficamente) |
| Mês de referência | `TEXT` | `text('reference_month')` | `YYYY-MM` (ex.: `2026-12`), base de todos os filtros mensais |
| Timestamps (`created_at`, `updated_at`, `paid_at`) | `TEXT` | `text('created_at')` | ISO-8601 UTC (`YYYY-MM-DDTHH:MM:SS.sssZ`) |
| Booleanos (`is_default`, `is_active`, `is_generic_other`) | `INTEGER` | `integer('is_active', { mode: 'boolean' })` | `0` (`false`) ou `1` (`true`) |
| Tokens visuais (`color_token`, `icon`) | `TEXT` | `text('color_token')` | Chaves semânticas de paleta fechada (ex.: `'blue'`, `'amber'`, `'truck'`), mapeadas para classes estáticas do Tailwind na UI — nunca hex arbitrário nem CSS cru |
| Litros de combustível (`liters`) | `REAL` | `real('liters')` | Único campo decimal com ponto flutuante (não participa de somatórios financeiros) |
| Quilometragem (`odometer_km`) | `INTEGER` | `integer('odometer_km')` | Quilômetro inteiro do hodômetro |

### 1.3. Escopo de domínio e armazenamento local

- **Sem saldo bancário ou receitas no MVP:** a tabela `banks` atua apenas como etiqueta de referência visual (nome e cor do banco emissor do boleto ou cartão).
- **Localização do banco:** `%APPDATA%\organizer-mom\data\organizer-mom.db` (resolvido via `app.getPath('userData')`).
- **Backups automáticos pré-migration:** antes de executar qualquer migration pendente do Drizzle na inicialização, o processo Main deve copiar o arquivo `.db` (usando `better-sqlite3` `.backup()` para consistência em modo WAL) para `%APPDATA%\organizer-mom\backups\pre-migration-<version>-<timestamp>.db`, mantendo retenção configurável (ex.: últimos 10 backups).

### 1.4. Mapa das 9 tabelas por marco de entrega

| Marco | Tabelas | Responsabilidade |
| --- | --- | --- |
| **M1** | `groups`, `categories`, `banks`, `bill_series`, `bills` | Classificação (`Casa` / `Caminhão`), etiquetas de banco, boletos avulsos, financiamentos (`N/M`) e contas recorrentes |
| **M2** | `credit_cards`, `card_invoices`, `card_transactions` | Cartões de crédito, faturas mensais por competência e lançamentos (parcelados ou genérico `"Outros gastos da fatura"`) |
| **M3** | `fuel_logs` | Registro dedicado de abastecimentos com vínculo opcional 1:1 a boleto ou transação de cartão |

---

## 2. Diagrama de Entidades e Relacionamentos (Mermaid)

```mermaid
erDiagram
    GROUPS {
        int id PK
        text name UK "Casa, Caminhao"
        text slug UK "casa, caminhao"
        text color_token "paleta semantica"
        text icon "chave logica de icone"
        boolean is_default
        text archived_at "nullable"
        text created_at
        text updated_at
    }

    CATEGORIES {
        int id PK
        int group_id FK
        text name "UNIQUE com group_id"
        text icon "chave logica de icone"
        text color_token "paleta semantica"
        boolean is_default
        text archived_at "nullable"
        text created_at
        text updated_at
    }

    BANKS {
        int id PK
        text name UK
        text color_token "paleta semantica"
        text archived_at "nullable"
        text created_at
        text updated_at
    }

    BILL_SERIES {
        int id PK
        text title
        text kind "installment, recurring"
        int category_id FK
        int bank_id FK "nullable"
        int default_amount_cents
        int due_day "1 a 31"
        int total_installments "nullable"
        int start_installment "nullable"
        boolean is_active
        text notes "nullable"
        text created_at
        text updated_at
    }

    BILLS {
        int id PK
        int series_id FK "nullable"
        text title
        int category_id FK
        int bank_id FK "nullable"
        int amount_cents
        text due_date "YYYY-MM-DD"
        text reference_month "YYYY-MM"
        text status "pending, paid"
        text paid_at "nullable"
        int installment_number "nullable"
        int total_installments "nullable"
        text notes "nullable"
        text created_at
        text updated_at
    }

    CREDIT_CARDS {
        int id PK
        text name UK
        int bank_id FK "nullable"
        int closing_day "1 a 31"
        int due_day "1 a 31"
        int limit_cents "nullable"
        text color_token "paleta semantica"
        boolean is_active
        text created_at
        text updated_at
    }

    CARD_INVOICES {
        int id PK
        int credit_card_id FK
        text reference_month "YYYY-MM, UNIQUE com credit_card_id"
        text closing_date "YYYY-MM-DD"
        text due_date "YYYY-MM-DD"
        text status "open, closed, paid"
        text paid_at "nullable"
        int paid_bank_id FK "nullable"
        text created_at
        text updated_at
    }

    CARD_TRANSACTIONS {
        int id PK
        int invoice_id FK
        int category_id FK
        text description
        int amount_cents
        text transaction_date "YYYY-MM-DD"
        boolean is_generic_other
        text installment_group_id "nullable"
        int installment_number "nullable"
        int total_installments "nullable"
        text notes "nullable"
        text created_at
        text updated_at
    }

    FUEL_LOGS {
        int id PK
        int category_id FK
        text date "YYYY-MM-DD"
        text reference_month "YYYY-MM"
        int amount_cents
        text payment_method "credit_card, pix, debit, cash, boleto"
        int credit_card_id FK "nullable"
        int card_transaction_id FK,UK "nullable"
        int bill_id FK,UK "nullable"
        int bank_id FK "nullable"
        text station "nullable"
        real liters "nullable"
        int odometer_km "nullable"
        text notes "nullable"
        text created_at
        text updated_at
    }

    GROUPS ||--o{ CATEGORIES : "agrupa"
    CATEGORIES ||--o{ BILL_SERIES : "classifica"
    CATEGORIES ||--o{ BILLS : "classifica"
    CATEGORIES ||--o{ CARD_TRANSACTIONS : "classifica"
    CATEGORIES ||--o{ FUEL_LOGS : "classifica"
    BANKS |o--o{ BILL_SERIES : "etiqueta"
    BANKS |o--o{ BILLS : "etiqueta"
    BANKS |o--o{ CREDIT_CARDS : "emite"
    BANKS |o--o{ CARD_INVOICES : "paga fatura"
    BANKS |o--o{ FUEL_LOGS : "etiqueta"
    BILL_SERIES |o--o{ BILLS : "gera ocorrencias"
    CREDIT_CARDS ||--o{ CARD_INVOICES : "possui faturas"
    CREDIT_CARDS |o--o{ FUEL_LOGS : "paga abastecimento"
    CARD_INVOICES ||--o{ CARD_TRANSACTIONS : "agrupa lancamentos"
    CARD_TRANSACTIONS |o--o| FUEL_LOGS : "espelha 1 para 1"
    BILLS |o--o| FUEL_LOGS : "espelha 1 para 1"
```

---

## 3. Restrições (`CHECK`, `UNIQUE`), Índices e Políticas de `ON DELETE`

### 3.1. Restrições de integridade por tabela

| Tabela | `UNIQUE` / Índices Únicos | `CHECK` Constraints obrigatórias |
| --- | --- | --- |
| `groups` | `UNIQUE(name)`, `UNIQUE(slug)` | `is_default IN (0, 1)`; `color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')` |
| `categories` | `UNIQUE(group_id, name)` | `is_default IN (0, 1)`; `color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')` |
| `banks` | `UNIQUE(name)` | `length(trim(name)) > 0`; `color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')` |
| `bill_series` | — | `kind IN ('installment', 'recurring')`; `default_amount_cents >= 0`; `due_day BETWEEN 1 AND 31`; `is_active IN (0, 1)`; se `kind = 'installment'` então `total_installments >= 2` e `start_installment BETWEEN 1 AND total_installments`; se `kind = 'recurring'` então `total_installments IS NULL AND start_installment IS NULL` |
| `bills` | `UNIQUE(series_id, installment_number)` (parcial `WHERE series_id IS NOT NULL AND installment_number IS NOT NULL`); `UNIQUE(series_id, reference_month)` (parcial `WHERE series_id IS NOT NULL AND installment_number IS NULL`) | `amount_cents >= 0`; `status IN ('pending', 'paid')`; `(status = 'paid' AND paid_at IS NOT NULL) OR (status = 'pending' AND paid_at IS NULL)`; se `installment_number IS NOT NULL` então `total_installments IS NOT NULL AND installment_number BETWEEN 1 AND total_installments` |
| `credit_cards` | `UNIQUE(name)` | `closing_day BETWEEN 1 AND 31`; `due_day BETWEEN 1 AND 31`; `limit_cents IS NULL OR limit_cents >= 0`; `color_token IN ('blue', 'amber', 'emerald', 'rose', 'violet', 'slate', 'cyan', 'orange')`; `is_active IN (0, 1)` |
| `card_invoices` | `UNIQUE(credit_card_id, reference_month)` | `status IN ('open', 'closed', 'paid')`; `(status = 'paid' AND paid_at IS NOT NULL) OR (status IN ('open', 'closed') AND paid_at IS NULL AND paid_bank_id IS NULL)` |
| `card_transactions` | — *(múltiplos itens `is_generic_other = 1` permitidos na mesma fatura, ex.: um para `Casa` e outro para `Caminhão`)* | `amount_cents > 0`; `is_generic_other IN (0, 1)`; `(installment_number IS NULL AND total_installments IS NULL) OR (installment_number >= 1 AND total_installments >= 2 AND installment_number <= total_installments)` |
| `fuel_logs` | `UNIQUE(card_transaction_id)`, `UNIQUE(bill_id)` | `amount_cents > 0`; `payment_method IN ('credit_card', 'pix', 'debit', 'cash', 'boleto')`; `liters IS NULL OR liters > 0`; `odometer_km IS NULL OR odometer_km >= 0`; regra mútua de `payment_method` (detalhada na Seção 4.1) |

> **Nota sobre normalização de `fuel_logs`:** `fuel_logs` não duplica `group_id`. Assim como `bills` e `card_transactions`, o grupo de um abastecimento é sempre derivado de `fuel_logs.category_id → categories.group_id`, preservando a 3ª Forma Normal (3FN) e impedindo divergência entre grupo e categoria.
>
> **Nota sobre arquivamento (soft delete):** cadastros base (`groups`, `categories`, `banks`) usam `archived_at` (ISO UTC `nullable`) para ocultar itens antigos na interface sem perder histórico nem disparar exclusões em cascata. Entidades com ciclo de geração/faturamento (`bill_series`, `credit_cards`) usam `is_active`.

### 3.2. Políticas de `ON DELETE` (Chaves Estrangeiras)

Todas as FKs usam `ON UPDATE CASCADE`. A política de `ON DELETE` prioriza **preservação do histórico financeiro** e **exclusão explícita mediada por UseCase** (arquivando entidades mestre com `is_active = 0` em vez de `DELETE` destrutivo):

| Tabela Filha | Coluna FK | Tabela Pai | Política `ON DELETE` | Justificativa |
| --- | --- | --- | --- | --- |
| `categories` | `group_id` | `groups(id)` | `RESTRICT` | Impede apagar grupo com categorias existentes (`Casa` e `Caminhão` também protegidos por `is_default = 1`) |
| `bill_series` | `category_id` | `categories(id)` | `RESTRICT` | Exige recategorizar séries antes de remover categoria |
| `bill_series` | `bank_id` | `banks(id)` | `SET NULL` | Banco é apenas etiqueta de referência; remover banco não apaga séries |
| `bills` | `series_id` | `bill_series(id)` | `SET NULL` | Se um contrato for removido, boletos já pagos/gerados permanecem intactos como históricos avulsos |
| `bills` | `category_id` | `categories(id)` | `RESTRICT` | Preserva integridade de relatórios por categoria |
| `bills` | `bank_id` | `banks(id)` | `SET NULL` | Banco é etiqueta opcional |
| `credit_cards` | `bank_id` | `banks(id)` | `SET NULL` | Permite remover etiqueta de banco sem apagar o cartão |
| `card_invoices` | `credit_card_id` | `credit_cards(id)` | `RESTRICT` | Impede apagar cartão com histórico de faturas; desativar via `is_active = 0` |
| `card_invoices` | `paid_bank_id` | `banks(id)` | `SET NULL` | Banco pagador da fatura é etiqueta opcional (permite registrar pagamento do cartão de um banco via conta de outro banco) |
| `card_transactions` | `invoice_id` | `card_invoices(id)` | `CASCADE` | Uma transação não existe fora de uma fatura; faturas `paid` são bloqueadas para exclusão na aplicação |
| `card_transactions` | `category_id` | `categories(id)` | `RESTRICT` | Preserva integridade de relatórios por categoria |
| `fuel_logs` | `category_id` | `categories(id)` | `RESTRICT` | Protege histórico de abastecimentos por categoria e grupo derivado |
| `fuel_logs` | `credit_card_id` | `credit_cards(id)` | `RESTRICT` | `SET NULL` violaria a `CHECK` de `payment_method = 'credit_card'`; desativar cartão via `is_active = 0` |
| `fuel_logs` | `card_transaction_id` | `card_transactions(id)` | `RESTRICT` | Bloqueia exclusão silenciosa de transação vinculada a abastecimento; o `UseCase` remove ambos na ordem `fuel_logs` → `card_transactions` dentro de transação |
| `fuel_logs` | `bill_id` | `bills(id)` | `RESTRICT` | Bloqueia exclusão silenciosa de boleto vinculado a abastecimento; o `UseCase` remove ambos na ordem `fuel_logs` → `bills` dentro de transação |
| `fuel_logs` | `bank_id` | `banks(id)` | `SET NULL` | Banco é etiqueta opcional |

### 3.3. Índices recomendados

Além dos índices implícitos de `PK` e `UNIQUE`, os índices abaixo otimizam as consultas mais frequentes (Tela Inicial mensal, filtros por grupo/categoria, pendências vencidas e tela de Abastecimentos):

```sql
-- Navegação mensal e resumo de status em boletos (M1)
CREATE INDEX idx_bills_month_status ON bills(reference_month, status);
CREATE INDEX idx_bills_due_date ON bills(due_date);
CREATE INDEX idx_bills_category_month ON bills(category_id, reference_month);
CREATE INDEX idx_bills_series_id ON bills(series_id);

-- Geração de recorrências ativas (M1)
CREATE INDEX idx_bill_series_active_kind ON bill_series(is_active, kind);

-- Unicidade de parcelas (permite antecipar parcelas no mesmo mês) e ocorrências mensais de recorrências (M1)
CREATE UNIQUE INDEX uq_bills_series_installment
  ON bills(series_id, installment_number)
  WHERE series_id IS NOT NULL AND installment_number IS NOT NULL;

CREATE UNIQUE INDEX uq_bills_series_month
  ON bills(series_id, reference_month)
  WHERE series_id IS NOT NULL AND installment_number IS NULL;

-- Faturas e lançamentos de cartão (M2)
CREATE INDEX idx_card_invoices_month_status ON card_invoices(reference_month, status);
CREATE INDEX idx_card_transactions_invoice ON card_transactions(invoice_id);
CREATE INDEX idx_card_transactions_category ON card_transactions(category_id);
CREATE INDEX idx_card_transactions_installment_group
  ON card_transactions(installment_group_id)
  WHERE installment_group_id IS NOT NULL;

-- Abastecimentos e consulta anti-duplicidade da Tela Inicial (M3)
CREATE INDEX idx_fuel_logs_month_category ON fuel_logs(reference_month, category_id);
CREATE INDEX idx_fuel_logs_month_direct
  ON fuel_logs(reference_month, category_id)
  WHERE card_transaction_id IS NULL AND bill_id IS NULL;
CREATE INDEX idx_fuel_logs_date ON fuel_logs(date);
```

> **Destaque:** `idx_fuel_logs_month_direct` é um índice parcial específico para o somatório da Tela Inicial, lendo apenas abastecimentos pagos à vista (`pix`, `debit`, `cash`).

---

## 4. Regras Críticas de Modelagem

### 4.1. Prevenção de Contagem Dupla em Abastecimentos (`fuel_logs`)

Um abastecimento pode ser pago de cinco formas (`credit_card`, `pix`, `debit`, `cash`, `boleto`). O desafio arquitetural é permitir que a tela dedicada de **Abastecimentos** mostre 100% do histórico de combustível (inclusive litros e hodômetro) sem duplicar o valor financeiro nos totais do mês quando o pagamento também aparece na fatura do cartão ou na lista de boletos.

#### Matriz de preenchimento das chaves de vínculo

| `payment_method` | `credit_card_id` | `card_transaction_id` | `bill_id` | Onde entra no total geral mensal? |
| --- | --- | --- | --- | --- |
| `credit_card` | **Obrigatório** | **Obrigatório** (`UNIQUE`) | `NULL` | Apenas via `card_transactions` (fatura do cartão) |
| `boleto` | `NULL` | `NULL` | **Obrigatório** (`UNIQUE`) | Apenas via `bills` (lista de boletos) |
| `pix` | `NULL` | `NULL` | `NULL` | Diretamente via `fuel_logs` |
| `debit` | `NULL` | `NULL` | `NULL` | Diretamente via `fuel_logs` |
| `cash` | `NULL` | `NULL` | `NULL` | Diretamente via `fuel_logs` |

#### Constraint `CHECK` de integridade mútua no SQLite

```sql
CHECK (
  (
    payment_method = 'credit_card'
    AND credit_card_id IS NOT NULL
    AND card_transaction_id IS NOT NULL
    AND bill_id IS NULL
  )
  OR (
    payment_method = 'boleto'
    AND bill_id IS NOT NULL
    AND credit_card_id IS NULL
    AND card_transaction_id IS NULL
  )
  OR (
    payment_method IN ('pix', 'debit', 'cash')
    AND credit_card_id IS NULL
    AND card_transaction_id IS NULL
    AND bill_id IS NULL
  )
)
```

#### Comportamento transacional obrigatório nos `UseCases`

- **Criação (`credit_card`):** dentro de uma única transação SQLite (`db.transaction`), encontra ou cria a `card_invoices` da competência correspondente ao dia de fechamento do cartão, insere a transação em `card_transactions` e, em seguida, insere `fuel_logs` com `credit_card_id` e `card_transaction_id` preenchidos.
- **Criação (`boleto`):** dentro de uma transação SQLite, insere o boleto em `bills` (`series_id = NULL`, `status = 'pending'`) e, em seguida, insere `fuel_logs` com `bill_id` preenchido.
- **Edição de valor/data/categoria:** quando o abastecimento possui vínculo (`card_transaction_id` ou `bill_id`), a edição deve atualizar o registro espelho atomicamente (ou bloquear alteração de competência se a fatura/boleto já estiver `paid`, exigindo confirmação).
- **Exclusão:** em razão do `ON DELETE RESTRICT`, a exclusão remove primeiro `fuel_logs` e, na mesma transação, remove o registro espelho (`card_transactions` ou `bills`).

#### Pseudo-SQL dos Totalizadores da Tela Inicial vs. Tela de Abastecimentos

**1) Resumo mensal da Tela Inicial (sem contagem dupla, com filtro opcional de grupo):**

```sql
WITH
  monthly_bills AS (
    SELECT
      c.group_id,
      b.amount_cents,
      CASE WHEN b.status = 'paid' THEN b.amount_cents ELSE 0 END AS paid_cents,
      CASE WHEN b.status = 'pending' THEN b.amount_cents ELSE 0 END AS pending_cents
    FROM bills b
    INNER JOIN categories c ON c.id = b.category_id
    WHERE b.reference_month = :reference_month
      AND (:group_id IS NULL OR c.group_id = :group_id)
  ),
  monthly_cards AS (
    SELECT
      c.group_id,
      ct.amount_cents,
      CASE WHEN ci.status = 'paid' THEN ct.amount_cents ELSE 0 END AS paid_cents,
      CASE WHEN ci.status IN ('open', 'closed') THEN ct.amount_cents ELSE 0 END AS pending_cents
    FROM card_transactions ct
    INNER JOIN card_invoices ci ON ci.id = ct.invoice_id
    INNER JOIN categories c ON c.id = ct.category_id
    WHERE ci.reference_month = :reference_month
      AND (:group_id IS NULL OR c.group_id = :group_id)
  ),
  monthly_direct_fuel AS (
    SELECT
      c.group_id,
      fl.amount_cents,
      fl.amount_cents AS paid_cents,
      0 AS pending_cents
    FROM fuel_logs fl
    INNER JOIN categories c ON c.id = fl.category_id
    WHERE fl.reference_month = :reference_month
      AND fl.card_transaction_id IS NULL
      AND fl.bill_id IS NULL
      AND (:group_id IS NULL OR c.group_id = :group_id)
  ),
  combined AS (
    SELECT * FROM monthly_bills
    UNION ALL
    SELECT * FROM monthly_cards
    UNION ALL
    SELECT * FROM monthly_direct_fuel
  )
SELECT
  COALESCE(SUM(amount_cents), 0)  AS total_month_cents,
  COALESCE(SUM(paid_cents), 0)    AS total_paid_cents,
  COALESCE(SUM(pending_cents), 0) AS total_pending_cents
FROM combined;
```

> **Atenção à competência de abastecimento no cartão:** um abastecimento feito após o `closing_day` do cartão tem `fuel_logs.reference_month` no mês da data do abastecimento, mas sua `card_transactions` entra na `card_invoices` do mês seguinte. Como a Tela Inicial soma `card_transactions` pela `ci.reference_month` (fatura que vence naquele mês), o desembolso aparece exatamente no mês em que a usuária precisa pagar a fatura, sem duplicação.

**2) Tela dedicada de Abastecimentos (100% dos abastecimentos):**

```sql
SELECT
  fl.*,
  g.id AS group_id,
  g.name AS group_name,
  c.name AS category_name,
  cc.name AS credit_card_name
FROM fuel_logs fl
INNER JOIN categories c ON c.id = fl.category_id
INNER JOIN groups g ON g.id = c.group_id
LEFT JOIN credit_cards cc ON cc.id = fl.credit_card_id
WHERE fl.reference_month = :reference_month
  AND (:group_id IS NULL OR c.group_id = :group_id)
ORDER BY fl.date DESC, fl.id DESC;
```

---

### 4.2. Boletos Avulsos × Parcelados (`N/M`) × Recorrentes (`bill_series` → `bills`)

A separação entre **`bill_series`** (contrato/regra) e **`bills`** (ocorrência mensal concreta) resolve três necessidades reais de finanças familiares sem corromper histórico passado:

1. **Contas de valor variável (ex.: luz, água, gás):** cada mês em `bills` armazena seu próprio `amount_cents`, `title`, `category_id` e `bank_id`. Editar a conta de luz de dezembro de `R$ 180,00` para `R$ 235,50` altera apenas a linha daquele mês em `bills`, preservando intactos todos os meses anteriores.
2. **Financiamentos já em andamento (`N/M`):** quando a usuária cadastra um financiamento do caminhão na parcela 15 de 48:
   - Cria-se 1 registro em `bill_series` com `kind = 'installment'`, `start_installment = 15`, `total_installments = 48`, `due_day = 10`, `default_amount_cents = 285000`.
   - O `UseCase` materializa imediatamente em `bills` as 34 parcelas restantes (`15/48` até `48/48`), cada uma com seu `due_date`, `reference_month`, `installment_number` e `total_installments`, vinculadas via `series_id`.
   - Parcelas 1 a 14 não são geradas, evitando poluir meses anteriores ao início do uso do aplicativo.
3. **Recorrências contínuas (ex.: internet, aluguel, seguro):**
   - Cria-se 1 registro em `bill_series` com `kind = 'recurring'`, `is_active = 1`, `total_installments = NULL`, `start_installment = NULL`.
   - Ao abrir um mês (`YYYY-MM`) na Tela Inicial (materialização sob demanda / lazy generation), um serviço idempotente verifica todas as `bill_series` ativas (`kind = 'recurring' AND is_active = 1`) que ainda não possuem ocorrência em `bills` para aquele `reference_month` e gera a linha com `default_amount_cents` e `due_day` ajustado ao último dia válido do mês (ex.: `due_day = 31` em fevereiro → `2026-02-28`).
   - Encerrar uma conta recorrente apenas define `bill_series.is_active = 0`: meses futuros deixam de ser gerados e todo o histórico pago permanece preservado.

#### Comparativo dos três fluxos

| Modalidade | Registro em `bill_series` | Registros em `bills` | `installment_number` / `total_installments` | Garantia anti-duplicação |
| --- | --- | --- | --- | --- |
| **Boleto avulso (`1x`)** | Nenhum (`bills.series_id = NULL`) | 1 linha direta em `bills` | `NULL` / `NULL` | Controle pela ação do usuário |
| **Parcelado / Financiamento (`N/M`)** | 1 linha com `kind = 'installment'`, `start_installment`, `total_installments` | `M - N + 1` linhas geradas antecipadamente | `N..M` / `M` | `uq_bills_series_installment` (permite antecipar parcelas no mesmo mês) |
| **Recorrente contínuo** | 1 linha com `kind = 'recurring'`, `is_active = 1` | 1 linha por mês, gerada sob demanda ao acessar o mês | `NULL` / `NULL` | `uq_bills_series_month` (idempotente com `INSERT OR IGNORE`) |

#### Regra de edição em massa (escopo de alteração)

Ao editar uma parcela/recorrência vinculada a uma `bill_series`:
- **"Somente este mês"**: atualiza apenas a linha alvo em `bills`.
- **"Este mês e próximos (pendentes)"**: atualiza `bill_series` (`default_amount_cents`, `due_day`, `title`, `category_id`, `bank_id`) e aplica `UPDATE` somente em `bills WHERE series_id = :id AND reference_month >= :current_month AND status = 'pending'`. Meses passados ou já pagos nunca são alterados retroativamente.
