---
inclusion: fileMatch
fileMatchPattern:
  - "native/**/*"
  - "apps/desktop/src-tauri/**/*"
---

# Regras para Código Nativo (C++ / Ceres / Eigen) e Núcleo Rust (Tauri)

- **C++ (`native/`):** Use as versões fixadas no plano (**Ceres Solver 2.1.0** e **Eigen 3.4.0**), garantindo compatibilidade entre compilação nativa (*sidecar*) e WebAssembly, conforme a Seção 4 e a Seção 9 do plano.
- **Rust (`apps/desktop/src-tauri/`):** Mantenha o núcleo fino (SQLite `.plotfast`, registro de módulos, OAuth, chaveiro do sistema e atualizador) atrás da ponte `PlotFastHost`.
- **Segurança e licenças:** Nenhuma nova crate Rust ou dependência C++ entra sem checagem de licença (`cargo deny check` e registro em `THIRD_PARTY.md`).
- **Impacto numérico:** Qualquer alteração que mude resultados numéricos para a mesma entrada exige atualização de testes/casos dourados e rodapé `Numerical-Impact: changed` no commit.
