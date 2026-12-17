# Design — F1-4: Interface principal e Plot genérico

## 1. Fontes e decisões de design

- `docs/INDEX.md`, Seção 10 (tema, tipografia, anatomia e acessibilidade),
  Seção 11 (tabela, fórmulas, estatística, ajuste e Plot genérico) e Seção 26
  (motor gráfico, hotbar e quebra de eixo).
- Mockups PNG vistos como referências visuais: `Sistema visual.png`, `Início.png`,
  `DRX · figura com quebra de eixo.png`, `Como criar a quebra de eixo.png` e
  `Personalizar barra do gráfico.png`. São referência de cores, espaçamento,
  hierarquia e layout; nenhum código ou protótipo será copiado deles.
- A Seção 26 e as decisões aceitas `26.1`–`26.7` prevalecem sobre conflito com
  seções anteriores. O motor é `packages/figures`; Plotly.js permanece somente
  no HTML legado congelado.
- Spike F0-1 Tarefas 5–7 está concluído. A spec não muda o status condicional do
  ADR-0002 nem afirma teste macOS/Linux ou PDF nativo.

## 2. Arquitetura e limites de pacote

```text
apps/desktop (composição React/Tauri)
 ├─ DockviewReact: início, tabela, gráfico, análise, Inspetor e painel de ajuste
 ├─ @plotfast/ui: tokens, casca, grade, import wizard, fórmulas e painéis
 ├─ @plotfast/core: PlotFastHost, leitura binary/chunk, comandos e histórico
 ├─ @plotfast/figures: FigureSpec → SceneModel → Canvas/SVG + FigureController
 ├─ @plotfast/fit: FitRequest → prepareFitRequest → executor → FitResult
 └─ TauriHost (Rust/SQLite) → canal binário → sidecar/C++ pf_fit
```

### `packages/ui`

Responsável por componentes React reutilizáveis sem conhecer Tauri ou SQL:

- tokens e componentes acessíveis para navegação, painel, abas, seletor e status;
- componentes de tabela que adaptam o Glide Data Grid ao modelo de colunas;
- assistente de texto, cabeçalhos, seleção, menus de coluna e estatística;
- parser seguro `formula-v1`, dependências, avaliação em Worker e prévia;
- Inspetor, hotbar, painel de ajuste e suas interações tipadas.

O estado autoritativo dos dados permanece em uma camada de domínio/adapter com
buffers tipados. React mantém apenas seleção, foco, estado de painel, edição
transitória e apresentação. A grade não é o banco nem o modelo numérico.

### `apps/desktop`

Monta a casca e registra painéis Dockview, restaura preferências locais, abre o
projeto via `TauriHost`, liga `DatasetResolver` ao `readChunk`, fornece o
executor de ajuste nativo e encaminha mutações pelo contrato do `PlotFastHost`.
O app não chama `invoke` diretamente e não implementa SQL.

### Extensões necessárias em `packages/core`/Rust

`PlotFastHost` já tem `applyCommand`, `undo`, `redo`, `historyState`,
`readChunk`, `figureSpec` e `SetFigureSpec`. Ele ainda não possui importação,
datasets/tabular commands ou execução `pf_fit`. Estender interface TypeScript,
`TauriHost`, comandos Rust, schema SQLite e fakes de contrato de forma
compatível e versionada.

- A importação recebe bytes por API binária/chunked e grava o bruto BLOB sem
  encaminhar arrays longos como JSON. O histórico referencia IDs e metadados.
- `ImportTextDataset`, `EditCells`, `SetColumnMetadata`, `SetRowIncluded`,
  `SetFormula` e `ApplyFitResult` são exemplos de comandos; o formato final deve
  incluir estado anterior suficiente para inverso exato.
- Colagem em bloco e `ApplyFitResult` + alteração da figura são transações
  atômicas de um comando. Aplicar um resultado não salva um `FitResult` parcial.
- A importação preserva fonte bruta imutável. Undo remove a referência derivada
  ativa sem apagar silenciosamente o bruto arquivado.
- Não duplicar pilha undo/redo no Dockview, no grid ou no controller da UI. A
  UI consulta `historyState` e chama a mesma API do host para todas as ações
  científicas.

### Integração do ajuste

`packages/fit` é o único lugar de contrato, descriptor e validação. A UI monta
`FitRequest`, chama `prepareFitRequest` e entrega o payload a uma abstração
`FitExecutor`. O desktop implementa o executor em torno de um método
`PlotFastHost.fit` (ou extensão equivalente) que fala com o solver `pf_fit`.
O transporte de x/y/pesos/parâmetros deve ter esquema binário versionado; o
resultado pequeno pode transportar métricas e parâmetros estruturados. A UI não
reimplementa residual, otimização, covariância ou regras numéricas.

O cálculo é transitório até o usuário escolher `Aplicar ajuste`. Esse comando
armazena proveniência do modelo/versão, parâmetros, opções, modo de pesos,
estado/avisos, dados de origem e engine identity. A série calculada e qualquer
mudança de `FigureSpec` entram na mesma transação de histórico. Resultados
futuros podem ser reavaliados; este escopo não inclui ajuste global, multistart,
robust loss, bootstrap ou seleção de modelos.

## 3. Composição visual

### Anatomia padrão

| Zona | Referência inicial | Regra de implementação |
| --- | --- | --- |
| Barra superior | 40 px | Projeto/estado salvo, undo/redo e busca de comandos |
| Trilho de navegação | 48 px | Início, projeto, importação, módulos e configurações |
| Explorador | 260 px (mín. 200, máx. 420) | Recolhível; árvore de projeto, datasets e figuras |
| Área central | restante | Dockview com abas Gráfico, Tabela e Análise |
| Inspetor | 320 px (mín. 280, máx. 480) | Contextual; recolhível e encaixável abaixo do gráfico |
| Painel inferior | 220 px | Ajuste, resíduos, resultados ou registro; Ctrl+J recolhe |
| Barra de estado | 24 px | Dataset/seleção, engine, progresso/cancelar, idioma e versão |

Valores são referência visual e podem ser ajustados em layout responsivo; área
central conserva espaço para a figura. DockviewReact recebe altura explícita,
componentes registrados e tema por tokens da aplicação. Seu `toJSON`/`fromJSON`
persiste só layout de UI versionado em preferências locais, nunca no documento
científico. Ao falhar migração/carregamento, restaura o layout inicial.

### Temas e tokens

Valores derivados da Seção 10 e visíveis no mockup Sistema visual:

| Token | Claro | Escuro |
| --- | --- | --- |
| `paper` | `#EEF1EC` | `#0F1714` |
| `panel` | `#FFFFFF` | `#16201C` |
| `raised` | `#FFFFFF` | `#1D2924` |
| `ink` | `#16211D` | `#E8EEEA` |
| `muted` | `#636E65` | `#9AA79E` |
| `border` | `#7F8A82` | `#6E7A72` |
| `line` | `#CCD5CC` | `#2B3832` |
| `accent` | `#1F7A6C` | `#2FA08E` |
| `accent-text` | `#1A6D60` | `#5CC2B1` |
| `accent-soft` | `#E7F3F0` | `#1B3530` |
| `warn` | `#A35826` | `#E0925A` |
| `danger` | `#B23A48` | `#E5707E` |
| `info` | `#2E6E9E` | `#6FA8DC` |

Tipografia da interface: Inter empacotada (com fallback de sistema), base 13 px,
escala 11/12/13/14/16/20/24; grade 4 px; raios 6 px controles, 8 px painéis e
999 px chips. Arimo e configurações tipográficas de saída continuam sob
`packages/figures`; a grade não deve desenhar texto da figura.

Paleta padrão da figura (preto/azul/vermelhão/verde-azulado/roxo-avermelhado/
laranja/azul-céu/amarelo):

| Ordem | Hex | Uso e canal não cromático |
| --- | --- | --- |
| 1 | `#000000` | linha contínua + círculo |
| 2 | `#0072B2` | tracejado + quadrado |
| 3 | `#D55E00` | linha de ajuste ou modelo; traço-ponto + triângulo |
| 4 | `#009E73` | traço-ponto + losango |
| 5 | `#CC79A7` | tracejado/marker distinto |
| 6 | `#E69F00` | linha ≥1,5 pt ou marker com contorno |
| 7 | `#56B4E9` | linha ≥1,5 pt ou marker com contorno |
| 8 | `#F0E442` | somente marcador com contorno escuro |

Aviso/erro de UI não usa essas cores. Cores de séries permanecem no fundo
branco da figura nos temas claro e escuro; a figura também deve codificar série
por marcador, traço ou rótulo.

## 4. Tabela, importação e fórmula

### Importação e armazenamento

1. O usuário escolhe arquivo ou cola texto; UI detecta sugestões de separador,
   mas nenhuma opção que muda interpretação é aplicada sem prévia/confirmação.
2. Parser suporta CSV/TSV/TXT, BOM, UTF-8 e Latin-1, delimitador selecionável,
   decimal com ponto/vírgula, linhas entre aspas, cabeçalhos e campos vazios.
   Cada parse produz uma prévia com amostra, tipos sugeridos e erros de linha.
3. Raw bytes e hash são salvos via boundary binária do Host. Dados numéricos
   são convertidos a Float64Array em blocos e lidos por `readChunk`; texto e
   categorias mantêm representação sem coerção silenciosa.
4. Edição de tabela importada cria valores derivados por comandos de célula;
   nenhum comando reescreve o bruto. Colagem de n×m células fica em um
   `EditCells` e só aplica se o lote inteiro validar.

### Modelo de coluna

Cada coluna tem `id`, `shortName`, `longName`, `unit`, `comment`, `role`, tipo,
fonte (raw/edit/formula), revisão e buffer. Linha de máscara é explícita e
permanece alinhada a x/y. Ordenação/filtro são vistas por permutação de índices;
não alteram ordem nem conteúdo científico. O menu de coluna desenha operações
permitidas pela designação; `X` identifica variável independente, `Y` série,
erro X/Y barras e eventual peso só se a coluna de sigma estiver completa.

### Glide Data Grid

O pacote `dockview-react` fornece a casca acoplável. Glide Data Grid é somente
renderizador/edit surface. A aplicação provê `getCellContent`, edição, seleção
e colagem, configura `getCellsForSelection` para copiar, e trata os callbacks
`onCellEdited`/`onCellsEdited` como propostas: validação e persistência ocorrem
antes de publicar novo estado. O callback de lote retorna o controle adequado
para impedir que o grid reaplique as mesmas edições em separado.

Fazer prova de versão/licença/compatibilidade do Glide antes de fixar a
dependência, usar apenas APIs documentadas e testar scroll/seleção/clipboard.
Rodar a avaliação F1-1 indicada no plano: 1M×10, colagem 100k e NVDA; se o
canvas falhar em teclado/leitor de tela, disponibilizar tabela HTML paginada
selecionável como alternativa.

### `formula-v1`

Linguagem por coluna (não A1), parser próprio e AST em vez de `eval`.
Implementação de primeira entrega inclui:

- operadores `+ - * / ^`, comparações, `&&`, `||`, `!` e `if(cond, a, b)`;
- `nan`, `i` (índice a partir de 1), `n` (total de linhas) e identificadores de
  colunas curtos;
- elementares `abs`, `sqrt`, `exp`, `ln`, `log10`, trigonométricas,
  hiperbólicas, `floor`, `ceil`, `round`, `hypot` e `atan2`;
- resumos escalares `sum`, `mean`, `median`, `sd`, `min`, `max`, `count`,
  `quantile`; vizinhança `shift`, `diff`, `cumsum`, `rolling`;
- funções vetoriais `deriv`, `integ`, `interp`, `smooth` e `normalize` que
  `packages/ui` compartilhar com painel/estatística quando a semântica for a
  mesma. Funções especiais/conversões entram só se a prova de licença e oráculo
  for registrada; não podem ser simuladas por código de terceiros copiado.

AST limita comprimento, profundidade, quantidade de funções e tamanho de saída.
Worker recebe ID de execução e revisão de dataset; cancelar ou editar entrada
descarta resposta obsoleta. Um ciclo não publica resultado parcial. Vazio/error
segue NaN + diagnóstico da célula, e fórmula que soma unidades incompatíveis
mostra aviso e pede unidade de saída.

Prévia mostra amostra de valores, diagnóstico e duração; fórmula só vira estado
do projeto após confirmação. Dependências são recalculadas topologicamente e
somente colunas afetadas são invalidadas. `manual` e `locked` não recalculam
silenciosamente.

## 5. Estatística

Estatísticas são funções puras sobre conjunto de valores finitos cuja máscara
está ligada. Elas retornam métrica + `nUsed` + contagem de vazios/erros/
excluídos + definição da convenção. O primeiro corte contém:

| Medida | Convenção documentada |
| --- | --- |
| `n`, soma, média, min, max | Valores finitos e incluídos |
| Mediana, quartis/percentis | Método selecionado/documentado; não variar por locale |
| Variância/desvio padrão | Amostral, divisor `n−1`; indefinido com n<2 |
| Erro padrão da média | `sd / sqrt(n)`; indefinido com n<2 |

Resultado indefinido é desconhecido/omisso e vem com motivo, nunca zero. Esta
spec não implementa p-values, alegação de significância, remoção automática de
outlier ou método York. Cada operação estatística deixa a base disponível para
comparação futura com oráculo documentado.

## 6. Figuras, hotbar e Inspetor

- Figure panels resolvem referências dos datasets completos, com revision keys;
  renderização da tela mantém `buildScene` + Canvas 2D/SVG de `packages/figures`.
- `FigureSpec` contém dados científicos de figura, objetos e quebras. Hotbar,
  posição da hotbar, layout Dockview e `Sem quebra` são estado de apresentação
  fora do projeto. Personalização da barra é preferência local versionada.
- `Sem quebra` passa estado temporário ao adaptador/`buildScene` e não remove
  `AxisBreakSpec`; ao desligar volta à mesma configuração. Métricas, picos,
  ajuste e dados continuam com todos os pontos.
- Barra inicial esquerda, acesso via mouse/teclado, `Mais ferramentas`; posições
  aceitas: esquerda/direita/topo/base/flutuante. V1: fixar/ocultar/reordenar,
  posição e atalhos; não implementar conjuntos importáveis/exportáveis da Fase 2.
- Inspetor contextual possui série/gráfico/objetos/análise. `Objetos` mantém
  lista de figuras e propriedades; seleção e mudanças de objeto usam
  `FigureController` e um comando persistente reversível. Inspector abaixo do
  gráfico pode ser salvo como layout Dockview.
- O preset de artigo preserva regras existentes do `packages/figures`: marca
  obrigatória quando há quebra, fronteiras, máximo cortado escrito e preflight.
  Não introduzir estado que contorne o preflight.
- O compromisso `26.5` inclui oito famílias da Seção 11. A primeira abertura
  não precisa mostrar tudo ao mesmo tempo: um seletor `Tipo de gráfico` escolhe
  implementação existente em Canvas/SVG; testes de integração validam os
  mapeamentos. Nenhuma família pode usar Plotly.

## 7. Painel de ajuste e commit reversível

Painel contextual no bottom dock ou aba `Análise` tem quatro fases: mapear X/Y/
sigma/máscara; escolher modelo e editar chutes/fixos/limites; executar; revisar
resultado/resíduos. Ao carregar dados, passar referências binárias a
`FitRequest.blocks[0]`, options e parâmetros na ordem do descriptor. O
`prepareFitRequest` valida e compacta máscara explicitamente.

O executor native chama ABI v2 de `pf_fit` com um início e modelos IDs 1–3.
Requisição/resposta de arrays e métricas usa protocolo binário versionado, sem
JSON de arrays. O app registra engine name/version/hash que o executor puder
fornecer. Erros de entrada aparecem antes de executar; não convergência aparece
como estado do resultado, sem virar exceção nem resultado zero.

`FitResult` transitório inclui cost, RSS, parâmetros, avisos, diagnostics e
resíduos. `ApplyFitResult` faz um write histórico atômico da análise e da
`FigureSpec` associada (curva de ajuste, série selecionada e resultado de
resíduo). Undo apaga/retira ambos e restaura spec anterior; redo reaplica. Não
calcular intervalo de confiança/banda de ajuste quando o solver não fornece
incerteza válida. Qualquer gráfico com valor derivado não verificado exibe
estado apropriado e não transforma a visualização em claim certificada.

## 8. Estratégia de teste e gates

- Vitest para tokens/tema, persistência do layout, parser de importação,
  coerção/missing, metadados, edição e colagem, undo/redo, fórmulas/AST/ciclos,
  estatística, seleção/máscara, `FigureSpec`/`Sem quebra`, hotbar e painel fit
  com executor fake de contrato.
- Fakes de `PlotFastHost` verificam que operações da UI só usam métodos Host;
  contrato TS/Rust valida inversos e conteúdo depois de fechar/reabrir.
- Rust testa importação binária, schema migration, transação e comandos
  históricos; CTest/sidecar testa o protocolo `pf_fit` contra os casos dourados
  e preserva todas as validações F1-3.
- Teste visual de claro/escuro para Início, tabela, plot genérico e DRX com
  quebra; teclado/foco; avaliação NVDA/VoiceOver e tabela HTML fallback.
- Desempenho: referência F1-1 (1M×10 e paste 100k), fórmula em 1M linhas e
  decimação reativa a viewport permanecem metas de medição, não fatos. Usar
  fixtures sintéticas de tamanho conhecido e registrar máquina/versão/p95.
- Gates ADR-0002: macOS/WKWebView, Linux/WebKitGTK, PDF nativo e comparações
  `maxDiffPixels` continuam explicitamente abertos até evidência específica.
