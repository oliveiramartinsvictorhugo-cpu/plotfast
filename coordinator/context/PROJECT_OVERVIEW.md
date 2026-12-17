# Visão Geral do Projeto — PlotFast Desktop

## 1. O que é o PlotFast Desktop
O **PlotFast Desktop** é um aplicativo científico *local-first* para importação de dados brutos de equipamentos, processamento não destrutivo, ajuste numérico rigoroso e exportação de figuras prontas para publicação em artigos científicos.

## 2. Objetivos e Público
- **Público-alvo:** Alunos de iniciação científica, mestrado, doutorandos, pós-docs, orientadores e operadores de equipamentos laboratoriais.
- **Princípio central:** Unir a facilidade de uso imediata (primeiro gráfico em segundos, sem exigir programação) ao rigor científico e reprodutibilidade exigidos em publicação (proveniência completa até o arquivo bruto original).
- **Local-first:** Funciona offline por padrão; nada sai do computador sem ação explícita do usuário (sem telemetria por padrão; ponte com Google Drive futura será opcional).

## 3. Escopo Funcional (Planejado vs. Atual)
- **Núcleo + Plot genérico (Fase 1 — em finalização):**
  - Projeto em arquivo único `.plotfast` (SQLite WAL), importação de texto/CSV/TSV (arrastar/soltar, seletor nativo, colagem ou digitação direta em tabela vazia), planilha em canvas (`Glide Data Grid`) com fórmulas vetoriais e estatística descritiva, motor gráfico próprio (15 variantes, quebra de eixo, *hotbar* personalizável, objetos arrastáveis, eixos e curvas configuráveis, exportação SVG/PNG), ajuste numérico via Ceres/Eigen (`linear`, `gaussiano`, `exponencial`) e histórico reversível (`undo/redo`).
- **Módulos científicos futuros (Fases 2 a 7 — planejados):**
  - **Fase 2:** IV (Infravermelho), TG-DTA e DRX de pó (primeira versão pública prevista no plano).
  - **Fase 3:** Magnetismo DC e AC + integração opcional Google Drive.
  - **Fase 4:** RMN.
  - **Fase 5:** EPR + ajuste simultâneo com Magnetismo.
  - **Fase 6:** Luminescência.
  - **Fase 7:** Extras (UV-Vis, eletroquímica, sorção, calor específico, Raman, etc.).

## 4. Invariantes Científicas do Produto (Invioláveis)
1. **Massa e massa molar:** Sempre informadas explicitamente pelo usuário; nunca deduzidas de nome de arquivo ou cabeçalho.
2. **Filtros de qualidade:** Nunca agem ou removem dados sozinhos; apenas emitem avisos ao usuário.
3. **Erro ausente:** Sempre tratado como `"desconhecido"`, nunca como zero.
4. **Oráculos externos (`ccfit2`, `PHI`, `MAGPACK`, `EasySpin`, `Veusz`, `Profex`, `xylib`):** Apenas referências de estudo e oráculos de validação; **nenhum código deles é copiado**.
5. **Privacidade:** Nenhum arquivo bruto de fabricante, dado privado de laboratório, nome pessoal ou segredo entra no repositório aberto (dados privados pertencem ao repositório privado `plotfast-test-data`).
6. **Reversibilidade:** Todo comando que altera dados ou figura possui inverso (desfazer/refazer).
7. **Afirmações científicas (`claims/`):** Toda afirmação numérica/científica exibida ao usuário precisa de oráculo e evidência; sem isso, aparece como `"não verificado"`.

## 5. Relação com o Protótipo Legado
O protótipo web monolítico em [`plotfast-html/PlotFast.html`](../plotfast-html/PlotFast.html) (16.814 linhas, com IV, TG-DTA, DRX, Magnetismo DC/AC em Plotly 4.1.2 + Ceres/Eigen WASM) está **congelado** e mantido no workspace apenas como referência de leitura (ignorado pelo Git principal via `.gitignore`).
