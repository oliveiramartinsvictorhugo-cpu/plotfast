# 0003. Motor nativo C++ como sidecar

Status: Aceita condicionalmente (gate do Spike F0-3 ainda aberto)
Data: 2026-12-15

## Contexto

O PlotFast precisa executar cálculos numéricos nativos com Ceres 2.1.0 e Eigen
3.4.0, mantendo o webview responsivo, transferindo buffers grandes sem JSON e
permitindo cancelar um cálculo. O Spike F0-3 isolou uma biblioteca C++ com ABI C,
um sidecar executável e uma ponte Tauri/Rust. O protótipo legado não contém o
kernel C++ original; este spike valida o caminho de dados com valores sintéticos
e mantém `pf_fit` como stub.

## Alternativas

1. **Sidecar com stdout binário (Opção A):** o processo escreve um frame com
   cabeçalho, contagem, checksum e payload; Rust valida e encaminha os bytes
   como `ArrayBuffer`. O transporte foi implementado e medido no Windows.
2. **Arquivo temporário (Opção B):** o sidecar grava o payload em disco e Rust
   lê e remove o arquivo. Não foi necessário para esta prova; pode ser avaliado
   se o transporte por stdout continuar lento em build de release.
3. **Executar o motor diretamente no processo do app ou no WebAssembly:** não
   escolhido para este spike, pois não exercita o limite de processo nativo nem
   o cancelamento pelo encerramento do sidecar.

## Decisão

Adotar o sidecar C++ como arquitetura candidata para o motor nativo, com
interface C estável, CMake, Ceres 2.1.0 e Eigen 3.4.0. O transporte inicial é a
Opção A: stdout binário com framing, canal de status separado e passagem de
bytes crus pela ponte Tauri/Rust. O cancelamento encerra o processo do sidecar.

Este aceite permanece condicionado a:

- mover a remontagem e a validação do `ArrayBuffer` do thread principal para um
  Web Worker e confirmar a responsividade em build de release;
- medir a integração e o comportamento da interface no WKWebView do macOS;
- medir a integração e o comportamento da interface no WebKitGTK do Linux.

## Evidências

No Windows 11 com WebView2, o sidecar entregou 1.000.000 de pontos em um
`ArrayBuffer` de 8.000.000 bytes, com checksum conferido. O transporte levou
6.046,7 ms e 6.538,8 ms nas duas medições em perfil de desenvolvimento. A
interface registrou 28 e 30 frames longos, com gaps máximos de 499,8 ms e
666,5 ms; portanto, o critério de responsividade falhou no caminho atual. O
cancelamento voltou ao estado idle em 56,8 ms e 29,2 ms, abaixo do limite de 1 s.

Verificações locais na tarefa 8: CTest 3/3; `cargo test` 7/7; `cargo fmt
--check`, `cargo clippy --locked`, `pnpm exec tsc --noEmit` e `pnpm exec vite
build` passaram. O build CMake não tinha trabalho pendente. A medição de CTest e
do CMake ocorreu no Windows; não representa validação multiplataforma.

## Consequências

- A prova valida o framing binário, a passagem de `ArrayBuffer` e o cancelamento
  do processo no Windows/WebView2 com dados sintéticos.
- O resultado não confirma responsividade enquanto a remontagem e o checksum
  ocorrerem no thread principal.
- O solver real `pf_fit`, casos dourados numéricos e configuração definitiva do
  build continuam para a Fase 1.
- As medições em macOS e Linux continuam pendentes; a decisão não autoriza
  declarar suporte multiplataforma confirmado.

## Revisão

Reavaliar este ADR depois das três condições listadas em **Decisão** serem
medidas e registradas em `docs/spikes/F0-3-motor-nativo-cpp.md`. Manter o status
condicionado até então.
