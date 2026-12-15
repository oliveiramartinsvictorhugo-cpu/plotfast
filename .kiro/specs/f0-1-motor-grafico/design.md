# Design — Spike 1 (`F0-1`): Protótipo do Motor Gráfico Próprio

## Escopo do Experimento / Aviso (15/12/2026)
Este spike é um **experimento isolado de viabilidade** (teto de esforço: até 3 semanas focadas). Não implementa ainda persistência `.plotfast`, barra de ferramentas completa (*hotbar*) nem o modal de personalização mostrados nos mockups de 15/12/2026 (`Personalizar barra do gráfico.png` e `Como criar a quebra de eixo.png`).
As Tarefas 1–4 já concluídas estão alinhadas ao novo mockup `DRX · figura com quebra de eixo.png` e **não precisam ser refeitas**; siga normalmente para as Tarefas 5–7.

## Arquitetura do Experimento
1. **Casca Tauri 2 mínima:**
   - Janela desktop Tauri 2 + React + Vite + TypeScript.
   - Comando Tauri em Rust para exportar PNG via `resvg` / `usvg` a partir da string SVG gerada pelo frontend.
2. **Núcleo do motor (`SceneModel` + 2 saídas):**
   - `SceneModel`: recebe um `FigureSpec` JSON simplificado e calcula escalas (`d3-scale`), trechos descontínuos da quebra de eixo e caixas em milímetros.
   - **Saída SVG:** desenha moldura, eixos, marcas da quebra de eixo, rótulos com `<tspan>` (`sub`/`sup`/`i`/`b`) e objetos de anotação com `id` prefixado (`<figId>-clip-...`).
   - **Saída Canvas 2D:** desenha traços densos já decimados (min/max por coluna de pixels) em Web Worker / `ArrayBuffer`.
3. **Caminho de exportação:**
   - Mesma geometria do `SceneModel` gera o SVG exportável; `resvg` no Rust rasteriza para PNG para comparação de pixels contra o Canvas/SVG na tela.
