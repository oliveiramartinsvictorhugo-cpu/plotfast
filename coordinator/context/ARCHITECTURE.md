# Arquitetura do Software — PlotFast Desktop

## 1. Visão em Camadas
O aplicativo segue arquitetura desacoplada com separação estrita de responsabilidades:

1. **Interface Webview (`apps/desktop/src/` + `packages/ui/` + `packages/figures/` + `packages/fit/`):**
   - **TypeScript + React 19 + Vite**
   - Gerenciamento de painéis com **`dockview-react`** (Início, Tabela, Gráfico, Análise/Ajuste, Inspetor) e Explorador lateral recolhível + *rail* de ícones.
   - Planilha em canvas com **`@glideapps/glide-data-grid`** + tabela HTML paginada paralela para acessibilidade.
   - Fórmulas vetoriais (`formula-v1`) e decimação de gráficos (`min/max` por coluna de pixels + `LTTB`) executadas em **Web Workers** para não travar a *main thread*.
2. **Ponte Desacoplada (`PlotFastHost` em `packages/core/`):**
   - Interface única implementada por **`TauriHost`** (produção via `invoke` e `Channel<InvokeResponseBody>::Raw` para `ArrayBuffer` binário sem JSON) e **`BrowserHost`** (testes de contrato em memória).
   - Permite trocar o *runtime* desktop (Tauri 2 → Electron, caso necessário em outro SO) mudando apenas a ponte (`ADR-0001`).
3. **Núcleo Nativo Rust (`apps/desktop/src-tauri/` — crate `plotfast-core`):**
   - Baseado em **Tauri 2** (`2.13.x`).
   - Persistência de projetos `.plotfast` via **`rusqlite` 0.44** (amalgamação C oficial do SQLite, `bundled + blob + wal`), com `ProjectRegistry` mantendo conexão quente por projeto, `application_id = 0x504C4654`, chunks de **256 KiB** (`dataset_chunk`) sem compressão inicial e pilha durável de *undo/redo* (`history` + `history_cursor` + `checkpoint_mark`) (`ADR-0005`).
   - Exportação raster PNG determinística via **`resvg` 0.45.1** (feature `text`, com 8 faces da fonte `Arimo` — latino + grego — embutidas em `fontdb`).
   - Compactação automática do WAL (`checkpoint_truncate`) no fechamento de projetos e da janela (`CloseRequested`).
4. **Motor Numérico Nativo C++ (`native/` — `plotfast_native` + `plotfast_sidecar`):**
   - Compilado com **CMake**, **Ceres Solver 2.1.0** e **Eigen 3.4.0** (sem `-ffast-math`; `/fp:precise` no MSVC).
   - Executado como *sidecar* isolado via framing binário little-endian (`PFF2`/`PFR2` para ajuste e `PFS1` no spike), garantindo cancelamento imediato por encerramento do processo (`child.kill()`).

## 2. Estrutura do Monorepo e Pastas Principais

```text
plotfast_desktop/
├── apps/desktop/                 # App Tauri 2 (src/ React+Vite, src-tauri/ Rust)
├── packages/
│   ├── core/                     # Modelo .plotfast, PlotFastHost, TauriHost, BrowserHost, estatística, fórmulas
│   ├── figures/                  # FigureSpec v1, SceneModel, escala por trechos, Canvas/SVG, Arimo, Worker
│   ├── fit/                      # FitRequest/FitResult, políticas de peso, descritores de modelos
│   ├── ui/                       # Tokens de tema claro/escuro, Okabe–Ito, fonte Inter, guias de famílias
│   └── sdk/                      # Base para SDK de módulos futuros
├── native/                       # Motor C++ (Ceres 2.1.0 / Eigen 3.4.0), CMakeLists.txt, testes CTest
├── golden/fit/                   # Casos dourados sintéticos e verificador (check.mjs)
├── claims/                       # Registro futuro de afirmações científicas (estrutura criada no Q0)
├── spikes/                       # Experimentos isolados da Fase 0 (F0-1, F0-3, F0-4, F0-5) — fora do workspace
├── coordinator/                  # Estrutura permanente do Agente Coordenador
├── docs/                         # INDEX.md, WORKFLOW_AI.md, adr/, spikes/, devlog/, memory/
├── planejamento/                 # Planos escritos (.md) e mockups visuais (.png e .dc.html)
└── plotfast-html/                # Protótipo HTML congelado (ignorado no Git principal)
```

## 3. Fluxos Críticos Implementados
- **Importação de dados:** `TextImportWizard` (diálogo nativo Tauri `read_import_file`, *drop* HTML5 na janela, colagem manual ou tabela vazia) → transporte em chunks binários para SQLite (`begin_text_import` / `write_import_chunk`) → atualização imediata da árvore, Tabela e Gráfico.
- **Figura e Edição:** `FigureController` mantém `FigureSpec` no projeto via `SetFigureSpec` (único comando reversível por edição) → `buildScene` gera geometria única para tela (`Canvas 2D` + `SVG`) e exportação (`SVG` + `resvg` PNG).
- **Ajuste numérico:** `FitExecutor` coleta chunks e máscara → `prepareFitRequest` → `PFF2` binário para `plotfast_sidecar --fit-v2` → `PFR2` binário → aplicação opcional de curva ajustada + resíduos + registro em `SetFigureSpec` único.
