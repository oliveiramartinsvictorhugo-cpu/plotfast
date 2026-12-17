# Estado Atual do Projeto — PlotFast Desktop

> Última atualização: **17/12/2026** | Ramo ativo: **`feat/f1-ui-plot`** (com alterações ainda não commitadas da Etapa B de UI/gráfico).

## 1. O que está Efetivamente Implementado e Testado
- **Fase 0 (Spikes no Windows):**
  - `F0-1` (Motor gráfico D3/Canvas/SVG/Arimo/resvg): concluído no Windows (`WebView2` ~60 FPS), mesclado na `main`.
  - `F0-3` (Sidecar C++ Ceres/Eigen): concluído no Windows (`CTest` 3/3, `ArrayBuffer`, `kill` < 100 ms), mesclado na `main`.
  - `F0-4` (SQLite `.plotfast` 200 MB WAL): concluído no Windows (`45/45` quedas forçadas ok, abertura ~225 ms), mesclado na `main`.
  - `F0-5` (Módulos assinados Ed25519 + quarentena + `latest.json` minisign): concluído no Windows (`import()` sem reiniciar em 6,1 ms), mesclado na `main`.
  - Pacote de arranque Q0 (`LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `CITATION.cff` rascunho, `deny.toml`, `.github/workflows/`, `CODEOWNERS`): mesclado na `main`.
- **Fase 1 (Núcleo + Plot Genérico):**
  - `F1-1` (Monorepo, `PlotFastHost`, `TauriHost`, `BrowserHost`, SQLite WAL v3, *undo/redo* durável): **Concluído e mesclado na `main`**.
  - `F1-2` (`packages/figures`: `FigureSpec v1`, `SceneModel`, quebra de eixo, Canvas/SVG + Worker, `Arimo`, exportação `resvg` PNG): **Concluído no ramo `feat/f1-figures-engine` / integrado no `feat/f1-ui-plot`**.
  - `F1-3` (`packages/fit` + `native/pf_fit` com Ceres/Eigen + `golden/fit/` com 3 casos dourados sintéticos): **Concluído e mesclado na `main`**.
  - `F1-4` + correções práticas (Interface em `apps/desktop` e `packages/ui`): **Funcional e em polimento final no ramo `feat/f1-ui-plot`**.
    - Já testado pelo usuário na janela Tauri real: criar novo `.plotfast`, abrir `.plotfast`, arrastar/soltar arquivo, seletor nativo e colagem manual.
    - Últimas implementações (Etapa A commitada em `0fd5b57` + Etapa B no *working tree* em 17/12/2026): prevenção de tela branca em famílias sem erro/Z, compactação WAL no fechamento, salvar PNG/SVG no disco, ferramentas estilo Origin na Tabela, arrasto de quebra de eixo com guia visual, personalização completa de eixos/séries no Inspetor e modal de personalização da *hotbar*.
- **Verificações executadas na última sessão (17/12/2026, por Codex):**
  - `pnpm run typecheck`: passou
  - `pnpm test`: passou (**155 testes** TypeScript)
  - `cargo test --workspace --locked`: passou (**36 testes** Rust)
  - `git diff --check`: passou

## 2. O que está em Aberto / Ainda NÃO Validado
1. **Validação manual na janela Tauri real (`pnpm --filter @plotfast/desktop tauri dev`) das alterações da Etapa B (17/12/2026):**
   - Gesto de arraste da quebra de eixo (Y e X) e pop-up guia;
   - Modal "Personalizar barra do gráfico";
   - Controles de eixos e curvas/offsets no Inspetor;
   - Exportação PNG/SVG salvando arquivo no disco;
   - Reabertura do arquivo `C:\Users\CynthiaLopes\Downloads\teste.plotfast` (que ficava em tela branca antes da Etapa A).
2. **Desempenho e testes multiplataforma pendentes (gates condicionais dos ADRs 0001–0006):**
   - Benchmark `F1-2` em Node 26 deu p95 `50,43 ms` (200k × 3 curvas) e `65,66 ms` (1M × 1 curva), acima da meta de `16 ms` — gate de desempenho aberto;
   - Exportação **PDF nativo** com fonte embutida ainda pendente (botão/fluxo PDF atual não é PDF nativo final);
   - Testes reais em **macOS (`WKWebView`)** e **Linux (`WebKitGTK`)** (incluindo **Spike `F0-2`**);
   - Ensaio do **Spike `F0-5`** no repositório descartável do GitHub (`release-please`, releases imutáveis, Pages);
   - Inspeção manual de acessibilidade (NVDA/leitor de tela) e medição da Tabela com 1M×10 células.
3. **Ações externas pendentes do usuário:**
   - Conversa institucional sobre titularidade (`24.1`) e consulta jurídica (`23.1`);
   - Preenchimento final de autores/ORCID em `CITATION.cff` e `<org>` em `CODEOWNERS` antes de tornar o repo público;
   - Pedidos de amostras reais a fabricantes (Apêndice A) e inscrição Apple / assinatura Windows.
4. **Pendência de build observada:**
   - O *sidecar* `plotfast_sidecar.exe` precisa estar compilado em `native/build/` para o ajuste C++ funcionar no `tauri dev` / bundle.
   - `cargo fmt` / `clippy` no Windows ocasionalmente emitem aviso de canonicalização de caminho (não bloqueante); `vite build` já avisou sobre chunk principal > 500 kB.
