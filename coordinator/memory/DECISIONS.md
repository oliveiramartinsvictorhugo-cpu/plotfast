# Registro Consolidado de Decisões — PlotFast Desktop

## 1. ADRs Formais (`docs/adr/`)
| ADR | Título | Status atual | Condição / Observação |
| --- | --- | --- | --- |
| [0001](../../docs/adr/0001-tauri-2-ponte-host.md) | Pilha Tauri 2 com ponte `PlotFastHost` | Aceita (condicional) | Depende de validação completa dos Spikes 1–5 em macOS/Linux (`Electron` é plano B). |
| [0002](../../docs/adr/0002-motor-grafico-proprio-d3.md) | Motor gráfico próprio (SVG + Canvas 2D sobre D3) | Aceita (condicional) | Falta atingir meta `≤ 16 ms` no benchmark p95 (`F1-2` deu `50,43 ms` em Node 26), PDF nativo e testes macOS/Linux (`ECharts 6` é reserva). |
| [0003](../../docs/adr/0003-motor-nativo-cpp.md) | Motor numérico nativo C++ (Ceres 2.1.0 / Eigen 3.4.0) | Aceita (condicional) | Remontagem 8 MB em Worker + build release + macOS/Linux pendentes de fechamento formal do gate. |
| [0004](../../docs/adr/0004-licenca-mpl-2-dependencias.md) | Permissão de `MPL-2.0` para dependências transitivas | **Aceita** | Cobre crates de webview do Tauri e Eigen 3.4.0; GPL/AGPL continuam bloqueadas no `deny.toml`. |
| [0005](../../docs/adr/0005-formato-projeto-sqlite.md) | Formato de projeto `.plotfast` (SQLite WAL, 256 KiB) | Aceita (condicional) | `application_id = 0x504C4654`, sem compressão inicial (reavaliável com dados reais), conexão quente por projeto; falta validar em macOS/Linux. |
| [0006](../../docs/adr/0006-modulos-e-atualizacao.md) | Pacotes `.plotfast-module` (Ed25519) e atualizador `minisign` | Aceita (condicional) | Falta ensaio no repositório descartável do GitHub (`release-please`, imutabilidade) e validação macOS/Linux. |

## 2. Outras Decisões Técnicas Relevantes Tomadas na Execução
- **Workspace Cargo na raiz (`Cargo.toml`):** Adotado em `F1-1` (em vez de dentro de `src-tauri/`) para que `cargo test --workspace` e `cargo clippy --workspace` funcionem da raiz e suportem futuras crates Rust; `spikes/` permanecem isolados fora do workspace.
- **`rusqlite` 0.44 (`bundled + blob + wal`) + `native-tls`:** Escolhido para compilar SQLite oficial em C e evitar dependência `CDLA-Permissive-2.0` (`webpki-root-certs`) que `rustls` puxava no `cargo deny`.
- **`resvg` 0.45.1 (feature `text`) com 8 TTF Arimo (latino + grego):** `usvg` não lê `@font-face` com `data:` URI; por isso as fontes são carregadas na `fontdb` em Rust e o subconjunto grego garante `α`, `θ`, etc.
- **Layout `Glide Data Grid` 6.0.4-alpha24:** Fixado temporariamente porque a versão `6.0.3` declarava *peerDependencies* apenas até React 18 (e o app usa React 19). Risco documentado em `THIRD_PARTY.md`.
- **ABI `pf_fit` v2 + payloads binários `PFF2`/`PFR2`:** Como o `PlotFast.html` contém apenas o WASM compilado (sem `kernel.cpp` fonte), o contrato ABI foi extraído para `native/plotfast_native.h` e o solver real (`linear`, `gaussiano`, `exponencial`) foi implementado em `native/plotfast_native.cpp`.
- **Drag-and-drop HTML5 no WebView2:** Desativado `dragDropEnabled` nativo do Tauri no assistente de importação para evitar cursor de bloqueio no Windows, usando drop HTML5 sobre o painel `Início`.
