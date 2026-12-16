# Requisitos — F1-3: Contrato e motor de ajuste

## Objetivo

Entregar o primeiro caminho de ajuste científico em `@plotfast/fit`: contrato
`FitRequest`/`FitResult`, validação TypeScript, implementação real de `pf_fit`
em C++ com Ceres 2.1.0 e Eigen 3.4.0, e casos dourados sintéticos para modelos
linear, gaussiano e exponencial. O resultado precisa ser reproduzível,
inspecionável e explícito sobre convergência e incerteza disponível.

Esta spec segue a Seção 9, a Seção 19, ADR-0003 e
`.kiro/steering/scientific-golden.md`. ADR-0003 permanece condicional; concluir
esta entrega não fecha os gates de responsividade, macOS ou Linux nele listados.

## Requisitos funcionais

### R1. Contrato público em `packages/fit`

1. O pacote MUST exportar `FitRequest`, `FitResult`, tipos de modelo, opções,
   diagnósticos e erros tipados; remover a sentinela `PACKAGE_NAME`.
2. A requisição MUST conter modelo e versão, blocos com `dataset`, buffers
   `Float64Array` para `x`/`y`, máscara explícita `include`, pesos declarados,
   parâmetros com valor/fixação/limites e opções do solver.
3. A versão inicial MUST suportar um bloco independente por chamada e os
   modelos `linear`, `gaussian` e `exponential`. Ajuste global/blocos
   compartilhados ficam fora do escopo, embora o formato preserve `blocks`.
4. `FitResult` MUST preservar status (`converged`, `no-convergence`, `failed`),
   identidade e versão do motor, métricas de custo/RSS/graus de liberdade,
   posto e condição quando calculáveis, parâmetros, avisos e informações de
   incerteza somente quando válidas. Campos indisponíveis são ausentes ou
   explicitamente desconhecidos, nunca zero por conveniência.
5. A validação MUST rejeitar arrays incompatíveis, dados incluídos não finitos,
   máscara inválida, limites inconsistentes, nomes/quantidades de parâmetros
   incorretos, excesso de parâmetros livres em relação a pontos e opções fora
   do domínio, por erros tipados e sem chamar o motor.
6. O pacote MUST permanecer independente de React/Tauri e não executar fallback
   silencioso entre engines. A seleção de engine pode ser representada no
   contrato; a integração real do sidecar e escolha/fallback de engine não são
   requisito desta spec.

### R2. Solver nativo `pf_fit`

1. `pf_fit` MUST substituir o stub `PF_ERR_NOT_IMPLEMENTED` e manter a
   fronteira C sem expor tipos C++.
2. MUST usar Ceres 2.1.0, Eigen 3.4.0, binary64, uma thread por ajuste, LM com
   `DENSE_QR`, autodiff quando aplicável, e sem `-ffast-math`.
3. MUST implementar limites, parâmetros fixos e validação defensiva de
   ponteiros, comprimentos, contagens e valores finitos; entrada inválida não
   pode escrever parcialmente no buffer de saída.
4. MUST devolver os resultados no layout ABI documentado ou versioná-lo de
   forma explícita antes de mudar. Registrar o número de parâmetros livres,
   resíduos, custo, estado de convergência, iterações e saída de covariância
   compatível com o contrato.
5. MUST distinguir erro de entrada, falha numérica e não convergência. Nenhum
   erro padrão/covariância é apresentado como zero quando não estimável.
6. Os modelos MUST definir fórmulas, IDs ABI e ordem/unidades dos parâmetros:
   - linear: `y = intercept + slope*x` (`intercept`, `slope`);
   - gaussiano: `y = baseline + amplitude*exp(-0.5*((x-center)/sigma)^2)`
     (`baseline`, `amplitude`, `center`, `sigma`, com `sigma > 0`);
   - exponencial: `y = offset + amplitude*exp(-x/tau)`
     (`offset`, `amplitude`, `tau`, com `tau > 0`).
7. Chutes iniciais devem vir da requisição; esta versão executa um início por
   chamada. Multistart, perda robusta, perfis, bootstrap, ajuste global, modelos
   complexos/AC e derivadas numéricas ficam fora do escopo.

### R3. Política de pesos e exclusões

1. Pontos com `include[i] = 0` ficam fora do objetivo sem alterar os buffers
   originais; nenhuma regra automática exclui observações.
2. `weights: "none"` usa mínimos quadrados sem ponderação. `weights: "sigma"`
   só é válido com sigma completo, finito e positivo para os pontos incluídos.
   `common-scale` sinaliza escala residual comum e não infere sigma da origem.
3. RSS reportado MUST corresponder aos resíduos na unidade original de `y`;
   `cost` segue a convenção documentada do solver. Os testes devem impedir
   confundir custo Ceres (½ RSS ponderado) com RSS.

### R4. Casos dourados e evidência

1. `golden/` MUST conter ao menos um caso por modelo, baseado em dados
   sintéticos determinísticos e com os parâmetros verdadeiros conhecidos.
2. Cada caso MUST registrar modelo/versão, entrada, esperado, tolerância e sua
   base, tipo de verdade (construída e/ou referência), fonte/oráculo e
   `reviewedBy` inicialmente vazio.
3. Tolerâncias MUST ser escritas antes da execução e justificadas por conta
   analítica ou hipótese numérica explícita. Mudanças futuras de esperado ou
   tolerância exigem revisão humana e evidência no PR; scripts não sobrescrevem
   expectativas em lote.
4. Oráculos independentes, quando adicionados, registram nome, versão,
   proveniência e tolerância. Nenhum código de SciPy, ccfit2 ou outro oráculo é
   copiado para o produto.
5. Casos desta entrega não autorizam afirmações científicas gerais. Sem
   evidência aprovada, qualquer claim correspondente permanece “não verificado”.

### R5. Regressão e diagnósticos

1. Testes TypeScript cobrem parsing/validação do contrato, serialização ou
   identidade de entradas conforme aplicável, erros tipados e conversão segura
   para o ABI.
2. CTest cobre cada modelo, limites, fixos, máscara de inclusão, pesos,
   dimensões inválidas, não finitos, tamanho insuficiente e casos de falha.
3. Os casos dourados comparam custo/RSS e recuperam parâmetros identificáveis
   dentro das tolerâncias declaradas; comparação de parâmetros não é exigida
   para coeficientes não identificáveis.
4. Casos não convergentes e parâmetros em limite não podem receber incerteza
   local válida silenciosamente. Avisos e campos ausentes devem refletir isso.
5. Nenhum teste usa arquivos privados ou de terceiros não autorizados.

## Fora de escopo

- Ponte Rust/Tauri para iniciar/cancelar o sidecar, Worker de ajuste e progresso.
- WASM e motor TypeScript de produção, seleção automática de engine ou fallback.
- Ajuste conjunto, parâmetros compartilhados, multistart, perfil, bootstrap,
  perda robusta, critérios AIC/BIC e modelos de domínio específicos.
- Cobertura de intervalos, validação NIST completa, alegações de equivalência
  com SciPy/ccfit2 ou suporte multiplataforma confirmado.

## Validação de aceite

- `@plotfast/fit` expõe contrato implementado e valida requisições antes do ABI.
- Ceres/Eigen nas versões fixadas executam os três modelos através de `pf_fit`;
  stub não permanece no caminho válido.
- Casos dourados e testes negativos passam sem afrouxar tolerâncias após a
  execução; as evidências e limites ficam registrados no devlog.
- CMake/CTest, typecheck e testes do pacote são executados quando a
  implementação for realizada. Esta spec, por si só, não declara essas
  verificações executadas.
