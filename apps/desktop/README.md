# PlotFast Desktop

Aplicativo local em Tauri 2, Rust e React/Vite. A UI conversa com o nÃºcleo
somente por `PlotFastHost`; datasets brutos permanecem em blocos binÃ¡rios e as
ediÃ§Ãµes/anÃ¡lises sÃ£o derivadas e reversÃ­veis.

## Desenvolvimento e build

No Windows, instale as dependÃªncias do workspace e compile primeiro o sidecar
nativo com o ambiente x64 do Visual Studio:

```powershell
pnpm install --frozen-lockfile
cmake -S native -B native/build
cmake --build native/build
pnpm --filter @plotfast/desktop run build
pnpm --filter @plotfast/desktop exec tauri build --no-bundle
```

Para empacotar o aplicativo, `tauri build` inclui o executÃ¡vel
`native/build/plotfast_sidecar.exe` configurado em `tauri.conf.json`. Durante o
desenvolvimento, o nÃºcleo tambÃ©m procura o sidecar em `native/build`. A variÃ¡vel
`PLOTFAST_FIT_SIDECAR` substitui o caminho descoberto automaticamente.

## Ãreas da interface

- O painel **Tabela** importa CSV/TSV/TXT, edita cÃ©lulas e cabeÃ§alhos, aplica a
  mÃ¡scara de inclusÃ£o e oferece uma tabela HTML paginada como alternativa ao
  grid canvas.
- **AnÃ¡lise / Ajuste** prepara os dados pelas designaÃ§Ãµes X/Y/erro, executa os
  modelos `linear`, `gaussian` e `exponential` v1.0.0 pelo ABI `pf_fit`, permite
  cancelar e exibe parÃ¢metros, cost/RSS, diagnÃ³sticos e avisos.
- Aplicar um ajuste salva a curva, os resÃ­duos e o registro juntos em uma Ãºnica
  operaÃ§Ã£o reversÃ­vel da figura. A UI reconstrÃ³i as sÃ©ries derivadas ao reabrir
  quando a revisÃ£o do dataset fonte ainda corresponde.
- `BrowserHost` Ã© um fallback de demonstraÃ§Ã£o: o mock linear calcula uma reta;
  modelos nÃ£o lineares retornam nÃ£o convergÃªncia e nÃ£o substituem o motor Ceres.

## VerificaÃ§Ã£o

No diretÃ³rio raiz, `pnpm run typecheck`, `pnpm test`, `cargo fmt --check`,
`cargo clippy --workspace --locked`, `cargo test --workspace --locked`,
`cargo deny check`, `cmake --build native/build` e CTest verificam os pacotes,
o nÃºcleo e o sidecar. Builds descritos aqui foram executados no Windows x64;
execuÃ§Ã£o e paridade multiplataforma continuam a conferir.
