# Contexto Técnico e Repositórios — PlotFast Desktop

## 1. Pilha Tecnológica Principal
- **Desktop / Backend local:** Tauri `2` (`tauri` 2.13.x), Rust (`edition = 2021`, `rust-version = 1.77.2` no workspace; compilado localmente com `rustc 1.100.1`).
- **Frontend:** TypeScript (`~5.9.0`), React `19`, Vite, `dockview-react` `8.11.1`, `@glideapps/glide-data-grid` `6.0.4-alpha24`.
- **Gráficos e Tipografia:** Motor próprio sobre `d3-shape` `3.2.0` (`d3-path` `3.1.1`), `opentype.js` `2.0.2`, fontes locais `@fontsource/inter` `5.3.2` e `@fontsource/arimo` `5.3.1` (8 TTF latino + grego), rasterização via `resvg` `0.45.1` (`text` feature).
- **Banco de Dados:** SQLite oficial via `rusqlite` `0.44` (`bundled + blob + wal`).
- **Motor Numérico C++:** C++17, CMake (`4.4.4` local), **Ceres Solver 2.1.0**, **Eigen 3.4.0** (com `SCHUR_SPECIALIZATIONS=OFF` e `PROVIDE_UNINSTALL_TARGET=OFF` no build local Windows para evitar colisão e demora no MSVC).
- **Testes e Qualidade:** `vitest` `^5.1.0`, `tsc --noEmit`, `cargo test`, `cargo clippy`, `cargo fmt`, `cargo deny` (`0.22.3`), `ctest`, `node golden/fit/check.mjs`.

*(Inventário detalhado de licenças e SHA-256 em [`THIRD_PARTY.md`](../../THIRD_PARTY.md).)*

## 2. Repositórios GitHub Associados (criados pelo usuário em 14/12/2026)
1. **Principal (`plotfast`):** `https://github.com/oliveiramartinsvictorhugo-cpu/plotfast.git` — conectado como `origin` nesta pasta.
2. **Dados privados (`plotfast-test-data`):** `https://github.com/oliveiramartinsvictorhugo-cpu/plotfast-test-data.git` — pasta separada fora deste repo para amostras reais de fabricantes/laboratório (nunca misturar com o repo aberto).
3. **Legado congelado (`plotfast-html`):** `https://github.com/oliveiramartinsvictorhugo-cpu/plotfast-html.git` — criado no GitHub, envio deixado para depois; a cópia local `plotfast-html/PlotFast.html` segue ignorada pelo `.gitignore` de `plotfast`.

## 3. Ferramentas de IA e Protocolo de Trabalho
- **Kiro.dev (Student Plan):** 1.000 créditos/mês gratuitos por 1 ano (via SheerID). Usa `.kiro/steering/` e `.kiro/specs/`. Em 16/12/2026 restavam ~20 créditos no ciclo, motivando a passagem para o Codex.
- **OpenAI Codex (ChatGPT Plus):** Usado via `codex-cli` (`0.178.0`) com `AGENTS.md` e `.ignore`. Modelo padrão econômico usado com sucesso: `GPT-6-Luna-medium` (com opção de subir para `Sol`/`Astra` em tarefas pesadas de UI/refatoração).
- **MCP configurado / recomendado:**
  - `context7` (`npx -y @upstash/context7-mcp`) ativo no Codex e documentado para o Kiro.
  - **Playwright MCP** (`codex mcp add playwright -- npx -y @playwright/mcp@latest`) recomendado para que o Codex possa inspecionar visualmente a UI renderizada (snapshots e screenshots) em vez de editar CSS às cegas.
  - **Skills de Frontend/Design para Codex (`.agents/skills/`):** Recomenda-se instalar skills dedicadas de UI/design (ex.: `openai/skills`, `vipulgupta2048/codex-skills` ou `muzimu217/ui-design-agent-kit`) para elevar o padrão visual de janelas, modais e componentes.
- **Intercambialidade:** Qualquer agente assume integralmente o papel do outro via arquivos do repositório (ver [`docs/WORKFLOW_AI.md`](../../docs/WORKFLOW_AI.md)).
