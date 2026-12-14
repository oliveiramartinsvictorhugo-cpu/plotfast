# Guia de Fluxo de Trabalho com IA — Kiro.dev & OpenAI Codex

Este documento define como o **Kiro.dev** (Student Plan: 1.000 créditos/mês) e o **OpenAI Codex** (ChatGPT Plus: janelas de 5h e teto semanal) operam juntos no **PlotFast Desktop** — e como **trocam de funções perfeitamente** caso os créditos ou a cota de um deles se esgotem.

---

## 1. Operação Padrão (Ambos Disponíveis)

| Frente de trabalho | Agente principal | Agente revisor / apoio | Motivo |
| --- | --- | --- | --- |
| **Especificação e arquitetura** (`.kiro/specs/`, ADRs) | **Kiro** (IDE, Spec mode) | Codex (revisão pontual) | Fluxo nativo `requirements.md` → `design.md` → `tasks.md` alinha-se às fases F0–F7 e às decisões do plano. |
| **Implementação de features no IDE** | **Kiro** (Sonnet/Auto nas tarefas) | — | *Steering* condicional (`.kiro/steering/`) carrega regras de C++/Rust ou casos dourados apenas quando necessário. |
| **Portabilidade do `PlotFast.html`** | **Codex** (CLI / Cloud) | Kiro (integração no app) | O Codex CLI extrai e testa blocos de código/dados no terminal com alta autonomia. |
| **Depuração de build, testes e CI** (`pnpm`, `cargo`, `cmake`) | **Codex CLI** | Kiro CLI (`kiro-cli`) | Loops iterativos de terminal (`/exec`) poupam créditos mensais do Kiro. |
| **Revisão independente e auditoria científica** | **Codex** (`/review` / GitHub PR) | Usuário (domínio físico/químico) | Usar modelo distinto (GPT-Codex revisando código gerado via Claude/Kiro) expõe erros sutis de cálculo e violações de invariantes. |

---

## 2. Modo de Contingência: Troca Dinâmica de Funções (Fim de Créditos / Cotas)

**Princípio central:** Nenhum conhecimento exclusivo fica preso dentro de um chat do Kiro ou do Codex. Tudo que importa reside em arquivos padronizados do repositório (`AGENTS.md`, `.kiro/specs/`, `docs/memory/`, `docs/devlog/`, `docs/adr/`). Por isso, **qualquer um dos dois agentes pode assumir integralmente o papel do outro** a qualquer momento.

### Cenário A — Acabaram os créditos do Kiro (1.000 créditos/mês atingidos) → Codex assume tudo
1. O usuário passa a operar exclusivamente no **Codex** (CLI, extensão de IDE ou ChatGPT/Codex Cloud).
2. **Como o Codex assume o planejamento/specs do Kiro:**
   - O Codex lê `AGENTS.md` automaticamente e acessa `.kiro/specs/<feature>/` (`requirements.md`, `design.md`, `tasks.md`) e `.kiro/steering/*.md` como arquivos Markdown normais.
   - Use `/plan` no Codex CLI para continuar quebrando ou revisando tarefas no mesmo formato de `tasks.md`.
   - Ao concluir cada item, o Codex marca `[x]` em `tasks.md` e atualiza `docs/devlog/AAAA-MM-DD.md` normalmente.
3. **Quando os créditos do Kiro renovarem no mês seguinte:** basta abrir o Kiro e pedir para ler a última entrada de `docs/devlog/` e o `tasks.md` da spec ativa.

### Cenário B — Acabou a cota do ChatGPT Plus / Codex (janela de 5h ou teto semanal) → Kiro assume tudo
1. O usuário passa a operar exclusivamente no **Kiro** (IDE ou `kiro-cli`).
2. **Como o Kiro assume as funções do Codex:**
   - **Execução de terminal e depuração:** O Kiro IDE e o `kiro-cli` executam comandos de build/teste (`pnpm`, `cargo`, `cmake`, `ctest`) diretamente para depurar falhas.
   - **Portabilidade do HTML legado:** O Kiro consulta `docs/memory/legacy-html-notes.md` e extrai os blocos necessários de `plotfast-html/PlotFast.html`.
   - **Revisão independente simulada:** Peça ao Kiro uma nova sessão limpa dedicada exclusivamente à revisão do diff atual contra `AGENTS.md` e os critérios da Seção 19 (se possível alternando o modelo no seletor do Kiro, ex.: Claude Opus para revisar código escrito com Sonnet, mantendo a economia de créditos).
3. **Quando a janela de 5h ou semanal do Codex liberar:** o Codex retoma a revisão de PRs e tarefas de CLI lendo `docs/devlog/` e o `git diff`.

---

## 3. Regras Práticas de Handoff e Economia de Cota
1. **Um agente por vez na mesma pasta/ramo:** Nunca edite os mesmos arquivos simultaneamente com Kiro e Codex. Trabalhe em ramos curtos por tarefa.
2. **Prompts de passagem prontos (copiar e colar):**
   - **Passando do Kiro → Codex:**
     > *"Leia `AGENTS.md`, `docs/memory/INDEX.md`, a última entrada de `docs/devlog/` e `.kiro/specs/<feature>/tasks.md`. Continue a partir da próxima tarefa pendente [ou faça `/review` das alterações atuais]."*
   - **Passando do Codex → Kiro:**
     > *"Leia `docs/memory/INDEX.md` e a última entrada de `docs/devlog/`. Revise o que foi alterado no último commit/ramo e retome o fluxo em `.kiro/specs/<feature>/tasks.md`."*
3. **Nunca leia arquivos ignorados:** As pastas `planejamento/plano_escrito/formatos_alternativos/`, `vendor/` e `conjunto/` já estão bloqueadas por `.kiroignore` e `.ignore`.
