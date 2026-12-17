# Passagem de Contexto — Última Sessão (`LATEST_SESSION`)

> **Data:** 17/12/2026 | **Ramo Git atual:** `feat/f1-ui-plot` | **Agente executor ativo:** OpenAI Codex (`GPT-6-Luna-medium`) *(Kiro com ~20 créditos restantes no ciclo)*

---

## 1. Onde Paramos Exatamente
- A **Etapa B** de melhorias de UI e gráfico em `feat/f1-ui-plot` foi implementada pelo Codex e validada nos testes automatizados (`pnpm test` 155, `cargo test` 36), mas **ainda está no *working tree* (não commitada)** e **aguarda teste manual do usuário na janela Tauri real**.
- Em seguida, criamos esta estrutura permanente do **Agente Coordenador** em `coordinator/` para garantir portabilidade total entre máquinas e sessões.

### Arquivos modificados no *working tree* (pendentes de commit em `feat/f1-ui-plot`)
- Código Etapa B: `apps/desktop/src/App.tsx`, `apps/desktop/src/FigureEditor.tsx`, `apps/desktop/src/styles.css`, `packages/figures/src/controller.ts`, `packages/figures/src/controller.test.ts`, `packages/figures/src/figure-spec.ts`, `packages/figures/src/render.ts`, `packages/figures/src/render.test.ts`, `packages/figures/src/scene.ts`, `packages/ui/src/index.ts`, `packages/ui/src/plot-family-guide.ts`, `docs/devlog/2026-12-17.md`.
- Estrutura do Coordenador: `coordinator/**/*` e `AGENTS.md`.

## 2. Problemas / Pontos de Atenção Abertos
1. **Validação GUI pendente (Etapa B):** Usuário ainda vai abrir `pnpm --filter @plotfast/desktop tauri dev` para testar na prática:
   - Quebra de eixo interativa (arrasto Y/X + guia de 3 passos);
   - Modal "Personalizar barra do gráfico";
   - Controles de eixos e curvas/offsets X-Y no Inspetor;
   - Reabertura de `C:\Users\CynthiaLopes\Downloads\teste.plotfast` (que dava tela branca antes da Etapa A).
2. **Gates técnicos de médio prazo (já mapeados):**
   - Benchmark p95 de `packages/figures` (`50,43 ms` vs. alvo `16 ms`);
   - Exportação PDF nativo com fonte embutida;
   - Testes em macOS (`WKWebView`) e Linux (`WebKitGTK`).

## 3. Próxima Ação Recomendada (Imediata)
1. **Salvar no Git** a estrutura do Coordenador + Etapa B no ramo `feat/f1-ui-plot`.
2. **Opcional (muito recomendado para UI):** Instalar o **Playwright MCP** e uma **skill de frontend-design** no Codex antes de iniciar a **Etapa C**.
3. **Executar a Etapa C** em 3 sub-prompts focados no Codex (C1: ferramentas interativas + Zoom + objetos estilo Canva; C2: galeria/preview de famílias com gráficos simulados; C3: janelas dedicadas para quebras de eixo, eixos individuais estilo SciDAVIS com duplo clique e multiplicação de série por constante).
