# Tarefas — F1-4: Interface principal e Plot genérico

> A UI compõe contratos existentes; dados, figuras e resultados científicos
> passam pelo `PlotFastHost`. Atualize esta lista e o devlog em cada handoff.

Status: `[ ]` pendente · `[~]` em andamento · `[x]` concluída.

## [x] 1. Dependências, tokens e base acessível (R1, R2)

- [x] Confirmar/pinar Dockview para React e Glide Data Grid; conferir versão,
  licença, compatibilidade com React 19 e registrar em `THIRD_PARTY.md`.
- [x] Implementar tokens de tema claro/escuro/sistema e paleta Okabe–Ito a
  partir da Seção 10; incluir tipografia, espaçamentos, raios e estados.
- [x] Testar contraste, alvos de 24×24, foco, keyboard navigation e regra de
  que cor de série nunca é cor semântica de aviso/erro.
- [x] Revisar gates F0-1 Tarefas 5–7 e ADR-0002; manter pendências explícitas.

## [x] 2. Casca desktop Dockview (R1)

- [x] Substituir a página de demonstração por shell e início baseados na
  anatomia da Seção 10/mockup Início: título, busca, trilho, explorador, área
  central, Inspetor e status.
- [x] Registrar painéis React de Início, Tabela, Gráfico, Análise/Ajuste e
  Inspetor no Dockview; criar layout inicial e comportamentos de recolher,
  dividir, redimensionar, mover e destacar.
- [x] Versionar `toJSON`/`fromJSON` do Dockview como preferência local e cobrir
  layout inválido, ids conhecidos e restauração do layout inicial.
- [x] Implementar responsividade e recolhimento dos painéis laterais sem perder
  foco, seleção ou conteúdo.

## [x] 3. Contrato de dataset, importação e persistência binária (R3, R9)

- [x] Definir contrato de dataset/colunas/revisão/máscara e API binária de
  importação CSV/TSV/TXT, preservando bytes/hash do arquivo bruto.
- [x] Implementar assistente de formato com encoding BOM/UTF-8/Latin-1,
  delimitador, decimal, cabeçalho e prévia com erros de linha/célula.
- [x] Estender `PlotFastHost`, `TauriHost`, Rust e schema SQLite para dataset
  tabular, leitura/escrita em chunks e comando reversível de importação.
- [x] Testar importação, projeto somente leitura, undo/redo da referência
  derivada, reabertura e que arrays numéricos não passem em JSON.

## [x] 4. Grid, cabeçalhos e edição pelo Host (R3, R4, R9)

- [x] Montar Glide Data Grid sobre buffers/revisões sem espelhar dados massivos
  no estado React; implementar os cabeçalhos de coluna da Seção 11.
- [x] Implementar menu/designações de coluna, edição de célula, máscara, busca,
  ordenação/filtro por índices, cópia TSV e colagem Excel/LibreOffice/tabular.
- [x] Adicionar comandos Host para edição/colagem/metadados/designações/máscara;
  um paste grande deve ser um comando atômico com inverso completo.
- [~] Avaliação manual F1-1 de NVDA e medição de 1M×10/colagem 100k pendentes;
  fallback de tabela HTML paginada implementado para a inspeção de acessibilidade.

## [x] 5. Fórmulas vetoriais seguras (R5, R9)

- [x] Definir AST e gramática versionada `formula-v1` para funções/operadores da
  Seção 11, sem eval, acesso global, propriedade ou rede.
- [x] Implementar dependências, detecção de ciclos, recálculo topológico,
  fórmulas preview e modos automático/manual/travado.
- [x] Executar cálculo em Worker cancelável com limites explícitos, revisão do
  dataset e descarte de respostas obsoletas.
- [x] Persistir definição/valores derivados pelo Host com unidade/motivo de
  erro, e cobrir dependências, NaN, erro, convenções e undo/redo.
- [~] Inspeção manual de acessibilidade com NVDA no WebView/GUI pendente.

## [x] 6. Estatística descritiva (R6)

- [x] Implementar `n`, soma, média, mediana, variância e desvio padrão amostral,
  erro padrão, min/máx e contagem de valores ignorados.
- [x] Definir método de quartis/percentis, unidades e convenções de indefinição;
  mostrar método, população incluída e contagens na UI.
- [x] Testar valores finitos/vazios/erro/máscara e limites de amostra sem
  declarar significância nem remover outlier.

## [x] 7. Figura genérica, hotbar e Inspetor (R7, R9)

- [x] Trocar resolver sintético pelo resolver de dataset, criando/remontando
  `FigureSpec` com designações da tabela e `packages/figures` SceneModel.
- [x] Montar hotbar default à esquerda e implementar mostrar/ocultar, ordenar,
  mover, atalhos, restaurar padrão e armazenar preferências fora do projeto.
- [x] Implementar alternância `Sem quebra` como estado apenas visual; provar
  que `FigureSpec`, dados, hash de análises e histórico permanecem iguais.
- [x] Criar Inspetor contextual, lista `Objetos`, seleção/visibilidade e edição
  de propriedades via `FigureController` e comandos reversíveis.
- [x] Conectar as oito famílias acordadas: linha/dispersão; degraus/área; barras;
  barras de erro; histogramas 1D/2D; box/violino; heatmap/contorno/imagem; e
  Q–Q/resíduos. Renderizar em Canvas/SVG e cobrir designações, preflight e
  mapeamentos das colunas X/Y/erro/Z com testes.

## [x] 8. Executor e painel de ajuste (R8, R9)

- [x] Criar `FitExecutor` consumindo o contrato público `@plotfast/fit`; mapear
  dataset X/Y/sigma/máscara para `FitRequest` e `prepareFitRequest`.
- [x] Estender `PlotFastHost`/Tauri/sidecar para executar ABI v2 de `pf_fit` com
  payload científico binário, versão/progresso/cancelamento e erros tipados.
- [x] Construir painel com modelos v1.0.0 linear/gaussian/exponential, chutes,
  limites/fixos, progresso/estado, parâmetros, cost/RSS, diagnósticos, avisos e
  resíduos.
- [x] Exibir resultado transitório e aplicar resultado apenas sob ação do
  usuário; salvar análise + curva na figura em um único comando reversível.
- [x] Testar convergência/não convergência, dados insuficientes, fit de cada
  fixture, incerteza ausente e undo/redo em host fake e Host real.

## [~] 9. Integração, acessibilidade, evidência e entrega (R1–R10)

- [x] Fechar estados de abertura, carregamento, projeto somente leitura, vazio,
  erro de importação/fórmula/fit e cancelamento sem perda de trabalho.
- [~] Testar leitor de tela/teclado, tabela fallback, `Sem quebra`, hotbar,
  layout persistido, grade ampla e foco do painel de ajuste.
- [~] Validar tema claro/escuro e regressões visuais com os mockups como guia
  de composição, sem exigir equivalência de pixel com as imagens.
- [x] Rodar `pnpm run typecheck`, `pnpm test`, `cargo fmt --check`,
  `cargo clippy --workspace --locked`, `cargo test --workspace --locked`,
  `cargo deny check`, `cmake --build native/build` e CTest; registrar todos os
  resultados, diferenças de plataforma e gates ADR-0002 pendentes.
- [x] Atualizar READMEs de UI/desktop e `docs/devlog/AAAA-MM-DD.md`; encerrar a
  spec sem afirmar validação científica ou multiplataforma não executada.

## Em aberto
- A avaliação de leitor de tela/teclado e a medição de desempenho do grid
  (NVDA, 1M×10 e colagem de 100k linhas) seguem pendentes, conforme F1-1.
- A revisão visual com projeto de exemplo, incluindo tema claro/escuro e
  estados reais de cancelamento, não foi concluída nesta execução.
- Os gates de PDF/`maxDiffPixels`, WKWebView/macOS e WebKitGTK/Linux continuam
  sem aprovação no ADR-0002.

## Próximo
- Concluir as validações manuais acima e reavaliar o encerramento da F1-4.
