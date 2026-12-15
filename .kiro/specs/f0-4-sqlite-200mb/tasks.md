# Tasks — Spike 4 (`F0-4`): Projeto `.plotfast` (SQLite) de 200 MB

> Experimento de viabilidade isolado. Marque o status aqui e sincronize `docs/devlog/AAAA-MM-DD.md` ao concluir ou pausar, para que o Codex possa retomar/revisar (AGENTS.md §2, steering §1). Dados apenas sintéticos — nenhum dado de fabricante (AGENTS.md §3). O `.plotfast` de 200 MB não é versionado (gitignore).

- [x] 1. Escolher e registrar o driver SQLite em Rust. — preferir driver que empacote o SQLite oficial (C) pelo comportamento documentado de WAL/`integrity_check` (ex.: `rusqlite`/`libsqlite3`); confirmar as assinaturas de abertura, PRAGMA, checkpoint e BLOB incremental na doc do driver (marcadas "a conferir" no `design.md` §1/§2). Rodar `cargo deny check` e registrar em `THIRD_PARTY.md`. Steering `rust-native.md`.
  - Gate da tarefa: driver escolhido compila; `cargo deny` sem violação de licença; entrada em `THIRD_PARTY.md`.
  - **Escolha:** `rusqlite` 0.44 (MIT) com features `bundled` (amalgamação oficial do SQLite C, domínio público, via `libsqlite3-sys` 0.41 MIT) + `blob` (I/O incremental). Alternativa pure-Rust como plano B; descartada pois o spike mede recovery real do WAL.
  - **"A conferir" resolvidos** (doc via Context7 `/websites/rs_rusqlite_rusqlite` + código que compila): PRAGMAs por `pragma_update`/`pragma_update_and_check`/`pragma_query` (`journal_mode=WAL` retorna o modo; `synchronous`, `application_id`, `user_version`, `integrity_check`); BLOB incremental por `blob_open(MAIN_DB, …)` + `read_at`/`write_at`.
  - **Entregue:** `spikes/f0-4-sqlite-200mb/src-tauri/` (Cargo.toml + `src/lib.rs` de verificação, com `license="Apache-2.0"`/`publish=false`); `THIRD_PARTY.md` (tabela Rust do Spike F0-4); `spikes/f0-4-sqlite-200mb/.gitignore` (não versiona `*.plotfast`/`target`); `docs/spikes/F0-4-sqlite-200mb.md` §Tarefa 1.
  - **Verificado (rodei):** `cargo test` → **3/3** (`header_roundtrip_and_integrity`, `incremental_blob_read`, `wal_mode_on_file`); `cargo clippy --all-targets` limpo; `cargo fmt --check` limpo; `cargo deny --config deny.toml check` → **advisories ok, bans ok, licenses ok, sources ok** (exit 0). Só Windows; `bundled` compila o SQLite C com MSVC. `cargo-deny` 0.22.3 instalado nesta máquina.

- [x] 2. Scaffold da casca Tauri 2 mínima em `spikes/f0-4-sqlite-200mb/`. — React + Vite + TS; `src-tauri/` com núcleo Rust fino atrás de `PlotFastHost` (comandos `open_project`, `project_tree`, `apply_change`, `reopen_and_report`); sem capability de rede, só FS local do projeto. Espelhar o scaffold do F0-1/F0-3.
  - Gate da tarefa: `pnpm install` + `pnpm run build` (tsc+vite) ok; `cargo build` sem erros/avisos.
  - **Entregue:** frontend React/Vite/TS (`src/`, botão `PlotFastHost.ping()` em `src/projectHost.ts`); núcleo Rust (`src-tauri/src/lib.rs`) com os 5 comandos (`open_project` já valida WAL/`application_id`/`integrity_check`; `project_tree`/`apply_change`/`reopen_and_report` são stubs explícitos → Tarefas 4–6); helpers de PRAGMA/BLOB em `src-tauri/src/project.rs`. `tauri.conf.json` (porta 5174), `build.rs`, `main.rs`, ícones, `capabilities/default.json` só `core:default` (sem rede). README do spike.
  - **Verificado (rodei):** `pnpm install` + `pnpm run build` → exit 0; `cargo build` → **Finished, 0 erros/0 avisos**; `cargo test` → **3/3**; `cargo clippy --all-targets` sem avisos; `cargo fmt --check` exit 0; `gen/schemas/desktop-schema.json` gerado. Só Windows.
  - **Achado (surfaço ao usuário):** `cargo deny check` no grafo **com Tauri** falha em `licenses` por **MPL-2.0** (`cssparser`, `selectors`, `dtoa-short`, `option-ext` — stack de webview do Tauri), que não está na allow-list de `deny.toml`. **Pré-existente** (o grafo do F0-3 falha igual) e **não introduzido** por esta tarefa. O `deny.toml` exige **ADR** para permitir MPL-2.0 (Seção 20); **não alterei** `deny.toml`. Decisão pendente do usuário: criar ADR permitindo MPL-2.0 ou outra via. O gate da Tarefa 2 (`cargo build`+`pnpm build` limpos) está atendido.

- [x] 3. Implementar o gerador determinístico do `.plotfast` ~200 MB (`src/bin/gen_project.rs`). — esboço de esquema da Seção 5 (`sample`/`measurement`/`raw_file`/`dataset`/`step`/`analysis`/`figure`/`history`); `PRAGMA application_id = 0x504C4654` + `user_version`; arrays como **BLOB em blocos** (tabela `dataset_chunk`, Opção B do design). Semente fixa; composição documentada; alvo 200 MB ± 10 MB. Dados sintéticos (séries float64 suaves + ruído), nada real.
  - Gate da tarefa: arquivo gerado é reprodutível (mesma semente → mesmo SHA-256); tamanho dentro do alvo; `application_id`/`user_version` corretos.
  - **Entregue:** `src-tauri/src/schema.rs` (esquema da Seção 5 + `dataset_chunk`, `CHUNK_BYTES = 256 KiB`), `src-tauri/src/gen.rs` (gerador SplitMix64 determinístico; séries x/y suaves + ruído; float64 LE em blocos; timestamps fixos; transação única), `src-tauri/src/bin/gen_project.rs` (gera + relata tamanho/SHA-256 + aviso de alvo). `sha2` 0.11 (MIT OR Apache-2.0) só para o SHA-256; em `THIRD_PARTY.md`.
  - **Composição padrão:** seed `5786076947855441924` (`0x504C465400000004`); 5 amostras × 4 medições = 20 datasets; 650.000 pontos/dataset; payload de arrays 198,4 MB.
  - **Verificado (rodei, release):** tamanho **200,1 MB (209.842.176 bytes)** — dentro do alvo; **SHA-256 reprodutível** entre 2 execuções (`82d4cfad…`), conferido pelo binário e por `Get-FileHash`; `application_id`/`user_version` corretos (teste). `cargo test` **6/6** (inclui reprodutibilidade byte a byte e nº de blocos); clippy limpo; `cargo fmt --check` exit 0; `cargo deny … check` exit 0. Geração ~2,8 s. Só Windows (reprodutibilidade entre SOs = Tarefas 8/9).

- [ ] 4. Implementar abertura + validação + árvore do projeto (só metadados). — abrir conexão; `journal_mode=WAL`, `synchronous=NORMAL`; conferir `application_id` (valor errado = "não é `.plotfast`") e `integrity_check`; `project_tree` lê **só metadados** (sem `content`/`data`); arrays sob demanda por bloco (BLOB incremental). Fronteira de confiança: arquivo tratado como não confiável na abertura (Seção 4). Medir "open → árvore pronta".
  - Gate da tarefa: abre o arquivo de 200 MB e monta a árvore sem materializar BLOBs; tempo de abertura medido e registrado.

- [ ] 5. Implementar o salvamento incremental (WAL) e a política de checkpoint. — `apply_change` faz transação pequena (novo `step`/`figure` + linha de `history` com comando e inverso); medir tempo de commit, crescimento do `-wal` e custo de `wal_checkpoint`. Comparar com o custo de reescrever o arquivo inteiro (evidência do incremental). Seção 5 ("salvamento contínuo").
  - Gate da tarefa: commit de alteração pequena em ~ms, independente dos 200 MB; números registrados.

- [ ] 6. Implementar e rodar o harness de fechamento à força (`src/bin/crash_harness.rs`). — gravador que roda transações e é morto com kill em pontos variados (antes do commit; após commit/antes do checkpoint; durante o checkpoint); ≥N repetições por ponto (sugestão 10). Reabertura valida `integrity_check == ok`, nenhuma transação pela metade, dados brutos inalterados (SHA-256), `history` coerente. `reopen_and_report` informa o que foi recuperado/descartado (Seção 5). Confirmar desfazer/refazer entre sessões (critério 5).
  - Gate da tarefa: nenhuma reabertura corrompe o arquivo nem altera dados brutos; aviso de recuperação coerente em todas as execuções.

- [ ] 7. Medir BLOBs em blocos e decidir a compressão. — repetir abertura/leitura aleatória/commit com tamanhos de bloco 64 KiB / 256 KiB / 1 MiB; medir com e sem compressão rápida por bloco (ex.: `zstd` baixo ou `lz4`) o par (razão de compressão, tempo de abertura/salvamento). Decidir e registrar a escolha (incluindo "nenhuma") com os números. Crate de compressão, se entrar, passa por `cargo deny` + `THIRD_PARTY.md`. Seção 5.
  - Gate da tarefa: tamanho de bloco e decisão de compressão escolhidos com evidência numérica.

- [ ] 8. Medir pela ponte na janela real (WebView2 Windows; macOS/Linux em CI se houver runner). — cronometrar open→árvore, commit incremental e o ciclo kill→reabrir+relatório pela UI/`PlotFastHost`; confirmar os gates: abre rápido, salva incremental, recupera após kill. Comparar com os números do harness sem GUI.
  - Gate da tarefa: medições reais na janela registradas; divergência vs. harness explicada.

- [ ] 9. Rodar a verificação e registrar o relatório. — `cargo fmt --check` + `cargo clippy --locked` + `cargo test`, `cargo deny check`, `pnpm exec tsc --noEmit` / `pnpm exec vite build`; relatório em `docs/spikes/F0-4-sqlite-200mb.md` com medições reais (tamanho, abertura, commit incremental, resultado de ≥N quedas com `integrity_check`, tamanho de bloco, decisão de compressão, plataformas, horas); alimentar o ADR do formato de projeto (a conferir); registrar no devlog.

## Critérios de saída (gate)
- [ ] `.plotfast` SQLite de ~200 MB gerado de forma reprodutível, com `application_id`/`user_version` e arrays em BLOBs por bloco.
- [ ] Abertura rápida: open → árvore (só metadados) dentro do alvo, sem materializar BLOBs; tempo medido e registrado.
- [ ] Salvamento incremental em WAL: commit de alteração pequena em ~ms, sem escalar com os 200 MB; crescimento do `-wal` e custo do checkpoint medidos.
- [ ] Recuperação após kill: ≥N quedas em pontos variados, todas com `integrity_check == ok`, sem transação pela metade, dados brutos inalterados, `history` coerente, aviso de recuperação.
- [ ] Desfazer/refazer continuam do ponto esperado após reabrir.
- [ ] Tamanho de bloco e compressão decididos com números reais.
- [ ] Relatório em `docs/spikes/F0-4-sqlite-200mb.md`; veredito (confirma/reprova SQLite+WAL) alimentando o ADR do formato de projeto.
- [ ] macOS/Linux: medir em CI quando houver runner (registrar se não coberto nesta sessão).
