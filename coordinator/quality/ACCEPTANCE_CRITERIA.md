# Critérios Objetivos de Aceite — Agente Coordenador

Nenhuma etapa, tarefa ou spec deve ser marcada como concluída (`[x]`) sem cumprir os critérios aplicáveis abaixo:

## 1. Critérios Gerais de Entrega de Código
- [ ] `pnpm run typecheck` passa sem erros.
- [ ] `pnpm test` passa integralmente (zero testes falhando ou ignorados silenciosamente).
- [ ] `cargo fmt --check`, `cargo clippy --workspace --locked` e `cargo test --workspace --locked` passam (quando houver código Rust alterado).
- [ ] `cargo deny --config deny.toml check` passa e `THIRD_PARTY.md` está atualizado (se houver nova dependência).
- [ ] `cmake --build native/build` e `ctest --test-dir native/build --output-on-failure` passam (quando houver código C++ alterado).
- [ ] `git diff --check` passa sem conflitos ou espaços inválidos.

## 2. Critérios de Produto e UX
- [ ] Nenhuma invariante científica (`AGENTS.md` §3) foi violada (massa/massa molar nunca deduzidas; erro ausente = "desconhecido"; filtros apenas avisam; reversibilidade mantida).
- [ ] Ações que alteram dados ou figura suportam desfazer/refazer via `PlotFastHost` / `FigureController`.
- [ ] Alterações de interface não introduzem regressão visual, perda de scroll ou erro sem tratamento (`ErrorBoundary` / aviso amigável).
- [ ] Mudanças de fluxo GUI (botões, arrasto, diálogos nativos) foram testadas na janela Tauri real — ou estão explicitamente marcadas como **"pendente de teste manual na janela Tauri"**.

## 3. Critérios de Continuidade (Obrigatórios)
- [ ] `tasks.md` da spec ativa atualizado com o status real (`[x]`, `[~]` ou `[ ]`).
- [ ] `coordinator/handoff/LATEST_SESSION.md` e `coordinator/planning/TASKS.md` refletem o estado exato atual.
- [ ] `docs/devlog/AAAA-MM-DD.md` atualizado com *Feito*, *Decidido*, *Em aberto* e *Próximo*.
