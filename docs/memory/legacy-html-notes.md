# Notas sobre o Protótipo Legado (`plotfast-html/PlotFast.html`)

- **Arquivo:** `plotfast-html/PlotFast.html` (~3,78 MB, 16.814 linhas).
- **Estado:** **Congelado.** Não editar sem pedido explícito do usuário.
- **Título real no `<title>`:** `PlotFast — IV · TG-DTA · XRD · Magnetismo` (linha 6).

## 1. O que está implementado no protótipo (verificado por inspeção)
- **Modos ativos na UI (`data-mode`):**
  - `iv` — Espectroscopia (IV)
  - `tgdta` — TG-DTA
  - `xrd` — DRX de pó
  - `mag` — Magnetismo DC e Magnetismo AC (`data-mag-environment="dc" | "ac"`), incluindo workspace de relaxação/Arrhenius (`Orbach`, `Raman`, `Direto`, `QTM`, `F/T^b`, `Raman-I`, `Phonon bottleneck`) e simulação.
- **Bibliotecas e motores embutidos:**
  - **Gráficos:** `plotly-4.1.2.min.js` via CDN (linha 7) — **NÃO copiar esta escolha para o desktop** (substituída pelo motor próprio D3 + SVG/Canvas 2D na Seção 26).
  - **Motor numérico WASM/C++:** **Ceres Solver 2.1.0** e **Eigen 3.4.0** (linhas 1719–1720, `plotfast-cpp-module`, `plotfast-cpp-adapter`, `plotfast-cpp-bridge`, `plotfast-cpp-worker`, `plotfast-compute` nas linhas 4238–4660+), além de módulos específicos de campo/perfil (`plotfast-field-*` nas linhas 1844–3746).
  - **Internacionalização:** Dicionário completo em `<script id="plotfast-i18n-dict">` (a partir da linha 5136).

## 2. O que reaproveitar vs. o que tratar com cautela (Plano, Seção 1 e Seção 12)
- **Reaproveitáveis (como base validada ou ponto de partida):**
  - Leitores de dados já testados, lógica de adaptação do motor de ajuste (Ceres 2.1.0 + Eigen 3.4.0) e baterias de teste mencionadas no plano.
  - Lógica de substituições de estilo por figura e tipografia de eixos (adaptáveis ao novo motor, conforme Seção 26).
- **NÃO copiar como código definitivo (protótipo a validar com oráculo):**
  - Suavização, linha de base e modificação visual de picos de IV e DRX (não certificados na auditoria científica de 08/10/2026 — Seção 1 e Seção 12).
  - Exportação por painel ligada ao Plotly (`graph-export.js` — substituída pelo novo motor único de cena).

## 3. Motor C++/WASM: o que existe no HTML (verificado — Spike F0-3)
O protótipo **não contém o `kernel.cpp` como código-fonte.** Ele embute apenas:
- O **WASM compilado** (base64) em `<script id="plotfast-cpp-module">` (`createPlotFastCpp`, ~linha 4312; cópia minificada também ~linha 1845).
- A camada JS que o chama: `plotfast-cpp-adapter` (~L4238), `plotfast-cpp-bridge` (~L4316), `plotfast-cpp-worker` (~L4347) e `plotfast-compute` (~L4373).

O código C++ original vive no pipeline de build daquele projeto, **fora deste repositório**. O que dá para extrair sem copiar código é o **contrato do ABI**:
- Export WASM: **`_pf_fit(model, n, k, nStarts, x, y, yy, w, ww, lower, upper, starts, codes, fixed, absoluteSigma, outPtr)`** → status `int`.
- **Layout do buffer de saída** (doubles): `[0]cost [1]converged [2]iterations [3]rank [4]conditionNumber [5]hasCovariance [6]boundCount [7]termination`, depois `q[k]`, `residuals[m]` (`m=2n` AC, `n` temperatura) e `covariance[k*k]` linha-maior.
- **Parâmetros do solver** (bridge, release `2026.10.26-cpp-co7`): Ceres LM / DENSE_QR / autodiff / multistart / active-bound polish + coordinate release; `maxIterations=500`, `functionTol=1e-12`, `gradientTol=1e-10`, `parameterTol=1e-12`, `rankRelativeCutoff=1e-10`, `covarianceConditionLimit=1e8`, `activeFaceTolerance=1e-9`; `binary64`.
- `PlotFastCompute.kernelBundleSha256 = 489c22fb90c1504d7e1eb5707489464a65ba658367f62d2bd346b3cc46cf9caf`.

Esse contrato foi registrado em `native/include/plotfast_native.h` (`pf_fit`). A implementação numérica com Ceres 2.1.0/Eigen 3.4.0 é da **Fase 1** (com casos dourados), não do Spike F0-3.

## 4. Dica de economia de contexto
Nunca carregue `PlotFast.html` inteiro. Use `rg -n` (ou busca por texto) para localizar a tag `<script id="...">` ou função específica e leia apenas o trecho necessário.
