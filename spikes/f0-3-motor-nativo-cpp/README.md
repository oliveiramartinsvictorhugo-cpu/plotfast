# Spike F0-3 — casca Tauri 2 do motor nativo C++

Protótipo isolado (descartável) que valida o sidecar nativo em C++ do PlotFast:
devolver **1.000.000 de pontos** ao webview como **`ArrayBuffer`** sem travar a
tela e cancelar em **menos de 1 s** (Seção 4 do plano; spec em
`.kiro/specs/f0-3-motor-nativo-cpp/`).

Esta pasta contém **só a casca Tauri**. O motor C++ (gerador + frame binário)
vive em `native/` (Tarefas 1-3) e é embutido aqui como *sidecar*.

## Estado (Tarefa 4 — scaffold)

- Frontend React + Vite + TypeScript mínimo (`src/`), com um botão que testa a
  ponte Tauri (`invoke("ping")`).
- Núcleo Rust fino (`src-tauri/`) com o plugin `tauri-plugin-shell`
  inicializado. O ciclo de vida do job (`start_job`/`cancel_job`) entra nas
  Tarefas 5-6.
- `tauri.conf.json`: `bundle.externalBin = ["binaries/plotfast-sidecar"]` — o
  Tauri resolve o binário pelo **sufixo do triplo de plataforma**.
- `capabilities/default.json`: `shell:allow-spawn` + `shell:allow-execute`
  escopados a `binaries/plotfast-sidecar` (`sidecar: true`) com **argumentos
  restritos** (`n_points` e `seed` só dígitos — permissão por argumento, Seção
  4), mais `shell:allow-kill` para o cancelamento (Tarefa 6).

## Rodar

Pré-requisito: o sidecar nativo já compilado em `native/build`
(`cmake -S native -B native/build && cmake --build native/build`).

```sh
# 1. posicionar o sidecar com o sufixo do triplo de plataforma
pwsh spikes/f0-3-motor-nativo-cpp/scripts/stage-sidecar.ps1

# 2. instalar e rodar (a partir desta pasta)
pnpm install
pnpm run build        # tsc + vite build (checa tipos)
pnpm run tauri dev    # abre a janela
```

O binário do sidecar fica em `src-tauri/binaries/` e é **ignorado pelo Git**
(artefato de build; recriado por `stage-sidecar.ps1`).

## Fora do escopo da Tarefa 4

Ler o frame e entregar o `ArrayBuffer` (Tarefa 5), cancelar por encerramento de
processo < 1 s (Tarefa 6), e medir nos webviews (Tarefa 7). Ver `tasks.md`.
