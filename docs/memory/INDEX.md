# Índice de Memória do Projeto — PlotFast Desktop

Este diretório guarda o conhecimento prático acumulado entre sessões do **Kiro** e do **Codex**, evitando que descobertas técnicas, limitações e mapeamentos do código legado precisem ser redescobertos do zero.

## Arquivos de Memória Ativa
| Arquivo | O que contém | Quando consultar |
| --- | --- | --- |
| [known-issues.md](./known-issues.md) | Problemas conhecidos, limitações técnicas em aberto e riscos ativos | Ao iniciar depurações, Fase 0 ou novas features |
| [legacy-html-notes.md](./legacy-html-notes.md) | Mapa real de `plotfast-html/PlotFast.html` (blocos reutilizáveis vs. protótipos não certificados) | Antes de portar qualquer leitor, UI ou cálculo do protótipo HTML |
| [decisions-status.md](./decisions-status.md) | Estado consolidado das 114 decisões (Seção 24) + 7 decisões (Seção 26) e ações externas pendentes | Antes de abrir ADRs, configurar o repositório ou tomar decisões de escopo |

## Documentos Complementares (outros ciclos de vida)
- **Decisões arquiteturais permanentes:** [../adr/README.md](../adr/README.md)
- **Relatórios de viabilidade (Fase 0):** [../spikes/README.md](../spikes/README.md)
- **Diário cronológico das sessões:** [../devlog/](../devlog/)

## Regras de Manutenção
1. **Não duplique o Git nem o plano principal:** registre apenas descobertas novas, limitações reais e referências exatas de localização.
2. **Mantenha enxuto:** quando um item de `known-issues.md` for resolvido definitivamente, remova-o (a solução definitiva vive no código, no ADR ou no devlog).
3. **Atualize este índice** se criar um novo arquivo temático em `docs/memory/`.
