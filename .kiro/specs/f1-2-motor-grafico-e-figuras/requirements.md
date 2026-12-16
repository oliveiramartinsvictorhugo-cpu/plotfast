# Requisitos — F1-2: Motor gráfico e figuras

## Objetivo

Entregar em `packages/figures` o motor gráfico de produção do PlotFast: uma
`FigureSpec` persistível e validável, uma cena determinística compartilhada
entre tela e exportação, quebra de eixo para eixos lineares, traços densos em
Canvas 2D com decimação em Worker, tipografia científica Arimo e exportação
SVG/PNG via `resvg`. O pacote expõe fronteira estável que `apps/desktop` possa
consumir sem acoplar a UI à implementação do desenho.

Esta spec segue `docs/adr/0002-motor-grafico-proprio-d3.md`, Seções 8 e 26 e os
três mockups indicados. O ADR continua condicional: resultados do Spike F0-1 no
Windows/WebView2 não equivalem a validação multiplataforma. Gates pendentes
permanecem explícitos; PDF não faz parte desta entrega.

## Requisitos funcionais

### R1. FigureSpec versionada

1. O pacote MUST definir schema JSON versionado e validar em runtime, rejeitando
   versões desconhecidas e valores inválidos com erros tipados.
2. A spec MUST representar preset/dimensões da página, fonte, painéis, eixos,
   séries, referências a dados, objetos gráficos e insets por IDs estáveis.
3. Séries MUST referenciar datasets/projeções por identificador; não duplicar
   BLOBs ou arrays brutos no JSON. Dados completos permanecem disponíveis para
   análise, seleção e medições.
4. Serialização MUST ser determinística, independente de locale ou ordem
   incidental de objetos.
5. Migrações entre versões devem ser explícitas e não descartar propriedades
   silenciosamente.

### R2. SceneModel compartilhado

1. Uma função pura MUST transformar `FigureSpec`, dados resolvidos, dimensões e
   estado de vista em `SceneModel` imutável e determinístico.
2. A cena MUST ser fonte comum para desenho no desktop, SVG e rasterização PNG;
   geometria, ticks, textos e objetos devem coincidir entre saídas.
3. IDs SVG e clip paths MUST ser estáveis e prefixados pelo ID da figura.
4. Renderização não pode alterar spec, arrays ou resultados científicos. A
   decimação é apenas visual.
5. A API recebe dados resolvidos pelo host; o pacote não abre `.plotfast` nem
   chama `invoke` diretamente.

### R3. Eixos e quebra

1. Eixos linear, logarítmico e de data devem produzir ticks e escalas
   determinísticos; quebras iniciais são suportadas em eixos lineares.
2. Cada eixo principal aceita até três intervalos ordenados, finitos, sem
   sobreposição e dentro do domínio. Eixos secundários independentes e insets
   não herdam quebras; quebra independente em inset fica fora da versão inicial.
3. A escala por trechos deve mapear pontos dos dois lados sem desenhar linhas
   pela faixa removida, preservar fronteiras e recortar geometrias.
4. A cena descreve marcas nas bordas opostas do quadro, rótulos das extremidades
   e o maior valor real ocultado, calculado sobre dados completos. A posição da
   marca não altera o domínio analítico.
5. `Sem quebra` é estado de vista: oculta temporariamente a transformação sem
   remover a configuração persistida. No preset de artigo, preflight reprova
   quebra sem marca e informa eixo, intervalo e motivo.
6. “Sugerir faixa” pode propor o intervalo entre os dois maiores picos usando
   a série completa, mas nunca aplica alteração sem comando explícito.

### R4. Canvas 2D e decimação em Worker

1. Traços densos são desenhados em Canvas 2D; eixos, textos e objetos continuam
   vetoriais. Usar apenas submódulos D3 aprovados no ADR quando necessários:
   `d3-array`, `d3-scale`, `d3-format`, `d3-shape`, `d3-contour`.
2. Decimação executa em Worker, usa a janela visível e recalcula dos dados
   originais ao mudar zoom/domínio ou dimensões. Usa min/max por pixel em sinais
   espectrais e LTTB em séries adequadas; mapas 2D seguem caminho de imagem ou
   contorno.
3. Hit-testing, cursores, seleção, picos, áreas e ajustes científicos consultam
   dados originais, nunca pontos decimados.
4. WebGL não é caminho padrão.
5. Benchmarks cobrem 200 mil pontos em 3 curvas e 1 milhão em uma curva. Registrar
   p95 de quadro e decimação por plataforma; metas da Seção 26 (33 ms e 16 ms)
   são critérios, não resultados presumidos.

### R5. Texto científico Arimo

1. Arimo deve ser empacotada localmente, com licença e proveniência em
   `THIRD_PARTY.md`; não depender de fontes instaladas ou rede.
2. Suportar Unicode científico, subscrito/sobrescrito e símbolos como `cm⁻¹`,
   `Å`, `χ` e `Δ`, com métricas determinísticas dos arquivos empacotados.
3. SVG mantém texto como texto quando possível, usando posicionamento explícito
   para spans científicos e fallback local documentado para glifos ausentes.
4. Rasterizador e testes usam os mesmos assets de fonte.

### R6. Exportação SVG e PNG via resvg

1. SVG deriva da mesma cena, é determinístico, vetorial para eixos/texto/objetos
   e seguro para compor em documentos com outras figuras.
2. PNG rasteriza SVG por `resvg` no host nativo Rust/Tauri, com dimensões/DPI
   explícitos, sem serviço externo ou DOM do navegador.
3. Limite TS/Rust é tipado, valida entrada, trata erros de fonte/memória e não
   serializa dados brutos desnecessariamente por IPC.
4. PNG tem teste visual com `maxDiffPixels` fixado; SVG tem teste determinístico
   e de isolamento de IDs.
5. PDF e TIFF ficam fora desta entrega; o gate de PDF com fonte incorporada no
   ADR continua aberto.

### R7. Integração e interação

1. `@plotfast/figures` expõe tipos e funções documentados, sem dependência de
   React/Tauri no núcleo.
2. Adaptador fino para `apps/desktop` recebe spec, dados resolvidos e eventos;
   chamadas Tauri não vazam para componentes gráficos.
3. Capacidades necessárias aos mockups incluem criar/editar/remover quebra,
   prévia de faixa, seleção e objetos identificáveis. Persistência ocorre por
   comandos reversíveis via `PlotFastHost`; renderização só emite intenções.
4. Hotbar fica nas preferências da aplicação, não na spec/projeto. Esta entrega
   define IDs de ferramentas para a barra inicial; conjuntos e importação/
   exportação da hotbar ficam para Fase 2 (decisão 26.6).

## Validação

- Testes de schema, migração, escalas, quebras, fronteiras e máximos ocultos.
- Testes de estabilidade da serialização e invariância de dados/resultados
  analíticos com quebra ligada/desligada.
- Contrato do Worker: cancelamento, resultado obsoleto após novo zoom, séries
  vazias e dados não finitos.
- DRX sintético com máximo 18.475, dez picos entre 400 e 1.600 e quebra y de
  2.400 a 17.000: picos menores legíveis, máximo oculto correto, marcas nas
  bordas e hash de análise igual com/sem quebra.
- Comparação visual tela/SVG/PNG com Arimo e `maxDiffPixels` fixado. Se WebView
  real não estiver disponível, registrar a limitação sem alegar paridade.
- Matriz Windows/WebView2, macOS/WKWebView e Linux/WebKitGTK; os gates não
  executados continuam abertos no ADR-0002.
