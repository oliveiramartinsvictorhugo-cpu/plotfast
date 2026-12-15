# Spike F0-1 — Protótipo do Motor Gráfico Próprio

Protótipo **isolado** de viabilidade para o motor gráfico próprio do PlotFast
(SVG + Canvas 2D sobre módulos do D3) dentro de uma janela **Tauri 2**.

Fica fora do layout definitivo do monorepo de propósito: a validação do
ADR-0002 acontece aqui antes de o código de produção da Fase 1 ser iniciado.
Não reaproveite esta pasta como base do app final.

## Stack

- Tauri 2 (`tauri`/`tauri-build` 2.x) + Rust.
- React 19 + Vite 7 + TypeScript 5.9.
- `d3-scale` para as escalas (incluindo a futura escala por partes da quebra de eixo).

## Pré-requisitos

- Node + `pnpm`.
- Toolchain Rust (`cargo`).
- No Windows: WebView2 e as Build Tools do MSVC (necessários para o backend Tauri).

## Comandos

```bash
pnpm install          # instala o frontend (aprova o build script do esbuild via pnpm-workspace.yaml)
pnpm run dev          # sobe o Vite isolado em http://localhost:5173
pnpm run build        # typecheck (tsc) + build de produção do frontend
pnpm exec tauri dev   # sobe a janela Tauri 2 apontando para o Vite
pnpm exec tauri build # empacota o app desktop
```

O backend Rust vive em `src-tauri/`. Verificação isolada:

```bash
cargo check   # dentro de src-tauri/
```

## Modelo de cena (`SceneModel`)

Em `src/scene/`:

- `types.ts` — `FigureSpec` simplificado (eixos, séries, quebras).
- `piecewiseScale.ts` — escala linear por partes (base da quebra de eixo):
  o eixo vira uma lista de trechos visíveis, cada um com sua `scaleLinear` e
  recorte; a faixa removida mapeia para `null`.
- `sceneModel.ts` — geometria mm→pixel, escalas `x`/`y`, marcas, fronteiras de
  quebra, séries quebradas por trecho e o helper OBRIGATÓRIO `svgId()`/`svgRef()`
  que prefixa todo `id` interno do SVG com o `id` da figura.
- `drxSample.ts` — DRX sintético determinístico (pico ~18.475 nominal + dez
  picos 400–1.600) e o `FigureSpec` com quebra `y` de 2.400 a 17.000.
- `SceneSvg.tsx` — saída SVG do `SceneModel` (moldura, eixos, séries recortadas,
  marcas inclinadas da quebra nas duas molduras, rótulo do máximo real cortado).

## Traços densos em Canvas 2D (`src/dense/`)

Caminho sem WebGL para muitos pontos (tarefa 3 / spike 1b):

- `decimate.ts` — decimação **mínimo/máximo por coluna de pixels**: uma passagem
  O(n) sobre as amostras visíveis guarda `(minY, maxY)` por coluna; o desenho
  vira um zigue-zague que preserva picos finos.
- `denseSeries.ts` — dataset denso e determinístico (3 curvas ≈ 200 mil pontos)
  em `Float64Array`.
- `decimate.worker.ts` — Web Worker que decima com os `ArrayBuffer` transferidos
  (zero-cópia) entre Worker e interface.
- `decimatorClient.ts` — pool de Workers (um por curva) com "ping-pong" dos
  buffers e coalescência de pedidos; cai para modo síncrono sem `Worker`.
- `CanvasPlot.tsx` — Canvas 2D hi-DPI com zoom (roda), arrasto (pan), duplo
  clique (reinicia) e HUD de fps / quadro p95 / tempo de decimação.

## Texto científico com Arimo (`src/text/`)

Rótulos e anotações com `<sub>`, `<sup>`, `<i>` e `<b>` (tarefa 4):

- `markup.ts` — parser (sem DOM/`innerHTML`) da marcação em trechos estilizados.
- `fontMetrics.ts` — módulo PURO: parseia as 4 faces do Arimo (via opentype.js)
  e mede larguras **no arquivo da fonte** (`getAdvanceWidth`), não no navegador;
  posiciona sub/sobrescrito com `dy` + tamanho menor; monta o `@font-face`
  base64 para embutir a fonte no SVG.
- `loadArimo.ts` — carrega as 4 faces via `fetch` das URLs do Vite (webview).
- `ScientificText.tsx` — emite `<text>` com um `<tspan>` por trecho, com `x`
  absoluto vindo das larguras medidas (determinístico) e `dy` por baseline.

A fonte **Arimo** vem de `@fontsource/arimo` (Apache-2.0, família Croscore,
métrica compatível com Arial; redistribuível). `unitsPerEm = 2048`.

Por que `dy` e não `baseline-shift`: o resvg/usvg e navegadores antigos nem
sempre honram `baseline-shift`, mas honram `dy` (Seção 26).

### Verificação (sem abrir o WebView)

Os scripts em `scripts/` rodam via `esbuild` + Node (o `esbuild.exe` local fica
em `node_modules/.pnpm/@esbuild+win32-x64@*/node_modules/@esbuild/win32-x64/`):

- `scripts/check-scene.ts` — escala por partes, prefixação de `id`s, máximo cortado.
- `scripts/check-decimate.ts` — correção da decimação e desempenho (200 mil e 1 milhão).
- `scripts/check-font.ts` — opentype.js parseia o WOFF do Arimo e mede larguras.
- `scripts/check-text.ts` — parser de marcação, layout com larguras da fonte e
  render SVG (tspans, `@font-face`, `dy`).
- `scripts/render-svg.tsx` — renderiza a cena inteira (com Arimo embutida e texto
  científico) para `out/drx-scene.svg`, para inspeção e para a tarefa 5 (resvg).

Rasterização (backend Rust):

```bash
cargo test                              # dentro de src-tauri/ (pipeline resvg + Arimo)
cargo run --example rasterize -- ../out/drx-scene.svg ../out/drx-scene.png 1
```

> Os tempos de `check-decimate.ts` vêm do Node/V8 nesta máquina; NÃO valem para
> os webviews reais do Tauri. A medição no WebView2 é da tarefa 6.

## Exportação SVG / PNG / PDF (`src/export/` + `src-tauri/`)

A MESMA cena da tela gera o SVG exportável (Seção 26: "uma geometria, duas
saídas"), e o backend Rust rasteriza em PNG com `resvg`:

- `src/export/exportScene.ts` — serializa a cena para SVG standalone (com
  `xmlns`), helpers de download e base64.
- `src/export/ExportPanel.tsx` — botões SVG / PNG 1× / PNG 2× / PDF e prévia do
  PNG; o PNG chama o comando Tauri `export_png`.
- `src-tauri/src/lib.rs` — comando `export_png(svg, scale)`: carrega a Arimo
  (TTF) na `fontdb` do usvg (que NÃO lê `@font-face` com data URI — resolve por
  `font-family`), parseia com `usvg::Tree::from_str`, renderiza com
  `resvg::render` em um `tiny_skia::Pixmap` e devolve o PNG em base64.
- `src-tauri/examples/rasterize.rs` — rasteriza um SVG de arquivo em PNG com a
  mesma pipeline (para testar `out/drx-scene.svg` fora do webview).

### Fontes para o resvg

`scripts/woff-to-ttf.ts` converte os WOFF do `@fontsource/arimo` em **TTF**
(desempacotando o contêiner WOFF via `zlib.inflate`, preservando as tabelas
originais) para `src-tauri/fonts/`. São embutidas no binário 8 faces: latino
(normal/bold/italic/boldItalic) + grego (idem), para o resvg resolver `α`, `θ`
etc. por fallback. A fonte **Arimo** é SIL OFL.

### PDF

Geração de PDF nativa (com fonte embutida) fica para a Fase 1; no spike o botão
"PDF" baixa o SVG-fonte como placeholder.

## Benchmark no WebView2 (tarefa 6)

O `CanvasPlot` tem um benchmark scriptado (zoom/pan automático sobre 200 mil
pontos em 3 curvas) que mede fps / quadro p95 / decimação DENTRO do WebView2 e
grava o resultado em `bench/webview2.json` via o comando Rust `save_bench`.

```bash
# roda o benchmark automaticamente ao abrir a janela
$env:PLOTFAST_AUTOBENCH='1'; pnpm exec tauri dev --config src-tauri/tauri.bench.conf.json
```

Sem a variável, use o botão "Benchmark (600 quadros)" na UI. Resultados medidos
e ambiente ficam em `docs/spikes/F0-1-motor-grafico.md`; dados brutos em
`bench/`.

> StrictMode está DESLIGADO (`src/main.tsx`): o monta/desmonta duplo do dev
> destacava (transferia) os `ArrayBuffer` das curvas na 1ª instância do
> decimador, deixando a 2ª sem dados.

## Estado das tarefas

Ver `.kiro/specs/f0-1-motor-grafico/tasks.md`. Cobertas: **tarefas 1 a 6**
(inicialização; `SceneModel` + quebra de eixo + `id`s prefixados; decimação
min/max + Canvas 2D; texto científico com Arimo; exportação SVG/PNG via resvg;
medição no WebView2). Falta a revisão/ADR (**tarefa 7**); lacunas conhecidas:
PDF nativo e medição em macOS/Linux.
