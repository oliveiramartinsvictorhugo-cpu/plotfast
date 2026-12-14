# Requirements — Spike 1 (`F0-1`): Protótipo do Motor Gráfico Próprio

## Objetivo
Validar a viabilidade técnica, o desempenho e o determinismo visual do motor gráfico próprio (SVG + Canvas 2D sobre módulos do D3) dentro de uma janela **Tauri 2** antes de iniciar o código definitivo da Fase 1 (conforme Seções 4, 8, 19 e 26 do plano).

## Critérios de Aceite (Gate do Spike 1)
1. **Renderização de DRX com quebra de eixo:**
   - Exibir um padrão de DRX sintético com pico dominante (~18.475 contagens) e picos secundários (400–1.600 contagens) usando escala por partes (`breaks`) no eixo `y`, com rótulo do valor real cortado e marcas inclinadas nas molduras.
   - Prefixar todo `id` interno do SVG (recortes, gradientes, marcadores) com o `id` da figura para evitar colisão entre múltiplos gráficos na mesma página.
2. **Texto científico determinístico:**
   - Suportar `<sub>`, `<sup>`, `<i>` e `<b>` nos rótulos de eixo e anotações usando `<tspan>` com `dy` e métricas da fonte embutida (`Arimo`).
3. **Desempenho sem WebGL:**
   - Renderizar **200 mil pontos em 3 curvas** simultâneas com zoom e arrasto fluidos em Canvas 2D com decimação (mínimo/máximo por coluna de pixels) nos webviews reais disponíveis (começando por **WebView2** no Windows).
4. **Exportação e rasterização:**
   - Exportar a mesma cena para **SVG**, **PDF** (com fonte embutida) e **PNG** (via `resvg` / `usvg`), verificando fidelidade visual dentro de `maxDiffPixels` e determinismo de saída.
5. **Relatório final:**
   - Registrar medições reais (tempos por webview, tamanho, diferença de pixels e horas gastas) em `docs/spikes/F0-1-motor-grafico.md` e confirmar ou reprovar o ADR-0002.
