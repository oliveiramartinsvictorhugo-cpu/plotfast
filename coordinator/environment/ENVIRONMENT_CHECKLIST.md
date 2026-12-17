# Checklist de Preparação de Nova Máquina / Nova Sessão

> **Regra para o Agente Coordenador:** Na primeira interação em um ambiente novo ou desconhecido, execute esta verificação antes de iniciar desenvolvimento pesado.

- [ ] **1. Identificar SO e arquitetura:** Confirmar Windows / macOS / Linux e shell disponível.
- [ ] **2. Verificar repositório Git:** `git status -sb` e `git branch` — confirmar que está na raiz do `plotfast_desktop` (nunca em `system32` ou pasta errada).
- [ ] **3. Verificar ferramentas obrigatórias:**
  - `git --version`
  - `node --version` (>= 20)
  - `pnpm --version`
  - `rustc --version` e `cargo --version`
  - `cmake --version` e presença de compilador C++ (MSVC / clang / gcc)
  - `cargo deny --version`
- [ ] **4. Verificar dependências instaladas:**
  - `node_modules/` presente ou rodar `pnpm install --frozen-lockfile`.
  - `native/build/` compilado (se for rodar `pf_fit` ou `ctest`).
- [ ] **5. Rodar bateria mínima de saúde:**
  - `pnpm run typecheck`
  - `pnpm test`
  - `cargo test --workspace --locked`
- [ ] **6. Verificar agentes/MCPs (se aplicável):**
  - `codex mcp list` (confirmar `context7` se for usar no Codex)
  - No Kiro IDE, confirmar que `AGENT STEERING & SKILLS` mostra `Workspace` com os 4 arquivos de `.kiro/steering/`.
- [ ] **7. Reportar lacunas ao usuário:** Se algo faltar ou estiver desatualizado, explicar **o que falta**, **por que é necessário** e **o comando exato para corrigir**, sem alterar configurações globais do sistema sem permissão.
