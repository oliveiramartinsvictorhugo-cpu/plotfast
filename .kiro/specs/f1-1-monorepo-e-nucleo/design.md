# Design — F1-1: Monorepo real e núcleo de projeto `.plotfast`

> Hierarquia (AGENTS.md §1): `docs/adr/` (ADR-0001, 0004, 0005) >
> `Plano (parte 3) — seção 26.md` (não aplicável aqui) > Seções 4, 5 e 11 do
> plano de criação. Este design materializa, em código de produção, o que o
> Spike F0-4 validou como protótipo.

## 1. Visão geral

A entrega tem três camadas que crescem de baixo para cima:

```
packages/ui · packages/figures · packages/fit   (esqueletos nesta spec)
                      │
                packages/core  ──── interface PlotFastHost (TS) ────┐
                      │                                             │
          packages/sdk (api 1, esqueleto)                          │
                                                                    ▼
  BrowserHost (testes/versão leve)          TauriHost  ─── invoke ──► núcleo Rust
                                                                    (apps/desktop/src-tauri)
                                                                         │
                                                              conexão SQLite quente
                                                               por projeto (.plotfast)
```

- **`PlotFastHost`** é uma interface TypeScript. Ninguém acima dela sabe se o
  runtime é Tauri, navegador ou (futuro) Electron. É a materialização literal da
  decisão 24.6 / ADR-0001: *"se algum critério crítico falhar, o Electron assume
  trocando apenas a ponte"*.
- O **núcleo Rust** é fino (ADR-0001, steering `rust-native.md`): só faz o que a
  interface não pode (SQLite, FS, futuro *sidecar*/chaveiro/updater). Toda a
  lógica de projeto desta spec (conexão quente, árvore, desfazer/refazer,
  recuperação) vive aqui, porque depende do SQLite nativo com WAL.
- **`packages/core`** é o lado TS do núcleo: tipos do modelo de dados, o contrato
  `PlotFastHost`, e os clientes que o resto da interface usa. Não contém SQL.

## 2. Layout do monorepo

Layout já documentado em `apps/README.md` / `packages/README.md` (Pacote de
Arranque Q0); esta spec o materializa.

```
plotfast_desktop/
├─ package.json                 # raiz: scripts lint/typecheck/test; devDeps compartilhadas
├─ pnpm-workspace.yaml          # packages: apps/*, packages/*
├─ pnpm-lock.yaml               # commitado (pnpm install --frozen-lockfile na CI)
├─ tsconfig.base.json           # config TS compartilhada; cada pacote estende
├─ Cargo.toml                   # [workspace] members = ["apps/desktop/src-tauri"]
├─ Cargo.lock                   # commitado (--locked na CI)
├─ apps/
│  └─ desktop/
│     ├─ package.json           # app React/Vite (casca mínima nesta spec)
│     ├─ index.html
│     ├─ vite.config.ts
│     ├─ src/                    # bootstrap React; usa PlotFastHost, não invoke
│     └─ src-tauri/
│        ├─ Cargo.toml          # crate do núcleo (membro do workspace)
│        ├─ tauri.conf.json
│        ├─ capabilities/default.json
│        └─ src/                # project/, host commands, state (ver §5)
└─ packages/
   ├─ core/      # modelo .plotfast (TS), interface PlotFastHost, clientes
   ├─ ui/        # esqueleto
   ├─ figures/   # esqueleto (ADR-0002)
   ├─ fit/       # esqueleto
   └─ sdk/       # esqueleto (api 1)
```

**Decisões de layout:**

- O **workspace Cargo** fica na raiz (`Cargo.toml` com `members =
  ["apps/desktop/src-tauri"]`), não dentro de `src-tauri/`, para que `cargo
  clippy --workspace` e `cargo test --workspace` da raiz vejam tudo e para
  acomodar uma futura crate `packages/core` em Rust sem reescrita. Um
  `packages/core` em Rust **não** é criado nesta spec: a lógica nativa toda cabe
  no crate do núcleo por ora; se for extraída depois, entra como membro.
- `packages/core` é **TypeScript** (modelo de dados + contrato do host). A
  Seção 11 diz que o núcleo é o que "todo pesquisador usa"; o lado TS expõe isso
  à UI, e o Rust é o detalhe de implementação atrás do host.
- `tsconfig.base.json` + `references` do TypeScript ligam os pacotes; `strict`
  ligado em todos.
- Gerenciador: **pnpm workspaces** (Seção 4, "Ferramentas auxiliares").

## 3. A ponte `PlotFastHost`

### 3.1 Contrato (interface TS, em `packages/core`)

A interface declara apenas as operações desta spec; cresce por tarefa. Baseada na
ponte já prototipada no spike (`spikes/f0-4-sqlite-200mb/src/projectHost.ts`),
promovida a produção e completada com desfazer/refazer:

```ts
export interface PlotFastHost {
  // Ciclo de vida (conexão quente no núcleo; o handle identifica o projeto aberto)
  openProject(path: string): Promise<OpenResult>;   // abre, valida, monta árvore
  closeProject(handle: ProjectHandle): Promise<void>; // checkpoint + libera conexão
  projectTree(handle: ProjectHandle): Promise<ProjectTree>; // só metadados

  // Dados sob demanda (binário, nunca JSON de números — Seção 4)
  readChunk(handle: ProjectHandle, datasetId: string, chunkIndex: number): Promise<ArrayBuffer>;

  // Mutação reversível (uma transação; grava history com inverso)
  applyCommand(handle: ProjectHandle, cmd: Command): Promise<CommandResult>;
  undo(handle: ProjectHandle): Promise<UndoRedoResult>;
  redo(handle: ProjectHandle): Promise<UndoRedoResult>;
  historyState(handle: ProjectHandle): Promise<HistoryState>; // posição, nomes de checkpoint

  // Recuperação
  recoveryReport(handle: ProjectHandle): Promise<RecoveryReport | null>; // != null após abertura suja
}
```

- `ProjectHandle` é um identificador opaco (ex.: `string`/UUID) que o host mapeia
  para a conexão quente no núcleo. O webview nunca segura a conexão nem o path
  depois de abrir.
- `Command` é um objeto declarativo com `kind`, `params` e o alvo; o host
  calcula/recebe o inverso. Nesta spec há um conjunto **mínimo** de comandos para
  provar o ciclo (ver §6); os comandos de domínio chegam nas tarefas seguintes.
- Tipos (`OpenResult`, `ProjectTree`, `SampleNode`, `MeasurementNode`,
  `HistoryState`, `RecoveryReport`) herdam os do spike, ajustados: `readChunk`
  devolve `ArrayBuffer` (produção) em vez de `Uint8Array`.

### 3.2 Implementações

| Implementação | Onde | Como | Uso |
| --- | --- | --- | --- |
| `TauriHost` | `packages/core` (ou `apps/desktop`) | `@tauri-apps/api` `invoke` + `Channel` para binário | app real |
| `BrowserHost` | `packages/core` | SQLite em memória (ver §3.3) | Vitest, versão leve, teste de contrato |

**Teste de contrato (R2.4):** uma bateria única roda contra `BrowserHost` sempre
e, onde a CI de GUI permitir, contra `TauriHost`. Garante que as duas
implementações satisfazem o mesmo contrato — é o que torna a troca de runtime
barata.

### 3.3 Backend do `BrowserHost` — a decidir no início da implementação

Duas opções, com trade-off claro; a escolha é a **primeira decisão de
implementação** e vai para ADR se mudar o grafo de dependências:

1. **`sql.js` / SQLite WASM** no `BrowserHost`: mesmo motor SQLite, mesmo
   comportamento de esquema/WAL-ish; o contrato roda de verdade contra SQLite nos
   dois lados. Custo: WASM no bundle de teste, `wa-sqlite`/`sql.js` tem WAL
   limitado em memória. **Recomendado** se o contrato depender de semântica SQL.
2. **Backend em memória puro TS** (mapa de tabelas + history como array): leve,
   sem WASM, suficiente para validar o *contrato* (ordem de undo/redo, igualdade
   por hash do estado lógico). Custo: não exercita o SQLite real — recuperação e
   WAL ficam só no `TauriHost`.

Decisão de partida: **opção 2** para o teste de contrato lógico (barato, sem dep
nova), e a semântica SQLite/WAL/recuperação é validada no lado Rust por testes
nativos (que já existem no spike e serão promovidos). Reavaliar para opção 1 se a
versão leve de navegador virar requisito de produto. Qualquer dependência nova
passa por `cargo deny`/verificação JS + `THIRD_PARTY.md`.

## 4. Esquema `.plotfast` de produção

Parte do esboço da Seção 5 e do esquema de medição do spike (`schema.rs`), agora
como **esquema de produção v1** com `user_version = 1`.

```sql
PRAGMA application_id = 0x504C4654;   -- "PLFT"
PRAGMA user_version   = 1;            -- versão do esquema de produção

CREATE TABLE sample      (id TEXT PRIMARY KEY, name TEXT, formula TEXT,
                          molar_mass_g_mol REAL, mass_mg REAL, notes TEXT);
CREATE TABLE measurement (id TEXT PRIMARY KEY, sample_id TEXT REFERENCES sample(id),
                          technique TEXT, instrument_profile TEXT, acquired_at TEXT, meta_json TEXT);
CREATE TABLE raw_file    (id TEXT PRIMARY KEY, measurement_id TEXT REFERENCES measurement(id),
                          name TEXT, sha256 TEXT, size_bytes INTEGER,
                          storage TEXT CHECK (storage IN ('embedded','linked')), link_path TEXT, content BLOB);
CREATE TABLE dataset     (id TEXT PRIMARY KEY, raw_file_id TEXT REFERENCES raw_file(id),
                          importer TEXT, importer_version TEXT, columns_json TEXT,
                          n_rows INTEGER, n_chunks INTEGER, chunk_bytes INTEGER);
CREATE TABLE dataset_chunk (dataset_id TEXT REFERENCES dataset(id), chunk_index INTEGER,
                          bytes BLOB, PRIMARY KEY (dataset_id, chunk_index));
CREATE TABLE step        (id TEXT PRIMARY KEY, dataset_id TEXT REFERENCES dataset(id),
                          position INTEGER, kind TEXT, kind_version INTEGER, params_json TEXT, enabled INTEGER);
CREATE TABLE analysis    (id TEXT PRIMARY KEY, dataset_id TEXT REFERENCES dataset(id),
                          model_id TEXT, model_version TEXT, engine TEXT, settings_json TEXT, result_json TEXT);
CREATE TABLE figure      (id TEXT PRIMARY KEY, spec_json TEXT, preset TEXT);
CREATE TABLE history     (seq INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT,
                          command TEXT, patch_json TEXT, inverse_json TEXT);
-- Produção acrescenta ao esboço do spike:
CREATE TABLE history_cursor (id INTEGER PRIMARY KEY CHECK (id=0), position INTEGER); -- ponteiro undo/redo
CREATE TABLE checkpoint_mark (name TEXT PRIMARY KEY, seq INTEGER REFERENCES history(seq), created_at TEXT);
```

**Mudanças frente ao esboço (Seção 5) e ao esquema do spike:**

- **`dataset_chunk`** em blocos de **256 KiB** (ADR-0005; confirmado pelo spike),
  arrays nunca em JSON. `dataset.n_chunks`/`chunk_bytes` descrevem a divisão.
- **`history_cursor`**: o esboço da Seção 5 só tem `history` append-only. Para
  refazer durável (R5.4), é preciso persistir **a posição** do ponteiro, não só a
  pilha. Redo = comandos acima do cursor ainda não descartados. Decisão: manter
  `history` como log imutável e um cursor separado; aplicar um comando novo com o
  cursor no meio **trunca** o redo (semântica de editor padrão).
- **`checkpoint_mark`**: pontos de controle nomeados (R5.5 / Seção 5).
- `storage IN ('embedded','linked')`: dado bruto embutido por padrão, ligado só
  se gigante (Seção 5); dado bruto é imutável (invariante).

**Durabilidade (ADR-0005 pede política explícita):** `journal_mode = WAL` +
`synchronous = NORMAL`. Justificativa: com WAL, `NORMAL` só arrisca perder a(s)
última(s) transação(ões) não-checkpointed numa queda do SO (não em `kill` de
processo), e nunca corrompe; é o par recomendado e o que o spike mediu (0,16 ms/
commit, 45 quedas sem falha). `FULL` custaria um `fsync` por commit sem ganho
contra `kill` de processo. O "salvamento contínuo" da Seção 5 (grava a cada
alteração) fica barato com esse par. Registrar no ADR-0005 que a política final é
`NORMAL`.

## 5. Núcleo Rust (`apps/desktop/src-tauri/src/`)

Estrutura promovida do spike, reorganizada para produção:

| Módulo | Responsabilidade | Origem no spike |
| --- | --- | --- |
| `state.rs` | `ProjectRegistry`: mapa `ProjectHandle → HotConnection` (estado gerenciado Tauri). **Conexão quente**. | novo (o spike reabria por comando) |
| `project.rs` | `open_with_wal`, PRAGMAs, `write_header`, `read_application_id`, `integrity_ok`, `open_chunk_blob` | `project.rs` |
| `schema.rs` | esquema de produção v1 + `history_cursor`/`checkpoint_mark` | `schema.rs` (esboço) |
| `tree.rs` | `open_validated`, `build_tree` (só metadados), `read_dataset_chunk` | `tree.rs` |
| `history.rs` | `apply_command` (transação: muta + grava history + move cursor), `undo`, `redo`, `history_state`, pontos de controle | `save.rs` (`apply_change`) estendido |
| `recovery.rs` | detecção de encerramento sujo, `integrity_check` condicional, relatório | `recovery.rs` |
| `commands.rs` / `lib.rs` | comandos Tauri que a ponte chama; sem lógica de negócio | `lib.rs` |

### 5.1 Conexão quente (`state.rs`) — o coração desta spec

```rust
pub struct HotConnection { conn: Mutex<Connection>, path: PathBuf, read_only: bool }
pub struct ProjectRegistry { open: Mutex<HashMap<ProjectHandle, Arc<HotConnection>>> }
```

- `open_project` abre a conexão **uma vez**, valida, monta a árvore, guarda no
  registro e devolve o `ProjectHandle`. Comandos seguintes pegam a conexão do
  registro (sem reabrir) — elimina os ~6 ms/commit do spike.
- `close_project` faz `wal_checkpoint(TRUNCATE)` e remove do registro (libera a
  conexão; não vaza ao abrir outro projeto — R3.5).
- Escritas serializadas pelo `Mutex` (coerente com a serialização de escrita do
  próprio SQLite — R3.6). Concorrência entre janelas: fora de escopo além de "não
  corromper".

### 5.2 Abertura e migração

1. `open_with_wal(path)` → WAL + `synchronous=NORMAL`.
2. Ler `application_id`; `!= 0x504C4654` → `Err(NotPlotfast)`.
3. Ler `user_version`: `> 1` → abrir **somente leitura** + `SchemaTooNew` (aviso,
   não erro fatal); `< 1` → porta de migração (stub nesta spec); `== 1` → ok.
4. `integrity_check` **não** roda aqui no caminho feliz (domina 223 ms). Só roda
   se §5.3 detectar encerramento sujo.
5. `build_tree` (só metadados) → `OpenResult { tree, open_ms }`.

### 5.3 Recuperação (`recovery.rs`)

- Detecção de encerramento sujo: presença de `-wal`/`-shm` com marcador, ou um
  flag de "em uso" que a abertura limpa no fechamento limpo (decisão de
  implementação; a mais simples que seja confiável). Estratégia de partida:
  gravar um `app_state` de sessão (ex.: tabela/PRAGMA leve) marcado "aberto" na
  abertura e "fechado" no `close_project`; achar "aberto" na abertura = sujo.
- Se sujo: rodar `integrity_check`; o SQLite/WAL já descarta a transação pela
  metade (R6.1). Montar `RecoveryReport { integrity_ok, history_count,
  last_committed_change, message }` e devolvê-lo via `recoveryReport`.
- Teste repetível: promover o `crash_harness`/`crash_test` do spike (45 quedas,
  0 falhas) como teste de produção.

### 5.4 Desfazer/refazer (`history.rs`)

- `apply_command(cmd)`: numa transação única — (a) aplica a mutação; (b) calcula
  o inverso; (c) insere em `history`; (d) se o cursor estava no meio, descarta o
  redo (apaga `history` acima do cursor dentro da mesma transação); (e) avança
  `history_cursor`.
- `undo`: lê o comando na posição do cursor, aplica `inverse_json`, recua o
  cursor. `redo`: lê o comando acima do cursor, reaplica `patch_json`, avança.
- **Lote = um comando** (R5.6): o `Command` pode carregar um `patch`/`inverse`
  que cobre muitas linhas; é um único `seq`.
- **Igualdade por hash (R5.3):** o teste serializa o estado relevante (ou
  `PRAGMA data_version` + hash das tabelas de conteúdo) antes de `applyCommand` e
  depois de `undo`, e exige igualdade. É o critério de aceite da Fase 1.

## 6. Comandos mínimos para provar o ciclo (não são os de domínio)

Para validar aplicar/desfazer/refazer de ponta a ponta **sem** entrar no escopo
de importação/tabela/figura, esta spec implementa um conjunto pequeno de comandos
já presentes no modelo e reversíveis de forma óbvia:

- `AddSample { id, name, formula? }` ↔ inverso `RemoveSample { id }`.
- `RenameSample { id, from, to }` ↔ `RenameSample { id, to, from }`.
- `SetStepEnabled { stepId, enabled }` ↔ `SetStepEnabled { stepId, !enabled }`
  (requer um step pré-existente no projeto de teste).

São suficientes para o critério "conteúdo idêntico por hash após aplicar+desfazer"
e para o teste de durabilidade. Os comandos de domínio reais (importar dataset,
editar células, aplicar passo de curva, criar figura) entram nas tarefas F1
seguintes, reusando `apply_command`.

## 7. Fronteira de privilégio (Tauri capabilities)

- `capabilities/default.json`: apenas `core:default` + os comandos do núcleo
  desta spec. **Sem rede, sem shell, sem FS além do diálogo de abrir/salvar** (o
  diálogo de arquivo pode entrar aqui ou na tarefa de casca — decidir; o mínimo é
  abrir um caminho que o usuário escolheu).
- Nenhum conteúdo remoto no webview (Seção 4).
- Binário grande cruza via `Channel<InvokeResponseBody>::Raw` (lição da Tarefa 5
  do Spike F0-3: `Channel<Vec<u8>>` vira JSON; `Raw` dá `ArrayBuffer`).

## 8. Testes (R7)

| Teste | Camada | Herança |
| --- | --- | --- |
| Contrato do host (undo/redo, árvore, erros) | Vitest contra `BrowserHost` | novo |
| Roundtrip header + rejeição de `application_id` | `cargo test` | spike `project.rs` |
| Árvore só-metadados sem materializar BLOB | `cargo test` + `open_bench` | spike `tree.rs` |
| Commit incremental barato | `cargo test` + `save_bench` | spike `save.rs` |
| Aplicar+desfazer → hash idêntico | `cargo test` | novo (critério Fase 1) |
| Durabilidade undo/redo pós-reabrir | `cargo test` | spike |
| Recuperação pós-kill (N quedas) | `crash_harness` | spike `recovery.rs` |

`cargo fmt --check`, `cargo clippy --workspace --locked`, `cargo deny ... check`,
`pnpm run lint/typecheck/test` limpos (R7.1).

## 9. Riscos e pontos em aberto

- **Multiplataforma (a conferir):** tudo do spike foi medido só no Windows
  (MSVC/WebView2). macOS/WKWebView e Linux/WebKitGTK ficam para a CI; ADR-0005
  continua condicionado. Não afirmar o que não foi medido.
- **Detecção de encerramento sujo:** a estratégia do flag de sessão (§5.3)
  precisa ser confirmada como confiável contra `kill` no pior momento; o harness
  do spike cobre isso, mas revisar a escolha do marcador.
- **`BrowserHost` sem SQLite real** (§3.3, opção 2) não exercita WAL/recuperação;
  essa semântica fica coberta só no lado Rust — aceitável, registrado.
- **Driver SQLite de produção:** partir de `rusqlite` 0.44 (`bundled` + `blob` +
  `wal`), como o spike (MIT; `cargo deny` limpo). Confirmar versão no momento da
  implementação e registrar em `THIRD_PARTY.md`.
- **Workspace Cargo na raiz** convive com os crates dos spikes em `spikes/`:
  garantir que os spikes **não** entrem como membros do workspace de produção
  (continuam isolados).
