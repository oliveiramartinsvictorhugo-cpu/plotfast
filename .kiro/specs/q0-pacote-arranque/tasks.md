# Tasks — Q0: Pacote de Arranque do Monorepo

- [x] 1. Criar o ramo `chore/q0-bootstrap` a partir de `main`.
- [x] 2. Escrever `LICENSE` (texto oficial Apache-2.0).
- [x] 3. Escrever `README.md` da raiz (visão, pilha, pastas, comandos previstos, estado pré-Q0).
- [x] 4. Escrever `CONTRIBUTING.md` (fluxo de PR, commits, invariantes, idioma).
- [x] 5. Escrever `SECURITY.md` (canal privado `/security/advisories/new`, escopo, invariantes de dados).
- [x] 6. Escrever `CITATION.cff` com placeholders de autor/afiliação/ORCID e `license: Apache-2.0`.
- [x] 7. Escrever `deny.toml` (licenses/bans/advisories/sources).
- [x] 8. Escrever `.github/CODEOWNERS`, `.github/dependabot.yml`, `.github/pull_request_template.md`.
- [x] 9. Escrever os workflows `.github/workflows/{static,core,ui,native}.yml` com `permissions`, `concurrency` e Actions por SHA.
- [x] 10. Criar o esqueleto do monorepo (`apps/`, `packages/`, `native/`, `golden/`, `claims/`), cada um com `README.md`.
- [x] 11. Validar: YAML de todos os `.yml`/`CITATION.cff` + TOML do `deny.toml` (parsers reais), cabeçalho do `LICENSE`, presença de READMEs; `git status` só com arquivos novos.
- [x] 12. Registrar no devlog e deixar o ramo pronto para o usuário abrir a PR (sem publicar).
