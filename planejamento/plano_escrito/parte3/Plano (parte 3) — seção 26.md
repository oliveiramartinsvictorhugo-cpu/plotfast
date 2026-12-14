# PlotFast Desktop — plano de criação (parte 3)

Continuação de PlotFast Desktop — plano de criação (seções 1 a 20) e da parte 2 (seções 21 a 25). Esta aba traz a seção 26, escrita em 08 e 09/12/2026 a pedido do usuário, com a mesma numeração e as mesmas regras de redação. Onde ela diverge de uma seção anterior, vale esta; a tabela “O que muda nas outras seções” lista o que foi corrigido nas outras.

## 26. Motor gráfico, ferramentas do gráfico e quebra de eixo

**Recomendo trocar o Plotly.js, na tela, por um motor gráfico próprio que desenha a figura em SVG e os traços densos em Canvas 2D, sobre módulos do D3, com um só desenhista para a tela e para a exportação; a barra de ferramentas do gráfico e a quebra de eixo nascem nesse motor, o spike 1 confirma ou reprova a troca antes de qualquer código definitivo, e o ECharts 6 fica como reserva.**

Em 08/12/2026 o usuário aceitou os padrões da seção 24 e fez dois pedidos. O primeiro: o desenho do gráfico não precisa ser do Plotly.js e deve ser da ferramenta que eu julgar melhor para os objetivos do PlotFast Desktop (se for o Plotly, que continue). O segundo: na janela do gráfico, uma barra de ferramentas, a “hotbar” do pedido, com ícones que o usuário personaliza como quiser, para adicionar caixa de texto, formas, barras, setas e quebra de eixo, entre outras que façam sentido. A quebra de eixo é, nas palavras dele, “extremamente necessária”, principalmente no DRX, onde às vezes aparecem picos muito altos. Esta seção responde aos dois pedidos; o aceite dos padrões está registrado na seção 24.

O custo vem dito logo: o motor próprio e as ferramentas somam de 9 a 14 semanas focadas ao plano, e a primeira versão pública, a 20 horas por semana, passa de 18 a 30 meses para 22 a 36 (estimativa minha, sem medição; os detalhes e as formas de encurtar estão em “Custo e calendário”). A troca só vale se o spike 1 a confirmar; se ele reprovar, o plano volta atrás com o ECharts 6.

Em 14/12/2026, o usuário aprovou os padrões recomendados para todas as decisões `26.1` a `26.7` (registro na seção 24), mantendo a confirmação definitiva do motor gráfico (`26.1`) e do calendário (`26.7`) condicionada aos resultados do spike 1.

### Resumo do que muda

| Assunto | Antes (seções 1 a 25) | Agora |
| --- | --- | --- |
| Desenho na tela | Plotly.js, com SVG e WebGL | Motor próprio: SVG para a figura e Canvas 2D para os traços densos |
| Exportação | Gerador de SVG próprio, separado do que desenha a tela | A mesma cena desenha a tela e o arquivo |
| Quebra de eixo | Citada como elemento da figura, sem desenho nem regras | Recurso do motor, com escala por partes, marcas, regras de integridade e teste de aceite |
| Ferramentas no gráfico | Caixa de zoom, inset e “Marcar pico aqui” (seção 10) | Barra personalizável com texto, setas, formas, barras, quebra de eixo, inset e as ferramentas dos módulos |
| WebGL | Necessário acima de dezenas de milhares de pontos | Fora do caminho comum: Canvas 2D com decimação; WebGL só se o spike 1 mostrar que falta |
| Spike 1 | O Plotly com WebGL, a exportação, o rasterizador e a fonte | O protótipo do motor, com a figura de DRX, a quebra, o texto, a exportação, o rasterizador e a fonte |
| Calendário a 20 horas por semana | Primeira versão pública em 18 a 30 meses | 22 a 36 meses (estimativa minha, sem medição) |

### Por que não manter o Plotly.js

**Recomendo não manter o Plotly.js na tela, porque o que o usuário pediu agora cai nos pontos mais fracos dele e porque a tela e o arquivo passariam a ser desenhados por dois programas diferentes.** São quatro razões, da mais pesada para a mais leve:

- **Quebra de eixo.** O `rangebreaks` do Plotly.js nasceu para eixos de data: a PR que o criou o liga só a eixos de data e deixa outros tipos de eixo para depois ([PR 4614](https://github.com/plotly/plotly.js/pull/4614), lida em 08/12/2026). O registro de mudanças da 4.0.0, de 24/08/2026, que li só em parte, cita o `rangebreaks` apenas numa melhoria de desempenho ([CHANGELOG](https://app.unpkg.com/plotly.js@4.0.0/files/CHANGELOG.md)). Não achei sinal de que o eixo linear passou a ser aceito, e o DRX com quebra no eixo y é um eixo linear; confiro isso na versão em uso (4.1.2) no spike 1. O contorno possível é transformar os dados por partes e escrever os rótulos do eixo à mão, o que deixa a quebra vivendo em dois lugares, na tradução para o Plotly e no gerador de SVG (dedução minha).
- **Dois desenhistas.** A seção 8 já exige um gerador de SVG próprio, porque o Plotly embute os traços WebGL como bitmap ao exportar SVG ou PDF. Com o Plotly na tela, tudo que o usuário editar na figura (texto, seta, forma, quebra) tem de ser desenhado duas vezes, e a tela pode diferir do arquivo. Com a barra de ferramentas isso deixa de ser um detalhe e vira o centro do editor de figuras.
- **Edição.** A página de opções do Plotly.js lista, como ferramentas de desenho de forma da barra do Plotly, linha, caminho aberto, caminho fechado, círculo, retângulo e borracha, e a opção `editable` liga a edição direta de partes do gráfico, com os itens separados em `edits` (a lista exata, a conferir) ([opções](https://plotly.com/javascript/configuration-options/), lidas em 08/12/2026). Texto e seta existem como anotações do layout, mas não li uma ferramenta de criação deles. Alças de rotação, encaixe, ordem, agrupamento e objetos presos a pontos de dados teriam de ser feitos por cima, no app (dedução minha).
- **Peso e WebGL.** Os pacotes parciais do Plotly.js ocupam quase todos de 1,2 a 1,8 MB (seção 8), e o WebGL é a parte frágil no Linux (seção 4). Um motor em Canvas 2D não depende de contexto WebGL.

**O que o Plotly.js continua sendo.** Ele fica no HTML congelado, e a seção 20 e o apêndice H continuam valendo para ele. No desktop, só voltaria se o spike 1 reprovasse o motor próprio e o ECharts 6, e mesmo então sem recomendação minha.

### Avaliação dos motores

A tabela compara o que importa para os dois pedidos, em ordem alfabética. “Não li” e “não medi” marcam lacunas minhas, e não notas baixas.

| Candidato | Quebra de eixo | Anotações e edição | Exportação vetorial | Muitos pontos | Licença | Veredito |
| --- | --- | --- | --- | --- | --- | --- |
| ECharts 6.1 | Nativa desde a 6.0.0 (30/07/2025): `breaks` com `start`, `end` e `gap`, `breakArea` em ziguezague, expandir por clique (recolher, a conferir); exemplos com barra, linha e dispersão em eixos de valor e de tempo; eixo de categoria não é suportado; não vi exemplo com eixo logarítmico | O componente `graphic` e as marcas `markLine` e `markArea` (de memória, a conferir); criar e editar objetos seria do app | SVG sem DOM por `renderToSVGString`, estático e com largura e altura fixas | Não medi | Apache-2.0, projeto da Apache Software Foundation (de memória, a conferir) | Reserva do spike 1 |
| Highcharts | A referência da API traz `xAxis.breaks` (vi só o endereço, num resultado de busca; não abri a página) | Não li | Não li | Não li | Comercial para uso comercial (de memória, a conferir) | Fora por ora, só pela licença; o resto não avaliei |
| LightningChart, SciChart e outros comerciais | Não avaliados a fundo, como na seção 8 | — | — | — | Comerciais | Fora por ora |
| Motor próprio sobre o D3 | Escala por partes; o d3fc tem uma escala descontínua que remove faixas do domínio, e as marcas dentro da faixa pedem tratamento à parte; o recorte e as marcas da quebra são do motor | Objetos do próprio modelo da figura; edição, alças e ordem são do motor | SVG da mesma cena que desenha a tela | Canvas 2D com decimação por coluna de pixels; medi cerca de 4 ms para 1 milhão de pontos (protótipo, sem GPU) | D3: ISC (de memória, a conferir) | Recomendado, com o spike 1 como porteiro |
| Plotly.js 4.x | `rangebreaks` ligado a eixos de data; não achei suporte a eixo linear | Seis botões de desenho de forma; `editable`; texto e seta como anotações do layout | SVG pelo `toImage`, mas os traços WebGL viram bitmap (seção 8) | `scattergl` (WebGL) para muitos pontos (seção 8) | MIT (lida em 29/11/2026, apêndice H) | Fica no HTML; no desktop, só como último recurso |
| uPlot | Não avaliada para este fim | Não avaliada | Só Canvas 2D; a exportação vetorial seria do app | 150 mil pontos em cerca de 90 ms a frio (seção 8) | MIT (seção 8) | Reserva só para séries muito longas, se o Canvas próprio não bastar |

- **O que li.** Em 08/12/2026, as páginas citadas aqui e no apêndice I.10: a PR, o registro de mudanças e a página de opções do Plotly.js; as novidades, o registro de mudanças, o guia de renderização no servidor e a página de exemplos de quebra de eixo do ECharts; o README do d3fc; a ajuda do Origin; e o código-fonte do usvg. A leitura por WebFetch devolve um resumo feito por um modelo pequeno (apêndice I.1), então vale como indício.
- **O que não consegui rodar.** O registro npm foi recusado pelo proxy desta sessão (resposta 403), e não contornei a recusa. Por isso não instalei nem o ECharts nem o Plotly, e nada do que digo sobre eles vem de teste meu.
- **O que me preocupa no ECharts.** Não vi suporte a subscrito e sobrescrito no texto (a conferir), e o plano os exige nos rótulos (seção 8). A quebra dele é em ziguezague, e a variante com barras inclinadas, comum em artigos, não apareceu nos exemplos que li.

### O protótipo: o que vi e o que medi

Escrevi em 09/12/2026 um protótipo em JavaScript puro, sem bibliotecas, que desenha um padrão de DRX sintético com quebra de eixo e mede a decimação em Canvas. Rodei em Chromium sem interface, nesta máquina de teste, sem GPU.

- **Quebra de eixo.** O padrão tem um pico de 18.475 contagens e outros dez entre cerca de 400 e 1.600. Sem quebra, os picos pequenos mal aparecem. Com a quebra entre 2.400 e 17.000 contagens e 72 % do eixo para o trecho de baixo, os dez se destacam do fundo, e o rótulo mostra o valor real do pico cortado. Conferi a imagem: cada trecho é desenhado com a sua escala e o seu recorte, e há duas barras inclinadas nas molduras esquerda e direita.
- **Um defeito que o teste achou.** Duas figuras na mesma página usaram o mesmo `id` de recorte, e o gráfico de uma saiu cortado pelo recorte da outra. A correção é prefixar todo `id` com o da figura; vira regra do motor e teste (“Arquitetura do motor”).
- **Decimação.** Mínimo e máximo por coluna de pixels, com 1.600 colunas: 100 mil pontos em 0,7 ms, 1 milhão em 3,8 ms e 5 milhões em 26 ms (medianas de 30 repetições), mais 0,1 a 1,7 ms para emitir o desenho no Canvas, sem contar a rasterização final. Com 5 milhões de pontos, o percentil 95 do total foi de 43 ms na segunda rodada.
- **O que isso não prova.** Não vale para os três webviews do Tauri nem para a máquina A; só mostra que o caminho Canvas com decimação não é o gargalo à primeira vista. Com 5 milhões de pontos o custo passa de um quadro de 60 Hz, e a partir de alguns milhões vale uma pirâmide de mínimos e máximos pré-calculada (dedução minha), a medir no spike F1-4 da seção 11.

### Arquitetura do motor

O motor mora no pacote `figures` do núcleo em TypeScript (seção 20) e roda no webview, com a decimação e os contornos em Web Workers (seção 4). A tabela lista as peças em ordem alfabética.

| Peça | O que faz | Onde roda | Entra em |
| --- | --- | --- | --- |
| Camada de interação | Zoom, arrasto, cursor de dados, seleção, ferramentas e desfazer; escuta ponteiro e teclado | Webview | F1 |
| Decimação e contornos | Mínimo e máximo por coluna de pixels, LTTB e contornos (d3-contour), com buffers transferidos entre o Worker e a interface | Worker | F1 |
| Exportação | SVG; PDF (svg2pdf.js); PNG e TIFF (resvg, no núcleo); predefinições, preflight e relatório (seção 8) | Webview e núcleo | F1 |
| Modelo de cena | Lê o FigureSpec e calcula escalas, caixas em milímetros, marcas e geometria; é a única fonte da posição de cada elemento | Webview e Worker | F1 |
| Saída Canvas 2D | Desenha os traços densos (linhas, pontos, mapas de calor como imagem) já decimados | Webview | F1 |
| Saída SVG | Desenha eixos, texto, legenda, objetos e alças na tela e escreve o arquivo exportado, com a mesma função nos dois casos | Webview | F1 |
| Texto científico | Marcação `<sub>`, `<sup>`, `<i>` e `<b>`; a largura vem do arquivo da fonte (Arimo), e não do navegador | Webview e Worker | F1 |

- **Uma geometria, duas saídas.** O modelo de cena calcula a posição de tudo, e as saídas Canvas e SVG só pintam (dedução minha). Na exportação, os traços densos viram caminhos vetoriais decimados para o tamanho final (seção 8).
- **Texto.** Subscrito e sobrescrito saem como `<tspan>` com `dy` e tamanho menor, que não dependem de o leitor do SVG aceitar `baseline-shift`. O usvg 0.50.0, o analisador do resvg, tem `BaselineShift` com `Subscript`, `Superscript` e número (li o código publicado em 08/12/2026; não rodei), então os dois caminhos entram no teste do spike 1.
- **Ids únicos.** Todo `id` do SVG (recortes, gradientes, pontas de seta) leva o `id` da figura como prefixo, pelo defeito achado no protótipo; o teste de regressão do SVG falha se dois ids se repetirem numa página com duas figuras.
- **Determinismo.** Números com casas fixas, ordem estável dos elementos e métricas de texto da fonte embutida (seção 8); o SVG de uma especificação deve sair igual byte a byte nos três sistemas (a verificar no spike 1).
- **Eixos e séries.** Linear, logarítmico, invertido, duplo e secundário calculado (seção 11), todos com a escala por partes da quebra, e as oito famílias da Fase 1. Ternário, polar e radar ficam para depois, se pedirem, e o 3D também, com biblioteca à parte a avaliar (o Plotly tinha pacote opcional para eles).
- **Dependências.** Só módulos pequenos do D3 (`d3-array`, `d3-scale`, `d3-format`, `d3-shape` e `d3-contour`; os nomes e a licença ISC, de memória, a conferir). Sem Plotly e sem WebGL no caminho comum.
- **O que vem do HTML.** A lógica de substituições de estilo por figura (`figure-editor.js`) e a tipografia de eixos (`axis-typography.js`); a exportação por painel (`graph-export.js`) é substituída.

### A barra de ferramentas do gráfico

**Recomendo uma barra de ferramentas na moldura do gráfico, com ícones que o usuário fixa, oculta e reordena, teclas numéricas como numa hotbar e as ferramentas dos módulos no mesmo conjunto; tudo o que o usuário cria vira um objeto da figura, com id, e entra na tela, na exportação e no desfazer.**

#### Onde fica e como se comporta

- **Moldura.** Barra vertical à esquerda do gráfico, por padrão. O usuário pode levá-la para a direita, para cima ou para baixo, ou soltá-la como paleta flutuante; ela recolhe em ícones e mostra os rótulos se ele quiser. Uma faixa fina em cima guarda a vista: reiniciar o zoom, desfazer e refazer, o interruptor “Sem quebra” e a trilha da técnica (seção 10).
- **Hotbar.** As dez primeiras posições respondem às teclas 1 a 0 quando o gráfico tem o foco (dedução minha, como nos editores gráficos); o que não couber fica em “Mais ferramentas”.
- **Ponteiro padrão.** Mantém o que a seção 10 já diz (arrastar no vazio desenha a caixa de zoom, duplo clique restaura, botão direito oferece “Marcar pico aqui”) e seleciona objetos ao clicar neles; o objeto tem prioridade sobre o zoom.
- **Ferramenta fixa.** Um clique usa a ferramenta uma vez; duplo clique no ícone a mantém ativa até Esc.
- **Propriedades.** O Inspetor (seção 10) ganha a seção “Objeto”, e uma mini-barra junto do objeto selecionado oferece cor, espessura, ordem, travar e apagar. Para o HTML, o usuário pediu que o painel de opções do gráfico ficasse abaixo do gráfico, individual para cada gráfico, como o painel de exportação; no desktop o plano o põe no Inspetor, e a decisão 26.3 pergunta qual dos dois vale.

#### Ferramentas

A lista é o conjunto inicial; os atalhos são o padrão e podem ser trocados.

| Grupo | Ferramenta (atalho) | O que faz | Guardado como | Entra em |
| --- | --- | --- | --- | --- |
| Vista | Ponteiro (V) | Seleciona, move, redimensiona e gira objetos; arrastar no vazio desenha a caixa de zoom | — | F1 |
| Vista | Mão (H) | Arrasta o gráfico; a barra de espaço faz o mesmo com qualquer ferramenta | — | F1 |
| Vista | Cursor de dados (D) | Mostra x e y exatos, com encaixe no ponto mais próximo | — | F1 |
| Vista | Medir (M) | Δx, Δy, distância e inclinação entre dois pontos; o resultado pode virar colchete | `bracket` | F1 |
| Anotar | Texto (T) | Caixa de texto com subscrito, sobrescrito, símbolos e unidades, com ou sem linha de chamada | `text` | F1 |
| Anotar | Seta (A) | Seta simples, dupla ou curva; as pontas podem ficar presas a pontos de dados ou a textos | `arrow` | F1 |
| Anotar | Linha e formas (L, R, E) | Linha, retângulo, elipse e polígono, com preenchimento, contorno e transparência | `line`, `rect`, `ellipse`, `polygon` | F1 |
| Anotar | Barras (B) | Quatro modos: faixa, barra de escala, colchete de medida e marcas de referência (abaixo) | `band`, `scale-bar`, `bracket`, `sticks` | F1 (faixa e colchete); F2 (escala e marcas de referência) |
| Anotar | Imagem (G) | Logotipo ou estrutura química em SVG ou PNG | `image` | F2 |
| Figura | Quebra de eixo (K) | Remove uma faixa do eixo (seção “A quebra de eixo”) | `axes.*.breaks` | F1 |
| Figura | Inset (I) | A caixa de seleção sobre a região cria o quadro ampliado, com linhas de ligação | `insets` | F1 |
| Figura | Legenda e rótulo de painel | Arrastar a legenda, escolher colunas e posição, mover o “a”, “b”, “c” | `legend`, `panels[].label` | F1 |
| Dados | Rótulo de pico (P) | Clicar num pico escreve o valor, com posição automática sem sobreposição | `peak-label` | F1; os módulos afinam |
| Dados | Selecionar pontos (S) | Caixa ou laço marca pontos como excluídos (máscara da tabela, seção 5); nunca apaga dado | máscara da tabela | F1 |

- **Ferramentas dos módulos.** Os módulos acrescentam ferramentas pelo mecanismo `contributes` (seção 6): por exemplo, “Região de ajuste” e “Marcas do COD” no DRX, e “Integrar região” e “Régua de J” no RMN. Elas aparecem na lista, no grupo do módulo, e podem ser fixadas como as outras. O campo novo (`contributes.graphTools`) é dedução minha e se define na Fase 1.

#### Personalização

- **Mostrar, ocultar e ordenar.** “Personalizar barra…” abre a lista de ferramentas, com caixa de seleção e arrasto para a ordem; arrastar um ícone para fora da barra também o oculta.
- **Posição e tamanho.** Esquerda, direita, topo, base ou flutuante; ícones pequenos, médios ou grandes; com ou sem rótulo.
- **Atalhos.** Os de letra e os numéricos são editáveis no mesmo lugar dos demais atalhos do app (seção 10).
- **Conjuntos.** “Exploração”, “Edição de figura” e “Análise”, mais o do módulo ativo; o usuário cria os seus. Ficam em Configurações, e não no projeto, e se exportam como `.plotfast-toolbar.json` para o grupo de pesquisa (dedução minha).
- **Segurança.** O arquivo é validado contra um esquema, e um valor inválido volta ao padrão sem derrubar o app; “Restaurar padrão” desfaz tudo num clique.
- **A barra não é a figura.** O que o usuário desenha faz parte da figura e viaja com o projeto; a barra, não. Abrir o projeto em outro computador mostra os mesmos objetos, com a barra daquele computador.

### Objetos de anotação

Tudo que a barra cria é um objeto em `panels[].objects` do FigureSpec (seção 8), com `id`, tipo, ancoragem e estilo. Estes campos entram na versão 1 do FigureSpec, que ainda não foi publicada; o exemplo da seção 8 ganha `breaks` e `objects`.

- **Ancoragem.** Em `data` (segue o zoom e o arrasto do eixo), `panel` (de 0 a 1 da área de plotagem) ou `figure` (milímetros; fica parado). O padrão é `data` quando o gesto começa sobre a área de plotagem e `figure` fora dela; o Inspetor troca.
- **Gestos.** Arrastar cria; Shift trava o ângulo e a proporção; Alt desliga o encaixe; as setas do teclado movem 1 px (com Shift, 10); duplo clique edita o texto; Ctrl+D duplica; Delete apaga.
- **Encaixe.** Em grade, nos eixos, nos pontos de dados, nos picos e em outros objetos; com vários objetos selecionados, o app alinha e distribui.
- **Ordem e grupos.** Trazer para a frente, enviar para trás, agrupar, travar e ocultar; a lista “Objetos” do Inspetor mostra tudo por nome.
- **Desfazer.** Cada gesto é um passo gravado no projeto (seção 5), e os passos de um mesmo arrasto se juntam num só.
- **Papel.** Um objeto pode ter `role` (por exemplo `fit-range`, `integral`, `baseline` ou `peak`); aí as análises o usam como entrada, como a seção 8 já prevê para regiões e marcadores. Sem `role`, é só desenho. A lista de papéis sai de cada módulo (dedução minha).
- **Acessibilidade.** A superfície de desenho não é lida por leitor de tela, e por isso cada ferramenta tem equivalente por teclado: o comando “Adicionar objeto…” da paleta (seção 10) pede o tipo e as coordenadas num formulário, e a lista “Objetos” permite editar x, y, texto e estilo (dedução minha). O critério de acessibilidade da seção 11 vale para a barra e para a lista.

**O que “barras” quer dizer.** A palavra “barras” do pedido admite leituras diferentes. Especifiquei quatro, no modo “Barras” (B), e peço ao usuário que corrija (decisão 26.2):

- **Faixa.** Região entre dois valores de x ou de y, com rótulo; é a região de ajuste, a integral ou o trecho de linha de base, e pode virar entrada de análise.
- **Barra de escala.** Segmento com valor e unidade (5 ppm, 1 nm⁻¹), para figuras sem eixo.
- **Colchete de medida.** Chave ou colchete entre duas posições, com rótulo (largura a meia altura, ΔT, J).
- **Marcas de referência.** Barras verticais vindas de uma tabela ou de um padrão, como as posições de Bragg de uma ficha do COD no DRX (seção 12).

Barras de gráfico (colunas) e barras de erro não são ferramentas: são tipos e opções de série (seção 11).

Exemplo, com a quebra de eixo do DRX descrita na próxima seção:

```json
{
  "axes": {
    "y": {
      "title": "Intensidade (contagens)",
      "range": [0, 19500],
      "breaks": [{ "id": "br1", "from": 2400, "to": 17000, "position": 0.72, "gap_mm": 1.5,
                   "mark": "slash", "both_sides": true, "label_max": true }]
    }
  },
  "objects": [
    { "id": "o1", "type": "text", "anchor": { "space": "data", "x": 28.9, "y": 1250 },
      "text": "(111)", "style": { "font_pt": 7 } },
    { "id": "o2", "type": "arrow", "from": { "space": "data", "x": 28.9, "y": 1200 },
      "to": { "space": "data", "x": 28.9, "y": 1060 }, "head": "triangle" },
    { "id": "o3", "type": "band", "axis": "x", "range": [25, 32],
      "label": "região de ajuste", "role": "fit-range" }
  ]
}
```

### A quebra de eixo

**Recomendo a quebra de eixo como recurso de primeira classe da figura, e não como truque de desenho: o eixo passa a ser formado por trechos lineares, cada série é desenhada uma vez por trecho, e a figura sempre mostra a marca da quebra, os valores das fronteiras e o valor real do máximo cortado.** O caso que motivou o pedido é o DRX, em que um pico de 18.475 contagens achata os dez picos entre 400 e 1.600; a mesma ferramenta serve ao RMN (trecho vazio entre dois grupos de sinais, com o eixo em ppm invertido) e a qualquer gráfico do módulo genérico.

#### Como funciona

- **Eixo por trechos.** O eixo vira uma lista de trechos visíveis, cada um com sua escala linear e seu retângulo de recorte; a faixa removida não existe no desenho. No exemplo da seção anterior, o eixo y tem o trecho de 0 a 2.400 e o trecho de 17.000 a 19.500.
- **Série desenhada por trecho.** Cada série é traçada uma vez em cada trecho, recortada no retângulo dele; linhas, áreas, barras e barras de erro são cortadas na fronteira, e o que atravessa a quebra aparece dos dois lados. Foi o método do protótipo (“O protótipo: o que vi e o que medi”).
- **Fronteiras rotuladas.** O valor em que cada trecho começa e termina recebe marca de eixo com número (2.400 e 17.000 no exemplo), para o leitor ver o que foi removido.
- **Marca.** Barra inclinada (padrão), zigue-zague, ondas ou nenhuma; é desenhada sobre o eixo e, com `both_sides`, também na moldura oposta, e a folga entre os trechos (`gap_mm`) mantém a quebra visível mesmo em preto e branco.
- **Posição e escala.** No modo automático os trechos têm a mesma escala (os mesmos milímetros por unidade), que é o jeito mais fiel; no manual, `position` fixa a fração do comprimento do eixo ocupada pelo trecho antes da quebra (0,72 no exemplo, para os picos pequenos ficarem com 72% da altura), e cada trecho recebe a escala que couber. O botão “Sugerir” propõe faixa e posição (dedução minha).
- **Modelo das opções.** A tabela abaixo parte da aba “Breaks” do Origin (De, Até, posição em % do comprimento do eixo e escala depois da quebra; li a página de ajuda), com os acréscimos que a integridade da figura pede.

#### Opções

| Opção | Campo | Padrão | O que faz |
| --- | --- | --- | --- |
| Eixo | `axes.x.breaks` e `axes.y.breaks` | o eixo mais perto do clique | Eixo que recebe a quebra; até 3 quebras por eixo (o Origin aceita 7; limito por legibilidade, dedução minha) |
| De e até | `from`, `to` | a faixa arrastada no gráfico | Valores removidos, nas unidades do eixo |
| Posição | `position` | automática | Automática: mesma escala nos dois trechos; manual: fração (0 a 1) do comprimento do eixo ocupada pelo trecho antes da quebra |
| Espaço | `gap_mm` | 1,5 mm | Folga entre os trechos, em milímetros na figura final |
| Marca | `mark` | `slash` | `slash`, `zigzag`, `wave` ou `none` |
| Nas duas molduras | `both_sides` | ligado | Repete a marca na moldura oposta |
| Passo depois da quebra | `tick_after` | o mesmo do trecho anterior | Intervalo entre marcas de eixo no trecho seguinte, útil quando a ordem de grandeza muda |
| Rotular o máximo cortado | `label_max` | ligado | Escreve o valor real do pico removido, como “máx. 18.475”, junto da marca |
| Ligar painéis | `link_panels` | ligado onde o eixo é compartilhado | A quebra do eixo x vale para todos os painéis que compartilham esse x, e cada painel mostra a marca |

#### Regras de integridade

- **Só o desenho muda.** Ajustes, integrais, picos e estatísticas usam todos os pontos; a quebra não filtra dado nenhum. O teste compara o hash do resultado da análise com e sem quebra, e os dois têm de ser iguais.
- **O que foi cortado aparece.** Com `label_max` ligado, o valor real do máximo removido vai escrito junto da marca. Se o máximo de uma série cai dentro da faixa removida, o app avisa na criação da quebra.
- **Eixo x e picos detectados.** No RMN, o app não deixa a faixa removida do eixo x cobrir um pico detectado (seção 14), e estendo a regra a qualquer módulo que detecte picos (dedução minha). No eixo y a quebra pode cortar picos, que é o caso do DRX, desde que a marca e o valor real do máximo cortado fiquem escritos.
- **Marca obrigatória no artigo.** Nos presets de artigo, `mark: none` reprova no preflight (seção 8), e o relatório de conformidade lista cada quebra com eixo, faixa, posição, escalas dos trechos e marca.
- **Texto de Métodos.** O parágrafo de Métodos (seção 5) ganha a frase, por exemplo: “o eixo y foi interrompido entre 2.400 e 17.000 contagens; o pico mais intenso tem 18.475 contagens”; a redação final é do usuário.
- **Colunas.** Em gráfico de colunas a altura deixa de ser proporcional ao valor; o app avisa ao criar a quebra e exige a marca (dedução minha, pelo risco de leitura errada).
- **Quebra desligável.** O interruptor “Sem quebra” da faixa de vista mostra o dado inteiro sem apagar a configuração; ele vale só para a vista, e a prévia de exportação em tamanho real (seção 8) sempre mostra a quebra.

#### Casos de borda

| Caso | O que o motor faz |
| --- | --- |
| Zoom e arrasto | A vista é uma janela sobre o eixo de trechos: a caixa de zoom que cruza a quebra amplia os dois lados e mantém a marca; se a janela não contém a quebra, ela não aparece, e volta quando a janela a alcança |
| Eixo logarítmico | Cada trecho é logarítmico por conta própria, e a posição automática passa a contar décadas, e não unidades (a conferir no spike 1) |
| Eixo invertido | A ordem dos trechos acompanha o sentido do eixo (RMN em ppm, IV em número de onda); a marca e o rótulo do máximo cortado ficam do lado certo |
| Curvas deslocadas | A faixa removida é a do eixo, já com o deslocamento das curvas (cascata); o app avisa se uma curva inteira cai dentro da faixa |
| Inset | O inset tem eixos próprios e não herda a quebra; quem quiser cria outra nele |
| Eixo duplo e eixo secundário | O eixo superior de T e 1/T é uma transformação do principal e herda os trechos; quebra num eixo secundário independente fica fora da versão 1 (decisão 26.4) |
| Objetos | Objeto ancorado em `data` dentro da faixa removida fica oculto, com aviso na lista “Objetos”; os demais seguem o seu trecho |
| Painéis ligados | `link_panels` aplica a mesma quebra a todos os painéis que compartilham o eixo |

#### Como o usuário cria

1. Escolher “Quebra de eixo” (K) na barra.
2. Arrastar na área de plotagem, na vertical para quebrar o y ou na horizontal para quebrar o x; o app mostra a faixa hachurada, com os valores De e Até. “Sugerir” propõe a faixa entre o maior e o segundo maior pico (dedução minha).
3. Soltar; o Inspetor abre as opções da tabela, Enter confirma e Esc cancela.
4. Ajustar posição, marca e espaço vendo o resultado na hora; o gesto inteiro é um passo de desfazer.
5. Para remover, selecionar a marca e apertar Delete, ou usar “Remover quebra” no Inspetor.

**Teste de aceite.** Um DRX sintético, gerado como no protótipo, com um pico de 18.475 contagens e dez picos com intensidades entre 400 e 1.600 contagens, e uma quebra de 2.400 a 17.000 no eixo y: os dez picos aparecem inteiros e legíveis, o rótulo do máximo cortado é igual ao valor real, o hash da análise é igual com e sem a quebra, e o SVG sai igual byte a byte nos três sistemas. O teste roda no spike 1 e depois em toda PR (seção 19).

### Custo e calendário

**Recomendo aceitar o custo do motor próprio, de 9 a 14 semanas a mais no plano inteiro (estimativa minha, sem medição), como o preço de ter quebra de eixo, objetos e exportação que saem iguais na tela e no arquivo; o spike 1 revisto decide, antes de a Fase 1 começar, se esse preço vale.** Das 9 a 14 semanas, 2 a 3 caem na Fase 0 (os spikes passam de 3 a 4 para 5 a 7 semanas) e 7 a 11 caem na Fase 1.

#### O que muda no calendário

| Item | Antes | Agora | Diferença |
| --- | --- | --- | --- |
| Spikes 1 a 6 | 3 a 4 semanas | 5 a 7 semanas | 2 a 3 semanas a mais |
| Fase 0 | 5 a 8 semanas | 7 a 11 semanas | 2 a 3 semanas a mais |
| Gráficos e exportação, na Fase 1 | 3 a 5 semanas | 7 a 11 semanas (motor gráfico e exportação) | 4 a 6 semanas a mais |
| Ferramentas do gráfico, na Fase 1 | não existia | 3 a 5 semanas | 3 a 5 semanas a mais |
| Fase 1 | 16 a 29 semanas | 23 a 40 semanas | 7 a 11 semanas a mais |
| Fases 0 a 2 (primeira versão pública) | 38 a 65 semanas | 47 a 79 semanas | 9 a 14 semanas a mais |
| Fases 0 a 3 (até o Magnetismo) | 55 a 93 semanas | 64 a 107 semanas | 9 a 14 semanas a mais |
| Fases 0 a 7 (todas) | 107 a 182 semanas | 116 a 196 semanas | 9 a 14 semanas a mais |

#### De onde vêm as semanas do motor e das ferramentas

| Parte | Semanas | O que entra |
| --- | --- | --- |
| Núcleo da cena | 2 a 3 | Modelo da figura, escalas, eixos (inclusive por trechos), grade, legenda e texto |
| Séries | 2 a 3 | Pontos, linhas, barras, áreas, barras de erro, mapas de calor e contornos, com decimação |
| Canvas e interação | 1 a 2 | Zoom, arrasto, cursor de dados e seleção na tela |
| Texto científico | 1 | Subscrito, sobrescrito, símbolos, fonte embutida e conferência entre sistemas |
| Exportação | 1 a 2 | SVG, PDF, PNG e TIFF, preflight e relatório de conformidade |
| Barra e objetos | 2 a 4 | Barra de ferramentas, objetos, encaixe, desfazer e equivalentes por teclado |
| Quebra de eixo | 1 | Trechos, marcas, regras de integridade e teste do DRX |

As cinco primeiras linhas somam 7 a 11 semanas (“Motor gráfico e exportação”), e as duas últimas, 3 a 5 (“Ferramentas do gráfico”). Calculei os meses com a fórmula do resumo (semanas × 40 ÷ horas por semana ÷ 4,33, arredondado ao mês inteiro mais próximo): no ritmo de referência de 20 horas por semana (decisão 22.1), a primeira versão pública passa de 18 a 30 meses para 22 a 36 meses, de 4 a 6 meses a mais; a tabela completa está na seção 22. A Fase 0, que ia de 5 a 8 semanas, passa a ocupar de 7 a 11 e, a 20 horas por semana, fecha entre o dia 98 e o dia 154 (a 40 horas, entre o dia 49 e o dia 77).

#### Como encurtar

Da alavanca que menos tira do produto para a que mais tira:

- **IV primeiro.** A alavanca da decisão 22.2 continua valendo e corta de 5 a 9 semanas da primeira versão pública.
- **Barra de conjunto fixo.** Entregar na Fase 1 uma barra com o conjunto inicial de ferramentas e deixar a personalização (ocultar, ordenar, conjuntos e arquivo) para a Fase 2 poupa cerca de 1 semana (dedução minha; decisão 26.6).
- **Menos famílias de gráfico na Fase 1.** Mapa de calor, contorno, caixa e violino só entram quando um módulo precisar, o que poupa de 1 a 2 semanas (dedução minha) e contradiz as “oito famílias” da seção 11 (decisão 26.5).
- **Não é alavanca.** Tirar o teste do DRX com quebra ou a conferência do SVG nos três sistemas: o motivo é o mesmo de afrouxar os marcos de qualidade (seção 1).

#### E se o Plotly.js ficasse?

Manter o Plotly.js não elimina o trabalho: a barra, os objetos e a quebra teriam de ser feitos duas vezes, uma como camada sobre a tela do Plotly e outra no gerador SVG da exportação, e a quebra num eixo linear pediria uma transformação própria dos dados, porque o `rangebreaks` do Plotly vale, pelo que li, só para eixos de data (PR 4614; a conferir na versão 4.1.2). Por isso a diferença para o motor próprio é de cerca de 2 a 3 semanas (dedução minha), em troca de uma figura única na tela e no arquivo.

### O spike 1 revisto

**Recomendo que o spike 1 passe a ser o teste que decide o motor: em vez de perguntar se o Plotly.js com WebGL aguenta 200 mil pontos, ele pergunta se um protótipo do motor próprio desenha, com o mesmo código, a figura do DRX com quebra de eixo, o texto científico e os objetos, na tela e em SVG, PDF e PNG, nos três sistemas.** Os spikes continuam seis, e o spike 2 (Linux com GPU) fica como está; a soma dos seis passa de 3 a 4 para 5 a 7 semanas, e quase todo o acréscimo é do spike 1 (estimativa minha, sem medição).

| # | Pergunta | Aprovado quando |
| --- | --- | --- |
| 1a | O protótipo desenha a figura do DRX com quebra, texto científico e objetos, e a mesma cena sai em SVG, PDF e PNG? | O SVG sai igual byte a byte em Windows, macOS e Ubuntu; o PDF leva a fonte embutida; o PNG fica dentro de um `maxDiffPixels` fixado no teste; o hash da análise é igual com e sem a quebra |
| 1b | O Canvas aguenta 200 mil pontos em 3 curvas, e 1 milhão numa curva, sem WebGL, nos três webviews? | Zoom e arrasto com o percentil 95 do quadro em até 33 ms na máquina A (meta minha, a calibrar); decimação de 1 milhão de pontos em até 16 ms |
| 1c | Texto, seta, forma e faixa se criam, movem, redimensionam e giram, com desfazer e com equivalente por teclado? | Os quatro tipos passam nos três webviews; cada gesto é um passo de desfazer; “Adicionar objeto…” cria o mesmo objeto sem mouse |
| 1d | Subscrito, sobrescrito e símbolos (cm⁻¹, Å, χ, Δ) saem iguais na tela, no SVG, no PDF e no resvg? | Comparação visual e extração do texto do PDF sem diferença; a escolha entre `dy` e `baseline-shift` fica registrada |
| 1e | O protótipo custou até 3 semanas? | Sim; se passou disso, o 1f roda antes de seguir |
| 1f | Reserva, só se de 1a a 1e falharem: o ECharts 6 resolve a mesma figura? | Quebra de eixo, texto científico e exportação passam no teste do 1a, com a licença conferida |

- **Se o spike 1 reprovar.** Conserto o protótipo uma vez, em até 1 semana; se ainda reprovar, o ECharts 6 vai ao mesmo teste (a quebra de eixo é nativa desde a versão 6.0.0, pelo registro de mudanças que li; não o rodei) e a decisão 26.1 volta ao usuário; por último fica o Plotly.js com a quebra feita por transformação dos dados, sem recomendação minha, porque a figura da tela deixaria de ser a do arquivo.
- **O que o spike não herda do protótipo.** Os tempos que medi (“O protótipo: o que vi e o que medi”) são de um Chromium sem GPU; não valem para a máquina A nem para o WebKitGTK, e o 1b os refaz nos três webviews.
- **Relatório.** O spike 1 termina num relatório com tempos por webview, diferença de pixels, hash, horas gastas no protótipo e a lista do que faltou, e vira o ADR “Motor gráfico próprio”, ao lado do ADR-0001 (seção 20).

### O que muda nas outras seções

Para o plano não se contradizer, as seções abaixo foram ajustadas a esta; onde um número ou uma frase de outra seção divergir daqui, vale esta seção até o spike 1 decidir (dedução minha).

| Seção | O que muda |
| --- | --- |
| 1 | Item 6, pilha e “Figuras”: motor próprio no lugar do Plotly.js na tela; “26 seções em três abas”; Fase 0 e Fase 1, somas e tabela de meses; decisão 22.1 |
| 4 | Linha do Tauri (sem Plotly), spikes 1 e 2 e a frase do WebGL |
| 8 | Título e abertura, opções de renderização, desempenho (Canvas, sem WebGL), exportação a partir da mesma cena, “O que vem do HTML” e ponteiro para a seção 26 |
| 10 | Inspetor com a seção “Objeto”, manipulação direta e atalhos apontando para a barra de ferramentas |
| 11 | Tabela de gráficos (a coluna do traço do Plotly vira o desenho no motor), pacote do Plotly, ternário, 3D e polar |
| 12 | IV e DRX: a quebra de eixo para picos altos, com ponteiro para as seções 8 e 26 |
| 19 | Spike 1, teste de desempenho no Canvas, teste novo da quebra de eixo e os 24 cenários do HTML como referência visual e de conteúdo |
| 20 | Pasta `figures/`: motor gráfico e exportação |
| 21 | Recursos de navegador de que o motor depende |
| 22 | Fase 0 (7 a 11 semanas), Fase 1 (23 a 40, com duas linhas novas), somas, meses, “Primeiros 30, 60 e 90 dias” e decisão 22.1 |
| 23 | Linha de risco do Plotly com WebGL, somas de semanas, dependências e ponteiro para os riscos novos desta seção |
| 24 | Registro das confirmações (08/12/2026), nota sobre as decisões 26.1 a 26.7, que não entram nas 114, e a linha da decisão 22.1 |
| 25 | Glossário (motor gráfico e quebra de eixo), licenças (D3, ECharts e Plotly.js), fontes (I.10) e pendências (K) |

### Riscos novos

Estes riscos passam a valer com a decisão 26.1; as chances e os impactos são avaliação minha, feita antes da mitigação e sem medição (mesma leitura da seção 23).

| Risco | Chance | Impacto | Mitigação | Seções |
| --- | --- | --- | --- | --- |
| O motor próprio custa mais do que as 10 a 16 semanas estimadas | Alta | Alto | Spike 1 com teto de 3 semanas para o protótipo; as alavancas de “Como encurtar”; ECharts 6 como reserva; recalibração no fim da Fase 1 | 22 e 26 |
| A figura da tela difere da do arquivo | Média | Alto | Um modelo de cena com duas saídas (Canvas e SVG); teste que compara o PNG da tela com o do SVG dentro de um `maxDiffPixels`; regressão visual na CI | 8, 19 e 26 |
| A quebra de eixo induz leitura errada do dado | Média | Alto | Marca obrigatória no preset de artigo, fronteiras rotuladas, máximo cortado escrito na figura, frase no texto de Métodos e relatório de conformidade; aviso em gráfico de colunas | 8 e 26 |
| O texto científico sai diferente entre os sistemas | Média | Médio | Largura medida na fonte embutida (Arimo); subscrito e sobrescrito por `<tspan>` com `dy`; teste nos três sistemas, no PDF e no resvg (spike 1d) | 8, 19 e 26 |
| A edição só com mouse exclui quem usa teclado ou leitor de tela | Média | Médio | Equivalente por teclado para cada ferramenta; comando “Adicionar objeto…”; lista “Objetos” editável; roteiro manual com leitor de tela (seção 19) | 10, 19 e 26 |
| A barra personalizável multiplica estados e erros | Média | Médio | Esquema validado, volta ao padrão se o arquivo for inválido, “Restaurar padrão”; conjunto fixo primeiro (decisão 26.6); testes dos conjuntos padrão | 10, 19 e 26 |
| Os 24 cenários do HTML, escritos para o Plotly, não dão a mesma saída no motor próprio | Alta | Baixo | Portados como FigureSpec, valem como referência visual e de conteúdo (séries, eixos e rótulos), e não de pixel; as imagens-base novas saem do motor e o usuário as revisa antes de valerem | 12, 19 e 26 |
| O WebKitGTK ou o WebView2 desenham mais devagar do que o Chromium que medi | Média | Médio | Spike 1b nos três webviews; a alternativa sem WebGL é o caminho comum, sem depender de GPU; teto de pontos por quadro e decimação | 4, 8 e 26 |

### Decisões do usuário (seção 26)

Cada decisão traz minha recomendação. Estas sete são posteriores às 114 da seção 24 e não entram na contagem dela; a seção 24 remete a esta tabela. **Em 14/12/2026, o usuário aceitou os padrões recomendados de todas as sete decisões (`26.1` a `26.7`)** (registro na seção 24). Aceitar os padrões vale como resposta, e mudanças futuras entram por referência ou ADR.

| # | Decisão | Opções | Recomendação | Quando |
| --- | --- | --- | --- | --- |
| 1 | Motor gráfico da tela e do arquivo | Motor próprio sobre o D3; ECharts 6; manter o Plotly.js | Motor próprio, com o spike 1 como juiz e o ECharts 6 como reserva; o Plotly.js fica só no HTML congelado | Ao fechar o spike 1, na Fase 0 |
| 2 | O que “barras” quer dizer na ferramenta | As quatro leituras do modo Barras (faixa, barra de escala, colchete de medida e marcas de referência); só faixa e colchete; outra leitura, dita pelo usuário | As quatro: faixa e colchete na Fase 1, barra de escala e marcas de referência na Fase 2 | Antes de abrir a Fase 1 |
| 3 | Onde ficam as propriedades do objeto selecionado | Inspetor e mini-barra; painel abaixo do gráfico, como no HTML; os dois | Inspetor e mini-barra, com o Inspetor acoplável abaixo do gráfico num layout salvo “Opções abaixo do gráfico” (dedução minha) | Antes de abrir a Fase 1 |
| 4 | Alcance da quebra de eixo na versão 1 | Eixos x e y principais, até 3 por eixo; também eixo secundário e inset; uma quebra por figura | Eixos x e y principais, até 3 por eixo; eixo secundário e inset depois | Antes de abrir a Fase 1 |
| 5 | Famílias de gráfico na Fase 1 | As oito da seção 11; as básicas, deixando para o módulo que pedir caixa, violino, mapa de calor, contorno e imagem | As oito; cortar só se o calendário apertar, o que poupa de 1 a 2 semanas | Ao abrir a Fase 1 |
| 6 | Alcance da personalização da barra na Fase 1 | Fixar, ocultar, ordenar, posição e atalhos; mais conjuntos e o arquivo `.plotfast-toolbar.json`; só um conjunto fixo | Fixar, ocultar, ordenar, posição e atalhos na Fase 1; conjuntos e arquivo na Fase 2 | Ao abrir a Fase 1 |
| 7 | O acréscimo de 9 a 14 semanas no plano (de 18 a 30 para 22 a 36 meses a 20 horas por semana) | Aceitar; aceitar já com as alavancas de “Como encurtar”; manter o Plotly.js, que poupa de 2 a 3 semanas, e a figura da tela seguiria diferente da do arquivo | Aceitar, com a revisão no fim do spike 1; as alavancas só se o calendário apertar | Junto com a 26.1 |

### Pendências de conferência (seção 26)

- **Estimativas.** As semanas do motor, das ferramentas e do spike 1 são estimativas minhas, sem medição; o primeiro dado real vem do relatório do spike 1.
- **Plotly.js.** Que o `rangebreaks` vale só para eixos de data (PR 4614) não está confirmado na versão em uso, a 4.1.2: li o registro de mudanças da 4.0.0 só em parte (a conferir).
- **ECharts 6.** Não o rodei, porque o acesso ao registro de pacotes foi recusado; a quebra de eixo com eixo logarítmico ou invertido, se a quebra recolhe por clique, o texto com subscrito e sobrescrito, a licença e o uso de `graphic` para os objetos seguem a conferir.
- **Licenças.** As do D3 (ISC), do ECharts (Apache-2.0) e do Highcharts (comercial) são de memória, a conferir; entram no apêndice H.
- **Highcharts.** Vi a opção `xAxis.breaks` só como endereço num resultado de busca; ele saiu da lista pela licença, e a conferência fica pendente.
- **resvg e svg2pdf.js.** Li no código-fonte do usvg (versão 0.50.0) que o `baseline-shift` de subscrito e sobrescrito é aceito, mas não o rodei; o tratamento de texto do svg2pdf.js não li (spike 1d).
- **Medições.** Os tempos do protótipo (decimação de 1 milhão de pontos em 3,8 ms) vêm de um Chromium sem GPU e não valem para os webviews do Tauri nem para a máquina A.
- **Atalhos.** As letras e os números da barra são propostas minhas e podem colidir com os atalhos da seção 10; o spike 1c e a rodada de usabilidade da Fase 1 conferem.
- **NMRium.** O spike 6 pode mostrar que o NMRium traz o próprio desenho de gráficos; o módulo de RMN teria então duas formas de figura, e o relatório do spike 6 decide.
