# 0002. Motor gráfico próprio (SVG + Canvas 2D sobre D3)

Status: Aceita (condicionada ao Spike 1 da Fase 0)
Data: 2026-12-14

## Contexto
O protótipo legado usa Plotly.js 4.1.2, que não suporta `rangebreaks` em eixos lineares (essencial para picos altos de DRX), embute traços WebGL como bitmap na exportação SVG/PDF e exigiria dois desenhistas distintos (tela vs. exportação de artigo) para a barra de ferramentas personalizável (*hotbar*).

## Alternativas
1. **Motor próprio sobre submódulos do D3** (`d3-array`, `d3-scale`, `d3-format`, `d3-shape`, `d3-contour`): SVG para eixos/texto/objetos e Canvas 2D com decimação para traços densos, compartilhando um único modelo de cena (`FigureSpec`).
2. **ECharts 6** (reserva caso o Spike 1 reprove o motor próprio).
3. **Manter Plotly.js 4.x** (restrito ao HTML congelado).

## Decisão
Adotar o **motor gráfico próprio sobre D3** (decisões `26.1` e `26.7` aceitas em 14/12/2026), com o **Spike 1 (`F0-1`)** atuando como porteiro antes de qualquer código definitivo de produção.

## Consequências
- Uma única cena gera tela e exportação vetorial/raster determinística.
- Quebra de eixo nativa em eixos lineares/logarítmicos e objetos editáveis com identidade (`id`).
- Acréscimo estimado de 9 a 14 semanas focadas no plano (primeira versão pública em 22–36 meses a 20 h/semana).

## Revisão
Ao fechar o relatório do Spike `F0-1` (`docs/spikes/F0-1-motor-grafico.md`).
