# native/

Motor nativo em **C++** (Ceres 2.1.0, Eigen 3.4.0), compilado como *sidecar* do
aplicativo Tauri. Build por CMake/CTest (ver `.github/workflows/native.yml`).

A versão das dependências é fixa (Seção 4) e só muda por PR com ADR. A
configuração exata (obtenção de Ceres/Eigen, flags de compilação) sai do spike
F0-3 e do ADR do motor nativo.

## Estado (Spike F0-3, Tarefas 1–2)

Interface C, núcleo extraído e **build CMake com Ceres 2.1.0 + Eigen 3.4.0**.

```
native/
  CMakeLists.txt              # build (Ceres 2.1.0 / Eigen 3.4.0, sem fast-math)
  include/plotfast_native.h   # interface C (extern "C"), ABI estável
  src/plotfast_native.cpp     # gerador determinístico + stub de pf_fit
  src/sidecar_main.cpp        # esqueleto do executável sidecar (I/O na Tarefa 3)
  tests/test_generator.cpp    # testes do caminho de dados (CTest: generator)
  tests/test_versions.cpp     # assert das versões fixas (CTest: versions)
```

### Build

```
cmake -S native -B native/build && cmake --build native/build && ctest --test-dir native/build
```

- Padrão: `find_package(Ceres 2.1.0 EXACT)` + `find_package(Eigen3 3.4.0)` (versões
  fixas; divergência = erro de configuração).
- Reprodutível/offline (CI): `-DPLOTFAST_FETCH_DEPS=ON` baixa Eigen 3.4.0 e
  Ceres 2.1.0 por tag de release (FetchContent). Para apontar a fontes já
  clonadas: `-DFETCHCONTENT_SOURCE_DIR_EIGEN3=<dir> -DFETCHCONTENT_SOURCE_DIR_CERES=<dir>`.
- **Sem `-ffast-math`** (binary64): o CMake rejeita `fast-math`/`fp:fast` e usa
  `/fp:precise` no MSVC. `SCHUR_SPECIALIZATIONS` e `PROVIDE_UNINSTALL_TARGET` do
  Ceres ficam OFF no spike (build mais rápido; evita colisão do alvo `uninstall`).

- `include/plotfast_native.h` — fronteira C pura (nenhum tipo C++ no ABI), para
  compilar o mesmo código em nativo e, no futuro, em WebAssembly (Seções 4 e 9).
  Expõe o gerador de pontos (`pf_job_*`) do Spike 3 e **documenta o contrato do
  solver legado** (`pf_fit`, parâmetros do Ceres LM / DENSE_QR, layout do buffer).
- `src/plotfast_native.cpp` — gera N pontos `float64` determinísticos
  (SplitMix64) com checksum FNV-1a reprodutível; `pf_fit` é apenas declarado
  (implementação numérica com Ceres/Eigen = Fase 1, com casos dourados).

**Proveniência (verifiquei):** o protótipo `plotfast-html/PlotFast.html` embute
só o **WASM compilado** do kernel (base64) e a camada JS que o chama; o
`kernel.cpp` original **não está neste repositório**. Da inspeção extraiu-se o
**contrato** do ABI (`_pf_fit`) e os parâmetros do solver, não o código.
Compilar sempre **sem `-ffast-math`** (binary64).

### Verificação local (Tarefas 1–2)

- Tarefa 1: compilado/testado com MSVC `/std:c++17 /W4` (sem avisos nossos).
- Tarefa 2 (verifiquei): configure + build Ninja/MSVC contra Ceres 2.1.0 +
  Eigen 3.4.0; `ctest` → **2/2 passaram** (`generator`, `versions`). Sidecar
  gerou 1.000.000 de pontos. Só Windows nesta sessão; macOS/Linux ficam para a CI.
