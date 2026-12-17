# Lições Aprendidas e Armadilhas Conhecidas — PlotFast Desktop

Este arquivo registra problemas reais encontrados durante o desenvolvimento, suas causas e soluções aplicadas para evitar retrabalho em futuras sessões.

---

### 1. Rust / Tauri 2 / WebView2 (Windows)
- **`tauri-plugin-shell` corrompia `stdout` binário:**
  - *Problema:* O plugin lia `stdout` por linhas (`\n`), corrompendo frames binários `PFS1`.
  - *Solução:* Usar `.set_raw_out(true)` no comando do sidecar e `_setmode(_fileno(stdout), _O_BINARY)` no C++ (`sidecar_main.cpp`).
- **Comandos Tauri `camelCase` vs. `snake_case`:**
  - *Problema:* `Command readImportFile not found` ao chamar `invoke("readImportFile")`, pois `tauri::generate_handler!` expõe nomes Rust em `snake_case` (ou parâmetros em `camelCase`).
  - *Solução:* Alinhar `TauriHost` exatamente aos nomes registrados em `lib.rs` (`read_import_file`, `begin_text_import`, `write_import_chunk`, `apply_command`).
- **`Channel<Vec<u8>>` vs. `Channel<InvokeResponseBody>::Raw`:**
  - *Problema:* `Channel<Vec<u8>>` serializa bytes como array JSON de números; apenas `InvokeResponseBody::Raw(bytes)` entrega `ArrayBuffer` cru ao JS.
- **`serde(rename_all = "camelCase")` em enums:**
  - *Problema:* Em variantes com campos nomeados, `rename_all` renomeia só a tag; é necessário `#[serde(rename_all_fields = "camelCase")]`.
- **Drag-and-drop no WebView2 (Windows):**
  - *Problema:* `dragDropEnabled: true` nativo do Tauri gerou cursor de bloqueio ao arrastar `.csv`/`.txt` sobre o painel.
  - *Solução:* Usar `dragDropEnabled: false` + eventos HTML5 de `dragover`/`drop` na área da janela.
- **Servidor Vite zumbi na porta 5173/1420:**
  - *Problema:* Em sessões interrompidas de `tauri dev`, um processo Vite antigo pode ficar preso na porta e servir código desatualizado.
  - *Solução:* Verificar/encerrar processos Node/Vite órfãos antes de reabrir `tauri dev` em testes.

### 2. React / Frontend / Fontes / SVG
- **`React.StrictMode` em dev + `ArrayBuffer` transferível:**
  - *Problema:* Em modo dev, a dupla montagem do `StrictMode` transferia (`detach`) o mesmo `ArrayBuffer` duas vezes para Workers ou disparava benchmarks duplicados.
  - *Solução:* Manter guardas idempotentes ou clonar/isolar buffers antes de transferir.
- **Crash com tela branca ao trocar família de gráfico sem coluna de erro:**
  - *Problema:* Selecionar "Barra de erros" sem coluna de erro derrubava toda a árvore React e persistia ao reabrir o `.plotfast`.
  - *Solução:* `ErrorBoundary` no `FigurePanel` + validação defensiva no renderer/abertura emitindo aviso sem lançar exceção fatal.
- **`usvg` / `resvg` não lê `@font-face` com `data:` URI:**
  - *Problema:* Textos e símbolos gregos (`α`, `θ`) falhavam ou viravam caixas no PNG.
  - *Solução:* Carregar as 8 faces TTF da `Arimo` (latino + grego) na `fontdb` em Rust e usar `<tspan dy="...">` em vez de `baseline-shift`.
- **Glifo `U+207B` (menos sobrescrito `⁻`) ausente no subset Arimo:**
  - *Observação:* Em `cm⁻¹`, o `U+207B` ausente gera diagnóstico explícito e fallback visível preservando `aria-label`.

### 3. Build C++ (CMake / Ceres / Eigen) e pnpm
- **MSVC + `SCHUR_SPECIALIZATIONS=ON` no Ceres 2.1.0:**
  - *Problema:* Travava/demorava ~1h para compilar templates no MSVC.
  - *Solução:* Usar `-DSCHUR_SPECIALIZATIONS=OFF` e `-DPROVIDE_UNINSTALL_TARGET=OFF` (evita colisão `CMP0002` do alvo `uninstall` entre Eigen e Ceres).
- **`pnpm` 12.x bloqueando build do `esbuild`:**
  - *Problema:* `ERR_PNPM_IGNORED_BUILDS` no `pnpm install`.
  - *Solução:* Manter `allowBuilds: { esbuild: true }` no `pnpm-workspace.yaml`.

### 4. Kiro / Codex / Fluxo de Trabalho
- **Steering do Kiro invisível após abrir pasta:**
  - *Solução:* Usar `Developer: Reload Window` (`Ctrl+Shift+P`) e aceitar *Workspace Trust*.
- **Git executado no diretório errado (`C:\WINDOWS\system32`):**
  - *Solução:* Sempre confirmar `cd C:\Users\CynthiaLopes\Desktop\plotfast_desktop` antes de rodar comandos Git.
