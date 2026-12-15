# Design — Spike 3 (`F0-3`): Motor Nativo C++ como Sidecar

## Escopo do Experimento
Experimento isolado de viabilidade (teto de esforço sugerido: até 2 semanas focadas). Valida **três coisas**, nada além:
1. Uma biblioteca C++ (Ceres 2.1.0 + Eigen 3.4.0) com interface C compila por CMake e vira um executável *sidecar*.
2. O sidecar devolve **1.000.000 de pontos** ao webview como **`ArrayBuffer`** (binário), sem travar o *main thread* da UI.
3. O **cancelamento encerra o processo** e volta ao idle em **< 1 s**.

Fora deste spike: contrato `FitRequest`/`FitResult`, biblioteca de modelos, baterias numéricas, WebAssembly, paralelismo, UI de produção. Ver `requirements.md` → "Fora de escopo".

## Hierarquia de autoridade seguida
`docs/adr/` > `Plano (parte 3) — seção 26.md` (não toca em gráficos aqui) > `PlotFast Desktop — plano de criação.md` Seções 4 e 9. As decisões que este design concretiza:
- Seção 4, "Dados grandes": **ArrayBuffer, não JSON**; "O plano usa ArrayBuffer e valida isso no spike 3".
- Seção 4, "Cancelamento e progresso": **cancelar o motor nativo é encerrar o processo**.
- Seção 4, tabela de sidecar: binário externo com **sufixo do triplo de plataforma** e **permissão por argumento**.
- Seção 9, "Ordem de entrega do motor", passos 1 e 2: extrair `kernel.cpp` + script de compilação do protótipo para **biblioteca C++ com interface C**, compilável em nativo e (no futuro) WebAssembly, **sem `fast-math`**.
- Steering `rust-native.md`: versões fixas, licença conferida, núcleo Rust fino atrás da ponte `PlotFastHost`.

## Arquitetura do Experimento

```
┌────────── webview (TS/React/Vite) ──────────┐
│  UI mínima: botão "gerar 1M", progresso,     │
│  animação de referência (detecta travamento),│
│  botão "cancelar", leitor de ArrayBuffer     │
└───────────────┬──────────────────────────────┘
                │ PlotFastHost (ponte TS)
                │  invoke("start_job") / invoke("cancel_job")
                │  listen("job://chunk" | "job://done" | "job://error")
┌───────────────▼──────────────────────────────┐
│  Núcleo Rust (Tauri 2)                         │
│   - tauri-plugin-shell: sidecar().spawn()      │
│   - guarda CommandChild por jobId              │
│   - lê CommandEvent::Stdout / Terminated       │
│   - cancel_job → child.kill()                  │
│   - repassa bytes ao webview (ver "Transporte")│
└───────────────┬──────────────────────────────┘
                │ processo à parte (sidecar)
┌───────────────▼──────────────────────────────┐
│  Sidecar C++ (nativo, CMake)                   │
│   - libplotfast_native (interface C)           │
│   - gera 1M pontos float64 (dados sintéticos)  │
│   - grava payload binário + emite progresso    │
│   - respeita sinal de término (kill) a limpo   │
└───────────────────────────────────────────────┘
```

### 1. Biblioteca C++ `libplotfast_native` (interface C)
- `native/CMakeLists.txt` com alvos:
  - **`plotfast_native`** (biblioteca estática/objeto) com cabeçalho `native/include/plotfast_native.h` em **`extern "C"`** — ABI C puro, sem tipos C++ expostos, para não travar a futura compilação Emscripten.
  - **`plotfast_sidecar`** (executável) que faz o I/O do processo e chama a biblioteca.
  - Testes CTest (`native/tests/`).
- Dependências: **Ceres 2.1.0** e **Eigen 3.4.0**, versões fixas. Obtenção via `find_package` (preferencial, com `CERES_VERSION`/`EIGEN3_VERSION` conferidos em configure-time) ou `FetchContent` fixado por tag/commit — a decisão de obtenção fica registrada no relatório e no ADR do motor nativo. Falha de versão = erro de configuração, não aviso.
- Flags: `-O2`/`/O2`, **sem `-ffast-math`**, `binary64`; `CMAKE_CXX_STANDARD` alinhado ao protótipo legado. Portabilidade MSVC (Windows) e Clang/AppleClang (macOS).
- Extração do protótipo (Seção 9, passo 1): trazer `kernel.cpp` e o script de compilação de `plotfast-html/` **apenas por leitura** (o HTML está congelado; não editar), isolando a parte numérica sem nada do navegador. Para este spike, o kernel pode ser exercitado por um cálculo representativo que **gere** 1M pontos (ex.: avaliar um modelo em 1M de abscissas); o objetivo é o caminho de dados, não o ajuste.

### 2. Interface C mínima (esboço, não final)
```c
/* plotfast_native.h — extern "C" */
typedef struct pf_job pf_job;

/* Inicia a geração; grava o progresso e permite checagem de cancelamento. */
pf_job* pf_job_start(uint64_t n_points, uint64_t seed);

/* 0 = em curso, 1 = concluído, <0 = erro. Preenche *out_written. */
int pf_job_poll(pf_job* job, uint64_t* out_written);

/* Ponteiro para o buffer final (n_points * sizeof(double)), ou NULL. */
const double* pf_job_data(const pf_job* job);

void pf_job_free(pf_job* job);
```
O executável sidecar decide o **transporte** (abaixo) e a forma de receber o cancelamento (sinal/encerramento do processo). A biblioteca em si não conhece Tauri.

### 3. Transporte do `ArrayBuffer` (decisão de design a medir)
O plugin `shell` entrega `CommandEvent::Stdout(Vec<u8>)` — bytes, não só texto. Três opções, a decidir por medição no spike e registrar no relatório:

| Opção | Como | Prós | Contras |
| --- | --- | --- | --- |
| **A. stdout binário** | sidecar escreve o payload bruto em stdout; Rust acumula `Stdout` bytes e repassa ao webview | simples, sem arquivo temporário; é o caminho citado na Seção 4 | precisa de framing (cabeçalho com `n_points`+checksum) e cuidado com line-buffering |
| **B. arquivo temporário + path** | sidecar grava `.bin`; Rust lê e devolve o buffer, depois apaga | robusto para payloads grandes; fácil de conferir | I/O de disco; limpeza obrigatória |
| **C. memória compartilhada** | buffer compartilhado SO-específico | zero-cópia | complexidade por plataforma; provavelmente exagero para o spike |

**Escolha inicial:** começar pela **Opção A** (stdout binário com framing) por ser a que a Seção 4 descreve; se o framing/line-buffering atrapalhar a medição, cair para **B**. Qualquer que seja, o Rust **não** serializa em JSON: entrega os bytes crus, e o webview os lê como `ArrayBuffer`.
- **Progresso** viaja por um canal separado do payload (ex.: stderr com linhas `progress <pct>`, ou eventos Tauri emitidos pelo Rust) para não contaminar o buffer binário.
- **Fronteira de confiança:** os bytes do sidecar são validados no Rust/TS (contagem = 1.000.000, checksum do conteúdo sintético) antes de a UI tratar o resultado como válido.

### 4. Não bloquear a UI
- A geração roda no **processo sidecar**, fora do webview; o *main thread* da UI nunca calcula.
- O Rust lê os eventos do processo dentro de `tauri::async_runtime::spawn` (não bloqueia o runtime).
- A leitura/decodificação do `ArrayBuffer` no frontend ocorre fora do *main thread* quando possível (ex.: `Worker`), ou em fatias, para a animação de referência não congelar.
- **Medição:** uma animação/contador (`requestAnimationFrame`) roda durante toda a operação; registram-se os **frames longos** (gap entre quadros acima do limiar). Meta: nenhum *stall* perceptível. Limiar operacional de frame longo e janela de medição ficam definidos no relatório; critério de aceite qualitativo = "sem engasgo perceptível" + evidência quantitativa dos gaps.

### 5. Cancelamento em < 1 s
- Cada job tem **`jobId`** (uuid). O Rust mantém `HashMap<jobId, CommandChild>`.
- `cancel_job(jobId)` chama **`child.kill()`** (encerra o processo sidecar). O sidecar não precisa de protocolo de parada cooperativa — encerrar o processo é o mecanismo (Seção 4).
- O app volta ao **idle** quando: (a) `child.kill()` retorna, e (b) o loop de eventos recebe `CommandEvent::Terminated`. Mede-se do clique até o idle confirmado; alvo **< 1 s** em Windows e macOS.
- **Resultado de tarefa cancelada nunca é publicado:** o Rust marca o `jobId` como cancelado; qualquer `job://chunk`/`job://done` que chegue com um `jobId` cancelado (ou diferente do job corrente) é **descartado** antes de atingir a UI. Espelha a regra do Worker do HTML ("resultado de tarefa antiga nunca é publicado").

### 6. Configuração Tauri (sidecar)
- `tauri.conf.json` → `bundle.externalBin: ["binaries/plotfast-sidecar"]`; o build gera o sufixo do **triplo de plataforma** (ex.: `plotfast-sidecar-x86_64-pc-windows-msvc.exe`).
- Capability `shell:allow-execute` (ou `allow-spawn`) com `name: "binaries/plotfast-sidecar"`, `sidecar: true`, `args` restritos ao necessário (**permissão por argumento**, Seção 4). Nada de `args: true` aberto se a lista de argumentos for conhecida.
- Plugin `tauri-plugin-shell` inicializado no builder.

## Layout de pastas do spike
Isolado, como no F0-1, para não poluir o monorepo antes da validação:
```
spikes/f0-3-motor-nativo-cpp/
  src/                      # webview mínimo (TS/React)
  src-tauri/                # núcleo Rust do spike + tauri.conf.json + capabilities
  (consome o binário gerado a partir de native/)
native/
  CMakeLists.txt            # criado por este spike
  include/plotfast_native.h # interface C
  src/                      # kernel extraído + sidecar
  tests/                    # CTest
  README.md                 # já existe; atualizar quando CMake entrar
```
O código C++ definitivo mora em `native/` (destino real, coberto por `.github/workflows/native.yml` e por `rust-native.md`); o spike apenas adiciona o `CMakeLists.txt`, a interface C, o kernel e os testes. A casca Tauri do spike fica em `spikes/` e é descartável.

## Riscos e mitigações
| Risco | Mitigação |
| --- | --- |
| Obter Ceres 2.1.0 + Eigen 3.4.0 reprodutíveis nas 3 plataformas | Fixar obtenção (find_package com checagem de versão, ou FetchContent por tag); registrar no relatório e no ADR; CI Ubuntu 22.04 (glibc 2.35) para o alvo Linux |
| stdout em modo texto corromper bytes binários (CR/LF no Windows) | Abrir stdout em modo binário no sidecar; framing com cabeçalho+checksum; se persistir, usar Opção B (arquivo) |
| Decodificar 1M `float64` no main thread travar a UI | Ler o `ArrayBuffer` em `Worker`/em fatias; medir frames longos |
| `child.kill()` não derrubar o processo a tempo | Medir latência real; se > 1 s, investigar flush/handles; documentar; é critério de gate |
| Divergência numérica nativo × (futuro) WASM | Fora do escopo de medição aqui; garantir só que a interface C não impede a dupla compilação |
| Licença de dependência nova | Nenhuma além de Ceres (New BSD) e Eigen (MPL 2.0); `cargo deny` para o lado Rust; registrar em `THIRD_PARTY.md` se algo entrar |

## Verificação planejada
- `cmake -S native -B native/build && cmake --build native/build && ctest --test-dir native/build` em Windows e macOS (Linux se o runner estiver disponível).
- `cargo fmt --check`, `cargo clippy --locked`, `cargo test` no `src-tauri` do spike.
- `pnpm typecheck` / `pnpm build` no frontend do spike.
- Teste de integração manual/scriptado: gerar 1M, confirmar `ArrayBuffer` (contagem + checksum), observar animação durante a operação, cancelar e medir latência.
- Registrar tudo em `docs/spikes/F0-3-motor-nativo-cpp.md`.
