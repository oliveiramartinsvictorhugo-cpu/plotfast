# Requisitos de Ambiente e Ferramentas — PlotFast Desktop

Inventário completo do ambiente necessário para desenvolver, compilar e testar o projeto em qualquer máquina.

> **Nota de rigor:** A coluna "Verificado na máquina original" reflete o que foi efetivamente checado no Windows 11 de desenvolvimento em 14–17/12/2026.

| Ferramenta | Finalidade | Obrigatória? | Versão verificada (máquina original) | Como verificar |
| --- | --- | --- | --- | --- |
| **Git** | Controle de versão e `diff --check` | **Sim** | `2.53.0.windows.2` | `git --version` |
| **Node.js** | Runtime JS/Vite/Vitest e scripts `golden/` | **Sim** | `v26.15.0` (mín. `>=20`) | `node --version` |
| **pnpm** | Gerenciador do monorepo (`pnpm-workspace.yaml`) | **Sim** | `12.29.0` | `pnpm --version` |
| **Rust (`rustc` / `cargo`)** | Núcleo Tauri 2, SQLite e `resvg` | **Sim** | `rustc 1.100.1` / `cargo 1.100.1` (mín. `1.77.2`) | `rustc --version` e `cargo --version` |
| **CMake** | Build do motor numérico C++ (`native/`) | **Sim** | `4.4.4` | `cmake --version` |
| **Compilador C++17** | Compilar Ceres 2.1.0, Eigen 3.4.0 e `plotfast_sidecar` | **Sim** | MSVC x64 (Visual Studio Build Tools) | Abrir *Developer PowerShell* ou `cl` / `g++ --version` |
| **Ninja** *(opcional/recomendado)* | Gerador rápido usado no CMake local | Opcional | Usado no Spike F0-4 (`native/build`) | `ninja --version` |
| **WebView do SO** | Renderização da janela Tauri | **Sim** | WebView2 158/159 (Windows 11) | Nativo no Win11; `WKWebView` (macOS); `WebKitGTK` (Linux) |
| **`cargo-deny`** | Auditoria de licenças e vulnerabilidades Rust | **Sim (CI/PR)** | `0.22.3` | `cargo deny --version` |
| **Python** | Scripts auxiliares e futuros oráculos | Opcional (Fase 2+) | `3.10.11` | `python --version` |
| **GitHub CLI (`gh`)** | PRs, issues e automações GitHub | Opcional | `2.106.1` | `gh --version` |
| **OpenAI Codex CLI (`codex`)** | Agente executor/revisor (ChatGPT Plus) | Ferramenta IA | `0.178.0` | `codex --version` |
| **Kiro IDE / `kiro-cli`** | Agente *spec-driven* (Student Plan) | Ferramenta IA | `1.7.43` / `3.10.2` | `kiro --version` / `kiro-cli --version` |

## Dependências C++ e Pré-requisitos de SO
- **Ceres Solver `2.1.0`** e **Eigen `3.4.0`**: podem ser pré-instalados no sistema (`find_package`) ou baixados automaticamente via CMake com `-DPLOTFAST_FETCH_DEPS=ON` (requer internet na primeira configuração).
- **Windows:** Exige *Visual Studio Build Tools* (carga de trabalho "Desenvolvimento para desktop com C++") e *WebView2 Runtime*.
- **Linux (Ubuntu 22.04 recomendado no plano — a validar no Spike 2):** Exige `libwebkit2gtk-4.1-dev`, `build-essential`, `libssl-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`. *(Ainda não testado em máquina Linux real.)*
- **macOS (Apple Silicon — a validar):** Exige Xcode Command Line Tools (`xcode-select --install`). *(Ainda não testado em macOS real.)*
