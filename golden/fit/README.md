# Golden cases de ajuste

Fixtures sintéticas para regressão do contrato `FitRequest`/`FitResult` e do
solver nativo. Nenhum dado experimental ou de terceiros é usado. Os casos são
vetores explícitos para que mudanças sejam revisáveis em diff.

## Formato v1

Cada `*.json` contém `schemaVersion`, `id`, `model` e `modelVersion`; `input`
com os vetores `x`/`y`, `include`, política de peso e parâmetros iniciais;
`expected` com status, parâmetros na ordem do descriptor, `cost` (½ soma dos
resíduos ponderados ao quadrado) e `rss` (soma dos resíduos não ponderados ao
quadrado); e `tolerance` com limites absolutos/relativos para parâmetros e
métricas. `basis` registra equação, parâmetros usados para construir os dados,
tipo de oráculo e justificativa das tolerâncias. `reviewedBy` é uma string
vazia até revisão por especialista do domínio.

`oracle.kind: "analytic-closed-form"` significa que y foi calculado pela
equação declarada a partir dos parâmetros de `basis.truth`; não é uma execução
independente do solver nem valida uma afirmação científica geral. As
tolerâncias de parâmetros (1e-6 absoluto/relativo) são hipóteses de regressão
para arredondamento binário e convergência numérica dos modelos não lineares.
Para `cost` e `rss`, 1e-18 absoluto/relativo cobre o resíduo de arredondamento
dos vetores sem ruído. Essas bases foram fixadas antes da comparação do solver.

## Verificação

Com Node.js disponível:

```sh
node golden/fit/check.mjs
node golden/fit/check.mjs --compare golden/fit/linear-basic.json resultado.json
```

O primeiro comando valida todos os casos. `resultado.json` deve conter
`status`, `params` como lista de `{ "name", "value" }`, `cost` e `rss`.
Comparações exibem cada diferença e retornam código diferente de zero quando
há divergência. O script é somente leitura: nunca regrava fixture ou resultado.
O `reviewedBy` vazio indica revisão científica pendente; nenhum caso está
aprovado para sustentar claims científicas do produto.

## Proveniência e resultados observados

`equation-v1` é a versão deste oráculo analítico interno: cada vetor y é
calculado diretamente da equação e de `basis.truth`, usando IEEE-754 binary64
(sem dados experimentais nem código de oráculo externo). `reviewedBy` deve
continuar vazio até revisão por especialista; esses casos verificam regressão
de implementação e não constituem validação científica independente.

Para obter os parâmetros observados pelo solver Ceres/Eigen e exercitar as
tolerâncias predeclaradas, execute:

```sh
cmake --build native/build
ctest --test-dir native/build --output-on-failure
native/build/test_fit_solver
```

O teste imprime `OBSERVED` com status, posto, cost, RSS e parâmetros de cada
caso. Registre a plataforma, versões de Ceres/Eigen e a saída observada no
devlog; não copie automaticamente esses resultados para `expected`.
