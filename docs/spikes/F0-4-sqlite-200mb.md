# Spike F0-4 — Projeto `.plotfast` (SQLite) de 200 MB (relatório)

Status: **em andamento** (Tarefas 1–2 concluídas; Tarefas 3–9 pendentes).
Última atualização: 2026-12-15.
Protótipo: `spikes/f0-4-sqlite-200mb/` (casca Tauri isolada).
Spec: `.kiro/specs/f0-4-sqlite-200mb/`.

## 1. Objetivo e critérios

Validar que um `.plotfast` SQLite de **~200 MB** abre rápido, salva de forma
incremental (WAL) e se recupera após fechamento à força (Seções 4 e 5 do plano).

| # | Critério do gate | Alvo | Estado |
| --- | --- | --- | --- |
| 1 | `.plotfast` ~200 MB reprodutível, `application_id`/`user_version`, BLOB em blocos | semente fixa | pendente (Tarefa 3) |
| 2 | Abertura rápida (open → árvore só metadados, sem materializar BLOB) | ordem de ~1 s | pendente (Tarefa 4) |
| 3 | Salvamento incremental em WAL (regrava só páginas afetadas) | commit em ~ms | pendente (Tarefa 5) |
| 4 | Recuperação após kill (integrity_check ok, sem transação pela metade) | ≥N quedas | pendente (Tarefa 6) |
| 5 | Desfazer/refazer sobrevivem a reabrir | coerente | pendente (Tarefa 6) |
| 6 | BLOB em blocos + decisão de compressão | com números | pendente (Tarefa 7) |

## 2. Tarefa 1 — Escolha e registro do driver SQLite em Rust — CONCLUÍDA

### Decisão
Driver escolhido: **`rusqlite` 0.44** com as features **`bundled`** e **`blob`**.
- `bundled` compila a **amalgamação oficial do SQLite (C)** via `libsqlite3-sys`
  0.41 (transitiva), garantindo o comportamento documentado de WAL,
  `integrity_check` e I/O incremental de BLOB — base dos critérios 2, 3 e 4.
  Evita depender do SQLite do sistema (reprodutibilidade entre os três SOs).
- `blob` habilita a I/O incremental (`blob_open`/`read_at`/`write_at`), para ler
  os arrays em blocos sob demanda sem materializá-los (design.md §3/§5).
- Alternativa pure-Rust descartada por ora: o objetivo do spike inclui medir o
  recovery real do WAL, que é mais fiel com o SQLite oficial. Fica como plano B
  só se houver impedimento de licença/portabilidade (não há — ver abaixo).

### Verificação de API (resolve os "a conferir" do design.md)
Confirmado na doc do `rusqlite` (via Context7, `/websites/rs_rusqlite_rusqlite`)
e exercitado em código compilado em `src-tauri/src/lib.rs`:
- PRAGMAs: `Connection::pragma_update`, `pragma_update_and_check`, `pragma_query`.
  `journal_mode = WAL` retorna o modo aplicado (conferido = `wal`);
  `synchronous = NORMAL`; `application_id`/`user_version`; `integrity_check`.
- BLOB incremental: `Connection::blob_open(MAIN_DB, tabela, coluna, rowid, ro)` +
  `write_at`/`read_at`/`read_exact` (feature `blob`).

### Licenças (`cargo deny`)
- `rusqlite` 0.44 → **MIT**; `libsqlite3-sys` 0.41 → **MIT** (ambas na allow-list
  de `deny.toml`). SQLite (C) é **domínio público**.
- `cargo deny --config deny.toml check` no grafo do spike (22 pacotes):
  **`advisories ok, bans ok, licenses ok, sources ok`** (exit 0).
  - Correção aplicada: a crate do próprio spike ganhou `license = "Apache-2.0"`
    e `publish = false` (evita o único `unlicensed` da crate local; não afeta
    terceiros).
- Registro em `THIRD_PARTY.md` (tabela Rust do Spike F0-4) com versões e SPDX.

### Prova de compilação e teste
`spikes/f0-4-sqlite-200mb/src-tauri` (lib mínima que exercita o driver):
- `cargo test` → **3/3 passaram**: `header_roundtrip_and_integrity`
  (application_id grava/lê + `integrity_check` = ok), `incremental_blob_read`
  (I/O de BLOB por offset), `wal_mode_on_file` (WAL aplicado em banco de arquivo).
- `cargo clippy --all-targets` → limpo (exit 0); `cargo fmt --check` → limpo.
- `cargo deny ... check` → exit 0.

### Ambiente
- SO: Windows; Rust 1.100.1; `cargo-deny` 0.22.3.
- `bundled` compila o SQLite C com MSVC (`cc` 1.14). Só Windows nesta sessão;
  macOS/Linux ficam para a CI (Tarefa 8/9).

### Em aberto após a Tarefa 1
- A lib atual é só verificação; a camada de projeto real (`open_project`,
  `project_tree`, `apply_change`, `reopen_and_report`) entra nas Tarefas 2–6.
- Compressão (Tarefa 7): se entrar `zstd`/`lz4`, passa por `cargo deny` e vai
  para `THIRD_PARTY.md`.
- `cargo-deny` precisou ser instalado nesta máquina (`cargo install cargo-deny
  --locked`, ~8 min de build). Registrar na CI.

## 3. Tarefa 2 — Scaffold da casca Tauri 2 mínima — CONCLUÍDA

### Entregue
- Frontend React + Vite + TS mínimo (`spikes/f0-4-sqlite-200mb/src/`), com botão
  que testa a ponte via `PlotFastHost.ping()` (`src/projectHost.ts`).
- Núcleo Rust fino atrás de `PlotFastHost` (`src-tauri/src/lib.rs`): comandos
  `ping`, `open_project`, `project_tree`, `apply_change`, `reopen_and_report`
  com a assinatura final. `open_project` já abre com WAL + valida
  `application_id`/`integrity_check` (reusa `project.rs`); os demais são stubs
  explícitos (Tarefas 3–6). Helpers de PRAGMA/BLOB movidos para
  `src-tauri/src/project.rs`.
- `tauri.conf.json` (porta 5174 para não colidir com o F0-3), `build.rs`,
  `main.rs`, ícones (copiados do F0-3). `capabilities/default.json`: só
  `core:default` — **sem rede**; o acesso ao `.plotfast` é pelo núcleo Rust via
  caminho nos comandos. `.gitignore` do `src-tauri` ignora `target/` e
  `gen/schemas/`.

### Verificado (rodei)
- `pnpm install` (72 pacotes) + `pnpm run build` (tsc + vite) → exit 0.
- `cargo build` → **Finished, exit 0**, sem erros/avisos.
- `cargo test` → **3/3** (testes de `project.rs`); `cargo clippy --all-targets`
  → sem avisos; `cargo fmt --check` → exit 0.
- `gen/schemas/desktop-schema.json` gerado (prova de que a capability foi
  validada). Só Windows nesta sessão.

### Achado — política de licença MPL-2.0 (bloqueia `cargo deny` no grafo Tauri)
- `cargo deny ... check` no grafo **completo** (com Tauri) **falha em
  `licenses`**: dependências do Tauri (webview/CSS) usam **MPL-2.0**
  (`cssparser`, `cssparser-macros`, `selectors`, `dtoa-short`, `option-ext`),
  que **não** está na allow-list de `deny.toml`.
- **Pré-existente, não introduzido aqui:** confirmei que o grafo do **Spike
  F0-3** (mesmas deps Tauri) produz a **mesma** rejeição MPL-2.0.
- O `deny.toml` diz explicitamente que "MPL-2.0 e LGPL são revisadas caso a caso
  (fora da lista até haver ADR)" e que mudar a lista de licenças **exige ADR**
  (Seção 20). **Não alterei `deny.toml`.** O `cargo deny` da Tarefa 1 (grafo só
  SQLite, sem Tauri) passou limpo; o Tauri é que traz MPL-2.0.
- **Decisão pendente do usuário:** criar um ADR permitindo MPL-2.0 (licença
  fraca de copyleft por arquivo, comum em dependências de webview) ou tratar de
  outra forma. Enquanto não houver ADR, `cargo deny check` falha no grafo com
  Tauri — o que também afeta F0-1/F0-3. O gate da Tarefa 2 (`cargo build` +
  `pnpm build` limpos) está atendido; o `cargo deny` do grafo Tauri fica
  bloqueado por esta política.
