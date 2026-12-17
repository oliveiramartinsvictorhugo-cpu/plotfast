# native/

Motor nativo em **C++** (Ceres 2.1.0, Eigen 3.4.0), compilado como *sidecar* do
aplicativo Tauri. Build por CMake/CTest (ver `.github/workflows/native.yml`). A
Tarefa 7 da F1-3 verifica localmente o solver `pf_fit`; isso não fecha os gates
multiplataforma condicionais do ADR-0003.

A versão das dependências é fixa (Seção 4) e só muda por PR com ADR. A
obtenção de Ceres/Eigen e flags de compilação estão descritas abaixo; as
dependências e versões continuam fixas pelo ADR do motor nativo.

## Estado (Spike F0-3 e F1-3)

Interface C, build CMake com Ceres 2.1.0 + Eigen 3.4.0, e **sidecar que emite
1.000.000 de pontos em frame binário** no stdout.

```
native/
  CMakeLists.txt              # build (Ceres 2.1.0 / Eigen 3.4.0, sem fast-math)
  include/plotfast_native.h   # interface C (extern "C"), ABI estável
  include/plotfast_frame.h    # layout do frame binário do sidecar (stdout)
  src/plotfast_native.cpp     # gerador determinístico + solver Ceres/Eigen
  src/sidecar_main.cpp        # sidecar: frame binário + progresso + saída limpa
  tests/test_generator.cpp    # testes do caminho de dados (CTest: generator)
  tests/test_versions.cpp     # assert das versões fixas (CTest: versions)
  tests/test_frame.cpp        # valida o frame do sidecar (CTest: frame)
  tests/test_fit_abi.cpp      # validação estrutural do ABI de ajuste v2
  tests/test_fit_solver.cpp   # regressões numéricas dos três modelos
```

### Contrato de ajuste C (ABI v2)

`pf_fit_input` aceita os modelos escalares `linear=1`, `gaussian=2` e
`exponential=3`. `n` conta somente pontos já compactados pelo adaptador; cada
par `x[i]`/`y[i]` recebido participa do ajuste. `k` conta todos os parâmetros
na ordem do descriptor, inclusive os fixos. `fixed[k]` usa flags 0/1. `starts`
é uma matriz row-major de `n_starts × k`; a integração F1 inicial usa um início.
Valores ausentes de limite usam ponteiro nulo ou `-infinity`/`+infinity` no lado
correspondente.

`w` é o multiplicador do residual: 1 em ajuste sem ponderação e `1/sigma` para
erros padrão conhecidos. `weight_mode` preserva `none=0`, `sigma=1` e
`common-scale=2`: o primeiro não declara erros, o segundo usa sigma absoluto,
e o terceiro estima escala residual comum. Ceres usa LM com `DENSE_QR`, uma thread e
binary64, sem `-ffast-math`. Defaults: 500 iterações, tolerâncias de função
1e-12, gradiente 1e-10 e parâmetro 1e-12.

`pf_fit_output_size(n, k, &size)` calcula a capacidade exata, `8 + k + n + k*k`,
com checagem de dimensões e overflow. A saída traz custo (½ RSS ponderado),
status e diagnósticos, parâmetros na ordem física, resíduos sem ponderação em
unidade de y e covariância row-major. Rank, condição ou covariância
indisponíveis são NaN, nunca zero; a covariância também marca com NaN as
entradas de parâmetros fixos. `PF_ERR_INVALID_ARG` descreve entrada inválida,
`PF_ERR_NUMERICAL` fica reservado a falha interna do solver, e não convergência
é um resultado `PF_OK` com status `PF_FIT_NO_CONVERGENCE`. Entradas com menos
observações que parâmetros livres são rejeitadas. Erros não
modificam parcialmente o buffer de saída.

O ABI v2 valida estrutura, comprimentos, finitude, pesos, limites e flags; uma
requisição válida executa o solver Ceres real. Os três modelos usam autodiff,
LM/DENSE_QR e uma thread. Parâmetros fixos são blocos constantes e os limites
são aplicados no espaço físico. A matriz de covariância local é calculada com
SVD Eigen em espaço de parâmetros livres (corte relativo 1e-10); ela fica
indisponível em ajuste não convergido, posto incompleto, condição ≥1e8, graus
de liberdade insuficientes, parâmetro em limite ou modo `none`. Em
`common-scale`, variância indistinguível do piso numérico também não gera erro
padrão artificialmente zero. O ABI e `PreparedFitRequest` não serializam os
arrays científicos como JSON.

### Protocolo de ajuste do sidecar

O modo `plotfast_sidecar --fit-v2` lê um frame `PFF2` pelo stdin e escreve um
frame `PFR2` pelo stdout. `PFF2` contém versão, modelo, dimensões, política de
peso, opções, arrays binários little-endian (`x`, `y`, `w`, limites e chutes) e
flags `fixed`. `PFR2` contém a versão, a contagem e a saída ABI v2 sem conversão
para JSON. O Tauri procura `plotfast_sidecar.exe` em seus recursos, depois em
`native/build`; `PLOTFAST_FIT_SIDECAR` pode apontar para outro executável.
Cancelar a operação encerra o processo sidecar ativo. O bundle desktop precisa
ser produzido depois do build CMake para incluir o executável configurado.

### Protocolo do sidecar (Tarefa 3)

`plotfast_sidecar [n_points=1000000] [seed=0]`

- **stdout** (binário): frame de `plotfast_frame.h` — cabeçalho de 32 B
  (`PFS1` + versão + `n_points` + `byte_count` + checksum FNV-1a, LE) seguido de
  `double[n_points]`. Para 1M: exatamente `32 + 8*1e6 = 8.000.032` bytes.
- **stderr** (controle, canal separado): `version ...`, `progress <feitos> <total>`,
  `done <n> <checksum>` ou `error <msg>`.
- No Windows o stdout entra em modo binário (`_setmode`) para não corromper
  bytes com CRLF. Pipe fechado pelo host (cancelamento) → sai com código 4, sem
  travar. O Rust/Tauri lê o frame e repassa o payload cru ao webview (Tarefa 5),
  sem JSON (Seção 4).

### Build

```
cmake -S native -B native/build && cmake --build native/build && ctest --test-dir native/build
```

No Windows com Ninja/MSVC, carregue o ambiente x64 do Visual Studio antes do
build (por exemplo, `vcvars64.bat`) para que o compilador encontre o Windows SDK.
O teste end-to-end do solver é `ctest --test-dir native/build
--output-on-failure`; são cinco alvos: `generator`, `versions`, `frame`,
`fit_abi` e `fit_solver`. `fit_solver` cobre os três modelos e as fixtures
sintéticas de `golden/fit/`, pesos, parâmetros fixos/limitados, métricas,
identificabilidade, incerteza ausente e não convergência. A plataforma e os
resultados observados das fixtures estão registrados no devlog.

- Padrão: `find_package(Ceres 2.1.0 EXACT)` + `find_package(Eigen3 3.4.0)` (versões
  fixas; divergência = erro de configuração).
- Reprodutível/offline (CI): `-DPLOTFAST_FETCH_DEPS=ON` baixa Eigen 3.4.0 e
  Ceres 2.1.0 por tag de release (FetchContent). Para apontar a fontes já
  clonadas: `-DFETCHCONTENT_SOURCE_DIR_EIGEN3=<dir> -DFETCHCONTENT_SOURCE_DIR_CERES=<dir>`.
- **Sem `-ffast-math`** (binary64): o CMake rejeita `fast-math`/`fp:fast` e usa
  `/fp:precise` no MSVC. `SCHUR_SPECIALIZATIONS` e `PROVIDE_UNINSTALL_TARGET` do
  Ceres ficam OFF no spike (build mais rápido; evita colisão do alvo `uninstall`).

- `include/plotfast_native.h` — fronteira C pura (nenhum tipo C++ no ABI), com
  versão ABI, IDs de modelos, entradas e layout de saída do `pf_fit`.
- `src/plotfast_native.cpp` — gera N pontos `float64` determinísticos
  (SplitMix64) com checksum FNV-1a reprodutível e implementa `pf_fit` sobre
  Ceres/Eigen, incluindo diagnósticos e covariância local condicionada.

**Proveniência:** o protótipo `plotfast-html/PlotFast.html` embute só o **WASM
compilado** do kernel e a camada JS que o chama; o `kernel.cpp` original não
está neste repositório. O ABI v2 deste repositório é um contrato novo derivado
dos requisitos F1-3 e documentado aqui; nenhum código do kernel legado foi
copiado. Compilar sempre **sem `-ffast-math`** (binary64).

### Verificação histórica (Tarefas 1–3)

- Tarefa 1: compilado/testado com MSVC `/std:c++17 /W4` (sem avisos nossos).
- Tarefa 2 (verifiquei): configure + build Ninja/MSVC contra Ceres 2.1.0 +
  Eigen 3.4.0; `ctest` → 2/2 (`generator`, `versions`).
- Tarefa 3 (verifiquei): `ctest` → **3/3** (+`frame`). Smoke 1M: stdout =
  8.000.032 bytes, cabeçalho e checksum conferidos; pipe fechado cedo → saída
  limpa (exit 4). Só Windows nesta sessão; macOS/Linux ficam para a CI.

### Limites e escopo atual de F1-3

O solver implementa uma observação escalar por ponto para um bloco independente,
com um único início, três modelos e mínimos quadrados sem perda robusta. Não
inclui ajuste global, multistart, bandas de confiança, bootstrap ou perfil de
verossimilhança. Covariância é local e condicional aos critérios acima; não é
uma incerteza garantida para todos os ajustes. Os testes Ceres/Eigen desta
entrega foram executados no Windows x64; macOS/Linux continuam sem validação
local registrada e os gates condicionais do ADR-0003 permanecem abertos.
