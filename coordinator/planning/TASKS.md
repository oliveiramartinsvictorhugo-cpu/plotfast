# Acompanhamento de Tarefas — PlotFast Desktop

> **Regra:** Não marque uma etapa como `[x]` apenas porque o código foi escrito. Exija verificação objetiva (testes/build/GUI).

## 1. Em Andamento — Ramo `feat/f1-ui-plot` (Fase 1: UI e Plot Genérico)
- [x] **F1-4 (Tarefas 1–8):** Casca Dockview, temas claro/escuro, Okabe–Ito, importação de dados, planilha Glide Data Grid, fórmulas `formula-v1`, estatísticas descritivas, 15 famílias de gráfico, painel de ajuste Ceres/Eigen (`PFF2`/`PFR2`).
- [x] **Correções práticas de fluxo (16/12/2026):** Correção de comandos `snake_case` no `TauriHost`, drop HTML5 na WebView2, criação/abertura nativa de `.plotfast`.
- [x] **Alinhamento inicial aos mockups (16/12/2026):** Início com dropzone, ícones Lucide, scroll em todas as abas, *hotbar* limpa, objetos arrastáveis com o mouse.
- [x] **Etapa A (commit `0fd5b57`):** Proteção contra tela branca em "Barra de erros" (`ErrorBoundary`), compactação WAL ao fechar janela (`CloseRequested`), diálogo de salvar PNG/SVG no disco, ferramentas estilo Origin na Tabela.
- [~] **Etapa B (commit pendente em `feat/f1-ui-plot`):** Código e testes automatizados concluídos (`pnpm test` 155, `cargo test` 36) para prévia/descrição de famílias, quebra de eixo por arraste, controles iniciais de eixos/séries e modal "Personalizar barra".
- [ ] **Etapa C (Nova frente — UX estilo Plotares / Origin / SciDAVIS / Canva):**
  - **C1 (Ferramentas interativas + Zoom + Objetos estilo Canva):** Ferramentas selecionam modo de desenho por arraste no gráfico (retângulo, linha, seta, texto) com tamanho/direção definidos pelo mouse; ferramenta de Zoom dedicada; manipulação avançada de objetos (redimensionar, girar, bloquear, preenchimento, borda, fonte, cor).
  - **C2 (Galeria/Preview de Famílias com gráficos simulados reais):** Ao passar o mouse na lista ou abrir janela de famílias (estilo Plotares/barra de tarefas do Windows), exibir descrição + gráfico simulado real.
  - **C3 (Janelas dedicadas para Quebras de Eixo e Eixos individuais estilo SciDAVIS):** Gerenciador de quebras de eixo em janela dedicada; janela de eixos individuais (superior/inferior/esquerdo/direito independentes, fonte/tamanho/cor/rotação do título, ticks) abrindo também com duplo clique no eixo; multiplicação de série por constante no Inspetor.

## 2. Próximas Ações Imediatas
1. **Validar na janela real (`pnpm --filter @plotfast/desktop tauri dev`):**
   - Testar abertura de `C:\Users\CynthiaLopes\Downloads\teste.plotfast` (confirmar que não dá mais tela branca).
   - Testar quebra de eixo por arrasto (Y e X), guia visual, personalização de eixos/curvas, modal da *hotbar* e salvar PNG/SVG no disco.
2. **Commitar a Etapa B e fechar o ramo `feat/f1-ui-plot` na `main`** (e resolver pendências da Tarefa 9 de `F1-4` ou registrar formalmente o que fica para refinamento).
3. **Decidir com o usuário a próxima frente pós-`F1-4`:**
   - Opção 1: Otimizar desempenho do `packages/figures` (baixar p95 de `50,43 ms` para `≤ 16 ms`) + PDF nativo com fonte embutida antes de fechar o `Q1`.
   - Opção 2: Iniciar a **Fase 2 (`IV`, `TG-DTA`, `DRX`)** e deixar otimizações/multi-OS para o fechamento da primeira versão pública.

## 3. Concluído e Mesclado na `main`
- [x] Infraestrutura IA (`AGENTS.md`, `.kiro/steering/`, `docs/INDEX.md`, `docs/WORKFLOW_AI.md`, `docs/memory/`).
- [x] Pacote de Arranque `Q0` (`chore/q0-bootstrap` → `main`).
- [x] Spikes Windows: `F0-1` (gráfico), `F0-3` (sidecar C++), `F0-4` (SQLite 200 MB), `F0-5` (módulos/atualizador) → `main`.
- [x] `F1-1`: Monorepo, `PlotFastHost`, `TauriHost`, `BrowserHost`, SQLite WAL v3 → `main`.
- [x] `F1-3`: `packages/fit`, `pf_fit` (Ceres/Eigen) e `golden/fit/` → `main`.

## 4. Bloqueado / Pendente Externo ou Multiplataforma
- [ ] Testes reais em **macOS (`WKWebView`)** e **Linux (`WebKitGTK`, Spike `F0-2`)** — depende de ambiente/CI nos respectivos SOs.
- [ ] Ensaio no repositório descartável do GitHub (`release-please`, imutabilidade, Zenodo) — pendente de execução no GitHub.
- [ ] Inspeção manual de acessibilidade com **NVDA/Narrator**.
- [ ] Decisões/ações externas do usuário: titularidade institucional (`24.1`), consulta jurídica (`23.1`), envio de pedidos a fabricantes (Apêndice A), assinatura Apple/Windows e preenchimento final de `CITATION.cff` / `CODEOWNERS`.
