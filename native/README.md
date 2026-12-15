# native/

Motor nativo em **C++** (Ceres 2.1.0, Eigen 3.4.0), compilado como *sidecar* do
aplicativo Tauri. Build por CMake/CTest (ver `.github/workflows/native.yml`).

A versão das dependências é fixa (Seção 4) e só muda por PR com ADR. A
configuração exata (obtenção de Ceres/Eigen, flags de compilação) sai do spike
F0-3 e do ADR do motor nativo.

## Estado (Spike F0-3, Tarefas 1–3)

Interface C, build CMake com Ceres 2.1.0 + Eigen 3.4.0, e **sidecar que emite
1.000.000 de pontos em frame binário** no stdout.

```
native/
  CMakeLists.txt              # build (Ceres 2.1.0 / Eigen 3.4.0, sem fast-math)
  include/plotfast_native.h   # interface C (extern "C"), ABI estável
  include/plotfast_frame.h    # layout do frame binário do sidecar (stdout)
  src/plotfast_native.cpp     # gerador determinístico + stub de pf_fit
  src/sidecar_main.cpp        # sidecar: frame binário + progresso + saída limpa
  tests/test_generator.cpp    # testes do caminho de dados (CTest: generator)
  tests/test_versions.cpp     # assert das versões fixas (CTest: versions)
  tests/test_frame.cpp        # valida o frame do sidecar (CTest: frame)
```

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

### Verificação local (Tarefas 1–3)

- Tarefa 1: compilado/testado com MSVC `/std:c++17 /W4` (sem avisos nossos).
- Tarefa 2 (verifiquei): configure + build Ninja/MSVC contra Ceres 2.1.0 +
  Eigen 3.4.0; `ctest` → 2/2 (`generator`, `versions`).
- Tarefa 3 (verifiquei): `ctest` → **3/3** (+`frame`). Smoke 1M: stdout =
  8.000.032 bytes, cabeçalho e checksum conferidos; pipe fechado cedo → saída
  limpa (exit 4). Só Windows nesta sessão; macOS/Linux ficam para a CI.
