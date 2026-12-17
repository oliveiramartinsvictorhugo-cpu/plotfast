# Estratégia de Qualidade e Testes — PlotFast Desktop

Baseada na Seção 19 do plano e nas regras em [`.kiro/steering/scientific-golden.md`](../../.kiro/steering/scientific-golden.md).

## 1. Camadas de Verificação Automatizada
1. **Estática e Licenças:**
   - TypeScript estrito: `pnpm run typecheck`
   - Rust: `cargo fmt --check`, `cargo clippy --workspace --locked --all-targets`
   - Auditoria de licenças e vulnerabilidades: `cargo deny --config deny.toml check` (toda dependência nova exige registro em `THIRD_PARTY.md`).
2. **Testes Unitários e de Contrato (`pnpm test` / `cargo test`):**
   - Contrato `PlotFastHost` executado contra `BrowserHost` e `TauriHost`.
   - Fórmulas (`formula-v1`), estatísticas descritivas (Hyndman–Fan tipo 7), `FigureSpec` / `SceneModel`, decimação e renderização Canvas/SVG.
   - Persistência SQLite WAL, *undo/redo* durável e recuperação após `abort()` em subprocessos.
3. **Nativo C++ (`ctest`) e Casos Dourados (`golden/`):**
   - Testes unitários e de integração do solver `pf_fit` em `native/build/`.
   - Verificação contra oráculos e tolerâncias pré-declaradas (`node golden/fit/check.mjs`).
   - Casos dourados novos nascem com `reviewedBy` vazio até revisão de domínio científico; valores esperados nunca são sobrescritos em lote.
4. **Regressão Visual:**
   - Baseline PNG determinístico via `resvg` + `Arimo` (`maxDiffPixels = 0` no baseline atual de `F1-2`).
5. **Verificação em Janela Real (GUI):**
   - Toda mudança de interação (drag-and-drop, diálogos nativos, arrasto de quebra de eixo/objetos, scroll, modais) exige conferência prática no `pnpm --filter @plotfast/desktop tauri dev`.

## 2. Regra de Rigor Epistêmico
- Nunca declarar algo como funcional ou validado sem ter rodado o teste correspondente após a última edição.
- Diferenciar explicitamente testes em **Node/Vitest** ou **Windows/WebView2** de cobertura em **macOS/WKWebView** e **Linux/WebKitGTK**.
