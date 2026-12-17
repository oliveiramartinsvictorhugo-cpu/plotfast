# PlotFast Desktop — Instruções Compartilhadas (Kiro & Codex)

Aplicativo científico *local-first* para importação de dados brutos, processamento não destrutivo, ajuste numérico e exportação de figuras de artigo (Tauri 2 + Rust + TypeScript/React/Vite + *sidecar* C++ com Ceres 2.1.0 e Eigen 3.4.0).
O protótipo legado em `plotfast-html/PlotFast.html` (IV, TG-DTA, DRX, Magnetismo DC/AC com Plotly 4.1.2 e Ceres/Eigen WASM) está **congelado**: use apenas como referência de leitura ou extração pontual; **nunca o edite sem pedido explícito do usuário**.

## 1. Navegação obrigatória (economize contexto e cota)
- **Ponto de entrada do Agente Coordenador:** leia primeiro `coordinator/AGENT_INSTRUCTIONS.md` e `coordinator/handoff/LATEST_SESSION.md` (e consulte `coordinator/memory/USER_PREFERENCES.md` antes de decisões relevantes). Em máquina nova, execute `coordinator/environment/ENVIRONMENT_CHECKLIST.md`.
- **Antes de ler planos extensos:** consulte `docs/INDEX.md` e abra apenas a seção ou faixa de linhas necessária nos `.md` de `planejamento/plano_escrito/`. Nunca carregue um arquivo de plano inteiro sem necessidade.
- **Ao iniciar qualquer sessão:** leia `docs/memory/INDEX.md` e a última entrada em `docs/devlog/` para retomar o estado atual.
- **Hierarquia de autoridade:** `docs/adr/` (decisões fechadas) > `planejamento/plano_escrito/parte3/Plano (parte 3) — seção 26.md` (motor gráfico, hotbar, quebra de eixo) + mockups atualizados de `15/12/2026` em `planejamento/mockup_visual/telas_individuais/` > restante de `planejamento/plano_escrito/` (respeitando as 114 decisões aceitas em 08/12/2026 + decisões 26.1–26.7 aceitas em 14/12/2026).
- **Aviso de atualização (15/12/2026):** Novos mockups visuais de quebra de eixo e barra personalizável (*hotbar*) foram adicionados em `planejamento/mockup_visual/telas_individuais/`. O trabalho já feito no **Spike 1 (`F0-1`, Tarefas 1–4)** continua válido sem retrabalho; conclua as Tarefas 5–7 do spike antes de implementar a UI completa da Fase 1.

## 2. Colaboração e Troca de Funções (Kiro ↔ Codex)
Este projeto usa **Kiro.dev** e **OpenAI Codex** de forma intercambiável.
- **Papel preferencial normal:** Kiro conduz especificações (`.kiro/specs/`), planejamento de arquitetura e implementação no IDE; Codex conduz tarefas de terminal/CI, portabilidade do HTML legado, depuração pesada e revisão independente (`/review`).
- **Regra de Contingência (Troca de Papéis por Esgotamento de Créditos/Cotas):** Os papéis **não são rígidos**. Se os créditos de um agente acabarem (ou a janela de uso do outro fechar), o agente ativo **pode e deve assumir integralmente as funções do outro** sem perda de continuidade:
  - Se o **Codex** assumir o lugar do Kiro: leia/atualize `.kiro/specs/<feature>/` (`requirements.md`, `design.md`, `tasks.md`) como Markdown comum e execute o plano normalmente.
  - Se o **Kiro** assumir o lugar do Codex: execute diretamente testes no terminal, portabilidade do protótipo e revisão rigorosa de código/cálculos.
- **Handoff obrigatório:** Toda troca de agente acontece via arquivos do repositório (nunca por memória de chat): atualize `tasks.md` (se existir), registre descobertas em `docs/memory/` e escreva/atualize `docs/devlog/AAAA-MM-DD.md` antes de encerrar. Consulte `docs/WORKFLOW_AI.md` para detalhes.

## 3. Invariantes do Produto (NUNCA violar)
- **Massa e massa molar:** Sempre informadas pelo usuário. Nunca deduzir do nome do arquivo nem do cabeçalho.
- **Filtros de qualidade:** Nunca agem sozinhos; apenas emitem aviso ao usuário.
- **Erro ausente:** É `"desconhecido"`, nunca zero.
- **Oráculos e referências:** `ccfit2`, `PHI`, `MAGPACK`, `EasySpin`, `Veusz`, `Profex` e `xylib` são apenas referências de estudo e oráculos de teste. **Nenhum código deles é copiado.**
- **Privacidade e dados de terceiros:** Nenhum dado bruto de fabricante, planilha privada, nome pessoal ou segredo entra no repositório aberto. Dados reais privados pertencem ao futuro repositório privado `plotfast-test-data`.
- **Reversibilidade:** Todo comando que altera dados ou figura tem inverso (desfazer e refazer).
- **Afirmações científicas (`claims/`):** Toda afirmação numérica/científica exibida ao usuário precisa de oráculo e evidência; sem isso, aparece como `"não verificado"`.

## 4. Comandos do Projeto
> **Estado atual (pré-Q0):** O código-fonte do desktop ainda não foi inicializado. Ao implantar o marco Q0, substitua esta lista pelos comandos reais validados na CI:
- Previstos no plano: `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, `cargo fmt --check`, `cargo clippy --workspace --locked`, `cargo test --workspace --locked`, `cmake -S native -B native/build && cmake --build native/build && ctest --test-dir native/build`.

## 5. Convenções de Comunicação, Redação e Git
- **Idioma:** Converse e escreva documentação/diário em **português do Brasil**; escreva código, identificadores, títulos de commit (`Conventional Commits` no imperativo, ≤ 72 chars) e termos técnicos em **inglês**.
- **Rigor epistêmico:** Use `"a conferir"` para o que não foi verificado, `"dedução minha"` para inferências e `"calculei"`/`"medi"`/`"verifiquei"` apenas para resultados realmente executados.
- **Ações proibidas sem pedido explícito do usuário:** - Contatar fabricantes/terceiros, editar `plotfast-html/PlotFast.html`, publicar releases/tags, alterar segredos ou chaves de assinatura.
- **Fim de sessão:** Quando houver trabalho ou decisão relevante, atualize `coordinator/handoff/LATEST_SESSION.md`, `coordinator/planning/TASKS.md`, `coordinator/context/CURRENT_STATE.md` e registre uma entrada curta em `docs/devlog/AAAA-MM-DD.md` (*Feito*, *Decidido*, *Em aberto*, *Próximo*).
