# Requirements — Q0: Pacote de Arranque do Monorepo

## Objetivo
Entregar o **Pacote de Arranque** do marco Q0 (Seção 20, passo 5 do plano): os
arquivos que o repositório `plotfast` precisa ter antes de abrir, mais o
esqueleto vazio do monorepo. O agente (Kiro/Codex) escreve e entrega por PR no
ramo `chore/q0-bootstrap`; **nada é publicado nem enviado ao GitHub pelo agente**
(invariante de ações proibidas sem pedido do usuário).

## Escopo desta entrega
Os itens explicitamente pedidos pelo usuário:

1. `README.md` da raiz.
2. `LICENSE` — Apache-2.0 (decisão 2 aceita em 08/12/2026).
3. `CONTRIBUTING.md`.
4. `SECURITY.md` com canal de relato privado.
5. `CITATION.cff` com **placeholders** para autores/afiliação/ORCID.
6. `deny.toml` (cargo-deny: `licenses`, `bans`, `advisories`, `sources`).
7. `.github/`: workflows de CI (`static`, `core`, `ui`, `native`), `CODEOWNERS`,
   `dependabot.yml`, `pull_request_template.md`.
8. Esqueleto vazio do monorepo: `apps/`, `packages/`, `native/`, `golden/`,
   `claims/`.

## Fora de escopo (adiado, não inventar)
- `release-please-config.json` / `.release-please-manifest.json` e o spike 5
  (decisão 6 / F0-5): a automação de versão não foi pedida nesta entrega.
- Formulários de issue (`.github/ISSUE_TEMPLATE/`) e `tools/`: o usuário listou
  explicitamente só os itens acima. Ficam para uma entrega posterior do Q0.
- Materializar `docs/plan/` e `docs/legacy-html/` (decisão 11).
- Criar organização, repositórios, rulesets, segredos ou chaves (passos do
  usuário na tabela do passo 5).

## Critérios de Aceite
1. **Licença correta.** `LICENSE` é o texto oficial Apache-2.0; `CITATION.cff`
   traz `license: Apache-2.0` (identificador SPDX).
2. **Placeholders explícitos.** `CITATION.cff` não inventa autor, afiliação nem
   ORCID — usa marcadores entre `<` e `>` para o usuário preencher antes da
   abertura. O mesmo vale para `<org>`/`<repo>` nos endereços.
3. **YAML válido.** Todos os `.yml`/`.yaml` e o `CITATION.cff` passam num parser
   YAML sem erro.
4. **CI segura por padrão.** Cada workflow tem `permissions: contents: read` no
   topo, `concurrency` com cancelamento, e Actions de terceiros fixadas por SHA
   completo (placeholder documentado quando o SHA exato não é conhecido).
5. **Jobs fiéis à Seção 19.** `static` (lint/tipos/licenças, Linux), `core`
   (3 SOs), `native` (3 SOs, C++), `ui` (Linux) existem com os comandos
   previstos no plano, marcados como esqueleto onde o código ainda não existe.
6. **CODEOWNERS fiel ao Apêndice C.** Cobre `/.github/`, `/golden/`,
   `/deny.toml`, `/native/` e os arquivos de instrução de agente; vale o último
   padrão que casar; dono `@<org>/maintainers`.
7. **Esqueleto não vazio no Git.** Cada pasta do monorepo tem um `README.md` que
   explica o conteúdo futuro (o Git não versiona diretório vazio).
8. **Invariantes preservadas.** Nenhum dado de terceiros, segredo ou chave entra
   nos arquivos; nada é publicado; convenções de commit/redação do `AGENTS.md`
   respeitadas.

## Fontes de autoridade
- `docs/adr/` > Seção 26 + mockups 15/12/2026 > restante de `planejamento/`.
- Apêndice C (rascunhos dos arquivos do repositório) e Seções 19–20 (CI,
  segurança, CODEOWNERS, Dependabot, CITATION) do plano.
- Decisões 2 (Apache-2.0) e 3 (monorepo) aceitas em 08/12/2026.
