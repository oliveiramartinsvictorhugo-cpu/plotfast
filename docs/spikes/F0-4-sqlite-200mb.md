# Spike F0-4 — Projeto `.plotfast` (SQLite) de 200 MB (relatório)

Status: **em andamento** (Tarefas 1–8 concluídas; Tarefa 9 pendente).
Última atualização: 2026-12-15.
Protótipo: `spikes/f0-4-sqlite-200mb/` (casca Tauri isolada).
Spec: `.kiro/specs/f0-4-sqlite-200mb/`.

## 1. Objetivo e critérios

Validar que um `.plotfast` SQLite de **~200 MB** abre rápido, salva de forma
incremental (WAL) e se recupera após fechamento à força (Seções 4 e 5 do plano).

| # | Critério do gate | Alvo | Estado |
| --- | --- | --- | --- |
| 1 | `.plotfast` ~200 MB reprodutível, `application_id`/`user_version`, BLOB em blocos | semente fixa | **OK** (200,1 MB; SHA-256 reprodutível) |
| 2 | Abertura rápida (open → árvore só metadados, sem materializar BLOB) | ordem de ~1 s | **OK** (mediana 223 ms; árvore 0,9 ms) |
| 3 | Salvamento incremental em WAL (regrava só páginas afetadas) | commit em ~ms | **OK** (mediana 0,16 ms; 780× menos que reescrever) |
| 4 | Recuperação após kill (integrity_check ok, sem transação pela metade) | ≥N quedas | **OK** (45 quedas, 0 falhas; dados brutos intactos) |
| 5 | Desfazer/refazer sobrevivem a reabrir | coerente | **OK** (history coerente pós-queda) |
| 6 | BLOB em blocos + decisão de compressão | com números | **OK** (256 KiB; sem compressão — ganho ~10% não compensa) |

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
- **Resolvido:** ADR-0004 (2026-12-15) permite MPL-2.0 para dependências
  transitivas não modificadas; `deny.toml` recebeu `MPL-2.0` na allow-list.
  `cargo deny ... check` passou a dar **advisories ok, bans ok, licenses ok,
  sources ok** (exit 0) no grafo com Tauri. Deps MPL registradas em
  `THIRD_PARTY.md`.

## 4. Tarefa 3 — Gerador determinístico do `.plotfast` ~200 MB — CONCLUÍDA

### Entregue
- `src-tauri/src/schema.rs`: esboço de esquema da Seção 5 (`sample`,
  `measurement`, `raw_file`, `dataset`, `step`, `analysis`, `figure`,
  `history`) + `dataset_chunk` (arrays em **BLOB por blocos**, Opção B do design;
  `CHUNK_BYTES = 256 KiB`).
- `src-tauri/src/gen.rs`: gerador determinístico (PRNG SplitMix64, sem crate
  externa). Séries x/y suaves (2 gaussianas + linha de base + ruído ±0,5%),
  float64 LE, divididas em blocos. `raw_file.content` sintético embutido.
  Timestamps **fixos** (determinismo, sem `CURRENT_TIMESTAMP`). Geração em uma
  transação única; arquivo limpo antes de gerar.
- `src-tauri/src/bin/gen_project.rs`: binário que gera, relata tamanho/SHA-256
  e avisa se sair do alvo 200 MB ± 10 MB.
- `sha2` 0.11 adicionada (MIT OR Apache-2.0) só para o SHA-256 do relatório;
  registrada em `THIRD_PARTY.md`.

### Composição padrão (`GenConfig::default`)
- seed `5786076947855441924` (= `0x504C465400000004`).
- 5 amostras × 4 medições = **20 datasets**; **650.000 pontos** (x,y) por dataset.
- Payload de arrays: 20 × 650.000 × 2 × 8 B = **198,4 MB**; `raw_file` 20 × 64 KiB.

### Medido (Windows, build release)
- **Tamanho:** 200,1 MB (**209.842.176 bytes**) — dentro do alvo 200 MB ± 10 MB.
- **Reprodutível:** duas gerações → **mesmo SHA-256**
  `82d4cfadad315382b77194318b15085f6de6817ff5fa268235f05c7c0a2eee7e`
  (conferido pelo próprio binário e por `Get-FileHash` do PowerShell).
- **`application_id`/`user_version`** corretos (conferido por teste).
- **Tempo de geração:** ~2,8 s (release).
- **Testes:** `cargo test` → **6/6** (inclui `same_seed_same_bytes` byte a byte,
  `different_seed_differs`, contagem de linhas e nº de blocos). `cargo clippy
  --all-targets` sem avisos; `cargo fmt --check` exit 0; `cargo deny ... check`
  exit 0.

### Nota de reprodutibilidade
O SHA-256 idêntico depende de: transação única, ordem de inserção fixa,
timestamps fixos e ausência de rowids aleatórios. Vale na **mesma plataforma**;
divergência entre SOs (se houver) será registrada nas Tarefas 8/9. Só Windows
nesta sessão.

## 5. Tarefa 4 — Abertura rápida + árvore só-metadados — CONCLUÍDA

### Entregue
- `src-tauri/src/tree.rs`:
  - `open_validated(path)`: abre com WAL + `synchronous=NORMAL`, confere
    `application_id` (valor errado → `NotPlotfast`) e `integrity_check`
    (falha → `IntegrityFailed`). Trata o arquivo como **não confiável** na
    abertura (fronteira de confiança, Seção 4).
  - `build_tree(conn)`: monta a árvore (amostras → medições, com `technique`,
    `instrument_profile`, `acquired_at`, `dataset_id`, `n_rows`, `n_chunks`)
    lendo **só colunas de metadados** — nenhuma consulta toca
    `raw_file.content` nem `dataset_chunk.bytes`.
  - `read_dataset_chunk(conn, dataset_id, i)`: lê **um** bloco sob demanda por
    I/O incremental de BLOB (`blob_open`), sem carregar os demais.
- `src-tauri/src/lib.rs`: comandos `open_project` (devolve `OpenResult` com a
  árvore + `open_ms`), `project_tree`, `read_chunk`. Ponte TS `projectHost.ts`
  atualizada com os tipos correspondentes.
- `src-tauri/src/bin/open_bench.rs`: mede "open → árvore pronta" sem GUI
  (a medição na janela WebView2 é a Tarefa 8).

### Medido (Windows, build release, arquivo de 200,1 MB, 7 repetições)
- **open → árvore (total):** min 216,7 ms | **mediana 223,0 ms** | max 331,3 ms
  — muito abaixo do alvo de ~1 s.
- **Atribuição do tempo:**
  - **árvore (só metadados):** mediana **0,91 ms** — confirma que a montagem da
    árvore **não** materializa BLOBs.
  - **open + validate (inclui `integrity_check`):** mediana **222,0 ms** —
    domina o total.
- **Leitura lazy de 1 bloco (256 KiB) sob demanda:** **0,29 ms** — prova de que
  os arrays são lidos por bloco, fora da abertura.

### Achado — `integrity_check` domina a abertura
O `PRAGMA integrity_check` percorre todas as páginas do arquivo (~200 MB), o que
responde por ~99% do tempo de abertura (222 ms de 223 ms). A montagem da árvore
em si é ~1 ms. Consequência de design para a Fase 1 (dedução minha, a decidir):
rodar `integrity_check` completo **apenas após recuperação de fechamento à
força** (Tarefa 6), e não em toda abertura, deixaria a abertura normal
praticamente instantânea. Para o gate do spike, mesmo com o `integrity_check`
em toda abertura, 223 ms já cumpre "abertura rápida". Registrado para a Tarefa 7
reavaliar (abertura vs. integridade) e para a decisão final.

### Testes e verificação
`cargo test` → **9/9** (inclui `open_rejects_non_plotfast`,
`tree_has_metadata_and_counts`, `lazy_chunk_read_matches_first_bytes`).
`cargo clippy --all-targets` sem avisos; `cargo fmt --check` exit 0; `cargo deny
… check` exit 0; `pnpm run build` (tsc+vite) exit 0; `cargo build --all-targets`
sem avisos. Só Windows nesta sessão (WebView2 e macOS/Linux = Tarefas 8/9).

## 6. Tarefa 5 — Salvamento incremental em WAL — CONCLUÍDA

### Entregue
- `src-tauri/src/save.rs`:
  - `apply_change(conn, dataset_id, n)`: uma **transação única** que insere um
    `step`, uma `figure` e uma linha de `history` com **comando e inverso**
    (reversibilidade, AGENTS.md §3); `commit`. Parâmetros, não arrays
    (processamento não destrutivo, Seção 5).
  - `checkpoint_truncate(conn)`: `wal_checkpoint_v2(TRUNCATE)` — devolve as
    frames ao arquivo e **zera** o `-wal`. Política: em pontos lógicos
    (ex.: ao fechar), não a cada alteração.
- `src-tauri/src/lib.rs`: comandos `apply_change` (devolve ids + `commit_ms`) e
  `checkpoint`. Ponte `projectHost.ts` atualizada.
- Feature `wal` adicionada ao `rusqlite` (só expõe `wal_checkpoint_v2`; nenhuma
  crate nova — `cargo deny` segue limpo).
- `src-tauri/src/bin/save_bench.rs`: medição sem GUI.

### Medido (Windows, build release, arquivo de 200,1 MB, 200 alterações)
- **Commit incremental (por alteração):** min 0,102 ms | **mediana 0,158 ms** |
  max 8,26 ms. **Independente dos 200 MB** — o custo é o das poucas páginas
  tocadas, não do arquivo inteiro.
- **Crescimento do `-wal`:** 0 → **~4,05 MiB** após 200 alterações
  (~20 KiB/alteração).
- **Checkpoint TRUNCATE:** **3,98 ms**; `-wal` volta a **0 KiB**. (O retorno
  `frames log=0` indica que o `wal_autocheckpoint` padrão já havia esvaziado o
  log antes do checkpoint manual; o TRUNCATE então só encolhe o arquivo
  `-wal` — comportamento esperado.)
- **Referência — reescrever o arquivo inteiro:** copiar os 200,1 MB leva
  **123 ms**, **~780×** o commit incremental mediano. É a evidência de que o
  salvamento **não** reescreve o projeto a cada alteração.

### Durabilidade
Teste `change_is_durable_across_reopen`: uma alteração confirmada (sem checkpoint
manual) **sobrevive** a fechar e reabrir a conexão — base do "salvamento
contínuo" (Seção 5). A durabilidade após **kill** (fechamento à força) é a
Tarefa 6.

### Verificação
`cargo test` → **12/12** (3 novos: `apply_change_inserts_step_figure_history`,
`change_is_durable_across_reopen`, `checkpoint_truncate_shrinks_wal`). `cargo
clippy --all-targets` sem avisos; `cargo fmt --check` exit 0; `cargo deny …
check` exit 0; `cargo build --all-targets` sem avisos; `pnpm run build` exit 0.
Só Windows (WebView2/macOS/Linux = Tarefas 8/9).

## 7. Tarefa 6 — Recuperação após fechamento à força — CONCLUÍDA

### Entregue
- `src-tauri/src/recovery.rs`:
  - `raw_data_fingerprint(conn)`: SHA-256 **só dos dados brutos**
    (`raw_file.content` + `dataset_chunk.bytes`, ordem fixa) — prova de que uma
    queda não altera os arrays originais.
  - `reopen_and_report(path)`: abre com WAL (recupera do `-wal`), roda
    `integrity_check`, conta `history` e devolve a última alteração confirmada
    + mensagem do que foi recuperado/descartado.
  - `last_committed_change`, `history_is_coherent`.
- `src-tauri/src/bin/crash_harness.rs`: processo gravador que **se mata com
  `std::process::abort()`** (fechamento à força: sem destrutores, sem fechar a
  conexão) em três pontos — `before-commit`, `after-commit`,
  `during-checkpoint`. Grava a expectativa (maior `n` confirmado) antes de
  abortar.
- `src-tauri/src/bin/crash_test.rs`: controlador que roda o harness como
  processo filho ≥N vezes por ponto e, após cada queda, reabre e verifica.
- `lib.rs`: comando `reopen_and_report` devolve `RecoveryReport`; ponte
  `projectHost.ts` atualizada.

### Nota sobre o "kill"
O harness usa `std::process::abort()`, que encerra o processo **abnormalmente**
(exit `0xC0000409` medido no Windows), sem rodar destrutores nem fechar a
conexão SQLite — equivale a um kill para o modelo de durabilidade (o SO ainda
tem o arquivo; o WAL recupera na reabertura). É determinístico e reprodutível em
CI, diferente de um `taskkill` externo em corrida com a escrita.

### Medido (Windows, build release) — GATE OK
- **45 quedas** (15 por ponto: `before-commit`, `after-commit`,
  `during-checkpoint`), **0 falhas**. Em todas:
  - `integrity_check == ok`;
  - **dados brutos inalterados** — fingerprint SHA-256 estável
    (`d487a71e…`) antes e depois de cada queda;
  - **nenhuma transação pela metade**: o `step` da transação em voo do
    `before-commit` **nunca** sobreviveu;
  - **nenhuma perda**: a última alteração confirmada por cada execução estava
    presente na reabertura;
  - `history` coerente (último registro com comando e inverso).
- O `history` cresceu de forma monotônica entre execuções (51, 111 entradas nos
  exemplos), confirmando que cada execução de fato confirmou novas linhas e
  **chegou** ao ponto de aborto (não falhou antes).

### Desfazer/refazer entre sessões (critério 5)
`reopen_and_report` + `history_is_coherent` confirmam que a pilha de `history`
(comando + inverso) sobrevive à queda e fica coerente na reabertura, de modo que
desfazer/refazer podem continuar do ponto esperado. O spike valida a
**persistência** do histórico; aplicar o inverso (executar o desfazer) é da
Fase 1.

### Verificação
`cargo test` → **14/14** (2 novos de `recovery`:
`raw_fingerprint_stable_across_changes`, `report_counts_committed_changes`).
`crash_test` → 45/45 OK. `cargo clippy --all-targets` sem avisos; `cargo fmt
--check` exit 0; `cargo deny … check` exit 0; `cargo build --all-targets` sem
avisos; `pnpm run build` exit 0. Só Windows (macOS/Linux = Tarefas 8/9).

## 8. Tarefa 7 — Tamanho de bloco e compressão — CONCLUÍDA

### Método
`src-tauri/src/bin/blob_bench.rs` (esquema isolado, não mexe no de produção):
para cada combinação de **tamanho de bloco** (64 KiB / 256 KiB / 1 MiB) ×
**compressão** (nenhuma / `zstd`-3), constrói um `.plotfast` com ~50 MB de
arrays (10 datasets × 327.680 pontos, mesma curva suave + ruído do gerador) e
mede: tamanho do arquivo (→ razão), abertura+validação, leitura aleatória de 1
bloco (inclui descompressão, 500 leituras) e commit incremental (mediana de 100).
Crate `zstd` 0.14 (BSD-3-Clause) adicionada; `cargo deny` passou limpo.

### Medido (Windows, build release, payload ~50 MB)

| bloco | compress | arquivo MB | razão | abrir ms | leit. bloco ms | commit ms |
| --- | --- | --- | --- | --- | --- | --- |
| 64 KiB | nenhuma | 50,4 | 1,00 | 55,3 | 0,308 | 0,072 |
| 64 KiB | zstd-3 | 46,5 | 1,08 | 53,6 | 0,353 | 0,077 |
| 256 KiB | nenhuma | 50,1 | 1,00 | 53,9 | 0,445 | 0,071 |
| 256 KiB | zstd-3 | 45,7 | 1,10 | 48,9 | 0,815 | 0,075 |
| 1 MiB | nenhuma | 50,1 | 1,00 | 52,4 | 1,86 | 0,075 |
| 1 MiB | zstd-3 | 45,2 | 1,11 | 48,1 | 2,97 | 0,075 |

### Leitura dos números
- **Compressão rende pouco (~1,08–1,11×, só 8–11% menor).** Séries float64 com
  ruído por ponto têm alta entropia nos bits baixos da mantissa; o zstd comprime
  bem a coluna x (monotônica), mas quase nada a coluna y ruidosa.
- **Bloco menor → leitura aleatória por bloco mais rápida** (64 KiB 0,31 ms vs.
  1 MiB 1,86 ms), pois ler um bloco materializa o bloco inteiro. Com compressão
  o custo de descompressão cresce com o bloco (1 MiB zstd = 2,97 ms, ~1,6× o
  sem compressão).
- **Commit é plano (~0,07 ms)** em todas as combinações — não toca os blocos.
- **Abertura** é parecida (~48–55 ms para 50 MB), levemente menor com
  compressão (menos bytes para ler/`integrity_check`).

### Decisão
- **Tamanho de bloco: 256 KiB.** Equilíbrio entre overhead de linhas (64 KiB
  gera 4× mais linhas) e custo de leitura parcial (1 MiB lê blocos grandes só
  para pegar uma faixa). 64 KiB tem a leitura mais rápida, mas mais linhas/índice;
  256 KiB é o meio-termo e já era o ponto de partida do design.
- **Compressão: NENHUMA (por ora).** O ganho de ~10% no tamanho não compensa
  (a) dobrar a latência de leitura aleatória a 256 KiB, (b) a dependência extra
  (`zstd`/C) e (c) a complexidade de um caminho de descompressão em toda leitura
  de array. Fica como **opção reavaliável na Fase 1** se o perfil real de dados
  comprimir melhor (ex.: dados sem ruído ou inteiros) ou se o tamanho em disco
  virar restrição.

### Ressalva honesta
A razão de compressão depende do perfil dos dados. O perfil sintético usa ruído
uniforme por ponto (±0,5%), que é o **pior caso** para compressão de float. Dados
reais com menos ruído ou colunas inteiras podem comprimir bem mais; por isso a
decisão de "nenhuma" é **reavaliável**, não definitiva. O `zstd` fica integrado
no `blob_bench` para remedir quando houver dados reais (`plotfast-test-data`).

## 9. Tarefa 8 — Medição na janela WebView2 real (via `PlotFastHost`) — CONCLUÍDA

### Método
Autobench automático na abertura da janela, ligado por `PLOTFAST_AUTOBENCH`
(espelha o Spike F0-3). `src/bench.ts` mede pela ponte `PlotFastHost`:
1. `bench_prepare` gera o `.plotfast` de ~200 MB e devolve o caminho;
2. open → árvore (7 reps, round-trip JS→Rust→JS via `open_project`);
3. commit incremental (50 reps via `apply_change`, mediana de `commitMs`);
4. ciclo kill → reabrir + relatório via `simulate_crash_and_report` (o núcleo
   lança o `crash_harness` real, que confirma e se mata com `abort()`, depois
   `reopen_and_report`).
Resultado gravado em `bench/webview2.json` por `save_bench`.

### Medido (WebView2 — Edge/Chromium 159, Windows)

| Métrica | WebView2 (ponte) | Headless (bin) |
| --- | --- | --- |
| open → árvore (mediana) | **225,2 ms** (min 220 / max 237) | 223 ms |
| commit incremental (mediana) | **6,03 ms** (min 1,84) | 0,16 ms |
| kill → reabrir + relatório | `integrity_ok=true`, **258 ms** | 45/45 quedas ok |

- **Abertura:** 225 ms pela ponte vs. 223 ms headless — praticamente idêntico; a
  ponte Tauri não adiciona custo perceptível, e o `integrity_check` domina em
  ambos (como na Tarefa 4). Confirma "abertura rápida" na janela real.
- **Ciclo de queda:** o `crash_harness` foi lançado de verdade pelo núcleo e se
  matou com `abort()`; a reabertura pela ponte deu `integrity_check == ok` e
  relatório coerente (74 entradas de history, última confirmada presente,
  transação não confirmada descartada). Confirma a recuperação na janela real.

### Diferença no commit (6,03 ms na ponte vs. 0,16 ms headless) — explicada
Não é custo da ponte. No `save_bench` headless **uma** conexão fica aberta pelas
200 alterações (cache de página quente, WAL já ativo). Já o comando
`apply_change` **reabre** a conexão a cada chamada (`open_validated`), então cada
commit paga a reabertura + cache frio + reativação do WAL. A diferença mede o
modelo "um comando = uma conexão nova" do spike, não o custo real de um commit
(que o headless isola em 0,16 ms). **Consequência de design para a Fase 1
(dedução minha):** manter a conexão do projeto **aberta** no núcleo (uma por
projeto) em vez de reabrir por comando — elimina esse custo e aproxima o commit
na UI do número headless. Fora do escopo do spike corrigir isso.

### Verificação e robustez
- `bench/webview2.json` gerado na janela real, sem arquivo de erro.
- Bug corrigido durante a tarefa: o React StrictMode (dev) monta o efeito duas
  vezes → duas execuções do autobench colidiam em ids de `apply_change`
  (`UNIQUE constraint failed`). Resolvido com guarda síncrona em `maybeAutoBench`
  e base de id única por execução.
- `cargo test` 14/14; `cargo clippy --all-targets` limpo; `cargo fmt --check`
  exit 0; `cargo deny … check` exit 0 (nenhuma crate nova); `pnpm run build`
  exit 0. O `bench/` é artefato (gitignored).

### Pendente (Tarefa 9)
macOS (WKWebView) e Linux (WebKitGTK/Ubuntu 22.04) — sem runner nesta sessão;
medir na CI. Veredito final do spike + ADR do formato de projeto = Tarefa 9.
