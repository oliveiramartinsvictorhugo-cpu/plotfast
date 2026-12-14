# Tasks — Spike 1 (`F0-1`): Protótipo do Motor Gráfico Próprio

- [x] 1. Inicializar projeto mínimo Tauri 2 + React + Vite + TypeScript para o Spike 1 (sem poluir o layout definitivo do monorepo antes da validação). — scaffold isolado em `spikes/f0-1-motor-grafico/`.
- [x] 2. Implementar `SceneModel` com `d3-scale` suportando escala linear por partes (quebra de eixo no eixo `y`) e prefixação obrigatória de `id`s SVG. — `src/scene/` (escala por partes, DRX sintético, saída SVG com `id`s prefixados).
- [x] 3. Implementar decimação min/max por coluna de pixels e renderização em Canvas 2D para 200 mil pontos em 3 curvas, com zoom e arrasto interativos. — `src/dense/` (decimador min/max, Web Worker com buffers transferidos, Canvas 2D sem WebGL, zoom/arrasto/duplo-clique, HUD de fps/decimação).
- [ ] 4. Implementar texto científico (`<sub>`, `<sup>`, `<i>`, `<b>`) via `<tspan>` com fonte `Arimo` embutida.
- [ ] 5. Adicionar comando Rust no Tauri usando `resvg` para converter o SVG gerado em PNG e testar exportação SVG/PDF/PNG.
- [ ] 6. Medir tempos de renderização/interação no WebView2 (Windows) e registrar resultados reais em `docs/spikes/F0-1-motor-grafico.md`.
- [ ] 7. Revisar código e critérios de aceite (via Codex `/review` ou sessão limpa de revisão) e atualizar status do `docs/adr/0002-motor-grafico-proprio-d3.md`.
