# Índice Geral de Documentação — PlotFast Desktop

> **Instrução para agentes (Kiro e Codex):** Consulte este mapa antes de abrir arquivos extensos em `planejamento/`. Leia apenas a seção ou faixa de linhas necessária para sua tarefa atual.

## 1. Documentos Operacionais e Memória (leitura rápida)
| Arquivo | Conteúdo | Quando consultar |
| --- | --- | --- |
| [AGENTS.md](../AGENTS.md) | Regras globais, invariantes do produto, troca de funções Kiro ↔ Codex e convenções | Sempre (carregado automaticamente) |
| [docs/WORKFLOW_AI.md](./WORKFLOW_AI.md) | Divisão de tarefas, protocolo de *handoff* e modo de contingência por falta de créditos | Ao alternar entre Kiro e Codex ou organizar novas tarefas |
| [docs/memory/INDEX.md](./memory/INDEX.md) | Índice da memória persistente (`known-issues.md`, `legacy-html-notes.md`, `decisions-status.md`) | No início de sessões de desenvolvimento ou depuração |
| [docs/devlog/](./devlog/) | Diário cronológico (`AAAA-MM-DD.md`) com o que foi feito, decidido e próximo passo | No início e no fim de cada sessão de trabalho |
| [docs/adr/](./adr/) | Registros de Decisão Arquitetural permanentes (criados a partir do marco Q0) | Ao tomar ou revisar decisões estruturais |
| [docs/spikes/](./spikes/) | Relatórios dos testes de viabilidade F0-1 a F0-6 (Fase 0) | Durante a Fase 0 e ao validar escolhas de pilha/motor |

## 2. Mapa do Plano de Criação (Fontes Autoritativas)
Os documentos originais de planejamento somam ~8.145 linhas em Markdown. Use as faixas abaixo para leitura cirúrgica:

### Parte 1 — [PlotFast Desktop — plano de criação.md](../planejamento/plano_escrito/PlotFast%20Desktop%20%E2%80%94%20plano%20de%20cria%C3%A7%C3%A3o.md) (6.548 linhas)
| Seções | Linhas aproximadas | Assunto |
| --- | --- | --- |
| Seções 1 a 3 | `L1–L230` | Resumo executivo, visão, público, princípios e referências estudadas |
| Seção 4 | `L231–L306` | Arquitetura, Tauri 2 vs. Electron, camadas, processos e Spikes da Fase 0 |
| Seção 5 | `L307–L395` | Modelo de dados `.plotfast` (SQLite), processamento não destrutivo e proveniência |
| Seção 6 | `L396–L479` | Sistema de módulos `.plotfast-module`, registro, assinatura e SDK |
| Seção 7 | `L480–L585` | Importação de dados brutos, perfis de instrumento e catálogo de equipamentos |
| Seção 8 | `L586–L690` | `FigureSpec` (JSON), exportação para artigo e estilo *(ver **Seção 26** para o motor gráfico atual)* |
| Seção 9 | `L691–L899` | Motor de ajuste e numérica (Ceres 2.1.0 / Eigen 3.4.0, modelos, incerteza) |
| Seção 10 | `L900–L1061` | Design, paleta Okabe–Ito, anatomia da janela, acessibilidade e referência do mockup |
| Seção 11 | `L1062–L1419` | Núcleo, `Glide Data Grid`, fórmulas, estatística e módulo Plot genérico (Fase 1) |
| Seção 12 | `L1420–L1799` | Módulos IV, TG-DTA e DRX (Fase 2) |
| Seção 13 | `L1800–L2499` | Módulo Magnetismo DC e AC (Fase 3) |
| Seção 14 | `L2500–L3091` | Módulo RMN (Fase 4) |
| Seção 15 | `L3092–L3629` | Módulo EPR (Fase 5) |
| Seção 16 | `L3630–L4293` | Módulo Luminescência (Fase 6) |
| Seção 17 | `L4294–L4766` | Extras transversais e módulos opcionais (Fase 7) |
| Seção 18 | `L4767–L5244` | Integração opcional com Google Drive (`drive.file`) |
| Seção 19 | `L5245–L5879` | Qualidade, oráculos, casos dourados, tolerâncias, regressão visual e CI |
| Seção 20 | `L5880–L6548` | GitHub, monorepo, Conventional Commits, SemVer, ADRs, devlog e regras de agente |

### Parte 2 — [Plano (parte 2) — seções 21 a 25.md](../planejamento/plano_escrito/parte2/Plano%20(parte%202)%20%E2%80%94%20se%C3%A7%C3%B5es%2021%20a%2025.md) (3.589 linhas)
| Seções / Apêndices | Linhas aproximadas | Assunto |
| --- | --- | --- |
| Seção 21 | `L5–L350` | Distribuição, instaladores, assinatura de código, atualizador e privacidade |
| Seção 22 | `L351–L647` | Roadmap completo (Fases F0 a F7, marcos Q0–Q4 e caminho crítico) |
| Seção 23 | `L648–L829` | Registro de riscos, mitigação e perguntas jurídicas |
| Seção 24 | `L830–L1101` | As 114 decisões do usuário + registro de confirmações (08/12/2026 e 14/12/2026) |
| Apêndice A | `L1124–L1220` | Modelos de pedidos de amostras para fabricantes |
| Apêndice B e C | `L1221–L1801` | Manifestos de exemplo e rascunhos de arquivos do repositório |
| Apêndice D a K | `L1802–L3589` | Textos legais/TI, fórmulas, constantes físicas, glossário, licenças, fontes e pendências |

### Parte 3 — [Plano (parte 3) — seção 26.md](../planejamento/plano_escrito/parte3/Plano%20(parte%203)%20%E2%80%94%20se%C3%A7%C3%A3o%2026.md) (354 linhas)
- **Autoridade máxima sobre gráficos:** Define a troca do Plotly.js por **motor gráfico próprio (SVG + Canvas 2D sobre módulos do D3)**, a barra de ferramentas personalizável (*hotbar*), objetos de anotação, quebra de eixo e revisão do Spike 1 + decisões `26.1` a `26.7` (padrões recomendados aceitos em **14/12/2026**).

## 3. Protótipo Legado e Mockups Visuais
- **Protótipo HTML congelado:** `plotfast-html/PlotFast.html` (16.814 linhas). Consulte [docs/memory/legacy-html-notes.md](./memory/legacy-html-notes.md) antes de buscar código dentro dele.
- **Mockups visuais (atualizados em 15/12/2026):** PNGs de referência rápida e protótipos `.dc.html` em `planejamento/mockup_visual/telas_individuais/`:
  - Telas gerais e módulos: `Início`, `Primeiro uso escolha dos módulos`, `Magnetismo DC · claro/escuro`, `RMN · claro/escuro`, `Sistema visual`.
  - **Novas telas do motor gráfico (Seção 26):** `DRX · figura com quebra de eixo`, `Como criar a quebra de eixo` e `Personalizar barra do gráfico` (referência visual obrigatória para a **Fase 1** — não expandir o escopo do Spike 1 por causa delas).
- **Formatos arquivados (não indexar):** Cópias `.html`, `.txt` e o snapshot redundante `novo_planejamento_2026-12-15/` ficam em `planejamento/plano_escrito/formatos_alternativos/` e são ignoradas por `.kiroignore` e `.ignore`.
