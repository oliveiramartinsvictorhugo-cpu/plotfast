# Spike F0-4 — casca Tauri 2 do projeto `.plotfast` (SQLite)

Protótipo isolado (descartável) que valida o formato de projeto do PlotFast: um
`.plotfast` SQLite de **~200 MB** que **abre rápido**, faz **salvamento
incremental** (WAL) e **se recupera após fechamento à força** (Seções 4 e 5 do
plano; spec em `.kiro/specs/f0-4-sqlite-200mb/`).

Driver escolhido na Tarefa 1: **`rusqlite` 0.44** (`bundled` + `blob`) — ver
`THIRD_PARTY.md` e `docs/spikes/F0-4-sqlite-200mb.md`.

## Gerar o projeto de 200 MB (Tarefa 3)

```sh
# a partir de src-tauri/
cargo run --release --bin gen_project -- caminho/projeto.plotfast [seed]
```

Composição padrão: 20 datasets × 650.000 pontos (x,y float64), arrays em blocos
de 256 KiB. Resultado medido: **200,1 MB**, SHA-256 reprodutível entre execuções
(mesma semente → mesmo arquivo byte a byte). O `.plotfast` é gitignored.

## Medir abertura rápida (Tarefa 4)

```sh
# a partir de src-tauri/ (gera um projeto de ~200 MB se o caminho não existir)
cargo run --release --bin open_bench -- caminho/projeto.plotfast [repeticoes]
```

Mede "open → árvore pronta" (só metadados, sem carregar BLOBs) e a leitura lazy
de 1 bloco. Medido no Windows (release, 200,1 MB): **open→árvore mediana 223 ms**
(dos quais a árvore em si é ~0,9 ms; o `integrity_check` domina), leitura lazy de
1 bloco de 256 KiB em ~0,3 ms.

## Medir salvamento incremental (Tarefa 5)

```sh
# a partir de src-tauri/ (gera um projeto de ~200 MB se não existir)
cargo run --release --bin save_bench -- caminho/projeto.plotfast [n_alteracoes]
```

Cada alteração é uma transação pequena (novo step + figure + history com
inverso). Medido no Windows (release, 200,1 MB, 200 alterações): commit **mediana
0,16 ms**, `-wal` ~20 KiB/alteração, checkpoint TRUNCATE ~4 ms. Reescrever o
arquivo inteiro custaria ~123 ms (**~780×** o commit incremental).

## Recuperação após fechamento à força (Tarefa 6)

```sh
# a partir de src-tauri/ — compile os dois binários primeiro
cargo build --release --bin crash_harness --bin crash_test
cargo run   --release --bin crash_test -- caminho/projeto.plotfast [reps_por_ponto]
```

`crash_harness` se mata com `abort()` (fechamento à força) em três pontos
(`before-commit`, `after-commit`, `during-checkpoint`); `crash_test` roda-o N×
por ponto e, após cada queda, reabre e confere `integrity_check`, fingerprint
dos dados brutos, `history` e ausência de transação pela metade. Medido no
Windows: **45 quedas, 0 falhas**.

## Tamanho de bloco e compressão (Tarefa 7)

```sh
# a partir de src-tauri/ (payload de arrays em MB; padrão 50)
cargo run --release --bin blob_bench -- [payload_mb]
```

Mede 64 KiB/256 KiB/1 MiB × {nenhuma, zstd-3}. Decisão (Windows): **256 KiB, sem
compressão** — a compressão rende só ~10% em float64 ruidoso e dobra a latência
de leitura aleatória a 256 KiB. Reavaliável na Fase 1 com dados reais.

## Medição na janela WebView2 (Tarefa 8)

```sh
# a partir desta pasta — compile o crash_harness de debug antes (o app o lança)
cargo build --manifest-path src-tauri/Cargo.toml --bin crash_harness
$env:PLOTFAST_AUTOBENCH = '1'; pnpm run tauri dev   # autobench roda ao abrir
```

Mede pela ponte `PlotFastHost`: open→árvore, commit incremental e o ciclo
kill→reabrir+relatório (lança o `crash_harness` real). Grava `bench/webview2.json`
(artefato). Medido (WebView2/Windows): open→árvore mediana **225 ms** (≈ headless),
recuperação após queda `integrity ok`. O commit pela ponte (~6 ms) é maior que o
headless (0,16 ms) porque o comando reabre a conexão a cada chamada — na Fase 1 a
conexão do projeto fica aberta no núcleo.

## Estado (Tarefa 2 — scaffold)

- Frontend React + Vite + TypeScript mínimo (`src/`), com um botão que testa a
  ponte Tauri via `PlotFastHost.ping()` (`src/projectHost.ts`).
- Núcleo Rust fino (`src-tauri/`) atrás da ponte `PlotFastHost`: comandos
  `open_project`, `project_tree`, `apply_change`, `reopen_and_report` com a
  assinatura final e implementação mínima/stub. A camada de projeto
  (`src-tauri/src/project.rs`) traz os helpers de PRAGMA/BLOB verificados na
  Tarefa 1.
- Sem rede: `capabilities/default.json` só concede `core:default`; o acesso ao
  arquivo `.plotfast` é feito pelo núcleo Rust pelo caminho passado nos comandos.

## Rodar

```sh
# a partir desta pasta
pnpm install
pnpm run build        # tsc + vite build (checa tipos)
pnpm run tauri dev    # abre a janela
```

O projeto `.plotfast` de ~200 MB é gerado sinteticamente (Tarefa 3) e **não é
versionado** (`.gitignore`).

## Fora do escopo da Tarefa 2

Gerar o `.plotfast` de 200 MB (Tarefa 3), abertura rápida + árvore só-metadados
(Tarefa 4), salvamento incremental (Tarefa 5), recuperação após kill (Tarefa 6),
BLOB em blocos + compressão (Tarefa 7) e medição nos webviews (Tarefa 8). Ver
`tasks.md`.
