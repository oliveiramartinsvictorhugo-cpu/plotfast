# Spike F0-1 — Motor Gráfico Próprio (relatório)

Status: **em andamento** (tarefas 1 a 6 feitas; faltam 2 dos 3 webviews e o PDF).
Última atualização: 2026-12-15.
Protótipo: `spikes/f0-1-motor-grafico/` (isolado do monorepo).

## 1. Objetivo e critérios

Validar o motor gráfico próprio (SVG + Canvas 2D sobre módulos do D3) numa
janela Tauri 2, antes do código de produção da Fase 1. Critérios do gate
(requirements da spec + Seção 26):

| # | Critério | Alvo |
| --- | --- | --- |
| 1 | DRX com quebra de eixo no `y`, marca inclinada e rótulo do máximo cortado | qualitativo + `id`s prefixados |
| 2 | Texto científico (`<sub>`, `<sup>`, `<i>`, `<b>`) com largura da fonte Arimo | determinístico |
| 3 | 200 mil pontos em 3 curvas, zoom/arrasto em Canvas 2D sem WebGL | quadro p95 ≤ 33 ms; decimação de 1 M ≤ 16 ms |
| 4 | Exportar a mesma cena para SVG / PDF / PNG | fidelidade + determinismo |
| 5 | Registrar medições reais por webview | este documento |

## 2. Ambiente de medição

- **SO:** Windows 11 Pro, build 26300.
- **CPU:** Intel Core i5-8265U @ 1,60 GHz (4 núcleos / 8 threads, GPU integrada UHD 620).
- **RAM:** 15,8 GB.
- **Webview:** WebView2 Runtime **158.0.4370.61** (Chromium/Edge 158).
- **Toolchain:** Node 26.15, Rust 1.100, Tauri 2 (tauri/tauri-build 2.x, tauri-cli 2.13.1).
- **Modo:** build de desenvolvimento (`tauri dev`, perfil `dev` não otimizado).

> Pendente: macOS (WebKit) e Linux (WebKitGTK). O spike 2 cobre Linux com GPU.

## 3. Desempenho no Canvas 2D (critério 3) — MEDIDO no WebView2

Benchmark **scriptado** (sem gesto manual): 599 quadros consecutivos de zoom
senoidal + pan sobre **200.001 pontos em 3 curvas**, decimação min/máx por
coluna de pixels em Web Workers (buffers transferidos), medindo o intervalo
real entre quadros no WebView2. Reproduzível pelo botão "Benchmark" do app ou
por `tauri dev` com `PLOTFAST_AUTOBENCH=1` (grava `bench/webview2.json`).

| Métrica | Run 1 | Run 2 | Alvo |
| --- | --- | --- | --- |
| FPS médio | 59,98 | 59,44 | ~60 (teto de vsync) |
| Quadro — média (ms) | 16,66 | 16,82 | — |
| Quadro — **p95 (ms)** | **17,1** | **19,2** | **≤ 33** ✅ |
| Quadro — máx (ms) | 19,3 | 30,4 | — |
| Decimação — média (ms) | 0,88 | 0,62 | — |
| Decimação — p95 (ms) | 1,6 | 1,2 | — |
| Decimação — máx (ms) | 4,0 | 1,8 | **≤ 16** ✅ |
| Colunas de pixel | 700 | 700 | — |

**Leitura.** O quadro fica preso à cadência de vsync (~16,7 ms = 60 Hz); o
renderizador acompanha o orçamento de quadro com folga (p95 ≤ 19,2 ms contra a
meta de 33 ms) numa máquina modesta, sem GPU dedicada e sem WebGL. A decimação
é desprezível (p95 ≤ 1,6 ms) porque roda em Workers fora do quadro.

**Cruzamento (Node/V8, mesma máquina, NÃO é o webview):** decimação do lote de
200 mil em 3 curvas mediana **2,37 ms**; 1 milhão em 1 curva mediana **8,83 ms**
(meta ≤ 16 ms). Confirma que o algoritmo de decimação não é o gargalo.

**Veredito critério 3: ATENDIDO no WebView2 (Windows).** Falta repetir em
macOS/Linux (tarefa externa / spike 2).

## 4. Quebra de eixo e `id`s prefixados (critério 1) — verificado

- `SceneModel` com escala linear por partes: o eixo `y` vira trechos (0–2.400 e
  17.000–19.500) com recorte próprio; a faixa removida não é desenhada.
- DRX sintético: pico nominal 18.475 + dez picos 400–1.600; `position: 0.72`,
  marca `slash` nas duas molduras, rótulo **`máx. 18510`** (máximo REAL, não o
  nominal — invariante de rigor).
- Todo `id` interno do SVG é prefixado com o `id` da figura
  (`drx-demo-clip-yseg-0/1`); nenhum `id` nu. Conferido no SVG gerado e por
  asserção (`scripts/check-scene.ts`).

## 5. Texto científico com Arimo (critério 2) — verificado

- `<sub>`/`<sup>` via `<tspan>` com `dy` + fonte a 0,7× (não `baseline-shift`,
  por compatibilidade com resvg/usvg).
- Largura de cada trecho medida **no arquivo da fonte** (opentype.js,
  `getAdvanceWidth`), não no navegador — posições `x` absolutas e
  determinísticas (`scripts/check-text.ts`).
- Fonte **Arimo** (SIL OFL) embutida no SVG via `@font-face` base64 para a tela.

## 6. Exportação (critério 4) — parcial

- **SVG:** mesma cena da tela, standalone com `xmlns` e fonte embutida. ✅
- **PNG:** comando Rust `export_png` com `resvg`/`usvg`; a Arimo (TTF, latino +
  grego) é carregada na `fontdb` (usvg não lê `@font-face` data URI). O PNG da
  cena real (640×440 e 1280×880) reproduz a quebra de eixo, o texto científico
  (incl. `α`, `θ` por fallback grego) e os 11 picos. **Determinístico:**
  rasterizar o mesmo SVG duas vezes dá PNG com SHA-256 idêntico. ✅
- **PDF:** **NÃO implementado.** O botão "PDF" baixa o SVG-fonte (placeholder);
  a geração nativa com fonte embutida fica para a Fase 1. ❌ (lacuna conhecida)

> Comparação de pixels tela × SVG dentro de um `maxDiffPixels` ainda não
> automatizada (pertence à regressão visual da Seção 19).

## 7. Lacunas e riscos em aberto

- **PDF** com fonte embutida (parte do critério 4).
- **macOS (WebKit)** e **Linux (WebKitGTK)**: sem medição; o Canvas 2D sem WebGL
  reduz o risco de GPU, mas os tempos podem diferir (spike 2 cobre Linux).
- **`maxDiffPixels`** tela × SVG e SVG byte-a-byte entre os 3 SOs: não medido.
- Benchmark em **build de release** tende a melhorar os números (medimos `dev`).

## 8. Decisão

Nos critérios cobertos até aqui **no WebView2/Windows**, o motor próprio
**atende** (quebra de eixo, texto científico determinístico, 200 mil pontos a
~60 fps sem WebGL, exportação SVG/PNG determinística). A aprovação formal do
**ADR-0002** aguarda: (a) PDF, (b) os outros dois webviews, (c) a regressão de
pixels. Recomendação atual: **manter o motor próprio**, concluindo as lacunas
antes de fechar o ADR.

Ver `docs/adr/0002-motor-grafico-proprio-d3.md` (atualizado na tarefa 7).

## 9. Como reproduzir

```bash
# na pasta spikes/f0-1-motor-grafico/
pnpm install
$env:PLOTFAST_AUTOBENCH='1'; pnpm exec tauri dev --config src-tauri/tauri.bench.conf.json
# a janela WebView2 roda o benchmark e grava bench/webview2.json

# rasterização determinística (dentro de src-tauri/)
cargo test
cargo run --example rasterize -- ../out/drx-scene.svg ../out/drx-scene.png 1
```

Dados brutos: `spikes/f0-1-motor-grafico/bench/webview2-run1.json` e
`webview2-run2.json`.
