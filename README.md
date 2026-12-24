# Minhas Contas (Organizer Mom)

Aplicativo desktop offline (Windows) e open-source para organizar contas da casa, despesas de trabalho/caminhão, financiamentos, cartões de crédito e abastecimentos sem a complexidade de planilhas ou internet banking.

> Projeto de código aberto sob licença [MIT](./LICENSE), sem fins comerciais, pensado para ser simples de usar no dia a dia e fácil de adaptar à realidade de outras famílias.

## Princípios

- **100% offline e local:** os dados ficam em um único arquivo SQLite no computador do usuário (`%APPDATA%`), sem dependência de servidor externo ou internet.
- **Entrada simples:** lançamento manual pensado para substituir o caderno de papel, sem exigir conhecimentos de planilhas.
- **Atualizações seguras:** migrations automáticas com backup prévio do banco e exportação/restauração manual em um clique.

## Stack planejada

- **Desktop & Build:** Electron (`electron-vite`) + `electron-builder` (instalador Windows NSIS `.exe`)
- **Interface:** React + TypeScript + Tailwind CSS
- **Persistência:** SQLite local (`better-sqlite3`) + Drizzle ORM
- **Design:** Paper (`paper.design`)

## Roadmap

- [ ] **M0 — Fundação, Arquitetura e Design:** repositório público, CodeRabbit, modelagem UML (Casos de Uso, DER e Classes), scaffold Electron + Drizzle/SQLite, primeiro instalador `.exe` e telas do M1 validadas.
- [ ] **M1 — Boletos, Financiamentos, Categorias, Grupos, Tela Inicial e Backup:** grupos (`Casa`, `Caminhão` e expansível), categorias, contas avulsas/recorrentes/parceladas, resumo mensal e backup local.
- [ ] **M2 — Cartões de Crédito, Faturas e Parcelamentos:** cadastro de cartões, lançamentos com parcelamento automático `Nx` e item genérico para gastos miúdos da fatura.
- [ ] **M3 — Abastecimentos e Relatórios Casa × Caminhão:** registro de abastecimentos integrado às faturas sem contagem dupla e filtros/resumos por período e grupo.

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](./LICENSE) para mais detalhes.
