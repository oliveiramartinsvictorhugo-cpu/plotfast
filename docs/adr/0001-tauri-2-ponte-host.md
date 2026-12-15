# 0001. Pilha Tauri 2 com ponte PlotFastHost

Status: Aceita (condicionada aos Spikes 1 a 5 da Fase 0)
Data: 2026-12-14

## Contexto
O PlotFast Desktop precisa de um aplicativo *local-first* multiplataforma (Windows, macOS e Linux) que reaproveite lógica em TypeScript e WebAssembly do protótipo legado (`plotfast-html/PlotFast.html`), mantenha o instalador-base pequeno e suporte núcleo nativo em Rust (SQLite `.plotfast`, registro de módulos, chaveiro do sistema) e *sidecar* C++ (Ceres 2.1.0 / Eigen 3.4.0).

## Alternativas
1. **Tauri 2 + Rust + React/Vite** com ponte `PlotFastHost` e *sidecar* C++.
2. **Electron** (plano B caso os webviews do Tauri falhem nos Spikes 1–5).
3. **Qt / .NET Avalonia / Flutter** (descartados por exigirem reescrita total da interface e do motor gráfico).

## Decisão
Adotar **Tauri 2** com núcleo fino em Rust, interface em TypeScript/React/Vite e ponte `PlotFastHost` desacoplada (decisão `24.6` aceita em 08/12/2026). A confirmação definitiva ocorre ao fechar os Spikes 1 a 5 da Fase 0; se algum critério crítico falhar sem contorno, o Electron assume mantendo a mesma interface e trocando apenas a ponte `PlotFastHost`.

## Consequências
- Instalador pequeno e menor consumo de memória em comparação ao Electron.
- Exige validação explícita nos três webviews (`WebView2`, `WKWebView`, `WebKitGTK`) durante a Fase 0.
- Todo acesso a sistema de arquivos, SQLite e *sidecar* passa pela ponte `PlotFastHost`.

## Revisão
Ao concluir os Spikes `F0-1` a `F0-5` da Fase 0.
