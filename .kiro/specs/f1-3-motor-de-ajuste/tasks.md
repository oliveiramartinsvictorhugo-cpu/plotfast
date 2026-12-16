# Tarefas — F1-3: Contrato e motor de ajuste

> A sequência começa no contrato e fecha o ABI antes de implementar modelos.
> Atualize o status e `docs/devlog/AAAA-MM-DD.md` em cada handoff.

Status: `[ ]` pendente · `[~]` em andamento · `[x]` concluída.

## [x] 1. Contrato TypeScript e descriptors (R1)

- [x] Definir/exportar `FitRequest`, `FitResult`, opções, diagnósticos,
  warnings, erros e identidade de engine em `packages/fit`.
- [x] Definir descriptors versionados e ordem de parâmetros para linear,
  gaussiano e exponencial; documentar unidades como relativas às entradas.
- [x] Remover a sentinela `PACKAGE_NAME`, atualizar README/API e manter pacote
  host-agnóstico.
- [x] Resolver nomes finais e defaults em acordo com o cabeçalho C e requisitos.

## [x] 2. Validação e adaptação ao ABI (R1, R3)

- [x] Validar blocos, comprimentos, máscaras, finitude, sigma, limites,
  parâmetros e opções antes da chamada nativa.
- [x] Definir mapeamento TS↔C e erros tipados sem serializar arrays científicos
  em JSON ou registrar dados no log.
- [x] Cobrir campos inválidos e garantir que entradas/buffers não são mutados.
- [x] Especificar comportamento de `none`, `sigma` e `common-scale` e excluir
  somente pontos com máscara explícita.

## [ ] 3. Fechar ABI de `pf_fit` (R2)

- [ ] Atribuir IDs estáveis aos modelos e definir residuals, parâmetros fixos,
  limites, pesos, status e layout de saída.
- [ ] Definir como a máscara é representada (ABI explícito ou compactação do
  adaptador), comprimentos requeridos, overflow e escrita atômica da saída.
- [ ] Distinguir argumento inválido, falha interna e não convergência sem
  reutilizar códigos ABI existentes; incrementar ABI se o layout mudar.
- [ ] Documentar algoritmo, tolerâncias, convenção de `cost`/`rss` e campos de
  incerteza indisponíveis no cabeçalho e README nativo.

## [ ] 4. Implementar solver Ceres/Eigen (R2, R3)

- [ ] Criar residual autodiff para cada modelo e suportar parâmetros fixos e
  limites no espaço físico.
- [ ] Configurar LM/DENSE_QR, uma thread, tolerâncias explícitas e ausência de
  fast-math; preservar versões fixas existentes.
- [ ] Aplicar include e sigma corretamente; calcular métricas e mapear estados
  Ceres para o contrato sem converter erro ausente em zero.
- [ ] Implementar posto/condição/covariância local conforme critérios definidos,
  ou emitir aviso e omitir incerteza quando não estimável.

## [ ] 5. Casos dourados pré-declarados (R4)

- [ ] Definir schema e documentação curta em `golden/fit/README.md`.
- [ ] Criar caso sintético linear com resposta analítica, caso gaussiano e caso
  exponencial, cada qual com entradas/esperados/tolerâncias/base/oráculo.
- [ ] Manter `reviewedBy` vazio até revisão de domínio; explicar nos arquivos e
  no devlog que a revisão ainda está pendente.
- [ ] Adicionar validador/comparador que mostre diferenças sem modificar
  valores esperados.

## [ ] 6. Cobertura nativa e TypeScript (R1–R5)

- [ ] Adicionar testes CTest para três modelos, pesos, máscara, fixos, limites,
  dimensões, não finitos, insuficiência de dados e não convergência.
- [ ] Adicionar testes Vitest para contrato, validação, descriptors e
  empacotamento ABI; conferir que arrays originais não são alterados.
- [ ] Conferir custo vs RSS, graus de liberdade, posto e ausência de SE quando
  parâmetro estiver em limite, não convergir ou não for identificável.
- [ ] Comparar parâmetros apenas nos casos identificáveis e usar tolerâncias
  declaradas antes da execução.

## [ ] 7. Evidência, documentação e handoff (R1–R5)

- [ ] Atualizar READMEs de `packages/fit`, `native` e `golden/fit` com limites,
  versões, convenções, comandos e exemplos de contrato.
- [ ] Registrar versões/proveniência do oráculo, saídas observadas, tolerâncias,
  casos sem revisão e gates multiplataforma ainda abertos.
- [ ] Executar typecheck, testes do pacote, build CMake e CTest; registrar
  comandos e resultados reais sem ampliar as alegações do ADR-0003.
- [ ] Registrar conclusão e próximo passo em `docs/devlog/AAAA-MM-DD.md`.
