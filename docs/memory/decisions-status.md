# Estado das Decisões do Projeto — PlotFast Desktop

Este resumo consolida o status atual das decisões de arquitetura e produto até a criação dos ADRs em `docs/adr/` (marco Q0).

## 1. Blocos Aprovados
- **114 decisões da Seção 24:** Padrões recomendados aceitos pelo usuário em **08/12/2026** (registro em `planejamento/plano_escrito/parte2/Plano (parte 2) — seções 21 a 25.md`, linhas 1079–1086).
- **7 decisões da Seção 26 (`26.1` a `26.7`):** Padrões recomendados aceitos pelo usuário em **14/12/2026**, resumidos abaixo:
  - **`26.1` Motor gráfico:** Motor próprio sobre submódulos do D3 (SVG + Canvas 2D), sujeito à aprovação no **Spike 1** da Fase 0; **ECharts 6** como reserva; Plotly.js permanece apenas no protótipo HTML congelado.
  - **`26.2` Modo "Barras" na barra de ferramentas:** Suportar as quatro leituras — faixa e colchete de medida na Fase 1; barra de escala e marcas de referência na Fase 2.
  - **`26.3` Posição das propriedades do objeto selecionado:** Inspetor lateral e mini-barra flutuante, com opção de acoplar o Inspetor abaixo do gráfico via layout salvo (`"Opções abaixo do gráfico"`).
  - **`26.4` Alcance da quebra de eixo (v1):** Eixos `x` e `y` principais (até 3 quebras por eixo); eixo secundário e inset ficam para depois.
  - **`26.5` Famílias de gráfico na Fase 1:** Manter todas as 8 famílias da Seção 11 (cortar apenas se o cronograma apertar).
  - **`26.6` Personalização da barra de ferramentas (Fase 1):** Fixar, ocultar, ordenar, mudar posição e atalhos na Fase 1; conjuntos salvos e `.plotfast-toolbar.json` na Fase 2.
  - **`26.7` Novo prazo (22 a 36 meses a 20 h/semana):** Aceito com revisão ao fechar o Spike 1; alavancas de redução só entram se o calendário apertar.

## 2. Regras de Alteração
- Decisões que exigem ação externa do usuário (`24.1`, `23.1`, pedidos de amostra `22.6`, conta Apple) **continuam pendentes de execução** mesmo após a aprovação do padrão.
- Qualquer mudança futura em decisão aprovada exige registro de novo ADR em `docs/adr/` e atualização de `docs/devlog/`.
