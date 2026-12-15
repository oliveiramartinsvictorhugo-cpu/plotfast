# Requirements — Spike 3 (`F0-3`): Motor Nativo C++ como Sidecar

## Objetivo
Validar que o motor numérico em **C++** (Ceres Solver 2.1.0 + Eigen 3.4.0), compilado por **CMake** e executado como *sidecar* do aplicativo **Tauri 2**, consegue devolver **1 milhão de pontos** ao webview em **`ArrayBuffer`** (binário, não JSON) **sem travar a tela**, com **cancelamento em menos de 1 segundo** (conforme Seções 4 e 9 do plano e `.kiro/steering/rust-native.md`).

Este spike não implementa o serviço de ajuste definitivo nem o contrato `FitRequest`/`FitResult` completos da Seção 9; valida apenas o caminho de dados, o não bloqueio da UI e o cancelamento. A biblioteca de modelos, as baterias de validação numérica (SciPy, ccfit2, NIST StRD) e o contrato formal ficam para a Fase 1.

## Escopo (Fase 0)
Alinhado à "Ordem de entrega do motor" da Seção 9:
1. **Fase 0, passo 1:** extrair o `kernel.cpp` e o script de compilação do protótipo legado para uma biblioteca C++ com **interface C**, sem nada do navegador.
2. **Fase 0, passo 2 (parcial):** compilar a saída **nativa por plataforma** com CMake, mesmas opções e **sem `fast-math`**; a saída WebAssembly (Emscripten) não é medida neste spike, mas a estrutura do código não pode impedir a compilação dupla.

## Invariantes do produto aplicáveis
- **Versões fixas:** Ceres Solver **2.1.0** e Eigen **3.4.0**, sem desvio sem ADR (steering `rust-native.md`, Seção 4).
- **Dados em binário:** resultados grandes cruzam a ponte como `ArrayBuffer`, nunca como JSON (Seção 4, "Arrays em binário, não em JSON").
- **Cancelamento e progresso em toda tarefa:** cada cálculo pesado tem identificador, progresso e botão de cancelar; cancelar o motor nativo é **encerrar o processo** (Seção 4).
- **Sem troca silenciosa de motor:** fora do escopo deste spike, mas o protótipo não pode mascarar falha do processo nativo (Seção 9).
- **Erro ausente é `"desconhecido"`, nunca zero** (AGENTS.md §3) — relevante apenas se o spike exibir qualquer métrica derivada.
- **Reversibilidade / privacidade:** nenhum dado bruto de fabricante entra no repositório; o spike usa apenas dados sintéticos gerados em código.
- **Licenças:** nenhuma dependência C++ nova além de Ceres (New BSD) e Eigen (MPL 2.0) sem checagem e registro (steering `rust-native.md`; licenças no Apêndice H.4).

## Critérios de Aceite (Gate do Spike 3)
1. **Biblioteca C++ com interface C compilável por CMake:**
   - `native/CMakeLists.txt` configura, compila e testa (`cmake -S native -B native/build && cmake --build native/build && ctest --test-dir native/build`) em Windows e macOS, com Ceres 2.1.0 e Eigen 3.4.0 nas versões fixas e **sem `fast-math`**.
   - A biblioteca expõe uma **interface C** estável (sem símbolos C++ no ABI), de modo que o mesmo código-fonte possa, no futuro, compilar também para WebAssembly (Emscripten) sem reescrita.
2. **Sidecar que devolve 1 milhão de pontos em `ArrayBuffer`:**
   - O binário nativo, registrado como *sidecar* do Tauri 2 (sufixo de triplo de plataforma, permissão por argumento), produz **1.000.000 de pontos** `float64` (ou o layout binário documentado) e os entrega ao webview como **`ArrayBuffer`**.
   - O payload atravessa a ponte sem serialização JSON; o frontend lê o buffer e confere a contagem de pontos e um checksum/invariante conhecido dos dados sintéticos.
3. **UI não trava durante o cálculo e a transferência:**
   - Durante a geração e o envio do 1 milhão de pontos, a janela permanece responsiva: uma animação/contador de referência na tela continua a avançar e a barra de progresso atualiza, sem congelamento perceptível do *main thread* do webview.
   - Critério mensurável: nenhum quadro longo isolado da UI acima de um limiar definido no `design.md` (meta: sem *stall* perceptível; medir frames longos durante a operação).
4. **Cancelamento em menos de 1 segundo:**
   - Acionar "cancelar" **encerra o processo sidecar** e o app volta ao estado ocioso em **< 1 s** (medido do clique ao estado idle confirmado), em Windows e macOS.
   - Resultado de tarefa cancelada **nunca é publicado** na UI (nenhum buffer parcial é exibido como válido).
   - Cada tarefa tem **identificador**; um resultado que chega após o cancelamento é descartado pelo id.
5. **Determinismo e integridade do payload:**
   - Para a mesma entrada (mesma semente/parâmetros), o buffer devolvido é **idêntico byte a byte** entre execuções na mesma plataforma; divergências entre plataformas, se houver, são registradas no relatório.
   - O layout binário (ordem, endianness, tipo e contagem) está documentado e é verificado por teste.
6. **Relatório final:**
   - Registrar medições reais (tempo de geração, tempo de transferência do `ArrayBuffer`, latência de cancelamento, frames longos da UI, tamanho do binário sidecar, plataformas cobertas e horas gastas) em `docs/spikes/F0-3-motor-nativo-cpp.md` e **confirmar ou reprovar** a escolha do motor nativo (ADR do motor nativo, a conferir).

## Fora de escopo (reservado para a Fase 1+)
- Contrato formal `FitRequest`/`FitResult` e o serviço de ajuste completo (Seção 9).
- Biblioteca de modelos descrita em dados e os dois núcleos (C++ e TypeScript) por modelo.
- Baterias de validação numérica (SciPy `least_squares`, ccfit2, NIST StRD, recuperação de parâmetros, cobertura).
- Compilação e medição WebAssembly (Emscripten); aqui só se garante que a estrutura não a impede.
- Paralelismo entre ajustes, bootstrap, perfil de verossimilhança e `multistart`.
- *Hotbar*, persistência `.plotfast` e qualquer UI além do mínimo para exercitar o caminho de dados e o cancelamento.
