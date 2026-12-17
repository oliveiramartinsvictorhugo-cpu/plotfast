# Roadmap e Estado das Fases — PlotFast Desktop

Referência completa no plano: [`planejamento/plano_escrito/parte2/Plano (parte 2) — seções 21 a 25.md`](../../planejamento/plano_escrito/parte2/Plano%20(parte%202)%20%E2%80%94%20se%C3%A7%C3%B5es%2021%20a%2025.md) (Seção 22, L351–L647).

| Fase | Marco | Escopo Principal | Status Real (17/12/2026) |
| --- | --- | --- | --- |
| **F0: Base Mínima** | Q0 | Pacote de arranque Q0 + Spikes `F0-1`, `F0-2`, `F0-3`, `F0-4`, `F0-5`, `F0-6` | **Parcialmente concluída no Windows:** Q0, `F0-1`, `F0-3`, `F0-4`, `F0-5` mesclados na `main`. Faltam: macOS/Linux (incl. `F0-2`), ensaio GitHub descartável (`F0-5`) e `F0-6` (NMRium, adiado para Fase 4). |
| **F1: Núcleo e Plot Genérico** | Q1 | Monorepo + `.plotfast` (`F1-1`), Motor gráfico (`F1-2`), Motor de ajuste (`F1-3`), UI + Plot genérico (`F1-4` + ajustes Etapa A/B) | **Em conclusão (`feat/f1-ui-plot`):** `F1-1` e `F1-3` na `main`; `F1-2` e `F1-4` funcionais, aguardando validação manual GUI da Etapa B e merge na `main` (+ otimização de desempenho `F1-2` e PDF nativo pendentes). |
| **F2: IV, TG-DTA e DRX** | Q2 | Leitores de fabricante, módulos `plotfast.ir`, `plotfast.tga`, `plotfast.xrd`, instaladores assinados, atualizador e site (1ª versão pública) | **Planejada (não iniciada)** |
| **F3: Magnetismo e Nuvem** | Q3 | `plotfast.magnetism` (DC e AC) + Google Drive (`plotfast.drive`, D1/D2 opcional) | **Planejada (não iniciada)** |
| **F4: RMN** | Q4 | `plotfast.nmr` (marcos 4.1–4.3; depende do Spike `F0-6`) | **Planejada (não iniciada)** |
| **F5: EPR** | Q4 | `plotfast.epr` + ajuste simultâneo com Magnetismo | **Planejada (não iniciada)** |
| **F6: Luminescência** | Q4 | `plotfast.lum` (CIE 1931, decaimentos, termometria, Stark) | **Planejada (não iniciada)** |
| **F7: Extras** | Q4 | Pacote FAIR, Python opcional, UV-Vis, eletroquímica, sorção, Raman, etc. | **Planejada (não iniciada)** |
