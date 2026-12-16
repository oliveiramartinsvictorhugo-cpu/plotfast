# Baseline PNG do rasterizador

`figure-export-baseline.png` é saída do fixture sintético `FIXTURE_SVG` em
`src/png_export.rs`, renderizada em 192 × 96 px por resvg 0.43.0 com as fontes
Arimo empacotadas. O teste compara cada pixel RGBA e fixa `max_diff_pixels = 0`
na mesma versão do rasterizador.

Para propor uma atualização no PowerShell, rode `$env:PLOTFAST_UPDATE_PNG_BASELINE='1';
cargo test --workspace --locked -p plotfast-core
png_export::tests::rasterizes_a_fixed_png_baseline_with_zero_allowed_pixel_differences`.
Revise visualmente o PNG e a alteração binária antes de aceitar o baseline. A
variância entre sistemas operacionais ainda é um gate separado do ADR-0002.
