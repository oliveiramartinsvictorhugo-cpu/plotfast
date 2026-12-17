# Guia de Instalação e Reconstrução de Ambiente (Máquina Nova)

Siga estes passos ao clonar o repositório em um novo computador.

## 1. Clonar o repositório
```powershell
git clone https://github.com/oliveiramartinsvictorhugo-cpu/plotfast.git plotfast_desktop
cd plotfast_desktop
```
*(Se precisar de amostras reais privadas, clone separadamente em uma pasta irmã `../plotfast-test-data` — nunca dentro de `plotfast_desktop`.)*

## 2. Instalar Toolchain Base

### No Windows 11 (ambiente validado)
1. **Git:** `winget install Git.Git`
2. **Node.js (LTS ou >=20):** `winget install OpenJS.NodeJS.LTS`
3. **pnpm (`12.29.0` ou compatível):** `npm install -g pnpm` (ou `winget install pnpm.pnpm`).
4. **Visual Studio Build Tools (C++):** Instale com a carga **"Desenvolvimento para desktop com C++"** (inclui MSVC e Windows SDK necessários para Rust, `rusqlite` e Ceres/Eigen).
5. **Rust:** Instale via `https://rustup.rs` (`rustup-init.exe`).
6. **CMake:** `winget install Kitware.CMake`
7. **cargo-deny:**
   ```powershell
   cargo install --locked cargo-deny
   ```
8. *(Opcional)* **GitHub CLI (`gh`):** `winget install GitHub.cli`

## 3. Instalar Dependências do Projeto e Compilar o Sidecar C++
1. **Dependências JS/TS (respeitando o lockfile):**
   ```powershell
   pnpm install --frozen-lockfile
   ```
2. **Dependências Rust (baixar crates travadas):**
   ```powershell
   cargo fetch --locked
   ```
3. **Compilar o motor C++ (`native/build/`):**
   ```powershell
   cmake -S native -B native/build -DPLOTFAST_FETCH_DEPS=ON -DSCHUR_SPECIALIZATIONS=OFF -DPROVIDE_UNINSTALL_TARGET=OFF
   cmake --build native/build --config Release
   ```
   *(Se o Ceres/Eigen já estiverem instalados no sistema, omita `-DPLOTFAST_FETCH_DEPS=ON`. No Windows, garanta que o MSVC esteja no ambiente ou use o Developer PowerShell.)*

## 4. Configurar Agentes de IA (Sem Segredos no Repo)
- **OpenAI Codex CLI:**
  ```powershell
  powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
  codex
  ```
  Faça login com sua conta ChatGPT Plus e, se usar o Context7 MCP:
  ```powershell
  codex mcp add context7 -- npx -y @upstash/context7-mcp
  ```
- **Kiro IDE / CLI:** Instale de `kiro.dev`, faça login na conta Student/Pro, abra a pasta `plotfast_desktop`, aceite *Workspace Trust* e (se necessário) execute `Ctrl+Shift+P` → `Developer: Reload Window` para carregar `.kiro/steering/`. Para Context7 no Kiro, adicione na configuração **global do usuário** (`Kiro: Open user MCP config (JSON)`):
  ```json
  {
    "mcpServers": {
      "context7": {
        "command": "npx",
        "args": ["-y", "@upstash/context7-mcp"],
        "disabled": false
      }
    }
  }
  ```
- **Regra de segredos:** Nunca salve API keys, tokens ou chaves privadas dentro do repositório. Use variáveis de ambiente ou arquivos de usuário (`~/.codex/config.toml`, `~/.kiro/settings/mcp.json`).
