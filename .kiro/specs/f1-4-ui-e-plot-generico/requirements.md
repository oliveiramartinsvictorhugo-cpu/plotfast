# Requisitos — F1-4: Interface principal e Plot genérico

**Status:** proposta de implementação  
**Escopo:** `packages/ui`, `apps/desktop` e as extensões mínimas do `PlotFastHost`
necessárias para dados, figuras, ajuste e histórico.  
**Autoridade visual:** Seção 10 e mockups de `15/12/2026`; para gráfico,
hotbar e quebra de eixo, prevalece a Seção 26 e seus aceites `26.1`–`26.7`.

## Contexto e estado encontrado

`packages/ui` ainda é um esqueleto. `apps/desktop` abre um projeto por caminho e
monta uma figura DRX sintética por `DesktopFigureAdapter`. `packages/figures`
já fornece `FigureSpec`, `SceneModel`, renderizadores Canvas/SVG, controller,
hotbar inicial e quebra de eixo. `packages/fit` já fornece os contratos
`FitRequest`/`FitResult`, descriptors v1.0.0 e preparação validada do payload,
mas não há executor de ajuste conectado ao app. `PlotFastHost` já centraliza
leitura binária, comandos, histórico e undo/redo; ainda não expõe importação de
texto, edição de datasets nem chamada de `pf_fit`.

O Spike F0-1, Tarefas 5–7, está concluído. Seus gates de PDF nativo,
`maxDiffPixels` e macOS/Linux permanecem condicionais no ADR-0002 e não são
considerados aprovados por esta spec.

## Requisitos funcionais

### R1 — Casca e painéis acopláveis

1. O app deve substituir a tela de demonstração por uma casca de desktop com
   barra de título/comandos, trilho de navegação, explorador do projeto, área
   central em abas Dockview, Inspetor contextual, painel inferior e barra de
   estado.
2. A disposição inicial deve priorizar o documento ativo: explorador à
   esquerda, planilha/figura no centro, Inspetor à direita e painel inferior
   recolhível. As abas centrais incluem pelo menos `Gráfico`, `Tabela` e
   `Análise`.
3. O usuário deve poder acoplar, redimensionar, dividir, reordenar, destacar e
   recolher painéis. Em larguras menores, explorador e Inspetor recolhem sem
   ocultar a figura nem bloquear o conteúdo ativo.
4. A disposição do Dockview é preferência local versionada, separada do projeto
   científico; layout inválido ou de versão antiga restaura um layout inicial
   válido.
5. A janela mantém o mínimo de referência de 1024×680, com comportamento
   utilizável em telas menores e zoom do sistema.

### R2 — Temas, tokens e paleta científica

1. Disponibilizar tema claro, escuro e `seguir o sistema`, persistidos como
   preferência do usuário. Trocar o tema altera a interface, não as cores ou o
   fundo da figura científica.
2. Usar os tokens visuais da Seção 10: base Inter 13 px, grade de 4 px, raios
   6/8/999 px, controles com alvos mínimos de 24×24 px e cores claro/escuro
   definidas no design desta spec.
3. Usar a paleta Okabe–Ito na ordem definida no design. Série não pode ser
   distinguida só por cor: linha, marcador e/ou rótulo devem oferecer canais
   adicionais. Cores de aviso e erro da interface nunca são cores de séries.
4. Manter figura com fundo branco nos dois temas, exceto quando um preset de
   figura declarar explicitamente outro fundo.
5. Atender teclado, foco visível, contraste e semântica acessível de abas,
   painéis, controles, objetos e tabela. A tabela deve ter alternativa HTML
   paginada se a avaliação com leitor de tela do Glide Data Grid falhar.

### R3 — Importação de texto e dados genéricos

1. Permitir escolher arquivo, arrastar e soltar ou colar CSV, TSV e TXT. O
   assistente deve permitir escolher codificação suportada, delimitador,
   separador decimal e presença/linha de cabeçalho, com prévia antes de gravar.
2. A importação deve preservar os bytes do arquivo original e sua proveniência
   (hash, nome apresentado, codificação e opções de parse). A tabela importada
   é uma vista derivada; corrigir dados não modifica o arquivo bruto.
3. Cabeçalhos das colunas devem suportar nome curto, nome longo, unidade,
   comentário, fórmula e designação. Nomes curtos são identificadores únicos
   para fórmulas; valores científicos usam buffers tipados binary64 quando
   numéricos.
4. Valores vazios e células numéricas inválidas não podem virar zero. Vazios
   seguem a representação de dados ausentes do projeto e erros de parse devem
   indicar linha/coluna e permitir correção pelo usuário.
5. O arquivo não pode ser automaticamente associado a técnica, amostra, massa
   ou massa molar. A associação a uma técnica passa por escolha explícita e
   assistente de formato.

### R4 — Planilha em canvas

1. Usar Glide Data Grid para desenhar a grade virtualizada; o pacote/app é dono
   do estado e da persistência. O grid não muta diretamente os buffers nem o
   projeto.
2. Apresentar cabeçalhos para nome curto, nome longo, unidade, comentário,
   fórmula e designação; permitir editar metadados, designar colunas e ajustar
   largura/ordem/congelamento.
3. Permitir busca, ordenação, filtro como vista de índices, seleção, cópia TSV e
   colagem tabular. Uma colagem em lote deve ser uma única operação de histórico.
4. Oferecer designações `X`, `Y`, erro de `X`, erro de `Y`, `Z`, `Rótulo`,
   `Grupo` e `Ignorar`. Máscara de inclusão desativa pontos sem removê-los; os
   pontos excluídos ficam visíveis e não entram em gráfico, estatística ou
   ajuste.
5. A grade deve manter a interface responsiva enquanto carrega dados em blocos
   ou calcula vistas. Metas do spike F1-1 (1 milhão de linhas × 10 colunas,
   colagem de 100 mil linhas e leitor de tela) devem ser medidas e registradas;
   não declarar essa capacidade sem a medição.

### R5 — Fórmulas de coluna

1. Fórmulas são vetoriais por coluna e usam nomes curtos; não são fórmulas por
   célula A1. A versão `formula-v1` deve ser persistida junto à definição e ao
   resultado derivado.
2. Implementar parser/AST com gramática explícita, sem `eval`, `new Function`,
   acesso a propriedades, arquivos ou rede. Avaliar em Worker cancelável, com
   limites de expressão e de memória.
3. Oferecer prévia, erros com posição, dependências, detecção de ciclo,
   recálculo topológico somente de dependências alteradas e modos automático,
   manual e travado.
4. Operações inválidas preservam o valor ausente/erro com motivo; não trocam
   valores ausentes por zero. Unidades incompatíveis em soma/subtração geram
   aviso explícito e solicitam unidade de saída quando aplicável.
5. A gramática de primeira entrega deve cobrir as categorias da Seção 11
   escolhidas em `design.md`, inclusive aritmética vetorial, lógica, agregações
   e operações de vizinhança básicas.

### R6 — Estatística descritiva básica

1. Mostrar para a seleção e para colunas: `n`, soma, média, mediana, desvio
   padrão amostral (`n − 1`), variância, erro padrão da média, mínimo, máximo e
   contagem de vazios/erros ignorados.
2. Informar a definição usada, os pontos incluídos e quantos valores foram
   ignorados. A máscara de inclusão e os erros não podem ser ignorados sem
   indicação.
3. Não declarar significância ou remover pontos atípicos automaticamente.
   Outros testes inferenciais ficam fora desta entrega.

### R7 — Visualização integrada com `packages/figures`

1. Criar figura a partir das designações da tabela e manter vínculo por
   dataset/coluna, usando `FigureSpec`, `DatasetResolver`, `buildScene`,
   renderizadores Canvas/SVG e `FigureController` existentes. A decimação é só
   visual; ajustes, picos e estatística sempre usam pontos originais incluídos.
2. Exibir a hotbar à esquerda da figura por padrão. Na Fase 1, permitir mostrar,
   ocultar, reordenar, mover e configurar atalhos; ferramentas além das posições
   numeradas aparecem em `Mais ferramentas`. Conjuntos exportáveis e arquivo
   `.plotfast-toolbar.json` ficam fora desta entrega (Fase 2).
3. O interruptor `Sem quebra` desativa apenas o desenho da quebra na vista.
   Não apaga a configuração da `FigureSpec`, não cria comando de projeto e não
   altera os dados, ajuste, picos ou áreas calculados.
4. O Inspetor deve oferecer abas contextuais para série, gráfico, objetos e
   análise. A aba `Objetos` lista, seleciona, mostra/oculta e edita propriedades
   dos objetos da figura, com ações reversíveis.
5. Suportar as oito famílias aceitas para a Fase 1: linha/dispersão, degraus/
   área, barras, histograma, caixa, violino, mapa de calor e contorno/imagem.
   Ternário, 3D e polar ficam fora. Presets de artigo mantêm preflight e regras
   da quebra definidos por `packages/figures`.

### R8 — Painel de ajuste

1. Selecionar uma coluna `X`, uma ou mais `Y` compatíveis (um ajuste por chamada
   nesta primeira versão), máscara e coluna de sigma completa opcional; construir
   `FitRequest` e validar/compactar por `prepareFitRequest` antes do executor.
2. Apresentar os descriptors `linear`, `gaussian` e `exponential` v1.0.0,
   chutes, limites e parâmetros fixos; restringir a um bloco e um início por
   ajuste conforme o contrato F1-3.
3. Executar pelo caminho nativo existente `pf_fit` por um executor separado da
   UI. Não duplicar equações ou lógica numérica em React. A chamada não pode
   serializar vetores de dados científicos em JSON.
4. Exibir estado convergido/não convergido, parâmetros, unidades, cost, RSS,
   diagnósticos, avisos, resíduos e disponibilidade de incerteza. Incerteza
   ausente é desconhecida/omitida, nunca zero. Mostrar resultados numéricos como
   não verificados quando não houver oráculo e evidência adequados.
5. Aplicar um ajuste salva seus metadados/resultados e curva na figura como uma
   ação reversível atômica. O ajuste calculado mas ainda não aplicado é
   transitório e não entra no histórico.

### R9 — `PlotFastHost` e histórico único

1. A UI não chama SQL nem `invoke` diretamente. Leitura, importação, edição,
   comandos e histórico passam por `PlotFastHost`.
2. Estender contrato TypeScript e host Rust/SQLite para importação binária de
   dataset, metadados/colunas, edição/colagem, máscaras, fórmulas e aplicação de
   resultado de ajuste/figura. Payloads grandes são binários/chunked, nunca
   arrays científicos em JSON.
3. Importação, edição, colagem, designação, fórmula, máscara, objeto/figura e
   resultado aplicado são reversíveis por `applyCommand`, `undo` e `redo`.
   Cada gesto ou colagem em lote vira um comando coerente; a UI não mantém uma
   segunda pilha concorrente.
4. Preferências de tema, layout Dockview e hotbar não entram no projeto nem no
   histórico científico. `historyState` é a fonte de `canUndo`/`canRedo`.

### R10 — Proteção de dados e verificabilidade

1. O app permanece local-first; arquivos e valores não são enviados à rede nem
   escritos em logs. Os logs podem conter IDs, códigos e tempos, nunca conteúdo
   bruto ou valores privados.
2. Testar round-trip e invariantes para importação, parser, figura, fit e
   histórico. Usar fixtures sintéticas ou autorizadas; saídas esperadas e
   tolerâncias numéricas devem estar declaradas antes de rodar comparação.
3. Manter a matriz de verificações: typecheck, Vitest, `cargo fmt`, clippy,
   cargo test, cargo deny, build CMake e CTest; registrar gates de acessibilidade
   e macOS/Linux ainda não executados.

## Critérios de aceite

- Um projeto abre na casca e permite alternar entre tabela e figura sem perder
  seleção/edições; fechar e reabrir preserva dados, figura e histórico.
- CSV/TSV/TXT passa por prévia de parse, mantém origem bruta e gera tabela;
  editar, colar e desfazer/refazer reproduz exatamente o estado anterior.
- Fórmula de coluna é validada em Worker, apresenta prévia/erro útil e pode ser
  desfeita/refeita. Ciclos e funções não permitidas são recusados.
- Gráfico é resolvido das colunas selecionadas; hotbar e Inspetor funcionam por
  teclado. `Sem quebra` restaura o desenho completo sem alterar a `FigureSpec`.
- Ajuste dos três modelos faz round-trip pelo `PlotFastHost`/executor nativo,
  mostra resultado e resíduos, e aplicar/desfazer/refazer restaura tanto o
  resultado quanto a curva na figura.
- As verificações automatizadas passam. Testes de leitor de tela, desempenho
  Glide e gates multiplataforma têm resultado explícito, nunca presumido.
