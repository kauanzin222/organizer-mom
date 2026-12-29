# Minhas Contas (Organizer Mom)

Aplicativo desktop offline (Windows) e open-source para organizar contas da casa, despesas de trabalho/caminhão, financiamentos, cartões de crédito e abastecimentos sem a complexidade de planilhas ou internet banking.

> Projeto de código aberto sob licença [MIT](./LICENSE), sem fins comerciais, pensado para ser simples de usar no dia a dia e fácil de adaptar à realidade de outras famílias.

## Princípios

- **100% offline e local:** os dados ficam em um único arquivo SQLite no computador do usuário (`%APPDATA%`), sem dependência de servidor externo ou internet.
- **Entrada simples:** lançamento manual pensado para substituir o caderno de papel, sem exigir conhecimentos de planilhas.
- **Atualizações seguras:** migrations automáticas com backup prévio do banco e exportação/restauração manual em um clique.

## Stack

- **Desktop & Build:** Electron (`electron-vite`) + `electron-builder` (instalador Windows NSIS `.exe`)
- **Interface:** React + TypeScript + Tailwind CSS
- **Persistência:** SQLite local (`better-sqlite3`) + Drizzle ORM
- **Design:** Paper (`paper.design`)

## Desenvolvimento local

### Pré-requisitos

- **Node.js 22+** e **npm**
- **Windows (x64)** para gerar e testar o instalador `.exe` NSIS

### Comandos principais

```bash
npm install        # instala as dependências
npm run dev        # inicia o app em modo desenvolvimento (electron-vite)
npm run typecheck  # verifica tipos TypeScript (main/preload e renderer)
npm run lint       # executa o ESLint
npm test           # executa os testes automatizados (Vitest)
npm run build      # compila o aplicativo em out/
```

## Build e empacotamento Windows (`.exe` NSIS)

O empacotamento para Windows é configurado em [`electron-builder.yml`](./electron-builder.yml) com foco em distribuição simples e offline:

```bash
npm run dist:win   # compila e gera o instalador NSIS em release/Minhas-Contas-Setup-<versão>.exe e release/win-unpacked/
npm run dist:dir   # compila e gera apenas o diretório desempacotado em release/win-unpacked/
```

Ambos os comandos rodam com `--publish never`, sem publicar artefatos automaticamente. Durante o empacotamento:

- O aplicativo é empacotado em `asar` (`asar: true`), mas o módulo nativo `better-sqlite3` é desempacotado via `asarUnpack` (`node_modules/better-sqlite3/**`), preservando o binário nativo N-API pré-compilado (`prebuilds/win32-x64.node`, sem necessidade de recompilação local via `npmRebuild: false`).
- As migrations do Drizzle (`drizzle/`) são copiadas via `extraResources` para `resources/drizzle` dentro do pacote final, permitindo a atualização automática do banco ao abrir o aplicativo.

## Instalação e dados locais no Windows

1. Baixe ou gere o instalador `Minhas-Contas-Setup-<versão>.exe` e execute-o com um duplo clique.
2. A instalação é **one-click por usuário** em `%LOCALAPPDATA%\Programs\organizer-mom`, sem exigir permissão de administrador (sem janela de UAC).
3. O instalador cria automaticamente o atalho **Minhas Contas** na Área de Trabalho e no Menu Iniciar e abre o aplicativo ao finalizar.
4. Após instalado, o aplicativo funciona **100% offline**, sem conexão com a internet ou serviços externos.

### Onde os dados ficam salvos

O banco de dados e os backups automáticos ficam armazenados na pasta de dados do usuário do Windows, separados dos arquivos do programa:

- **Pasta de dados:** `%APPDATA%\Minhas Contas`
- **Banco SQLite:** `%APPDATA%\Minhas Contas\data\organizer-mom.db`
- **Backups:** `%APPDATA%\Minhas Contas\backups\`

Esses dados são preservados entre atualizações, reinstalações e até em caso de desinstalação do aplicativo (`deleteAppDataOnUninstall: false`).

## Roadmap

- [ ] **M0 — Fundação, Arquitetura e Design:** repositório público, modelagem UML (Casos de Uso, DER e Classes), scaffold Electron + Drizzle/SQLite, primeiro instalador `.exe` e telas do M1 validadas.
- [ ] **M1 — Boletos, Financiamentos, Categorias, Grupos, Tela Inicial e Backup:** grupos (`Casa`, `Caminhão` e expansível), categorias, contas avulsas/recorrentes/parceladas, resumo mensal e backup local.
- [ ] **M2 — Cartões de Crédito, Faturas e Parcelamentos:** cadastro de cartões, lançamentos com parcelamento automático `Nx` e item genérico para gastos miúdos da fatura.
- [ ] **M3 — Abastecimentos e Relatórios Casa × Caminhão:** registro de abastecimentos integrado às faturas sem contagem dupla e filtros/resumos por período e grupo.

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](./LICENSE) para mais detalhes.
