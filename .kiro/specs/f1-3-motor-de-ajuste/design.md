# Design — F1-3: Contrato e motor de ajuste

## Contexto e decisões de arquitetura

`packages/fit/src/index.ts` é hoje apenas uma sentinela. `native/include/
plotfast_native.h` já declara `pf_fit_input` e `pf_fit`, mas
`native/src/plotfast_native.cpp` valida poucas dimensões e retorna
`PF_ERR_NOT_IMPLEMENTED`. O CMake já fixa Ceres 2.1.0 e Eigen 3.4.0 e proíbe
fast-math. `golden/README.md` define regras gerais, sem fixtures ainda.

O contrato TS será a API de produto e o C ABI será uma fronteira de transporte
numérico interna. Os tipos não precisam espelhar o layout C: um adaptador
explícito valida e empacota a requisição. A primeira versão limita uma chamada a
um bloco e um modelo, mantendo a lista de blocos para crescimento posterior.
Nenhuma camada abre projeto, lê disco ou conhece Tauri.

## Modelo de dados TypeScript

Forma conceitual (nomes finais podem ser refinados mantendo os invariantes):

```ts
type FitModelId = "linear" | "gaussian" | "exponential";
type FitEngine = "auto" | "native" | "wasm" | "ts";
type FitWeights = "none" | "sigma" | "common-scale";

interface FitRequest {
  model: { id: FitModelId; version: string };
  blocks: Array<{
    dataset: string;
    x: Float64Array;
    y: Float64Array;
    sigma?: Float64Array;
    include: Uint8Array;
  }>;
  params: Array<{
    name: string;
    value: number;
    fixed?: boolean;
    lower?: number;
    upper?: number;
  }>;
  weights: FitWeights;
  engine: FitEngine;
  options: {
    maxIterations: number;
    functionTol: number;
    gradientTol: number;
    parameterTol: number;
  };
}

interface FitResult {
  status: "converged" | "no-convergence" | "failed";
  engine: { name: string; version: string; sha256?: string };
  cost?: number;
  rss?: number;
  dof?: number;
  rank?: number;
  condition?: number;
  iterations?: number;
  params: Array<{
    name: string;
    value: number;
    se?: number;
    ci95?: [number, number];
    atBound?: "lower" | "upper";
    fixed: boolean;
  }>;
  covariance?: Float64Array;
  warnings: FitWarning[];
}
```

O contrato deve esclarecer que `cost` é custo ½·RSS ponderado do Ceres e `rss`
é soma de quadrados no espaço/unidade declarados. Com pesos sigma, a métrica
ponderada também pode ser identificada explicitamente para evitar ambiguidade.
Metadados não calculáveis ficam opcionais; erro ausente não é zero. O hash pode
ser opcional até a camada de empacotamento do artefato existir.

### Validação

- Exigir exatamente um bloco na primeira versão; comprimento igual em x/y/
  include e, para `sigma`, mesmo comprimento.
- Cada include é 0 ou 1; deve haver pontos incluídos suficientes para os
  parâmetros livres. Somente os pontos incluídos são obrigados a ser finitos.
- `sigma` completo, finito e > 0 nos pontos usados quando `weights="sigma"`.
  Se não ponderado, sigma omitido é aceito; não inferir sigma de outra coluna.
- Exigir parâmetros exatamente na ordem/nome declarados no descriptor do
  modelo, valores finitos, `lower < upper`, valor inicial dentro dos limites e
  sigma/tau estritamente positivos conforme modelo.
- Opções devem ser finitas e positivas, com máximo de iterações inteiro dentro
  de limite explícito documentado.
- Validar antes de alocar buffers de saída ou atravessar FFI. Erros discriminados
  por campo/índice sem incluir dados científicos na mensagem de log.

`prepareFitRequest` implementa essa fronteira como estrutura de arrays tipados
em memória. Ela compacta x/y pelos índices incluídos e cria buffers próprios;
`nativeModelId` mapeia linear/gaussian/exponential para 1/2/3, respectivamente.
`weights` vira multiplicador residual `1/sigma` na política sigma e vetor de
uns nos outros modos. A estrutura preserva nomes, flags fixos, limites,
parâmetros iniciais, política de escala e opções para o adaptador. O ABI v2
agora recebe diretamente x/y/w compactados, inícios, limites, flags `fixed[k]`,
política `weight_mode` e tolerâncias. `yy`, `ww` e `codes` foram omitidos
porque os três modelos iniciais têm um único observável escalar; nenhum JSON
contém arrays científicos.

### Descriptor dos modelos

Cada modelo tem descriptor TS versionado com equação, ordem de parâmetros,
domínio, limites naturais e ID inteiro estável do ABI. A mesma tabela de IDs é
documentada no cabeçalho C e conferida por testes. IDs existentes não mudam;
modelo novo recebe ID novo.

| ID ABI inicial (proposto) | Modelo | Parâmetros | Domínio |
| --- | --- | --- | --- |
| 1 | `linear` | intercept, slope | x/y finitos |
| 2 | `gaussian` | baseline, amplitude, center, sigma | sigma > 0 |
| 3 | `exponential` | offset, amplitude, tau | tau > 0 |

As funções devem calcular com formas estáveis e autodiff compatível com Ceres.
`sigma`/`tau` positivos podem ser representados por limites inferiores
estritamente positivos nesta entrega; não é requisito fazer transformação
logarítmica interna ainda. Convenções/unidades não são inferidas: são as mesmas
das entradas (x e y), e os nomes físicos do descriptor definem a interpretação.

## ABI e implementação C++

Manter `extern "C"`, `pf_fit_input` e o ABI versionado. Antes da execução,
validar os campos e contar apenas as observações incluídas e os parâmetros não
fixos. O buffer de saída deve ser montado temporariamente e copiado somente no
sucesso de transporte, evitando saída parcialmente corrompida. A ordem e
comprimento requeridos devem estar acessíveis a chamadores e cobertos por teste.

Implementar um residual por ponto incluído. Com pesos sigma, dividir o residual
por sigma. Sem pesos, usar residual bruto. Para escala comum, ajustar sem
ponderação e reportar graus de liberdade para inferência futura. Fixos são
constantes do modelo ou parâmetros constantes do Ceres; não entram no vetor
livre nem na covariância. Limites são aplicados no espaço físico declarado.

Configurar Ceres LM, `DENSE_QR`, uma thread e tolerâncias/opções da requisição;
os padrões do chamador podem refletir os valores legados (500, 1e-12,
1e-10, 1e-12), mas o pacote deve gravar os valores usados. Não alegar o algoritmo
de multistart legado: esta versão chama um solve por requisição.

O cálculo da covariância deve usar Jacobiana em espaço físico dos parâmetros
livres, SVD/corte relativo 1e-10 e limite de condição 1e8 conforme Seção 9,
ou retornar incerteza ausente com aviso tipado quando o caso não satisfizer os
critérios. A saída não pode reportar SE para não convergência, posto deficiente,
graus de liberdade insuficientes ou parâmetro em limite. O ABI usa
`weight_mode` para preservar semântica: `none` não autoriza apresentação de
incerteza; `sigma` absoluto usa covariância sem redimensionamento;
`common-scale` estima a variância residual. A implementação deve documentar
graus de liberdade e escala aplicada.

`PF_ERR_INVALID_ARG` é para estrutura/dados inválidos, `PF_ERR_OUT_OF_MEMORY`
para alocação, status próprio para falha interna numérica e retorno de sucesso
com metadado `no-convergence` para limite de iterações. Se o ABI atual não
consegue distinguir com clareza falha e não convergência, adicionar códigos sem
reutilizar valores existentes e incrementar ABI apenas se layout mudar.

## Casos dourados

Formato inicial em JSON versionado, um arquivo por caso. Cada arquivo inclui:

- `schemaVersion`, `id`, `model`, `modelVersion`, `truthKind`;
- `input`: x/y/sigma/include, parâmetros iniciais, pesos e opções;
- `expected`: status, parâmetros identificáveis, RSS/cost e campos aplicáveis;
- `tolerance`: absoluto e/ou relativo por valor, unidade e justificativa;
- `basis`: derivação analítica ou hipótese numérica, sem promover hipótese a
  medição;
- `oracle`: fórmula fechada local e/ou ferramenta/versionamento independente;
- `reviewedBy: ""` no primeiro commit; revisão de domínio permanece pendente.

Casos simples devem usar parâmetros redondos conhecidos e observações
determinísticas. O caso linear pode ter solução fechada exata; o gaussiano e o
exponencial devem ter pontos gerados pela própria fórmula fechada, sem ruído,
com chute inicial afastado do verdadeiro e limites que preservam
identificabilidade. Tolerâncias são pré-declaradas antes de executar; resultados
medidos depois são registrados como evidência, nunca usados para autoatualizar
esperados. Oráculo SciPy pode ser gerado fora do produto e sua versão/ambiente
devem ser registrados; não é pré-requisito de runtime.

## Organização proposta

```text
packages/fit/src/
  contract.ts           # tipos públicos
  validation.ts         # validação e erros tipados
  models.ts             # descriptors e metadados dos três modelos
  index.ts              # exports públicos
native/include/
  plotfast_native.h     # IDs, status e contrato ABI revisado
native/src/
  plotfast_native.cpp   # validação, residuals e Ceres solve
native/tests/
  test_fit.cpp          # ABI, modelos, entradas e diagnósticos
golden/fit/
  README.md
  linear-basic.json
  gaussian-basic.json
  exponential-basic.json
```

Testes Vitest ficam junto aos módulos TS; CTest liga executáveis nativos à
biblioteca. Scripts de comparação podem imprimir diffs, mas nunca escrever
`expected`.

## Segurança, determinismo e limites

Não aceitar ponteiros nulos, contagens negativas, overflow no cálculo de
comprimentos ou buffers insuficientes. Os vetores pertencem ao chamador durante
a chamada e são somente leitura. Não usar `-ffast-math`; não incluir conteúdo
de arrays em logs. Determinismo é definido para mesma plataforma, build,
requisição e versão; diferenças nos últimos dígitos entre toolchains não são
descritas como igualdade byte a byte.

## Decisões em aberto para implementação

- Layout numérico definitivo e versão do ABI para retorno de status, warnings e
  covariância sem ambiguidade.
- Se a função C atual deve adicionar `include` explicitamente ou receber buffers
  compactados contendo apenas observações usadas; manter contrato estável e
  evitar cópia cara como critério.
- Se a análise de posto/SVD ficará no Eigen em `pf_fit` nesta etapa ou se será
  separada com status de incerteza indisponível. A interface nunca deve marcar
  zero como ausência.
- Ambiente/configuração do oráculo independente para fixtures gaussianas e
  exponenciais; registrar “a conferir” até verificação real.
