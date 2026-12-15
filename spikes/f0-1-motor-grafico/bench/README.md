# Medições do benchmark (tarefa 6)

Dados brutos do benchmark de desempenho no WebView2 real (Windows), citados em
`docs/spikes/F0-1-motor-grafico.md`.

- `webview2-run1.json`, `webview2-run2.json` — duas execuções do benchmark
  scriptado (599 quadros de zoom/pan sobre 200.001 pontos em 3 curvas).

## Como gerar

```bash
# na raiz do spike
$env:PLOTFAST_AUTOBENCH='1'; pnpm exec tauri dev --config src-tauri/tauri.bench.conf.json
```

A variável `PLOTFAST_AUTOBENCH` faz o backend responder `true` em
`bench_requested`; o frontend então roda o benchmark ~2 s após montar e grava
`webview2.json` via o comando Rust `save_bench`. Sem a variável, o benchmark só
roda pelo botão "Benchmark (600 quadros)" na UI.

Campos do JSON: `fps`, `frameMeanMs`, `frameP95Ms`, `frameMaxMs`,
`decimateMeanMs/P95Ms/MaxMs`, `frames`, `columns`, `totalPoints`, `userAgent`.
