# Tasks — Spike 3 (`F0-3`): Motor Nativo C++ como Sidecar

> Experimento de viabilidade isolado. Marque o status aqui e sincronize `docs/devlog/AAAA-MM-DD.md` ao concluir ou pausar, para que o Codex possa retomar/revisar (AGENTS.md §2, steering §1). Dados apenas sintéticos — nenhum dado de fabricante (AGENTS.md §3).

- [x] 1. Extrair o kernel numérico do protótipo legado para `native/`, sem nada do navegador. — ler (não editar) `kernel.cpp` e o script de compilação em `plotfast-html/`; isolar a parte numérica em `native/src/`, exposta por `native/include/plotfast_native.h` em `extern "C"` (interface C, sem tipos C++ no ABI). Seção 9, "Ordem de entrega do motor", passo 1.
  - **Desvio verificado:** o HTML legado **não tem `kernel.cpp` como fonte** — embute só o WASM compilado (base64) e a camada JS. Extraiu-se o **contrato do ABI** (`_pf_fit`, layout do buffer, parâmetros do solver), não código. Registrado em `docs/memory/legacy-html-notes.md` §3.
  - Entregue: `native/include/plotfast_native.h` (interface C: gerador `pf_job_*` + contrato `pf_fit`), `native/src/plotfast_native.cpp` (gerador determinístico SplitMix64 + checksum FNV-1a; `pf_fit` é stub → Fase 1), `native/tests/test_generator.cpp`. `native/README.md` atualizado.
  - Verificado: compilado com MSVC `/std:c++17 /W4 /O2` (sem avisos); teste passou (determinismo + checksum reprodutível; `pf_fit` recusa entrada inválida e retorna `NOT_IMPLEMENTED`). CMake/CTest multiplataforma = Tarefa 2.

- [x] 2. Criar `native/CMakeLists.txt` com Ceres 2.1.0 + Eigen 3.4.0 nas versões fixas, sem `fast-math`. — alvos `plotfast_native` (lib, interface C) e `plotfast_sidecar` (executável); obtenção de dependências fixada (find_package com checagem de versão ou FetchContent por tag) e registrada; falha de versão = erro de configuração. Atualizar `native/README.md` (hoje diz "ainda sem CMakeLists.txt"). Steering `rust-native.md`.
  - Entregue: `native/CMakeLists.txt` (C++17, `/fp:precise`, guarda que **rejeita `-ffast-math`/`-fp:fast`**), alvos `plotfast_native` + `plotfast_sidecar`, dois testes CTest. Obtenção fixada: `find_package(Ceres 2.1.0 EXACT)` + `find_package(Eigen3 3.4.0)` com assert de versão; alternativa reprodutível `-DPLOTFAST_FETCH_DEPS=ON` (FetchContent por tag `2.1.0`/`3.4.0`). `src/sidecar_main.cpp` (esqueleto) e `tests/test_versions.cpp` (assert dos macros `CERES_VERSION_*`/`EIGEN_*_VERSION`) adicionados. `native/README.md` atualizado.
  - **Verificado (rodei ctest):** configure + build com Ninja/MSVC (BuildTools 14.51) via FetchContent (Eigen 3.4.0, Ceres 2.1.0 pré-clonados por tag). `ctest --test-dir native/build` → **2/2 passaram** (`generator`, `versions`). Sidecar-esqueleto gerou 1.000.000 de pontos (exit 0). Desligadas `SCHUR_SPECIALIZATIONS` e `PROVIDE_UNINSTALL_TARGET` do Ceres (build lento / colisão de alvo `uninstall` com Eigen). Só Windows nesta sessão; macOS/Linux = CI (Tarefa 7/8).

- [x] 3. Implementar o sidecar C++ que gera 1.000.000 de pontos `float64` sintéticos e os entrega como payload binário com framing (cabeçalho `n_points` + checksum). — stdout binário (Opção A do design) com progresso em canal separado; respeitar encerramento do processo a limpo. CTest em `native/tests/` conferindo layout, contagem e checksum determinístico. Seção 4 ("ArrayBuffer, não JSON").
  - Entregue: `native/src/sidecar_main.cpp` (impl. completa) + `native/include/plotfast_frame.h` (layout do frame, 32 B: magic `PFS1`, versão, `n_points`, `byte_count`, checksum FNV-1a; LE) + `native/tests/test_frame.cpp` (novo CTest `frame`).
  - Decisões: **stdout em modo binário** no Windows via `_setmode(_O_BINARY)` (evita corrupção CRLF); payload escrito em blocos de 1 MiB com checagem de escrita; **progresso em stderr** (`version`/`progress`/`done`), nunca no payload; pipe fechado pelo host → sai com código 4 (sem travar) — é o caminho de cancelamento da Tarefa 6.
  - **Verificado (rodei ctest):** `ctest --test-dir native/build` → **3/3** (`generator`, `versions`, `frame`). Smoke 1M: stdout = **8.000.032 bytes** (= 32 + 1e6·8, sem inflar por CRLF); cabeçalho `PFS1`/v1/n=1000000/byte_count=8000000/checksum determinístico; `done` no stderr com o mesmo checksum. Teste de pipe fechado cedo → encerra limpo (exit 4, sem hang). `/W4` sem avisos nossos. Só Windows nesta sessão.

- [ ] 4. Scaffold da casca Tauri 2 mínima do spike em `spikes/f0-3-motor-nativo-cpp/`. — React + Vite + TS no frontend; `src-tauri/` com `tauri-plugin-shell`, `externalBin: ["binaries/plotfast-sidecar"]` (sufixo do triplo de plataforma) e capability `shell:allow-execute` com `sidecar: true` e `args` restritos (permissão por argumento, Seção 4). Núcleo Rust fino atrás de `PlotFastHost`.

- [ ] 5. Implementar o ciclo de vida do job no Rust e a leitura do `ArrayBuffer` no webview, sem travar a UI. — `invoke("start_job")` → `sidecar().spawn()`, guardar `CommandChild` por `jobId`; repassar bytes crus ao webview (sem JSON); frontend lê `ArrayBuffer` em `Worker`/em fatias e valida contagem = 1.000.000 + checksum. Animação de referência (`requestAnimationFrame`) rodando durante toda a operação para detectar travamento.

- [ ] 6. Implementar o cancelamento por encerramento do processo com alvo < 1 s. — `invoke("cancel_job", jobId)` → `child.kill()`; voltar ao idle quando `CommandEvent::Terminated` chegar; descartar qualquer `chunk`/`done` de `jobId` cancelado ou não-corrente (resultado de tarefa cancelada nunca é publicado). Seção 4.

- [ ] 7. Medir no WebView2 (Windows) e no WKWebView (macOS): tempo de geração, tempo de transferência do `ArrayBuffer`, frames longos da UI durante a operação e latência de cancelamento (clique → idle). — Linux (WebKitGTK) se houver runner. Confirmar os gates: 1M em `ArrayBuffer`, UI sem travar, cancelar < 1 s.

- [ ] 8. Rodar a verificação e registrar o relatório. — `cmake`/`ctest`, `cargo fmt --check` + `cargo clippy --locked` + `cargo test`, `pnpm typecheck`/`pnpm build`; escrever `docs/spikes/F0-3-motor-nativo-cpp.md` com medições reais, decisão de transporte (A/B/C), plataformas cobertas e horas; **confirmar ou reprovar** o ADR do motor nativo (a conferir). Atualizar `docs/devlog/AAAA-MM-DD.md` e `docs/memory/` (handoff).

## Critérios de saída (gate)
- [ ] CMake configura/compila/testa `native/` com Ceres 2.1.0 + Eigen 3.4.0 (sem `fast-math`) em Windows e macOS.
- [ ] Sidecar devolve 1.000.000 de pontos ao webview como `ArrayBuffer` (binário, não JSON), contagem e checksum conferidos.
- [ ] UI permanece responsiva durante geração e transferência (evidência de frames longos registrada).
- [ ] Cancelamento encerra o processo e volta ao idle em < 1 s; resultado cancelado nunca publicado.
- [ ] Relatório em `docs/spikes/F0-3-motor-nativo-cpp.md` com veredito do ADR.
