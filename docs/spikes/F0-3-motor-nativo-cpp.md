# Spike F0-3 — Motor Nativo C++ como Sidecar (relatório)

Status: **gate parcial** (tarefas 1 a 8 registradas; responsividade e macOS/Linux pendentes).
Última atualização: 2026-12-15.
Protótipo: `spikes/f0-3-motor-nativo-cpp/` (casca Tauri isolada) + `native/` (motor C++).

## 1. Objetivo e critérios

Validar o motor numérico em C++ (Ceres 2.1.0 + Eigen 3.4.0), compilado por CMake
e executado como *sidecar* do Tauri 2, devolvendo **1 milhão de pontos** ao
webview em **`ArrayBuffer`** sem travar a tela, com **cancelamento em menos de
1 s** (Seção 4 do plano; spec em `.kiro/specs/f0-3-motor-nativo-cpp/`).

| # | Critério do gate | Alvo |
| --- | --- | --- |
| 1 | CMake compila/testa `native/` com Ceres 2.1.0 + Eigen 3.4.0 (sem `-ffast-math`) | Windows e macOS |
| 2 | Sidecar devolve 1.000.000 de pontos ao webview como `ArrayBuffer` (não JSON) | contagem + checksum conferidos |
| 3 | UI permanece responsiva durante geração e transferência | sem engasgo perceptível |
| 4 | Cancelamento encerra o processo e volta ao idle | **< 1 s** |

## 2. Ambiente de medição

- **SO:** Windows 11, build 26300.
- **CPU:** Intel Core i5-8265U @ 1,60 GHz (4 núcleos / 8 threads, GPU integrada UHD 620).
- **RAM:** 15,8 GB.
- **Webview:** WebView2 Runtime **158.0.4370.61** (Chromium/Edge 158).
- **Toolchain:** Node 26.15, Rust 1.100, Tauri 2 (tauri-cli 2.13.1), tauri-plugin-shell 2.6.0.
- **C++:** MSVC 14.51 (BuildTools), CMake 4.4, Ninja (do VS), Ceres 2.1.0 + Eigen 3.4.0 por FetchContent (tags fixas).
- **Modo:** build de desenvolvimento (`tauri dev`, perfil `dev` não otimizado). O sidecar C++ foi compilado em `Release` (sem `-ffast-math`).

> Pendente: macOS (WKWebView) e Linux (WebKitGTK / Ubuntu 22.04).

## 3. Motor C++ e transporte (critérios 1–2) — MEDIDO

- **CMake + versões fixas:** `native/CMakeLists.txt` compila `plotfast_native`
  (lib, interface C) e `plotfast_sidecar` contra Ceres 2.1.0 + Eigen 3.4.0, sem
  `-ffast-math` (guarda no CMake rejeita `fast-math`/`fp:fast`). `ctest` → **3/3**
  (`generator`, `versions`, `frame`). Ver `docs/devlog` sessões 6-7.
- **Frame binário (Opção A do design):** o sidecar emite em stdout um frame
  `PFS1` (cabeçalho de 32 B: magic + versão + `n_points` + `byte_count` +
  checksum FNV-1a) seguido do payload `double[n]`. Para 1M: **8.000.032 bytes**
  exatos (32 + 8·10⁶), medido direto no binário — sem inflar por CRLF.
- **Entrega ao webview como `ArrayBuffer`:** o núcleo Rust lê o frame e repassa
  o payload cru por `Channel<InvokeResponseBody>` com `Raw(bytes)`, que chega no
  JS como `ArrayBuffer`, **sem JSON** (Seção 4). Medição na janela real
  (WebView2): **1.000.000 de pontos, 8.000.000 bytes, checksum
  `17247494739364132067`** — idêntico ao do sidecar. **Critério 2: ATENDIDO.**

## 4. Medições na janela WebView2 (autobench) — critérios 3 e 4

Benchmark automático (`PLOTFAST_AUTOBENCH=1`), sem gesto manual: gera 1M,
mede a transferência ponta a ponta e os frames longos por `requestAnimationFrame`,
depois dispara outro job e cancela, medindo clique → idle. Grava `bench/webview2.json`.

| Métrica | Run 1 | Run 2 | Alvo |
| --- | --- | --- | --- |
| Pontos entregues | 1.000.000 | 1.000.000 | 1.000.000 ✅ |
| Bytes (ArrayBuffer) | 8.000.000 | 8.000.000 | 8.000.000 ✅ |
| Checksum confere | sim | sim | sim ✅ |
| Transferência (ms) | 6.046,7 | 6.538,8 | — |
| Vazão (MB/s) | 1,3 | 1,2 | — |
| Frames observados | 170 | 179 | — |
| **Frames longos (>50 ms)** | **28** | **30** | idealmente 0 ❌ |
| **Maior gap (ms)** | **499,8** | **666,5** | — |
| **Cancelar clique→idle (ms)** | **56,8** | **29,2** | **< 1.000** ✅ |

Dados brutos: `spikes/f0-3-motor-nativo-cpp/bench/webview2-run1.json` e `-run2.json`.

### Cancelamento (critério 4): ATENDIDO
Cancelar (`cancel_job` → `child.kill()`) voltou ao idle em **29–57 ms** na
janela, muito abaixo de 1 s. O resultado do job cancelado **não** foi publicado
(a promise rejeita com `JobCancelled`; os blocos recebidos são descartados).
Corrobora a medição de processo da Tarefa 6 (kill→exit = 2,9–9,5 ms).

### UI durante a transferência (critério 3): NÃO ATENDIDO no caminho ingênuo
Em `dev`, a transferência de 1M **trava a UI de forma perceptível**: 28–30
quadros longos e um gap de até ~500–670 ms. Causa (dedução minha, pelo caminho
de código): o payload de 8 MB é copiado por `Raw(Vec<u8>)` por bloco, remontado
num `Uint8Array` e **revalidado por FNV-1a no main thread** do webview — tudo
fora de Worker. É exatamente o risco que o `design.md` previu
("Decodificar 1M float64 no main thread travar a UI → ler em Worker/em fatias").
O protótipo da Tarefa 5 faz a leitura no main thread de propósito (mínimo); a
versão de produção deve mover a remontagem/validação para um Web Worker.

## 5. Bugs reais encontrados e corrigidos (valor do spike)

1. **stdout line-split corrompia o binário.** O `tauri-plugin-shell` lê stdout
   **por linhas** por padrão (quebra em `\n` e descarta o byte), o que corrompia
   e truncava o payload. Corrigido com **`.set_raw_out(true)`** no `start_job`.
2. **Campos serde não camelCase.** `#[serde(rename_all="camelCase")]` num enum
   renomeia só as *variantes*, não os *campos* das variantes. O `byteCount`
   chegava como `byte_count` → `expectedBytes` ficava `undefined` no JS e a
   finalização ocorria cedo. Corrigido com **`rename_all_fields="camelCase"`**.
3. **Canais separados sem ordenação cruzada.** `on_data` (binário) e `on_status`
   (JSON) não têm ordem garantida entre si; o `finished` podia chegar antes dos
   últimos blocos. A finalização passou a exigir `received === expectedBytes`.
4. **Modo texto no Windows** (Tarefa 3): `_setmode(_O_BINARY)` no sidecar; sem
   isso o CRLF inflaria o payload.

## 6. Lacunas e riscos em aberto

- **UI responsiva (critério 3):** mover remontagem + validação do `ArrayBuffer`
  para um **Web Worker** (ou ler em fatias com `yield`), e remedir. Repetir em
  **build de release** (o `dev` não otimizado infla transferência e main thread).
- **macOS (WKWebView)** e **Linux (WebKitGTK/Ubuntu 22.04):** sem medição.
- **Transporte:** a Opção A (stdout) funciona, mas a ~1,3 MB/s em `dev` sugere
  medir também em release; se a transferência continuar cara, avaliar a Opção B
  (arquivo temporário) do `design.md`.
- **Solver real (`pf_fit`):** é da Fase 1 (stub neste spike).

## 7. Decisão

Nos critérios cobertos **no WebView2/Windows**: motor C++ com CMake/Ceres/Eigen
✅, 1M em `ArrayBuffer` sem JSON com checksum conferido ✅, cancelamento ≪ 1 s ✅.
O critério de **não travar a UI** falhou no caminho ingênuo (main thread) e tem
correção clara (Worker) a validar. Recomendação: **o sidecar nativo é viável**;
antes de fechar o ADR do motor nativo, concluir: (a) leitura do `ArrayBuffer` em
Worker + remedição, (b) build de release, (c) macOS e Linux.

ADR do motor nativo: **aceito condicionalmente** em
`docs/adr/0003-motor-nativo-cpp.md`. O aceite final depende da correção com
Web Worker + build de release e das medições em macOS (WKWebView) e Linux
(WebKitGTK).

## 8. Como reproduzir

```powershell
# 1. motor C++ (na raiz do repo)
cmake -S native -B native/build -DPLOTFAST_FETCH_DEPS=ON
cmake --build native/build
ctest --test-dir native/build --output-on-failure   # 3/3

# 2. casca Tauri + autobench (em spikes/f0-3-motor-nativo-cpp/)
pwsh scripts/stage-sidecar.ps1    # posiciona o sidecar com o triplo de plataforma
pnpm install
$env:PLOTFAST_AUTOBENCH='1'; pnpm exec tauri dev
# a janela WebView2 roda o benchmark e grava bench/webview2.json
```

## 9. Verificação da Tarefa 8 (2026-12-15)

- `cmake --build native/build` — passou; Ninja informou que não havia trabalho pendente.
- `ctest --test-dir native/build --output-on-failure` — passou: 3/3 (`generator`, `versions`, `frame`).
- `cargo fmt --check` — exit 0; emitiu aviso do Cargo ao canonicalizar `C:\Users\CynthiaLopes`.
- `cargo clippy --locked` — passou, sem diagnósticos de lint.
- `cargo test` — passou: 7 testes aprovados, nenhum falhou.
- `pnpm exec tsc --noEmit` — passou.
- `pnpm exec vite build` — passou.
- Esforço total em horas não medido; não foi estimado retroativamente.