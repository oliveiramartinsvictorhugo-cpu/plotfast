# Design — Q0: Pacote de Arranque do Monorepo

## Princípios
- **Copiar do plano, não inventar.** Os arquivos vêm dos rascunhos do Apêndice C
  e das Seções 19–20. Onde o plano diz "a conferir", o arquivo mantém a nota e
  um placeholder, em vez de fixar um valor não verificado.
- **Placeholders entre `<` e `>`.** `<org>`, `<repo>` (= `plotfast`) e dados de
  autores/ORCID ficam como marcadores para o usuário preencher antes da abertura
  pública. Actions ficam fixadas em SHAs oficiais completos, conferidos nas
  respectivas releases.
- **Esqueleto honesto.** As pastas do monorepo entram com um `README.md` cada
  (o Git não versiona diretório vazio); nenhum código de produção é escrito.
- **Segurança por padrão na CI.** `permissions: contents: read` no topo,
  `concurrency` por ref com cancelamento, Actions por SHA.

## Layout entregue
```
README.md
LICENSE                     # Apache-2.0 (texto oficial)
CONTRIBUTING.md
SECURITY.md
CITATION.cff                # placeholders de autor/ORCID
deny.toml                   # cargo-deny
.github/
  CODEOWNERS
  dependabot.yml
  pull_request_template.md
  workflows/
    static.yml              # lint, tipos, licenças, texto (Linux)
    core.yml                # testes de núcleo (Windows/macOS/Linux)
    ui.yml                  # testes de interface + a11y (Linux)
    native.yml              # sidecar C++ Ceres/Eigen (Windows/macOS/Linux)
apps/README.md
packages/README.md
native/README.md
golden/README.md
claims/README.md
```

## Decisões de projeto

### Nome do repositório e placeholders
O repositório-alvo é `plotfast` numa organização a criar. Uso `<org>` para a
organização e `plotfast` onde o plano já fixa o nome. Endereços de Pages/issues
seguem o padrão do Apêndice C (`https://<org>.github.io/plotfast/`).

### Workflows de CI (Seção 19)
Os jobs saem da tabela da Seção 19. Como o código-fonte ainda não existe (pré-Q0),
cada job roda os passos de ambiente que já funcionam (checkout, setup) e deixa os
comandos de build/test previstos **comentados ou tolerantes a ausência**, com um
passo explícito que registra "esqueleto — habilitar quando o pacote existir".
Isso satisfaz a regra do passo 6 (o job `static` precisa ter rodado ao menos uma
vez antes de ligar o ruleset obrigatório) sem falsear verde sobre testes que
ainda não há.

Matriz de SO por job, conforme a Seção 19:
- `static`: Linux (ubuntu-22.04).
- `core`: windows / macos / ubuntu.
- `native`: windows / macos / ubuntu (CMake + Ceres/Eigen).
- `ui`: Linux (Chromium).

`figures` e `nightly`/`release` NÃO entram agora: o usuário pediu quatro
workflows (`static`, `core`, `ui`, `native`). `figures` depende do rasterizador
nativo fixado (Spike F0-1/5) e fica para depois.

### Fixação de Actions por SHA
O plano exige SHA completo. Os workflows fixam as Actions em commits oficiais
verificados nas releases e mantêm a tag legível em comentário. O Dependabot
(configurado) acompanha atualizações dessas dependências.

### CODEOWNERS
Cópia fiel do Apêndice C: `@<org>/maintainers` como dono único; cobre
`/.github/`, `/golden/`, `/deny.toml`, `/native/` e os arquivos de instrução de
agente (`/AGENTS.md`, `/.kiro/`). Vale o último padrão que casar.

### deny.toml
`cargo-deny` com as quatro verificações (Seção 19): `licenses` permitindo
Apache-2.0/MIT/BSD/ISC e afins, revisando MPL-2.0/LGPL, negando GPL/AGPL e
não comerciais; `bans` com os pacotes proibidos nomeados no plano
(ccfit2, xrayutilities, xylib, brukeropusreader, jcampconverter); `advisories`
e `sources` restritos ao crates.io oficial.

### CITATION.cff
Rascunho do esquema 1.2.0. `authors` entra com um autor-modelo e placeholders,
que o mantenedor substitui junto do ORCID antes da abertura pública. `license:
Apache-2.0`; `version` e `date-released` ficam omitidos até existir uma release
(a CI confere os valores contra o app na Fase 1).

## Verificação
- Validar YAML de cada workflow, `dependabot.yml` e `CITATION.cff` com um parser.
- Conferir que `LICENSE` começa com "Apache License\nVersion 2.0".
- Conferir que nenhuma pasta do esqueleto fica sem `README.md`.
- `git status` mostra apenas arquivos novos; nada publicado.
