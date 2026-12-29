# Guia de Leitura e Dicionário de Dados do DER — Organizer Mom (Minhas Contas)

Este documento acompanha o [02-erd.md](./02-erd.md) e traduz cada tabela, relacionamento e coluna do banco SQLite para exemplos concretos do dia a dia (contas da casa, caminhão, cartões de crédito e abastecimentos).

---

## Como ler as cardinalidades no Mermaid (`erDiagram`)

No Mermaid, o símbolo entre duas tabelas mostra quantos registros de um lado podem se conectar ao outro:

| Símbolo Mermaid | Leitura | Significado prático | Exemplo no projeto |
| --- | --- | --- | --- |
| `A \|\|--o{ B` | **1 para 0..N** | 1 registro em `A` pode ter vários em `B`; todo `B` **precisa** apontar para 1 `A` (`FK` obrigatória). | `GROUPS \|\|--o{ CATEGORIES` — 1 grupo (`Casa`) tem várias categorias (`Luz`, `Água`); nenhuma categoria existe sem grupo. |
| `A \|o--o{ B` | **0..1 para 0..N** | 1 registro em `A` pode ter vários em `B`; mas um registro em `B` **pode não ter** `A` (`FK` opcional / `nullable`). | `BILL_SERIES \|o--o{ BILLS` — 1 série (carnê) gera várias contas; mas um boleto avulso (`1x`) fica em `bills` com `series_id = NULL`. |
| `A \|o--o\| B` | **0..1 para 0..1** | Relação 1 para 1 opcional: no máximo um registro de `B` se conecta a um registro de `A` (`FK` com `UNIQUE`). | `CARD_TRANSACTIONS \|o--o\| FUEL_LOGS` — um lançamento no cartão pode corresponder a no máximo 1 abastecimento. |

> **Regra de bolso de banco relacional:** a chave estrangeira (`FK`) fica sempre na tabela do lado **N** (ou no lado dependente de uma relação `1:1`).

---

## 1. `groups` (M1)

- **Propósito:** separar os grandes centros de custo da família para o filtro rápido da Tela Inicial (`Tudo | Casa | Caminhão`).
- **Analogia real:** as divisórias coloridas de um fichário — uma aba para a **Casa** e outra para o **Caminhão** (com liberdade para criar uma nova aba no futuro, como `Sitio` ou `Pessoal`).

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `1` | Identificador interno único do grupo. |
| `name` | `text` (`UK`) | Sim | `"Caminhão"` | Nome exibido na tela e nos filtros. |
| `slug` | `text` (`UK`) | Sim | `"caminhao"` | Identificador estável sem acento para código, URLs/rotas e seed inicial. |
| `color_token` | `text` | Sim | `"blue"` | Chave semântica de paleta fechada (`blue`, `amber`, `emerald`, `rose`, `violet`, `slate`, `cyan`, `orange`), traduzida para classes Tailwind estáticas na UI — sem hex nem CSS no banco. |
| `icon` | `text` | Sim | `"truck"` | Chave lógica do ícone exibido ao lado do grupo, resolvida na UI para o componente SVG correspondente. |
| `is_default` | `boolean` | Sim | `1` (`true`) | Marca os grupos padrão (`Casa` e `Caminhão`) para evitar exclusão acidental. |
| `archived_at` | `text` | Não | `NULL` | Data/hora de arquivamento (soft delete) para ocultar grupos customizados antigos sem quebrar histórico. |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação do registro (auditoria). |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última alteração. |

---

## 2. `categories` (M1)

- **Propósito:** detalhar **com o quê** o dinheiro está sendo gasto, sempre dentro de um grupo.
- **Analogia real:** as linhas ou etiquetas dentro de cada aba do fichário (`Casa` → *Energia*, *Água*, *Mercado*; `Caminhão` → *Diesel*, *Pedágio*, *Financiamento Carreta*, *Manutenção*).

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `4` | Identificador único da categoria. |
| `group_id` | `int` (`FK`) | Sim | `2` (`Caminhão`) | Diz a qual grupo a categoria pertence (`GROUPS \|\|--o{ CATEGORIES`). |
| `name` | `text` | Sim | `"Diesel"` | Nome da categoria (único dentro do mesmo `group_id`). |
| `icon` | `text` | Sim | `"fuel"` | Chave lógica do ícone exibido na lista de contas e relatórios. |
| `color_token` | `text` | Sim | `"amber"` | Token semântico de cor mapeado para classes Tailwind na UI. |
| `is_default` | `boolean` | Sim | `1` (`true`) | Identifica categorias criadas no seed inicial. |
| `archived_at` | `text` | Não | `NULL` | Data/hora de arquivamento (soft delete) para ocultar categorias antigas sem afetar meses anteriores. |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação. |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última edição. |

---

## 3. `banks` (M1)

- **Propósito:** funcionar apenas como **etiqueta de referência** para a usuária lembrar por qual banco pagou um boleto ou qual banco emitiu um cartão. Não guarda saldo, conta ou extrato.
- **Analogia real:** anotar a lápis no canto do boleto *"pago no Sicredi"* ou *"cartão do BB"*.

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `1` | Identificador único do banco. |
| `name` | `text` (`UK`) | Sim | `"Banco do Brasil"` | Nome exibido como etiqueta. |
| `color_token` | `text` | Sim | `"amber"` | Token semântico de cor da etiqueta na UI (mapeado para Tailwind). |
| `archived_at` | `text` | Não | `NULL` | Data/hora de arquivamento (soft delete) quando um banco deixa de ser usado. |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação. |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última edição. |

---

## 4. `bill_series` (M1)

- **Propósito:** guardar o **molde / contrato** de contas que se repetem no tempo (contas fixas mensais ou financiamentos parcelados). É o "pai" que gera as ocorrências mensais na tabela `bills`.
- **Analogia real:** a **capa do carnê** de financiamento (*"Financiamento Caminhão — 48 parcelas, todo dia 10, R$ 2.850"*) ou o **lembrete fixo** (*"Conta de Luz — vence todo dia 15, média de R$ 220"*). Boletos avulsos (`1x`) **não** precisam de uma `bill_series`.

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `10` | Identificador único da série/contrato. |
| `title` | `text` | Sim | `"Financiamento Caminhão"` | Título padrão copiado para cada parcela gerada. |
| `kind` | `text` | Sim | `"installment"` ou `"recurring"` | Define **como a conta se comporta no tempo** (não o assunto do gasto): `'installment'` tem fim (`N/M`); `'recurring'` repete todo mês indefinidamente. |
| `category_id` | `int` (`FK`) | Sim | `7` (`Financiamento Veículo`) | Categoria **padrão** copiada pelo molde ao gerar novas linhas em `bills`. |
| `bank_id` | `int` (`FK`) | Não | `2` (`Sicredi`) | Banco padrão esperado para pagamento dessa série. |
| `default_amount_cents` | `int` | Sim | `285000` (`R$ 2.850,00`) | Valor padrão em centavos usado ao gerar cada novo mês/parcela. |
| `due_day` | `int` | Sim | `10` | Dia do mês em que vence (`1` a `31`; ajustado se o mês for mais curto). |
| `total_installments` | `int` | Não | `48` (ou `NULL` se recorrente) | Total de parcelas do financiamento. |
| `start_installment` | `int` | Não | `15` (ou `NULL` se recorrente) | Parcela inicial cadastrada no app — permite começar um financiamento já em andamento (`15/48` até `48/48`) sem gerar parcelas passadas. |
| `is_active` | `boolean` | Sim | `1` (`true`) | Se `0`, interrompe a geração de novos meses (ex.: cancelou a internet) mantendo o histórico antigo intacto. |
| `notes` | `text` | Não | `"Contrato Banco X #4421"` | Observações gerais do contrato. |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação da série. |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última alteração da série. |

---

## 5. `bills` (M1)

- **Propósito:** representar **cada conta concreta que vence em um mês específico** — seja um boleto avulso (`1x`), uma parcela de financiamento (`15/48`) ou a conta de luz de dezembro.
- **Analogia real:** **cada folha solta de boleto** sobre a mesa naquele mês. Como cada mês é uma linha própria, alterar o valor da conta de luz de dezembro (`R$ 245,00`) nunca altera o valor pago em novembro (`R$ 190,00`).

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `105` | Identificador único desta conta específica. |
| `series_id` | `int` (`FK`) | Não | `10` (ou `NULL` se avulso) | Aponta para o contrato em `bill_series` que originou esta conta. Se `NULL`, é uma conta avulsa (`1x`). |
| `title` | `text` | Sim | `"Financiamento Caminhão"` | Nome exibido na lista de vencimentos do mês. |
| `category_id` | `int` (`FK`) | Sim | `7` (`Financiamento Veículo`) | Categoria efetiva desta conta (obrigatória para avulsos e copiada do molde para séries, garantindo histórico estável e consultas diretas). |
| `bank_id` | `int` (`FK`) | Não | `2` (`Sicredi`) | Banco usado (ou previsto) para pagar este boleto específico. |
| `amount_cents` | `int` | Sim | `285000` (`R$ 2.850,00`) | Valor exato **deste mês**, em centavos inteiros. |
| `due_date` | `text` | Sim | `"2026-12-10"` | Data de vencimento exata (`YYYY-MM-DD`). |
| `reference_month` | `text` | Sim | `"2026-12"` | Mês em que a conta aparece na Tela Inicial (`YYYY-MM`). |
| `status` | `text` | Sim | `"pending"` ou `"paid"` | Situação de pagamento da conta. |
| `paid_at` | `text` | Não | `"2026-12-09T14:20:00.000Z"` | Data/hora em que foi marcada como paga (`NULL` enquanto `pending`). |
| `installment_number` | `int` | Não | `15` (ou `NULL`) | Número desta parcela (ex.: o `15` de `15/48`). |
| `total_installments` | `int` | Não | `48` (ou `NULL`) | Total de parcelas exibido no rótulo `15/48` sem precisar consultar outra tabela. |
| `notes` | `text` | Não | `"Pago via boleto no app"` | Observação pontual desta ocorrência. |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação. |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última alteração. |

---

## 6. `credit_cards` (M2)

- **Propósito:** cadastrar os cartões de crédito usados pela família e suas datas de fechamento e vencimento.
- **Analogia real:** o próprio cartão físico na carteira (*"Nubank da Mãe — fecha dia 03, vence dia 10"*).

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `1` | Identificador único do cartão. |
| `name` | `text` (`UK`) | Sim | `"Ourocard BB"` | Apelido do cartão exibido na interface. |
| `bank_id` | `int` (`FK`) | Não | `1` (`Banco do Brasil`) | Banco emissor (etiqueta visual). |
| `closing_day` | `int` | Sim | `5` | Dia em que a fatura fecha — usado para calcular automaticamente em qual fatura mensal uma compra cai. |
| `due_day` | `int` | Sim | `12` | Dia de vencimento da fatura mensal. |
| `limit_cents` | `int` | Não | `500000` (`R$ 5.000,00`) | Limite opcional de referência para acompanhar quanto já foi comprometido. |
| `color_token` | `text` | Sim | `"amber"` | Token semântico de cor do cartão na tela de Cartões (mapeado para Tailwind). |
| `is_active` | `boolean` | Sim | `1` (`true`) | Permite desativar um cartão cancelado sem apagar faturas antigas. |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação. |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última edição. |

---

## 7. `card_invoices` (M2)

- **Propósito:** representar o **envelope mensal da fatura** de um cartão específico (1 fatura por cartão por mês).
- **Analogia real:** a fatura fechada de dezembro do Ourocard que vence dia 12/12 e reúne várias compras dentro dela.

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `12` | Identificador único da fatura. |
| `credit_card_id` | `int` (`FK`) | Sim | `1` (`Ourocard BB`) | Qual cartão é dono desta fatura. |
| `reference_month` | `text` | Sim | `"2026-12"` | Mês da fatura (`UNIQUE` junto com `credit_card_id` — impede duas faturas de dezembro para o mesmo cartão). |
| `closing_date` | `text` | Sim | `"2026-12-05"` | Data exata de fechamento naquele mês. |
| `due_date` | `text` | Sim | `"2026-12-12"` | Data exata de vencimento da fatura. |
| `status` | `text` | Sim | `"open"`, `"closed"` ou `"paid"` | Estado atual: recebendo compras (`open`), fechada aguardando pagamento (`closed`) ou quitada (`paid`). |
| `paid_at` | `text` | Não | `"2026-12-11T10:15:00.000Z"` | Data/hora do pagamento (`NULL` se ainda não paga). |
| `paid_bank_id` | `int` (`FK`) | Não | `1` (`Banco do Brasil`) | Banco de referência usado para quitar a fatura (opcional — útil quando a fatura de um cartão é paga pela conta de outro banco). |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação. |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última edição. |

---

## 8. `card_transactions` (M2)

- **Propósito:** guardar **cada linha/item dentro de uma fatura** — compras à vista, parcelas `Nx`, abastecimentos pagos no cartão ou o item consolidado `"Outros gastos da fatura"`.
- **Analogia real:** cada linha discriminada no papel da fatura (*"Supermercado X — R$ 340,00"*, *"Pneu Caminhão 2/6 — R$ 450,00"*, *"Outros gastos da fatura — R$ 185,00"*).

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `301` | Identificador único do lançamento. |
| `invoice_id` | `int` (`FK`) | Sim | `12` | Em qual fatura mensal (`card_invoices`) este item entra. |
| `category_id` | `int` (`FK`) | Sim | `3` (`Mercado`) | Classifica o gasto (e define se é de `Casa` ou `Caminhão` via `categories.group_id`). |
| `description` | `text` | Sim | `"Pneu dianteiro"` | Descrição da compra exibida na fatura. |
| `amount_cents` | `int` | Sim | `45000` (`R$ 450,00`) | Valor desta parcela/compra em centavos. |
| `transaction_date` | `text` | Sim | `"2026-11-28"` | Data em que a compra foi feita (pode ser no fim do mês anterior ao vencimento da fatura). |
| `is_generic_other` | `boolean` | Sim | `0` ou `1` | Marca quando o lançamento é o atalho `"Outros gastos da fatura"` (para compras miúdas que a usuária não quer digitar uma por uma). |
| `installment_group_id` | `text` | Não | `"uuid-compra-pneu"` | Código compartilhado por todas as parcelas (`1/6` a `6/6`) de uma mesma compra parcelada, permitindo encontrá-las ou excluí-las juntas. |
| `installment_number` | `int` | Não | `2` (ou `NULL`) | Número desta parcela (`2` de `6`). |
| `total_installments` | `int` | Não | `6` (ou `NULL`) | Total de parcelas (`6`). |
| `notes` | `text` | Não | `"Loja Auto Peças Centro"` | Observação opcional. |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação. |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última edição. |

---

## 9. `fuel_logs` (M3)

- **Propósito:** registrar **todos os abastecimentos** (especialmente do caminhão) com dados operacionais opcionais (`posto`, `litros`, `km`), conectando-se opcionalmente à fatura do cartão ou a um boleto sem somar o mesmo valor duas vezes.
- **Analogia real:** o caderninho de controle de diesel do caminhão, onde cada abastecimento anota data, valor, como foi pago e (se quiser) litros e quilometragem.

| Campo | Tipo | Obrigatório | Exemplo real | Para que serve |
| --- | --- | :---: | --- | --- |
| `id` | `int` (`PK`) | Sim | `55` | Identificador único do abastecimento. |
| `category_id` | `int` (`FK`) | Sim | `4` (`Diesel`) | Categoria do gasto para relatórios — o grupo (`Caminhão` ou `Casa`) é derivado automaticamente de `categories.group_id`, evitando redundância. |
| `date` | `text` | Sim | `"2026-12-18"` | Dia do abastecimento (`YYYY-MM-DD`). |
| `reference_month` | `text` | Sim | `"2026-12"` | Mês do abastecimento para filtro na tela de Abastecimentos. |
| `amount_cents` | `int` | Sim | `85000` (`R$ 850,00`) | Valor pago no abastecimento, em centavos. |
| `payment_method` | `text` | Sim | `"credit_card"`, `"pix"`, `"debit"`, `"cash"`, `"boleto"` | Define o roteamento anti-contagem dupla. |
| `credit_card_id` | `int` (`FK`) | Não | `1` (só se `credit_card`) | Qual cartão foi usado no posto. |
| `card_transaction_id` | `int` (`FK, UK`) | Não | `305` (só se `credit_card`) | Elo `1:1` com o item criado na fatura (`card_transactions`). Enquanto preenchido, o total geral ignora esta linha de `fuel_logs` porque ela já entra pela fatura. |
| `bill_id` | `int` (`FK, UK`) | Não | `112` (só se `boleto`) | Elo `1:1` com o boleto gerado em `bills`. Enquanto preenchido, o total geral ignora esta linha de `fuel_logs` porque ela já entra pelos boletos. |
| `bank_id` | `int` (`FK`) | Não | `1` (`Banco do Brasil`) | Banco usado no Pix/débito (etiqueta opcional). |
| `station` | `text` | Não | `"Posto Graal km 80"` | Nome do posto (campo opcional recolhido na UI). |
| `liters` | `real` | Não | `142.5` | Quantidade de litros abastecidos (opcional). |
| `odometer_km` | `int` | Não | `384200` | Quilometragem do painel no momento do abastecimento (opcional). |
| `notes` | `text` | Não | `"Viagem Curitiba"` | Observação livre (opcional). |
| `created_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora de criação. |
| `updated_at` | `text` | Sim | `"2026-12-24T19:00:00.000Z"` | Data/hora da última edição. |

---

## Cenário prático completo: o que nasce no banco em 4 ações reais

1. **Mãe cadastra o financiamento do caminhão que já está na parcela `15/48` (R$ 2.850 todo dia 10):**
   - Nasce **1 linha** em `bill_series` (`kind = 'installment'`, `start_installment = 15`, `total_installments = 48`).
   - Nascem **34 linhas** em `bills` (`series_id` apontando para essa série, `installment_number` de `15` até `48`).
2. **Conta de luz de dezembro chega mais cara (era estimada em R$ 200, veio R$ 245):**
   - A série em `bill_series` (`kind = 'recurring'`, `default_amount_cents = 20000`) continua intacta.
   - Apenas a linha de dezembro em `bills` (`reference_month = '2026-12'`) tem `amount_cents` atualizado para `24500`. Novembro e outubro continuam exatamente como foram pagos.
3. **Mãe paga um conserto avulso de torneira (R$ 120,00):**
   - Nasce **1 linha** direto em `bills` com `series_id = NULL` (nenhuma linha em `bill_series`).
4. **Caminhão abastece R$ 850,00 no cartão Ourocard:**
   - Nasce **1 linha** em `card_transactions` dentro da `card_invoices` do mês correspondente do Ourocard.
   - Nasce **1 linha** em `fuel_logs` apontando `card_transaction_id` para essa transação.
   - Na **Tela de Abastecimentos**, o R$ 850 aparece com posto/litros/km.
   - Na **Tela Inicial**, o R$ 850 entra **uma única vez** (somado dentro da fatura do Ourocard), porque o `fuel_logs` tem `card_transaction_id != NULL`.
