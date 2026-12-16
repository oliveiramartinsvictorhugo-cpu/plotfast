# Tarefas — F1-2: Motor gráfico e figuras

> Ordem sugerida: 1–3 definem contratos e geometria; 4–6 entregam desenho,
> fonte e exportação; 7 integra o desktop; 8 fecha validação e evidências.
> Atualize esta lista e `docs/devlog/AAAA-MM-DD.md` em cada handoff.

Status: `[ ]` pendente · `[~]` em andamento · `[x]` concluída.

## [x] 1. Contrato FigureSpec e schema (R1, R7)

- [x] Definir tipos TS para documento versionado, painéis, eixos, séries por
  referência, insets, objetos, presets e erros de validação.
- [x] Implementar parse/validate/serialize canônicos e migração explícita;
  rejeitar versão futura e valores inválidos conforme política definida.
- [x] Criar fixtures sintéticas, testes de round-trip, ordem estável, IDs e
  migração; publicar exports de `@plotfast/figures`.
- [x] Registrar decisões de unidade/precisão e atualizar README/API do pacote.

## [x] 2. Modelo de dados resolvidos e SceneModel (R1, R2)

- [x] Definir resolver de datasets sobre buffers tipados, sem abrir arquivos ou
  depender diretamente de `PlotFastHost`.
- [x] Implementar `buildScene` puro: layout, clips, ticks, formatação, objetos,
  IDs isolados e chave determinística.
- [x] Garantir imutabilidade; testar extremos, dados vazios/não finitos e que
  viewport/revisões entram na chave sem serializar buffers.

## [x] 3. Escalas e quebra de eixo (R2, R3)

- [x] Implementar escalas por trechos, domínio, mapeamento inverso, recorte de
  segmentos e ticks nas fronteiras para eixo linear.
- [x] Validar até três intervalos por eixo principal, sem sobreposição e dentro
  do domínio; permitir “Sem quebra” sem mutar FigureSpec.
- [x] Gerar marcas hachuradas nas bordas opostas, labels De/Até, posição auto/
  manual, máximo real oculto e preflight de preset de artigo.
- [x] Implementar sugestão pura de faixa para picos; cobrir empate, faixa
  inválida e valores não finitos sem aplicar alterações.
- [x] Adicionar o caso DRX sintético de requirements e afirmar invariância do
  hash/entrada científica ao alternar quebra.

## [x] 4. Renderizador Canvas 2D, SVG e Worker (R2, R4)

- [x] Desenhar séries em Canvas 2D e eixos/textos/objetos em SVG usando a mesma
  cena; integrar submódulos D3 aprovados e registrar dependências.
- [x] Implementar Worker de decimação com min/max por pixel e LTTB, recálculo
  por viewport, cancelamento e descarte de respostas obsoletas.
- [x] Garantir que hit-testing e consumidores científicos recebem arrays e
  índices originais, nunca pontos decimados.
- [x] Testar geometria, clips, resize/zoom, Worker e fallback sem Worker.

## [x] 5. Tipografia científica Arimo (R5)

- [x] Empacotar assets aprovados e registrar versão, licença, proveniência e
  hashes em `THIRD_PARTY.md`.
- [x] Implementar medição com métricas do arquivo, spans científicos, Unicode
  e fallback documentado.
- [x] Comparar tela/SVG para `cm⁻¹`, `Å`, `χ`, `Δ`, equações e labels longos;
  cobrir glifo ausente sem substituir conteúdo silenciosamente.

## [x] 6. Exportação SVG/PNG via resvg (R2, R5, R6)

- [x] Gerar SVG determinístico da cena completa, com texto, clips e IDs
  prefixados; testar composição e snapshot byte a byte.
- [x] Auditar resvg/usvg e dependências (licenças, tamanho, compatibilidade),
  registrar em `THIRD_PARTY.md` e adicionar ao crate Rust/lockfile.
- [x] Criar comando Tauri restrito para rasterização PNG, com dimensões/DPI,
  validação de payload, fonte local e resposta binária sem base64; definir
  limites e erros tipados.
- [x] Adicionar contrato/fake do host e testes Rust do rasterizador, payload
  inválido e fixture da fonte.
- [x] Fixar baseline PNG e `maxDiffPixels`; documentar atualização com revisão.

## [x] 7. Integração com `apps/desktop` e ações reversíveis (R3, R7)

- [x] Adicionar `@plotfast/figures` ao desktop e montar figura sintética pelo
  adaptador, sem geometria em `App.tsx`.
- [x] Ligar intents de quebra/seleção/objetos a comandos e inversos de undo/redo;
  nenhuma persistência direta em componente gráfico.
- [x] Disponibilizar IDs de ferramentas à hotbar inicial e manter preferências
  de personalização fora de FigureSpec/projeto, conforme decisão 26.6.
- [x] Conectar exportação ao host Tauri e cobrir interface com fake de contrato.

## [x] 8. Desempenho, acessibilidade e gates do ADR (R2–R7)

- [x] Executar benchmarks em 200 mil pontos/3 curvas e 1 milhão/1 curva;
  registrar p50/p95 e memória por sistema/runtime.
- [x] Validar teclado, foco, nomes acessíveis, atalhos sem conflito e área de
  interação das marcas de quebra.
- [x] Comparar DRX sintético em tela/SVG/PNG e executar matriz Windows, macOS e
  Linux quando disponível; registrar qualquer gate não executado.
- [x] Rodar `pnpm run typecheck`, `pnpm test`, `cargo fmt --check`,
  `cargo clippy --workspace --locked`, `cargo test --workspace --locked` e
  `cargo deny check`; corrigir falhas e atualizar devlog.
- [x] Revisar ADR-0002 à luz das evidências. Não marcar gate multiplataforma ou
  PDF como concluído sem teste correspondente; concluir spec e handoff.
