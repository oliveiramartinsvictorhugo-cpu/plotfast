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

## Estado das tarefas

Ver `.kiro/specs/f0-1-motor-grafico/tasks.md`. Esta casca cobre a **tarefa 1**
(inicialização mínima do projeto). As tarefas seguintes preenchem o
`SceneModel`, a decimação em Canvas, o texto científico e a exportação
SVG/PDF/PNG via `resvg`.
