# PlotFast Desktop

Aplicativo científico *local-first* para importar dados brutos de instrumentos,
processá-los de forma não destrutiva, ajustar numericamente e exportar figuras
prontas para artigo. Os módulos cobrem IV, TG-DTA, DRX, Magnetismo (DC/AC), RMN,
EPR e Luminescência, além de um módulo de Plot genérico.

> **Estado: pré-Q0 (arranque).** Este é o Pacote de Arranque do marco Q0: a
> estrutura do repositório e os arquivos de governança. O código-fonte do
> aplicativo ainda não foi inicializado — as pastas do monorepo entram como
> esqueleto e os workflows de CI são esqueletos até o primeiro pacote existir.

## Pilha

- **Casca desktop:** Tauri 2 (núcleo em Rust).
- **Interface:** TypeScript + React + Vite.
- **Ajuste/numérica:** TypeScript e WASM; motor nativo em C++ (Ceres 2.1.0,
  Eigen 3.4.0) como *sidecar*.
- **Motor gráfico próprio:** SVG + Canvas 2D sobre submódulos do D3 (ADR-0002,
  sujeito ao Spike 1).

A escolha de pilha e do motor gráfico é validada pelos spikes da Fase 0 (ver
`docs/spikes/`); quando um ADR em `docs/adr/` contradiz o plano, vale o ADR.

## Estrutura do monorepo

| Pasta | Conteúdo |
| --- | --- |
| `apps/` | Aplicações finais (ex.: a casca Tauri do desktop). |
| `packages/` | Pacotes compartilhados (`core`, `ui`, `figures`, `fit`, `sdk`). |
| `native/` | Motor nativo em C++ (Ceres/Eigen) compilado como *sidecar*. |
| `golden/` | Casos dourados (valores esperados + tolerância + base). |
| `claims/` | Afirmações científicas com oráculo e evidência. |
| `docs/` | Plano, ADRs, spikes, memória e diário (`devlog/`). |
| `.kiro/` | Specs, steering e configuração dos agentes (Kiro/Codex). |
| `spikes/` | Protótipos isolados de viabilidade da Fase 0. |

## Comandos (previstos)

> Os nomes definitivos saem do marco Q0 (ADR de ferramentas). Enquanto o
> código não existe, estes comandos ainda não têm o que rodar.

```bash
pnpm install --frozen-lockfile     # dependências JS (lockfile no Git, sem alterar)
cargo fetch --locked               # dependências Rust

pnpm run lint                      # job static
pnpm run typecheck                 # job static
pnpm test                          # jobs core / ui / figures
cargo fmt --check                  # job static
cargo clippy --workspace --locked  # job static
cargo test --workspace --locked    # Rust

cmake -S native -B native/build && cmake --build native/build && ctest --test-dir native/build  # job native
cargo deny check                   # licenças e pacotes proibidos
```

## Invariantes do produto

Valem em qualquer contribuição (ver `AGENTS.md` e `CONTRIBUTING.md`):

- **Massa e massa molar** são digitadas pelo usuário, nunca deduzidas do nome do
  arquivo nem do cabeçalho.
- **Filtros de qualidade** nunca agem sozinhos: só emitem aviso.
- **Erro ausente** é `"desconhecido"`, nunca zero.
- **Reversibilidade:** todo comando que altera dados ou figura tem inverso.
- **Afirmações científicas** sem oráculo e evidência aparecem como
  `"não verificado"`.
- **Privacidade:** nenhum dado de terceiros, segredo ou chave entra no
  repositório aberto. Dados reais privados ficam no repositório privado
  `plotfast-test-data`.

## Documentação

- Plano e índice de leitura: `docs/INDEX.md`.
- Decisões arquiteturais: `docs/adr/`.
- Relatórios de viabilidade (Fase 0): `docs/spikes/`.
- Diário de desenvolvimento: `docs/devlog/`.
- Como contribuir: `CONTRIBUTING.md`. Segurança: `SECURITY.md`.

## Licença

Apache-2.0. Veja [`LICENSE`](./LICENSE). Para citar, veja
[`CITATION.cff`](./CITATION.cff) (autores e ORCID são preenchidos pelo
mantenedor antes da abertura pública).
