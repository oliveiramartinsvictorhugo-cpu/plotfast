# Validação Objetiva do Ambiente — PlotFast Desktop

Execute os comandos abaixo a partir da raiz do repositório para confirmar que a máquina está apta a desenvolver, compilar e testar todas as camadas do projeto.

## 1. Validação TypeScript / Frontend
```powershell
pnpm run typecheck
pnpm test
```
- **Esperado:** `typecheck` termina com `exit 0` em todos os pacotes/apps; `pnpm test` passa todos os testes (última marca verificada em 17/12/2026: **155 testes**).

## 2. Validação Rust / Tauri / Licenças
```powershell
cargo fmt --check
cargo clippy --workspace --locked --all-targets
cargo test --workspace --locked
cargo deny --config deny.toml check
```
- **Esperado:** Todos retornam `exit 0` (última marca verificada em 17/12/2026: **36 testes Rust**). `cargo deny` pode exibir avisos informativos sobre crates duplicadas transitivas, mas `advisories`, `bans`, `licenses` e `sources` devem passar.

## 3. Validação C++ (Ceres 2.1.0 / Eigen 3.4.0) e Casos Dourados
```powershell
ctest --test-dir native/build --output-on-failure
node golden/fit/check.mjs
```
- **Esperado:** `CTest` passa `5/5` testes nativos e `check.mjs` valida os 3 casos dourados sintéticos (`linear`, `gaussiana`, `exponencial`).

## 4. Execução da Janela Desktop (Teste Manual GUI)
```powershell
pnpm --filter @plotfast/desktop tauri dev
```
- **Esperado:** A janela Tauri abre sem tela branca, permitindo criar/abrir `.plotfast`, importar dados (arrastar, arquivo, colar, tabela vazia), plotar, ajustar e exportar.
- *(Nota: se o ajuste numérico C++ for usado na janela, certifique-se de que `native/build/.../plotfast_sidecar.exe` existe ou defina `PLOTFAST_FIT_SIDECAR`.)*
