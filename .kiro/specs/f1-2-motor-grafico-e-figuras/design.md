# Design — F1-2: Motor gráfico e figuras

## 1. Contexto e autoridade

Esta spec materializa `docs/adr/0002-motor-grafico-proprio-d3.md` e Seções 8 e
26 do plano. O motor pertence a `packages/figures`; `apps/desktop` consome-o
por interfaces TS e `PlotFastHost`. Os mockups `DRX · figura com quebra de
eixo`, `Como criar a quebra de eixo` e `Personalizar barra do gráfico` são
referências visuais.

O ADR ainda é condicional. O Spike F0-1 validou um protótipo em Windows/WebView2,
mas permanecem gates de PDF com fonte incorporada, comparação visual tela/SVG
com tolerância fixa e macOS/Linux. Esta spec preserva esses gates no registro
de evidências; não declara produção validada a partir do spike. PDF está fora
do escopo de implementação aqui.

## 2. Arquitetura

```text
apps/desktop (React: editor, hotbar, Inspector)
       │ FigureController + intenções; PlotFastHost para comandos
       ▼
@plotfast/figures (schema, SceneModel, escalas, renderizadores, Worker client)
       ├── Canvas 2D: traços densos e interação visual
       ├── SVG: eixos, ticks, texto Arimo, marcas e objetos
       └── SVG exportado ── IPC tipado ──► Rust/Tauri ──► resvg ──► PNG
```

O pacote é independente de React/Tauri. `FigureSpec` é documento persistível;
`SceneModel` é derivado e transitório. O desktop resolve dados por referência,
injeta views tipadas e despacha comandos reversíveis por `PlotFastHost`. O
motor não possui nem altera arrays de dados.

### API pública proposta

- `FigureSpec`, `FigureSpecV1`, `parseFigureSpec`, `serializeFigureSpec`,
  `migrateFigureSpec` e `FigureValidationError`.
- `buildScene(spec, dataResolver, viewport): SceneModel`, função pura.
- `renderSceneCanvas(canvas, scene, options)` e `renderSceneSvg(scene, options)`.
- `createDecimationClient(workerFactory)` com mensagens versionadas e
  cancelamento por ID de requisição.
- `FigureController` emite intenções como `BreakDraftStarted`, `BreakCommitted`
  e `ObjectSelected`; não persiste nem chama Tauri.
- Interface `PngExportHost` (ou equivalente) aceita SVG e parâmetros explícitos.
  Desktop usa comando Tauri; testes usam fake de contrato.

Os nomes são contratos conceituais; a implementação pode ajustar nomenclatura,
mantendo as fronteiras e garantias.

## 3. FigureSpec e SceneModel

`FigureSpec` JSON contém `schemaVersion`, `figureId`, preset/tamanho/unidade,
tipografia, painéis, eixos, séries (`datasetId`, colunas/projeção e estilo),
insets e objetos com IDs estáveis. Não contém arrays, resultados de ajuste,
estado de hover, viewport transitório ou configuração da hotbar. Valores
decimais serializam em forma canônica definida; a ordem de objetos é estável
por camada e ordem explícita.

`SceneModel` inclui retângulos de painel, transformações por eixo, ticks
formatados, paths/segmentos, clips, primitivas de texto com métricas, objetos,
marcas e relatório de preflight. O modelo é imutável e recebe `sceneKey`
determinístico a partir da spec, dimensões, vista e revisões dos datasets. IDs
SVG são prefixados por `figureId` com sanitização estável.

Dados resolvidos são acessados por interface de leitura sobre buffers tipados.
Exportação usa seleção completa; decimação é somente opção de renderização.

## 4. Escalas e quebra de eixo

Cada eixo é dividido em segmentos visíveis e intervalos removidos com tamanho
visual configurável. A escala desconta a faixa removida e distribui pixels por
segmentos conforme pesos/posição. Pontos dentro da faixa são omitidos e
segmentos de linha são partidos nas fronteiras, impedindo traços pela faixa
oculta. Ordenação, limites finitos, não sobreposição e máximo de três faixas
são validados.

No caso DRX do mockup, a cena mostra intervalo cortado, hachuras repetidas nas
bordas opostas e valor real do máximo oculto. Posição automática ou manual
afeta a marca, não dados ou faixa. O máximo é calculado nos dados originais;
regras para NaN/inf e empates são documentadas. Preset de artigo sem marca
gera erro de preflight.

Criar quebra é interação em duas fases: arraste produz `BreakDraft` hachurado e
valores De/Até; Enter confirma uma intenção de comando e Esc descarta.
“Sugerir faixa” apenas propõe limites. “Sem quebra” muda a vista sem apagar a
configuração guardada.

## 5. Renderização e decimação

O compositor separa camadas: fundo/painéis; Canvas para séries densas; SVG
transparente para eixos, rótulos, objetos e alvos de interação. Elementos
pequenos também podem ser SVG. Exportação deriva de `SceneModel`, não de
screenshot do DOM; formatação, geometria e assets tipográficos são comuns.

Worker recebe buffers transferíveis ou compartilháveis quando disponíveis,
domínio, largura física, escala e estratégia. Sinais espectrais usam envelope
min/max por coluna para preservar extremos; LTTB serve às séries apropriadas.
Cada viewport novo recalcula a partir dos dados originais. Cliente descarta
respostas com ID obsoleto e oferece cancelamento cooperativo. Séries vazias e
valores não finitos têm comportamento explícito.

Hit-testing de cursor, seleção e ferramentas científicas usa dados/índices
completos. Não há WebGL. Benchmarks registram p50/p95, volume, plataforma e
runtime; metas da Seção 26 não são resultados portáveis presumidos do Spike.

## 6. Texto e exportação

Arimo TTF aprovado fica nos assets do pacote ou recurso nativo compartilhado,
com hash, proveniência e licença registrados. Medição usa métricas
determinísticas da fonte empacotada. Subscrito/sobrescrito e símbolos são spans
com offsets explícitos; SVG preserva texto editável com tspans e posicionamento
validado. Fallback é local, limitado e reportado no preflight.

`renderSceneSvg` gera XML determinístico com viewBox/dimensões explícitos,
texto e paths vetoriais, sem IDs globais conflitantes. Exportação PNG envia SVG
e largura/altura ou DPI tipados ao comando nativo; Rust valida limites, carrega
fontes locais e chama `resvg` sem rede. IPC retorna bytes em canal binário
suportado ou caminho temporário controlado, sem base64 e sem retransmitir
arrays. A escolha deve corresponder à capacidade real do host e ter teste de
contrato.

SVG determinístico tem teste byte a byte na mesma plataforma e teste de IDs.
PNG usa baseline com `maxDiffPixels`; diferenças de antialias por plataforma
são relatadas, sem alegação de igualdade universal antes dos gates. PDF/TIFF
ficam para spec própria após revisão do ADR.

## 7. Integração desktop e reversibilidade

O pacote fornece adaptador host-agnóstico ou contrato de renderização para
React. `App.tsx` pode montar figura sintética para validação, mas não contém
geometria. Alterações de quebras/objetos viram comandos do `PlotFastHost` com
inversos para undo/redo.

A barra inicial consome IDs das ferramentas do motor. Preferências de ordem,
visibilidade, posição e atalhos pertencem às configurações do app, nunca à
FigureSpec/projeto. O mockup orienta a futura UI; conjuntos e importação/
exportação de barra ficam para Fase 2.

## 8. Dependências, riscos e gates

- Manter D3 modular, auditar licenças em `THIRD_PARTY.md` e evitar o pacote
  agregado desnecessário.
- Antes de adicionar `resvg`/`usvg`, conferir compatibilidade, licença, tamanho
  e política do workspace; atualizar `Cargo.lock` e inventário de terceiros.
- Validar capacidade do IPC Tauri para PNG grande. Não expor comando nativo
  amplo para escrita arbitrária de arquivos.
- Gate ADR permanece aberto para comparação visual tela/SVG/PNG, PDF embutido,
  macOS/WKWebView e Linux/WebKitGTK. Registrar evidências em
  `docs/spikes/F0-1-motor-grafico.md` ou sucessor antes de alterar status.
- Mockups são referências de comportamento/aparência. Fixtures DRX devem ser
  sintéticas; dados privados não entram no repositório.
