---
inclusion: always
---

# Kiro Steering — Fluxo Spec-Driven e Economia de Créditos

Este arquivo complementa o `AGENTS.md` da raiz com práticas específicas para o **Kiro.dev** no projeto **PlotFast Desktop**.

## 1. Disciplina de Spec-Driven Development
- Para qualquer *spike* da Fase 0 ou nova funcionalidade/módulo, estruture primeiro em `.kiro/specs/<nome-da-feature>/` (`requirements.md`, `design.md`, `tasks.md`) antes de escrever código de produção.
- Garanta que todo `design.md` respeite a hierarquia: `docs/adr/` > `Plano (parte 3) — seção 26.md` > restante de `planejamento/plano_escrito/`.
- Sempre que concluir ou pausar uma tarefa em `tasks.md`, marque o status no próprio arquivo e sincronize `docs/devlog/AAAA-MM-DD.md` para que o **OpenAI Codex** possa retomar ou revisar sem perder contexto.

## 2. Economia de Créditos (Student Plan: 1.000 créditos/mês)
- **Seleção de modelo:** Use modelos mais econômicos (`Auto` ou `Claude Sonnet`) para leitura de arquivos, edições rotineiras, geração de boilerplate e execução de tarefas já especificadas. Reserve `Claude Opus` apenas para decisões arquiteturais complexas, criação de `design.md` críticos ou depuração intrincada.
- **Leitura cirúrgica:** Nunca peça para carregar `PlotFast Desktop — plano de criação.md`, `Plano (parte 2) — seções 21 a 25.md` ou `plotfast-html/PlotFast.html` inteiros. Consulte `docs/INDEX.md` ou `docs/memory/legacy-html-notes.md` e leia apenas as faixas de linhas necessárias.

## 3. Troca de Papéis e Contingência com o Codex
- Se o usuário indicar que os créditos do **Codex** acabaram (ou a janela semanal/5h fechou), assuma sem restrições as tarefas normalmente delegadas ao Codex: execução de testes no terminal, extração/portabilidade do HTML legado, depuração de build (`cargo`/`cmake`/`pnpm`) e revisão crítica de código e cálculos.
- Se os créditos do **Kiro** estiverem próximos do fim, priorize deixar `tasks.md`, `docs/devlog/` e `docs/memory/` atualizados e limpos para que o **Codex** assuma a implementação imediatamente a partir do repositório.
