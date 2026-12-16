# Evidências F1-2 — motor gráfico e figuras

Data: 2026-12-16. Evidências da implementação em `packages/figures` e da
integração desktop atual. Não substitui a matriz de WebViews do Spike F0-1.

## Benchmark de decimação do Worker

Comando reproduzível na raiz: `node --experimental-strip-types
packages/figures/bench/decimation.mjs`. O script executa a implementação
cooperativa `decimateIndicesCancellable`, com 3 aquecimentos e 25 medições por
caso; relata p50/p95 e memória do processo. Usa curvas determinísticas e
sintéticas, sem Canvas/WebView.

| Ambiente | Carga | p50 | p95 | RSS antes / pico | Heap após |
| --- | --- | ---: | ---: | ---: | ---: |
| Windows x64, Node v26.15.0, Intel Core i5-8265U, 8 CPUs lógicas, 15,8 GiB | 200 mil × 3 curvas | 47,83 ms | 50,43 ms | 80,3 / 85,2 MiB | 12,1 MiB |
| Windows x64, Node v26.15.0, Intel Core i5-8265U, 8 CPUs lógicas, 15,8 GiB | 1 milhão × 1 curva | 64,27 ms | 65,66 ms | 102,2 / 104,1 MiB | 11,8 MiB |

O RSS inclui os buffers de entrada. Os resultados são do runtime Node/V8, não
representam tempo de quadro nem substituem uma medição WebView. O p95 de
decimação excede a meta de 16 ms registrada na seção 26; o gate de desempenho
fica **aberto** e exige otimização antes de alegar atendimento. A implementação
usa buffers tipados por pixel e cede ao event loop a cada 262.144 pontos para
permitir cancelamento cooperativo.

## Acessibilidade e interação

- Cada marca de quebra no SVG tem nome acessível com eixo e faixa, `role=button`,
  `tabindex=0` e área de ponteiro de 18×18 unidades SVG; foco visível recebe
  contorno. Enter/Espaço na marca alterna a quebra no editor.
- Testes validam os atributos/nome/área gerados e a ausência de colisão entre
  atalhos de letra das ferramentas habilitadas. A hotbar e o palco têm nomes;
  botões mantêm foco nativo e estado ativo com `aria-pressed`.
- A interação ainda não foi verificada manualmente com leitor de tela ou em
  WebView Tauri real nesta sessão. O desenho segue inacessível como superfície
  semântica; os controles adjacentes oferecem as ações verificadas por teste.

## Comparação visual e plataformas

- Os testes de cena mantêm snapshot SVG determinístico e os testes Rust mantêm
  baseline PNG (`maxDiffPixels = 0`) do rasterizador resvg.
- Comparação de pixels entre a tela do editor atual, SVG e PNG não foi executada
  em WebView real nesta sessão. O teste de snapshot SVG e o baseline PNG não
  provam paridade entre renderizadores.
- Windows/Node foi medido acima; macOS/WKWebView e Linux/WebKitGTK não estão
  disponíveis nesta execução. PDF com fonte incorporada segue fora do escopo e
  sem gate aprovado. O gate multiplataforma e o gate PDF do ADR-0002 permanecem
  condicionais/abertos.
