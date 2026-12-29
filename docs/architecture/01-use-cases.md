# 01 — Diagrama de Casos de Uso

## Objetivo

Este documento define o escopo funcional do aplicativo desktop offline **Organizer Mom (Minhas Contas)** por meio de seus atores, casos de uso, tabelas impactadas e regras críticas de negócio. O aplicativo é distribuído para Windows (`.exe` via Electron + React + TypeScript + Tailwind + Drizzle ORM + SQLite local em `%APPDATA%`), open-source sob licença MIT, com entrada 100% manual no MVP para organizar contas da casa e do caminhão sem planilhas nem integração com internet banking.

A evolução funcional está organizada em três milestones:

- **M1 — Base, Boletos, Financiamentos, Tela Inicial e Backup:** cadastros estruturais (`groups`, `categories`, `banks`), contas avulsas/parceladas/recorrentes (`bill_series`, `bills`), visão mensal da Tela Inicial, monitoramento de armazenamento e backup/restauração segura do SQLite.
- **M2 — Cartões de Crédito, Faturas e Parcelamentos:** gestão de cartões (`credit_cards`), compras à vista ou parceladas em `Nx`, item genérico de gastos miúdos (`card_transactions`) e fechamento/pagamento de faturas mensais (`card_invoices`).
- **M3 — Abastecimentos e Relatórios Casa x Caminhão:** registro simplificado de abastecimentos (`fuel_logs`), integração automática com cartão ou boleto sem contagem dupla e relatórios comparativos por período, grupo e categoria.

---

## Atores

| Ator | Papel | Responsabilidades principais |
| :--- | :--- | :--- |
| **Usuária** | Ator principal | Cadastra grupos, categorias, bancos de referência, contas, financiamentos, cartões, faturas e abastecimentos; acompanha vencimentos mensais, consulta relatórios e realiza backup/restauração manual. |
| **Sistema / Startup** | Ator secundário (automação local) | Executa rotinas locais na inicialização do app: cria backup pré-migration automático, aplica migrations pendentes no SQLite em `%APPDATA%`, materializa recorrências do mês vigente e coleta métricas de uso de armazenamento. |

---

## Visão Geral dos Casos de Uso (M1, M2 e M3)

```mermaid
flowchart LR
    Usuaria(("Usuária"))
    Sistema(("Sistema / Startup"))

    subgraph APP["Sistema Minhas Contas (Desktop Offline)"]
        direction TB

        subgraph M1_CAD["M1 - Cadastros Base"]
            UC01(["UC01 - Gerenciar grupos"])
            UC02(["UC02 - Gerenciar categorias por grupo"])
            UC03(["UC03 - Gerenciar bancos de referência"])
        end

        subgraph M1_CONTAS["M1 - Contas, Boletos e Visão Mensal"]
            UC04(["UC04 - Cadastrar conta avulsa (1x)"])
            UC05(["UC05 - Cadastrar parcelamento / financiamento (N/M)"])
            UC06(["UC06 - Cadastrar conta recorrente mensal"])
            UC07(["UC07 - Editar ocorrência / ajustar valor do mês"])
            UC08(["UC08 - Marcar conta como paga ou pendente"])
            UC09(["UC09 - Visualizar Tela Inicial mensal"])
        end

        subgraph M1_OPS["M1 - Armazenamento e Backup Local"]
            UC10(["UC10 - Consultar aviso de armazenamento"])
            UC11(["UC11 - Exportar e restaurar backup manual"])
            UC12(["UC12 - Executar startup seguro e recorrências"])
        end

        subgraph M2_CARTOES["M2 - Cartões de Crédito e Faturas"]
            UC13(["UC13 - Gerenciar cartões de crédito"])
            UC14(["UC14 - Lançar compra no cartão (1x ou Nx)"])
            UC15(["UC15 - Lançar item genérico na fatura"])
            UC16(["UC16 - Consultar e pagar fatura mensal"])
        end

        subgraph M3_FUEL["M3 - Abastecimentos e Relatórios"]
            UC17(["UC17 - Registrar abastecimento do caminhão"])
            UC18(["UC18 - Consultar relatórios Casa x Caminhão"])
        end
    end

    Usuaria --> UC01
    Usuaria --> UC02
    Usuaria --> UC03
    Usuaria --> UC04
    Usuaria --> UC05
    Usuaria --> UC06
    Usuaria --> UC07
    Usuaria --> UC08
    Usuaria --> UC09
    Usuaria --> UC10
    Usuaria --> UC11
    Usuaria --> UC13
    Usuaria --> UC14
    Usuaria --> UC15
    Usuaria --> UC16
    Usuaria --> UC17
    Usuaria --> UC18

    Sistema --> UC12
    Sistema -.->|"fornece métricas do .db"| UC10
```

---

## Fluxo Crítico: Contas, Cartões e Abastecimentos sem Contagem Dupla

O diagrama abaixo detalha como lançamentos de diferentes origens convergem para a **Tela Inicial mensal (`UC09`)** e os **Relatórios `Casa x Caminhão` (`UC18`)**, garantindo rastreabilidade no módulo de abastecimentos sem somar o mesmo gasto duas vezes.

```mermaid
flowchart LR
    Usuaria(("Usuária"))

    subgraph ENTRADAS["Lançamentos do Mês"]
        direction TB
        B_IN(["Contas e Boletos (UC04, UC05, UC06)"])
        C_IN(["Compras e Item Genérico no Cartão (UC14, UC15)"])
        F_IN(["Abastecimento do Caminhão (UC17)"])
    end

    subgraph REGRAS["Roteamento por Forma de Pagamento"]
        direction TB
        F_DEC{"Forma de pagamento do abastecimento"}
        T_BILLS["Tabela bills (boletos, parcelas e recorrências)"]
        T_CARD_TX["Tabela card_transactions (itens da fatura)"]
        T_INV["Tabela card_invoices (fatura mensal consolidada)"]
        T_FUEL["Tabela fuel_logs (histórico de abastecimentos)"]
    end

    subgraph VISAO["Consolidação sem Contagem Dupla"]
        direction TB
        V_FUEL["Tela de Abastecimentos (lê 100% de fuel_logs)"]
        V_HOME["Tela Inicial Mensal (UC09): soma bills + card_invoices + fuel_logs avulsos"]
        V_REP["Relatórios Casa x Caminhão (UC18): soma bills + card_transactions + fuel_logs avulsos"]
    end

    Usuaria --> B_IN
    Usuaria --> C_IN
    Usuaria --> F_IN

    B_IN --> T_BILLS
    C_IN --> T_CARD_TX
    T_CARD_TX -->|"compõe total do ciclo"| T_INV

    F_IN --> T_FUEL
    F_IN --> F_DEC

    F_DEC -->|"Cartão de crédito"| T_CARD_TX
    F_DEC -->|"Boleto"| T_BILLS
    F_DEC -->|"Pix, débito ou dinheiro"| V_HOME
    F_DEC -->|"Pix, débito ou dinheiro"| V_REP

    T_FUEL --> V_FUEL
    T_BILLS --> V_HOME
    T_INV --> V_HOME
    T_BILLS --> V_REP
    T_CARD_TX --> V_REP
```

> **Leitura do fluxo:** todo abastecimento sempre existe em `fuel_logs` para compor a tela dedicada de Abastecimentos (litros, quilometragem, posto e custo do caminhão). Porém, nos totalizadores financeiros globais (`UC09` e `UC18`), um registro de `fuel_logs` só entra diretamente na soma quando foi pago via **Pix, débito ou dinheiro** (sem vínculo em `card_transactions` ou `bills`). Quando pago no **cartão** ou **boleto**, o impacto financeiro entra uma única vez via fatura/transação de cartão ou boleto vinculado.

---

## Resumo dos Casos de Uso

| ID | Caso de Uso | Milestone | Entidades / Tabelas envolvidas | Regra principal |
| :--- | :--- | :---: | :--- | :--- |
| **UC01** | Gerenciar grupos | M1 | `groups` | Pré-popula `Casa` e `Caminhão` no seed inicial; permite criar novos grupos (com `color_token` e `icon`) e arquivar grupos customizados via `archived_at` sem perder histórico. |
| **UC02** | Gerenciar categorias por grupo | M1 | `categories`, `groups` | Toda categoria pertence a exatamente um grupo (`group_id`), usa `color_token` e `icon`, vem com pré-cadastro inicial e suporta CRUD completo com arquivamento (`archived_at`) quando já usada. |
| **UC03** | Gerenciar bancos de referência | M1 | `banks` | Armazena apenas nomes e `color_token` de bancos (ex.: `Banco do Brasil`, `Sicredi`) para indicar onde a conta/fatura foi paga ou qual banco emitiu o cartão; suporta `archived_at` e não controla saldo bancário. |
| **UC04** | Cadastrar conta avulsa (`1x`) | M1 | `bills`, `categories`, `groups`, `banks` | Cria um único registro em `bills` com `series_id = null`, valor, vencimento, categoria e grupo derivado. |
| **UC05** | Cadastrar parcelamento / financiamento (`N/M`) | M1 | `bill_series`, `bills`, `categories`, `groups` | Cria série do tipo parcelado em `bill_series` e gera em `bills` apenas as parcelas de `N` até `M` (ex.: `15/48` até `48/48` para financiamentos já em andamento). |
| **UC06** | Cadastrar conta recorrente mensal | M1 | `bill_series`, `bills`, `categories`, `groups` | Cria série contínua (`Repetir todo mês`) com dia de vencimento e valor estimado, gerando a ocorrência do mês atual em `bills`. |
| **UC07** | Editar ocorrência / ajustar valor do mês | M1 | `bills`, `bill_series` | Permite alterar valor, vencimento ou observação de uma ocorrência específica em `bills` (ex.: conta de luz do mês) sem alterar meses anteriores já registrados ou pagos. |
| **UC08** | Marcar conta como paga ou pendente | M1 | `bills`, `banks` | Alterna status entre pendente e paga, registra `paid_at` e permite vincular opcionalmente um banco de referência (`bank_id`). |
| **UC09** | Visualizar Tela Inicial mensal | M1 | `bills`, `card_invoices`, `card_transactions`, `fuel_logs`, `categories`, `groups` | Exibe filtro rápido (`Tudo`, `Casa`, `Caminhão`), cartões de resumo (`Total`, `Pago`, `Falta Pagar`) e próximos vencimentos do mês selecionado. Gastos de cartão entram pelo mês da fatura (`card_invoices.reference_month`), rateados por grupo via `categories.group_id`. |
| **UC10** | Consultar aviso de armazenamento | M1 | Metadados SQLite / FS (`%APPDATA%`) | Exibe tamanho atual do arquivo `.db`, contagem total de registros e espaço livre no disco local, alertando preventivamente quando o espaço livre estiver baixo. |
| **UC11** | Exportar e restaurar backup manual | M1 | Arquivo SQLite `.db` em `%APPDATA%` | Exporta cópia consistente do banco em 1 clique; na restauração, valida o arquivo selecionado e salva um backup automático do banco atual antes de sobrescrever. |
| **UC12** | Executar startup seguro e recorrências | M1 | `bill_series`, `bills`, arquivo `.db` | Executado automaticamente na abertura: cria backup pré-migration se houver schema pendente, roda migrations via Drizzle ORM e garante (sob demanda, de forma idempotente) as ocorrências de séries recorrentes ativas para o mês acessado. |
| **UC13** | Gerenciar cartões de crédito | M2 | `credit_cards`, `banks` | Cadastra e edita nome do cartão, `color_token`, banco emissor de referência, dia de fechamento, dia de vencimento e limite opcional. |
| **UC14** | Lançar compra no cartão (`1x` ou `Nx`) | M2 | `card_transactions`, `card_invoices`, `credit_cards`, `categories` | Aloca a compra na fatura correta com base em `transaction_date` e no dia de fechamento; para compras em `Nx`, gera parcelas (`1/N` até `N/N`) nas faturas dos meses subsequentes com centavos residuais na primeira parcela. |
| **UC15** | Lançar item genérico na fatura | M2 | `card_transactions`, `card_invoices`, `credit_cards`, `categories` | Permite registrar um ou mais lançamentos consolidados `"Outros gastos da fatura"` (`is_generic_other = 1`, ex.: um para `Casa` e outro para `Caminhão`) sem exigir digitação compra por compra. |
| **UC16** | Consultar e pagar fatura mensal | M2 | `card_invoices`, `card_transactions`, `credit_cards`, `banks` | Lista lançamentos da fatura por cartão/mês, exibe total calculado dinamicamente pela soma de `card_transactions` e permite marcar a fatura como fechada ou paga (com `paid_at` e `paid_bank_id` opcional). |
| **UC17** | Registrar abastecimento do caminhão | M3 | `fuel_logs`, `card_transactions`, `card_invoices`, `bills`, `categories` | Exige apenas `data`, `valor` e `forma de pagamento`; mantém `posto`, `litros`, `quilometragem` e `observação` recolhidos por padrão. Grupo é derivado de `category_id` (`categories.group_id`). Cria vínculo automático em `card_transactions` (cartão) ou `bills` (boleto). |
| **UC18** | Consultar relatórios `Casa x Caminhão` | M3 | `bills`, `card_transactions`, `card_invoices`, `fuel_logs`, `groups`, `categories` | Compara gastos entre grupos e categorias no período selecionado pela competência da fatura (`card_invoices.reference_month`), somando contas, transações de cartão e abastecimentos avulsos sem contagem dupla. |

---

## Fluxos Críticos e Regras de Negócio

### 1. Financiamento já em andamento (`N/M`)
- Ao cadastrar um parcelamento ou financiamento (`UC05`), a usuária informa a **parcela atual (`N`)**, o **total de parcelas (`M`)**, o **valor da parcela** e a **data de vencimento da parcela `N`**.
- O sistema cria um registro mestre em `bill_series` e gera em `bills` apenas o intervalo `[N..M]` (por exemplo, de `15/48` até `48/48`), evitando poluir meses anteriores que já foram quitados antes do uso do aplicativo.
- Parcelas anteriores (`1` a `N-1`) não são geradas como pendentes nem entram no histórico retroativo.
- Para datas em fim de mês (ex.: dia `31` em meses com 30 ou 28/29 dias), o vencimento é ajustado para o último dia válido daquele mês.

### 2. Ajuste de conta recorrente mensal sem corromper histórico
- Contas contínuas como água, luz e internet (`UC06`) ficam modeladas em `bill_series` com valor padrão/estimado e dia de vencimento.
- Cada mês materializado é uma linha independente em `bills`, preservando seu próprio `amount_cents`, `due_date` e `status`.
- Quando a fatura real do mês chega com valor diferente, a usuária edita somente a ocorrência do mês em `UC07`. Meses anteriores (pagos ou vencidos) permanecem intactos.
- Caso a usuária encerre ou altere o valor padrão da série em `bill_series`, a mudança afeta apenas ocorrências futuras ainda não pagas (ou novas gerações no `UC12`).

### 3. Item genérico na fatura (`"Outros gastos da fatura"`)
- Para evitar abandono do aplicativo por excesso de digitação manual, `UC15` oferece um atalho explícito dentro da fatura mensal para lançar `"Outros gastos da fatura"`.
- Esse lançamento é armazenado em `card_transactions` com `is_generic_other = 1` e categoria escolhida (podendo haver mais de um por fatura — por exemplo, um consolidado de `Casa` e outro de `Caminhão` no mesmo cartão), compondo normalmente o total da `card_invoices` e aparecendo discriminado nos relatórios (`UC18`).
- A usuária pode complementar a fatura lançando apenas as compras relevantes/parceladas e consolidar o restante em valores genéricos para bater com o total da fatura real do banco.

### 4. Abastecimento do caminhão sem contagem dupla
- O formulário de `UC17` prioriza velocidade no dia a dia:
  - **Obrigatórios visíveis:** `data`, `valor` e `forma de pagamento` (`cartão de crédito`, `Pix`, `débito`, `dinheiro` ou `boleto`).
  - **Opcionais recolhidos ("Mais detalhes"):** `posto`, `litros`, `quilometragem` e `observação`.
- Regras de integração conforme a forma de pagamento:
  1. **Cartão de crédito:** cria `fuel_logs` + lançamento vinculado em `card_transactions` (com `FK` apontando entre os registros) na fatura do cartão selecionado. Nos totais mensais e relatórios, o valor conta pela fatura/transação do cartão, e `fuel_logs` com vínculo de cartão é excluído da soma global.
  2. **Boleto:** cria `fuel_logs` + registro vinculado em `bills` (com vencimento informado). Nos totais mensais e relatórios, o valor conta via `bills`, e `fuel_logs` com vínculo de boleto é excluído da soma global.
  3. **Pix, débito ou dinheiro:** cria apenas `fuel_logs` (sem `card_transaction_id` nem `bill_id`). Como não há boleto nem fatura correspondente, esse registro é somado diretamente na Tela Inicial (`UC09`) e nos Relatórios (`UC18`) como despesa já paga do grupo `Caminhão`.
- Edições de valor ou exclusões em um abastecimento vinculado devem propagar ou alertar de forma transacional para manter `fuel_logs`, `card_transactions`/`card_invoices` e `bills` sempre consistentes.

### 5. Backup seguro e armazenamento em `%APPDATA%`
- O banco SQLite local reside na pasta de dados do aplicativo em `%APPDATA%` (fora do diretório de instalação do `.exe`), preservando os dados em atualizações do aplicativo.
- **Backup automático pré-migration (`UC12`):** antes de aplicar qualquer nova migration no startup, o processo `Main` cria uma cópia versionada do `.db` na subpasta de backups locais (mantendo política de retenção, ex.: últimos N backups). Se a migration falhar, o banco anterior permanece recuperável.
- **Backup e restauração manual (`UC11`):**
  - Exportação utiliza mecanismo seguro de cópia consistente do SQLite (ex.: `VACUUM INTO` ou API de backup do SQLite, evitando cópia corrompida em modo WAL).
  - Restauração valida integridade básica do arquivo escolhido (`PRAGMA integrity_check` e presença das tabelas esperadas), gera um backup automático de segurança do estado atual antes da substituição e recarrega o estado da aplicação.
- **Aviso de armazenamento (`UC10`):** exibe métricas claras em linguagem simples (tamanho do arquivo `.db`, quantidade de registros e espaço livre no disco) para tranquilizar a usuária quanto ao uso local sem nuvem.
