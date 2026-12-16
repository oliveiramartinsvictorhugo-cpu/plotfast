# 0002. Motor gráfico próprio (SVG + Canvas 2D sobre D3)

Status: Aceita condicionalmente (gate do Spike 1 ainda aberto)
Data: 2026-12-14

## Contexto
O protótipo legado usa Plotly.js 4.1.2, que não suporta `rangebreaks` em eixos lineares (essencial para picos altos de DRX), embute traços WebGL como bitmap na exportação SVG/PDF e exigiria dois desenhistas distintos (tela vs. exportação de artigo) para a barra de ferramentas personalizável (*hotbar*).

## Alternativas
1. **Motor próprio sobre submódulos do D3** (`d3-array`, `d3-scale`, `d3-format`, `d3-shape`, `d3-contour`): SVG para eixos/texto/objetos e Canvas 2D com decimação para traços densos, compartilhando um único modelo de cena (`FigureSpec`).
2. **ECharts 6** (reserva caso o Spike 1 reprove o motor próprio).
3. **Manter Plotly.js 4.x** (restrito ao HTML congelado).

## Decisão
Adotar o **motor gráfico próprio sobre D3** (decisões `26.1` e `26.7` aceitas em 14/12/2026), com o **Spike 1 (`F0-1`)** atuando como porteiro antes de qualquer código definitivo de produção.

## Estado do gate do Spike 1 — 2026-12-15
O protótipo valida os critérios já medidos no Windows/WebView2: quebra de eixo e `id`s SVG prefixados, texto científico com Arimo, desempenho de Canvas 2D e rasterização PNG determinística via `resvg`. A revisão do código e os comandos `tsc`, `vite build` e `cargo test` passaram nesta data.

A decisão permanece **condicionada**; o gate não está fechado enquanto faltarem:
- geração de **PDF nativo** com fonte embutida;
- comparação visual tela × SVG com limite `maxDiffPixels`;
- medições nos WebViews **macOS (WKWebView)** e **Linux (WebKitGTK)**.

Até essas verificações serem registradas no relatório `docs/spikes/F0-1-motor-grafico.md`, o ADR não autoriza tratar a viabilidade multiplataforma e a fidelidade completa da exportação como confirmadas.

## Consequências
- Uma única cena gera tela e exportação vetorial/raster determinística.
- Quebra de eixo nativa em eixos lineares/logarítmicos e objetos editáveis com identidade (`id`).
- Acréscimo estimado de 9 a 14 semanas focadas no plano (primeira versão pública em 22–36 meses a 20 h/semana).

## Revisão
Revisar novamente ao fechar as pendências do Spike `F0-1` (`docs/spikes/F0-1-motor-grafico.md`): PDF nativo, `maxDiffPixels` e medições nos WebViews macOS/Linux.

### Revisão da implementação F1-2 — 2026-12-16

A F1-2 concluiu os contratos FigureSpec/SceneModel, quebra, Canvas/Worker,
Arimo, SVG/PNG e integração desktop. A primeira medição repetível da decimação
Worker atual em Node/Windows ficou acima da meta de 16 ms (p95 50,43 ms para
200 mil × 3 curvas e 65,66 ms para 1 milhão × 1 curva). Ela não é uma medição de
quadro WebView; o relatório e condições estão em
`docs/spikes/F1-2-motor-grafico.md`. O código ainda precisa de otimização e
benchmark em WebView antes de aprovar o gate de desempenho.

O gate permanece **condicional**. A comparação tela/SVG/PNG na integração atual,
PDF com fonte incorporada e medições WKWebView/WebKitGTK continuam abertos; não
foram inferidos a partir do snapshot SVG, baseline resvg ou Spike F0-1.
