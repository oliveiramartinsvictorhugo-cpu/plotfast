# @plotfast/figures

Pacote host-agnóstico do motor de figuras (ADR-0002). A API inicial publica o
contrato versionado FigureSpec e suas funções de validação:

- parseFigureSpec(json) valida JSON e retorna uma cópia normalizada da versão
  atual; erros são FigureSpecError com code e, para valores inválidos, path.
- validateFigureSpec(value) valida um valor já parseado. Campos desconhecidos
  são rejeitados para evitar perda silenciosa ou typos.
- serializeFigureSpec(value) valida antes de serializar; ordena chaves de
  objetos recursivamente e preserva a ordem de arrays.
- migrateFigureSpec(value) migra somente versões explicitamente suportadas.
  Hoje aceita a forma de rascunho v0 (campos atuais com insets opcional) para
  schema v1 e valida o resultado. Versões futuras/desconhecidas falham.

## Schema v1

FigureSpecV1 contém schemaVersion, figureId, preset, dimensões da página em
milímetros ou polegadas, tipografia Arimo, painéis com eixos e séries, insets
em coordenadas normalizadas e objetos de texto/linha/seta/retângulo. Séries
guardam datasetId e nomes de colunas, nunca valores amostrados ou BLOBs. Eixos
aceitam no máximo três quebras ordenadas e sem sobreposição; quebra fora do
domínio é inválida. IDs de figura, painéis, eixos, séries, insets e objetos são
globalmente únicos.

Unidades da página são explícitas. Coordenadas de objetos são relativas ao
quadro (0–1 por convenção do consumidor); esta versão apenas valida finitude.
Valores numéricos são IEEE-754 finitos e preservados sem arredondamento; a
forma JSON canônica usa a representação decimal de JSON.stringify. Arrays
preservam sua ordem semântica.

Este schema é a base do contrato; layout, SceneModel, renderização e evolução
de campos dependem das próximas tarefas da spec F1-2.

## Dados resolvidos e cena

buildScene(spec, resolver, viewport) valida a spec, resolve cada dataset por
ID através de DatasetResolver e retorna SceneModel imutável. ResolvedDataset
expõe uma revisão e colunas Numéricas tipadas; a cena toma emprestadas as
views x/y sem copiá-las. O chamador deve tratar os buffers como somente leitura
enquanto a cena estiver em uso e atualizar revision quando trocar o conteúdo.
Comprimentos x/y incompatíveis, colunas ausentes e datasets não resolvidos
produzem SceneBuildError tipado.

A cena atual calcula layout em grade, retângulos de painel/plot, IDs isolados
para clips e objetos, ticks determinísticos linear/log/data e injeta domínios
temporários de zoom via viewport.axisDomains. A chave sceneKey inclui a spec
canônica, viewport/DPR, domínios temporários e revisões dos datasets; arrays
brutos não entram na chave. Margens e seleção de ticks são defaults de
implementação, ainda sujeitos à tarefa de layout/renderização.

## Escalas com quebra

createPiecewiseAxisScale(axis, domain, enabled) retorna segmentos visíveis e
funções map/invert normalizadas em 0–1. Uma quebra ocupa gap do intervalo
normalizado; amostras dentro do intervalo removido não mapeiam. O zoom recorta
as quebras ao domínio atual, e enabled=false só desliga a vista. A cena inclui
ticks nas duas extremidades, marcas nas bordas opostas e máximo real da série
visível na faixa cortada. Preset journal produz erro de preflight se uma quebra
persistida não tiver marca, mesmo com a quebra oculta na vista.

clipPolylineAtBreaks parte a geometria de exibição nas fronteiras x/y; deve
receber dados originais e nunca substituir os arrays científicos. suggestPeakBreak
propõe a faixa entre os dois máximos locais distintos mais altos ou retorna um
motivo para não sugerir; é função pura e não confirma alterações.

## Renderização e Worker

renderSceneCanvas desenha traços em Canvas 2D sobre clips de painel e aceita
resultados de decimação indexados por série. O overlay SVG da tela é produzido
por renderSceneSvg(scene, { includeSeries: false }); a exportação SVG inclui
paths vetoriais gerados a partir dos dados completos da mesma cena. O
renderizador inclui eixos, ticks, labels, objetos, clips e marcas da quebra.
IDs de objeto/clip incluem o identificador da figura.

createDecimationClient(createDecimationWorker()) usa um Worker de módulo. O
cliente copia as colunas para Float64Array antes de transferir ownership, então
os buffers originais do projeto permanecem anexados e disponíveis à análise.
Min/max escolhe primeiro/último/mínimo/máximo por coluna de pixel; LTTB recebe
limite explícito ou usa duas amostras por pixel. Uma nova solicitação cancela a
anterior da mesma série; o Worker cede periodicamente ao event loop durante
varreduras longas para observar cancelamentos. Séries distintas podem processar
em paralelo. Respostas canceladas/obsoletas são descartadas. Sem Worker, a
mesma função roda como fallback síncrono em testes/SSR.

## Texto científico Arimo

Os assets locais em assets/fonts/arimo contêm faces TTF Latin e Greek nas
variações regular/negrito/itálico/negrito-itálico; OFL.txt acompanha os arquivos
redistribuídos. loadArimoFontSet busca somente esses URLs locais empacotados e
ArimoFontSet parseia as oito faces. Nenhuma fonte do sistema ou rede é usada
para medir rótulos.

ArimoFontSet.layout(markup, size) mede avanço e kerning no arquivo da face,
respeita <sub>/<sup>/<i>/<b>, aplica escala 0,7 e offsets dy determinísticos.
Caracteres sem cobertura na face Latin tentam a face Greek do mesmo peso/estilo.
Se ambas não tiverem o glifo, o layout informa codePoint/char e mostra
[U+XXXX] explicitamente; não troca o conteúdo de forma silenciosa.

renderScientificSvgText produz um text com tspans escapados, x/y absolutos,
família/peso/estilo e fonte proporcional ao baseline. renderSceneSvg aceita
options.fonts para usar essas métricas e embutir os oito TTF em data URLs. O
SVG mantém aria-label com o texto original e data-missing-codepoints quando há
fallback visível.

O subset empacotado não contém U+207B (menos sobrescrito), presente em `cm⁻¹`;
nesse caso o SVG mostra `[U+207B]`, registra o código ausente e preserva `cm⁻¹`
no `aria-label`. A cobertura de tela/SVG verifica também Å, χ, Δ, equações e
subscritos em labels longos.

`renderSceneSvg` é a entrada compartilhada para tela vetorial e exportação. O
desktop envia esse SVG a `PngExportHost`; o comando Tauri retorna bytes PNG em
Channel cru. O rasterizador aceita dimensões explícitas ou DPI (1 unidade SVG
equivale a 1/96 pol.), limita SVG a 16 MiB, cada dimensão a 8192 px e o total a
64 milhões de pixels, e não resolve imagens/URLs externas.
