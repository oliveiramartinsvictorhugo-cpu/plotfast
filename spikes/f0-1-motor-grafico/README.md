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

### Verificação (sem abrir o WebView)

Os scripts em `scripts/` rodam via `esbuild` + Node (o `esbuild.exe` local fica
em `node_modules/.pnpm/@esbuild+win32-x64@*/node_modules/@esbuild/win32-x64/`):

- `scripts/check-scene.ts` — asserções numéricas da escala por partes, da
  prefixação de `id`s e do máximo cortado.
- `scripts/render-svg.tsx` — renderiza a cena para SVG (headless, via
  `react-dom/server.browser`), confere os `id`s prefixados e grava
  `out/drx-scene.svg` para inspeção.

## Estado das tarefas

Ver `.kiro/specs/f0-1-motor-grafico/tasks.md`. Cobertas: **tarefa 1**
(inicialização) e **tarefa 2** (`SceneModel` + quebra de eixo no `y` +
prefixação de `id`s). As tarefas seguintes preenchem a decimação em Canvas, o
texto científico e a exportação SVG/PDF/PNG via `resvg`.
