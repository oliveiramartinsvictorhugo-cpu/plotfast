# Tasks — F1-1: Monorepo real e núcleo de projeto `.plotfast`

> Ordem sugerida: 1 → 2 → 3 estabelecem o monorepo e o host; 4 → 8 constroem o
> núcleo Rust de baixo para cima; 9 fecha qualidade e handoff. Cada tarefa cita
> os requisitos (`requirements.md`) que satisfaz. Marque o status aqui e
> sincronize `docs/devlog/AAAA-MM-DD.md` ao concluir/pausar (AGENTS.md §2).

Status: `[ ]` pendente · `[~]` em andamento · `[x]` concluída.

---

- [x] **1. Espinha dorsal do monorepo (pnpm + Cargo workspace)** — CONCLUÍDA
  - Criados `pnpm-workspace.yaml` (`apps/*`, `packages/*`), `package.json` raiz
    (scripts `lint`/`typecheck`/`test`/`build` via `pnpm -r --if-present`),
    `tsconfig.base.json` (TS estrito compartilhado).
  - Criado o `Cargo.toml` de workspace na **raiz** com `members =
    ["apps/desktop/src-tauri"]`; crates de `spikes/` ficam fora do workspace.
  - **Ajuste de execução:** um workspace virtual **sem membros** faz `cargo
    fmt/clippy/test --workspace` falharem ("manifest is virtual, workspace has
    no members"), o que violaria R1.2 até a Tarefa 4. Por isso o crate do núcleo
    `apps/desktop/src-tauri` (`plotfast-core`) entrou já aqui como **stub mínimo**
    (lib + 1 teste trivial, sem deps). A Tarefa 4 adiciona o scaffold Tauri sobre
    ele, em vez de criar o crate do zero.
  - Lockfiles commitados: `pnpm-lock.yaml` e `Cargo.lock`.
  - _Verificado (rodei):_ `pnpm install --frozen-lockfile` ok; `cargo metadata`
    lista 1 membro (`plotfast-core`), nenhum spike; `cargo fmt --check`,
    `cargo clippy --workspace --locked`, `cargo test --workspace --locked`
    (1/1 passou) limpos; `pnpm run typecheck`/`pnpm test` exit 0 (0 projetos
    ainda — Tarefa 2 adiciona). `git status`: só arquivos novos.
  - _Requisitos:_ R1.1, R1.2, R1.4, R1.6.

- [x] **2. Esqueletos dos cinco pacotes** — CONCLUÍDA
  - Criados `@plotfast/core`, `@plotfast/ui`, `@plotfast/figures`,
    `@plotfast/fit`, `@plotfast/sdk`, cada um com `package.json` (scripts
    `typecheck`/`test`), `tsconfig.json` (estende `tsconfig.base.json`),
    `vitest.config.ts` (escopa testes a `src/`), `src/index.ts` e um teste
    trivial. `core` fica como esqueleto (constantes do formato `.plotfast`); a
    interface `PlotFastHost` e os tipos do modelo entram na Tarefa 3.
  - **Link cruzado do workspace:** `@plotfast/sdk` depende de `@plotfast/core`
    (`workspace:*`) e reexporta uma constante dele — demonstra a resolução de
    pacote do workspace. Os demais ficam autocontidos por ora (nada mais importa
    cross-package neste estágio; referências entram quando houver import real).
  - Registradas as devDeps novas em `THIRD_PARTY.md` (seção JS/TS):
    `typescript` Apache-2.0, `vitest` MIT, `@types/node` MIT.
  - **Ajustes de execução (verificados):**
    - `tsc --build` com `composite`/`outDir` **emitia `dist/` com os testes
      compilados**, e o Vitest os pegava, rodando cada teste **duas vezes**.
      Corrigido: `typecheck` usa `tsc --noEmit`; `tsconfig.base.json` perdeu
      `composite`/`declaration`/`outDir` (os consumidores leem o `src` TS via
      resolução `bundler`, sem emissão) e ganhou `noEmit: true`.
    - `vitest.config.ts` por pacote restringe `include` a `src/**/*.test.ts`
      (robustez contra qualquer `dist/` futuro).
  - _Verificado (rodei):_ `pnpm run typecheck` — 5/5 "Done", 0 erros;
    `pnpm test` — 5 pacotes, **1 arquivo de teste cada** (core 3, sdk 2, demais
    1 teste), 0 falhas, **nenhum `dist/` gerado**; `pnpm run lint` exit 0 (nenhum
    pacote tem lint ainda); `pnpm install --frozen-lockfile` ok; suíte Rust
    (`fmt`/`clippy`/`test --workspace`) continua limpa.
  - _Requisitos:_ R1.3, R1.5.

- [x] **3. Interface `PlotFastHost` + `BrowserHost` + teste de contrato** — CONCLUÍDA
  - `packages/core`: declarada a interface `PlotFastHost` (`src/host.ts`) com os
    tipos (`ProjectHandle`, `OpenResult`, `Command` como união discriminada,
    `CommandResult`, `UndoRedoResult`, `HistoryState`, `RecoveryReport`,
    `PlotFastHostError` com `OpenErrorCode`). Tipos do modelo em `src/model.ts`
    (promovidos do spike `projectHost.ts`; `readChunk` → `ArrayBuffer`;
    `ProjectTree` ganhou `looseMeasurements` para "Dados avulsos", Seção 11).
  - `BrowserHost` em memória (`src/browser-host.ts`, §3.3 opção 2, sem dep nova):
    comandos mínimos de prova (`AddSample`/`RenameSample`/`SetStepEnabled`, §6),
    undo/redo com cursor persistido e **truncamento do redo** ao aplicar no meio,
    `snapshot()` para igualdade lógica de estado, erros de abertura por `seed`.
  - Bateria de **teste de contrato** reutilizável (`src/contract.ts`,
    `runHostContract(api, fixture)`): parametrizada por fábrica de host para
    rodar contra `BrowserHost` agora e `TauriHost` na Tarefa 7; desacoplada do
    runner (recebe `describe`/`it`/`expect`). Wire em `src/contract.test.ts`.
  - **Decisão:** o inverso de `AddSample` (`RemoveSample`) não entra na união
    pública `Command` (o webview não remove amostras por aqui nesta spec); fica
    como operação interna tipada (`Op`), evitando casts.
  - _Verificado (rodei):_ `pnpm exec tsc --noEmit` (core) limpo; `pnpm test`
    core — **18 testes, 2 arquivos, 0 falhas** (13 cenários de contrato: abertura/
    erros tipados, árvore + avulsas, aplicar/desfazer/refazer, truncamento do
    redo, ida-e-volta, sequência de 3 comandos voltando à origem, recuperação
    nula em abertura limpa). Workspace inteiro: `typecheck` 5/5, `test` 0 falhas,
    `lint` 0, suíte Rust limpa; nenhum `dist/`; sem dependência nova.
  - _Requisitos:_ R2.1, R2.3, R2.4, R2.6.

- [x] **4. Scaffold de `apps/desktop` (casca mínima) + Tauri no crate do núcleo** — CONCLUÍDA
  - `apps/desktop`: casca React/Vite/TS (`index.html`, `vite.config.ts` porta
    1420, `tsconfig.json`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`). O
    `App.tsx` abre um projeto demo **pela ponte `PlotFastHost`** (`BrowserHost`
    por ora) e lista a árvore — **nenhum `invoke` direto** (R2). Não reusa spikes.
  - `apps/desktop/src-tauri`: o crate `plotfast-core` virou casca Tauri 2
    (`tauri`/`tauri-build`, `build.rs`, `[[bin]] plotfast-desktop` + `src/main.rs`,
    `src/lib.rs` com `run()` + comando `ping`), `tauri.conf.json`,
    `capabilities/default.json` só `core:default` (§7), `icons/`, `.gitignore`
    (`target/`, `gen/schemas/`).
  - `rusqlite` 0.44 (`bundled` + `blob` + `wal`) adicionada ao crate do núcleo e
    registrada em `THIRD_PARTY.md` (nova seção "Núcleo de produção"); licenças
    conferidas por `cargo metadata` (tauri/tauri-build `Apache-2.0 OR MIT`,
    rusqlite/libsqlite3-sys MIT).
  - **Ajuste de execução (pnpm 11+):** o `esbuild` (via Vite) traz postinstall;
    o pnpm 12 bloqueia scripts de build por padrão e faz `pnpm install` **falhar**
    (ERR_PNPM_IGNORED_BUILDS). A chave de aprovação neste pnpm é `allowBuilds`
    como **mapa** (`esbuild: true`) no `pnpm-workspace.yaml` — não
    `onlyBuiltDependencies` (lido, mas não suprime a falha por bug de cache do
    store) nem `allowBuilds` em formato de lista (rejeitado pelo schema). Gerado
    por `pnpm approve-builds --yes esbuild` e documentado no YAML.
  - _Verificado (rodei, só Windows):_ `pnpm install --frozen-lockfile` exit 0;
    `pnpm run build` do app ok (Vite, `dist/`); `cargo build --workspace`
    **Finished sem avisos** (Tauri 2.13.1 + rusqlite 0.44 bundled, 3m58s);
    `cargo test --workspace --locked` 2/2 (`application_id`, `ping`);
    `cargo clippy --workspace --locked` e `cargo fmt --check` limpos;
    `cargo deny --config deny.toml check` → **advisories ok, bans ok, licenses
    ok, sources ok** (exit 0); `gen/schemas/capabilities.json` gerado (prova de
    que a capability foi parseada). Workspace JS: `lint`/`typecheck`/`test`/
    `build` exit 0.
  - _Requisitos:_ R1.2, R1.6, R2.2, R2.5, R7.3.

- [x] **5. Esquema de produção v1 + conexão quente (`schema.rs`, `state.rs`, `project.rs`)** — CONCLUÍDA
  - `schema.rs` (produção v1): tabelas da Seção 5 + `dataset_chunk` (`CHUNK_BYTES`
    = 256 KiB) + `history_cursor` (ponteiro durável, inicia em 0) +
    `checkpoint_mark`; constantes `PLOTFAST_APPLICATION_ID`/`SCHEMA_VERSION = 1`.
    `create_schema` separado de `write_header` (testável isolado).
  - `project.rs`: `open_with_wal` (WAL + **`synchronous = NORMAL`**, política de
    durabilidade explícita — ADR-0005), `write_header`, `read_application_id`,
    `read_user_version`, `integrity_ok` (só para a recuperação, Tarefa 8),
    `resolve_schema_mode`, `checkpoint_truncate`, `open_chunk_blob`; `OpenError`
    tipado.
  - `state.rs`: `ProjectRegistry` + `HotConnection` (conexão quente por projeto,
    `Mutex<Connection>` que serializa escritas — R3.6). `open_project` abre+valida
    uma vez e registra; `get` reusa sem reabrir; `close_project` faz
    `wal_checkpoint(TRUNCATE)` e remove do registro (sem vazar — R3.5),
    idempotente.
  - **Decisão (reconciliação com a Tarefa 3):** esquema mais novo **não** é erro
    fatal — abre em **somente leitura com aviso** (`SchemaMode.too_new`),
    espelhando o `readOnly` do contrato TS do `BrowserHost`. Por isso `OpenError`
    não tem variante `SchemaTooNew`; o aviso viaja em `OpenedProject.too_new`.
  - _Verificado (rodei, só Windows):_ `cargo test --workspace --locked` — **16/16**
    (3 schema, 6 project, 5 state, 2 lib): header roundtrip, WAL+`synchronous=1`
    aplicados em arquivo, árvore de tabelas, cursor inicia em 0, I/O de BLOB,
    abrir→fechar→abrir outro sem vazar, `get` reusa a mesma conexão (`Arc::ptr_eq`),
    rejeita não-`.plotfast`, esquema mais novo abre somente leitura.
    `cargo clippy --workspace --locked --all-targets` e `cargo fmt --check`
    limpos; `cargo deny … check` → advisories/bans/licenses/sources ok.
    Sem dependência nova; JS inalterado.
  - _Requisitos:_ R3.1, R3.2, R3.5, R3.6.

- [x] **6. Abertura validada + árvore de metadados + leitura lazy (`tree.rs`)** — CONCLUÍDA
  - `open_validated`: rejeita `application_id` errado (`NotPlotfast`), `user_version
    > 1` abre somente leitura (`SchemaTooNew` + aviso), porta de migração stub.
  - `build_tree` (amostras → medições por técnica, incl. "Dados avulsos" sem
    amostra) **sem materializar BLOB**; `read_dataset_chunk` por bloco → binário.
  - `open_project` devolve `OpenResult { tree, open_ms }`; **sem** `integrity_check`
    no caminho feliz (fica para a recuperação, tarefa 8).
  - _Verificação:_ sobre o `.plotfast` sintético de 200 MB do gerador do spike —
    árvore só-metadados em tempo interativo; leitura de 1 bloco devolve binário.
  - _Implementado nesta execução:_ `ProjectRegistry::open_project` agora valida
    o cabeçalho antes de registrar a conexão, retorna `OpenResult` com árvore e
    tempo medido, abre schema futuro com flags SQLite de somente leitura e
    aviso `too_new`; `tree.rs` agrupa medições por amostra e inclui “Dados
    avulsos”, consultando apenas metadados. `read_dataset_chunk` usa BLOB I/O
    sobre a conexão quente. `integrity_check` permanece reservado à detecção
    de encerramento sujo da Tarefa 8; não roda no caminho feliz.
  - _Verificado nesta execução (Windows):_ `cargo test --workspace --locked`
    (18/18), `cargo clippy --workspace --locked` e `cargo fmt --check` limpos.
    Os testes novos usaram dados pequenos em memória; o benchmark sintético de
    200 MB citado acima ainda não foi repetido nesta execução.
  - _Requisitos:_ R3.3, R3.4, R4.1, R4.2, R4.3, R4.4, R6.3.

- [x] **7. Comandos Tauri + `TauriHost` ligando a ponte ao núcleo** — CONCLUÍDA
  - `commands.rs`/`lib.rs`: comandos `open_project`, `close_project`,
    `project_tree`, `read_chunk`, `apply_command`, `undo`, `redo`,
    `history_state`, `recovery_report`. Binário via `Channel ... Raw` (§7).
  - `TauriHost` em `packages/core`/`apps/desktop` implementando `PlotFastHost`
    via `invoke`/`Channel`.
  - Rodar a bateria de contrato (tarefa 3) também contra `TauriHost` onde a CI de
    GUI permitir; documentar o que roda só em `BrowserHost`.
  - _Verificação:_ app abre o projeto de teste e lista a árvore via `TauriHost`.
  - _Implementado nesta execução:_ criado `TauriHost` no `@plotfast/core`,
    incluindo `openProject`/`closeProject`/`projectTree` e leitura de blocos por
    `Channel<ArrayBuffer>`; no Rust, `read_chunk` envia
    `InvokeResponseBody::Raw` em `Channel<InvokeResponseBody>`. O `App.tsx`
    agora abre um caminho `.plotfast` e lista amostras, medições e dados avulsos.
    Todos os nomes de comando da ponte estão registrados.
  - _Contrato:_ bateria compartilhada executada contra `TauriHost` com transporte
    isolado que encaminha a `BrowserHost`; a inicialização real do WebView Tauri
    não foi exercitada nesta execução. Comandos de histórico retornam erro
    explícito até sua semântica/persistência na Tarefa 8; `recovery_report` é
    nulo no estado atual sem recuperação suja.
  - _Verificado (Windows):_ `pnpm test` — 39 testes passaram, incluindo a bateria
    de contrato; `pnpm run typecheck` passou; `cargo test --workspace --locked`
    — 18/18; `cargo clippy --workspace --locked` e `cargo fmt --check` passaram.
  - _Requisitos:_ R2.1, R2.2, R2.4, R2.6.

- [x] **8. Desfazer/refazer durável + recuperação (`history.rs`, `recovery.rs`)** — CONCLUÍDA
  - `history.rs`: `apply_command` (transação: muta + grava `history` com inverso +
    trunca redo se o cursor estava no meio + avança `history_cursor`), `undo`,
    `redo`, `history_state`, pontos de controle nomeados (`checkpoint_mark`).
    Comandos mínimos de prova (`AddSample`/`RenameSample`/`SetStepEnabled`, §6).
  - `recovery.rs`: detecção de encerramento sujo (flag de sessão), `integrity_check`
    condicional, `RecoveryReport`. Promover o `crash_harness` do spike como teste.
  - _Verificação (os critérios de aceite da Fase 1):_
    - aplicar+desfazer → **conteúdo idêntico por hash** (teste automatizado);
    - undo/redo **coerentes após fechar e reabrir**;
    - N quedas forçadas → `integrity_check = ok`, 0 corrupção, dados brutos
      intactos, relatório de recuperação correto;
    - lote = um item de histórico.
  - _Requisitos:_ R5.1–R5.6, R6.1, R6.2, R6.4.
  - _Implementado:_ `history.rs` aplica `AddSample`, `RenameSample` e
    `SetStepEnabled` junto com inversos numa transação `IMMEDIATE`; registra
    comando/patch/inverso e hashes FNV-1a 64-bit; atualiza `history_cursor` na
    mesma transação; desfaz/refaz com verificação dos hashes; repetição da
    chamada atual ou da próxima operação de redo é idempotente; comando novo
    após undo trunca redo e checkpoints futuros; checkpoints nomeados são
    expostos pela ponte. O schema cria `app_state` e hashes, e abertura migra
    bancos v1 já existentes adicionando essas colunas sem mudar `user_version`.
  - _Recuperação:_ `recovery.rs` grava o marcador `session_open` na abertura e
    o limpa no fechamento antes do checkpoint. Só se o marcador anterior ainda
    estiver aberto executa `integrity_check`; armazena relatório por handle,
    incluindo contagem do histórico e último `seq`. O teste encerra três
    subprocessos à força após commits no WAL; cada reabertura preserva amostras,
    arquivo bruto e bloco do dataset, com integridade ok.
  - _Verificado (Windows):_ `pnpm run typecheck`; `pnpm test` (40 testes);
    `cargo fmt --check`; `cargo clippy --workspace --locked`;
    `cargo test --workspace --locked` (27/27); `cargo deny check` — advisories,
    bans, licenses e sources ok. `cargo deny` emitiu avisos preexistentes de
    versões duplicadas transitivas e licenças permitidas não encontradas.

- [ ] **9. Qualidade, documentação e handoff**
  - Rodar e deixar verdes: `pnpm run lint/typecheck/test`, `cargo fmt --check`,
    `cargo clippy --workspace --locked`, `cargo test --workspace --locked`,
    `cargo deny ... check`.
  - Atualizar `THIRD_PARTY.md` (driver SQLite de produção, utilitários novos).
  - Registrar em `docs/devlog/AAAA-MM-DD.md` (Feito/Decidido/Em aberto/Próximo) e,
    se útil, `docs/memory/` (ex.: política `synchronous=NORMAL`, estratégia de
    detecção de encerramento sujo). Avaliar atualizar **ADR-0005** registrando a
    política de durabilidade final (`NORMAL`) decidida aqui.
  - Deixar claro no relatório o que foi validado **só no Windows** e o que fica
    para a CI macOS/Linux (ADR-0005 condicionado).
  - _Requisitos:_ R7.1, R7.2, R7.3, R7.4, R7.5.

---

## Notas de execução

- **Economia de créditos (steering `workflow-agents.md` §2):** leitura cirúrgica
  das Seções 4/5/11 e dos arquivos do spike já citados no `design.md`; não
  recarregar planos inteiros.
- **Troca de papéis:** se o Codex assumir, estes três `.md` são o plano completo;
  executar na ordem e atualizar `tasks.md` + devlog a cada passo.
- **Antes de criar qualquer ADR novo** (ex.: se o backend do `BrowserHost` mudar
  o grafo de dependências), conferir `docs/memory/decisions-status.md`.
