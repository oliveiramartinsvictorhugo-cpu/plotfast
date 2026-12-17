# Agente Coordenador — PlotFast Desktop

Esta pasta (`coordinator/`) contém o sistema persistente de **coordenação, memória, contexto técnico, preparação de ambiente, planejamento e passagem de turno (*handoff*)** do **PlotFast Desktop**.

Ele foi projetado para que qualquer sessão de IA (ou desenvolvedor humano), inclusive em **outro computador**, consiga:
1. Assumir imediatamente o papel de **Agente Coordenador** do projeto;
2. Recuperar todo o histórico de decisões, preferências do usuário, arquitetura e lições aprendidas;
3. Validar e reproduzir o ambiente de desenvolvimento do zero;
4. Planejar, delegar (para **Kiro.dev**, **OpenAI Codex** ou execução direta), revisar entregas e manter a documentação viva.

## Ponto de entrada obrigatório
- Leia primeiro: [`AGENT_INSTRUCTIONS.md`](./AGENT_INSTRUCTIONS.md)
- Retomada rápida de sessão: [`handoff/LATEST_SESSION.md`](./handoff/LATEST_SESSION.md)

## Mapa da estrutura

| Pasta / Arquivo | Finalidade |
| --- | --- |
| [`AGENT_INSTRUCTIONS.md`](./AGENT_INSTRUCTIONS.md) | Identidade, responsabilidades, limites, fluxo de planejamento/validação e protocolo obrigatório de atualização |
| [`context/PROJECT_OVERVIEW.md`](./context/PROJECT_OVERVIEW.md) | Visão geral, objetivos científicos, escopo funcional e histórico resumido |
| [`context/ARCHITECTURE.md`](./context/ARCHITECTURE.md) | Arquitetura do software, monorepo, camadas (Tauri/Rust, React/TS, C++ sidecar) e fluxos |
| [`context/TECHNICAL_CONTEXT.md`](./context/TECHNICAL_CONTEXT.md) | Tecnologias, versões, bibliotecas, repositórios GitHub relacionados e referências |
| [`context/CURRENT_STATE.md`](./context/CURRENT_STATE.md) | Estado real do código vs. planejado, últimas entregas, problemas abertos e pendências |
| [`memory/USER_PREFERENCES.md`](./memory/USER_PREFERENCES.md) | Preferências explícitas do usuário (comunicação, UI, workflow, qualidade, histórico de mudanças) |
| [`memory/DECISIONS.md`](./memory/DECISIONS.md) | Registro consolidado de decisões técnicas e de produto (linkando `docs/adr/`) |
| [`memory/LESSONS_LEARNED.md`](./memory/LESSONS_LEARNED.md) | Problemas reais encontrados, causa raiz, soluções aplicadas e armadilhas evitáveis |
| [`environment/REQUIREMENTS.md`](./environment/REQUIREMENTS.md) | Inventário completo de ferramentas, compiladores, runtimes e dependências |
| [`environment/INSTALLATION.md`](./environment/INSTALLATION.md) | Guia passo a passo para preparar uma máquina nova do zero (Windows e notas macOS/Linux) |
| [`environment/VALIDATION.md`](./environment/VALIDATION.md) | Comandos objetivos para testar o ambiente, compilar e rodar todas as suítes |
| [`environment/ENVIRONMENT_CHECKLIST.md`](./environment/ENVIRONMENT_CHECKLIST.md) | Checklist executável de primeira verificação em nova máquina/sessão |
| [`planning/ROADMAP.md`](./planning/ROADMAP.md) | Fases do projeto (F0 a F7), marcos (Q0–Q4) e situação real de cada fase |
| [`planning/TASKS.md`](./planning/TASKS.md) | Quadro vivo de acompanhamento: concluído, em andamento, pendente e bloqueado |
| [`planning/CHANGELOG.md`](./planning/CHANGELOG.md) | Linha do tempo das evoluções principais do projeto até o momento |
| [`quality/TESTING_STRATEGY.md`](./quality/TESTING_STRATEGY.md) | Pirâmide de testes, oráculos, casos dourados, `cargo deny` e critérios de verificação |
| [`quality/ACCEPTANCE_CRITERIA.md`](./quality/ACCEPTANCE_CRITERIA.md) | Critérios objetivos para considerar entregas e etapas concluídas |
| [`handoff/LATEST_SESSION.md`](./handoff/LATEST_SESSION.md) | Passagem de contexto operacional da última sessão para retomada imediata |

## Relação com o restante do repositório
- [`AGENTS.md`](../AGENTS.md): contrato raiz lido automaticamente por Codex/Kiro; aponta para esta pasta.
- [`docs/INDEX.md`](../docs/INDEX.md): índice de navegação cirúrgica dos planos extensos em `planejamento/plano_escrito/` e mockups em `planejamento/mockup_visual/`.
- [`docs/adr/`](../docs/adr/), [`docs/spikes/`](../docs/spikes/), [`docs/devlog/`](../docs/devlog/) e [`THIRD_PARTY.md`](../THIRD_PARTY.md): registros formais já existentes que o `coordinator/` referencia sem duplicar.
