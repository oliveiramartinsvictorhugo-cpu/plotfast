# native/

Motor nativo em **C++** (Ceres 2.1.0, Eigen 3.4.0), compilado como *sidecar* do
aplicativo Tauri. Build por CMake/CTest (ver `.github/workflows/native.yml`).

A versão das dependências é fixa (Seção 4) e só muda por PR com ADR. A
configuração exata (obtenção de Ceres/Eigen, flags de compilação) sai do spike
F0-3 e do ADR do motor nativo.

## Estado (Spike F0-3, Tarefa 1)

Interface C e núcleo extraídos, **sem CMake ainda** (a Tarefa 2 o adiciona).

```
native/
  include/plotfast_native.h   # interface C (extern "C"), ABI estável
  src/plotfast_native.cpp     # gerador determinístico + stub de pf_fit
  tests/test_generator.cpp    # testes do caminho de dados (vira CTest)
```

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

### Verificação local (Tarefa 1)

Compilado e testado com MSVC `/std:c++17 /W4` (sem avisos); o teste passa
(determinismo e checksum conferidos). CMake/CTest multiplataforma: Tarefa 2.
