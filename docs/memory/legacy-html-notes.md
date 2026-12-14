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

## 3. Dica de economia de contexto
Nunca carregue `PlotFast.html` inteiro. Use `rg -n` (ou busca por texto) para localizar a tag `<script id="...">` ou função específica e leia apenas o trecho necessário.
