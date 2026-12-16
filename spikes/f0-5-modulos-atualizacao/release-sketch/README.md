# Rascunhos para o repositório descartável de teste (Spike F0-5, Tarefa 9)

Estes arquivos são **entregáveis para o repositório DESCARTÁVEL de teste** (Seção
20, passo 8), **não** para o repositório principal. O usuário os copia para o repo
de teste e roda o pipeline lá. Criar repositório, dar push e ligar Actions/releases
imutáveis são ações do usuário (Seção 20); o agente não as executa.

## Conteúdo
- `release-please-config.json` + `.release-please-manifest.json`: config de teste
  do release-please com **tag por pacote** (`app-vX.Y.Z`, `plotfast.spike-vX.Y.Z`),
  release em **rascunho** (`draft: true`), `release-type: rust` para o app.
- `pages-latest-json.sketch.yml`: workflow de teste que gera o `latest.json` no job
  do Pages, **sem segredos**, a partir dos assets publicados (complementa
  `uploadUpdaterJson: false`). Usa o equivalente ao `tools/make-latest-json`
  (implementado no spike como `src-tauri/src/bin/make_latest_json.rs`).

## Pendências da Seção 20 — resultado (Tarefa 9)

O que foi **resolvido localmente** (sem GitHub):
- **`latest.json` sem segredos:** `make_latest_json` gera os três `latest.json`
  (pt-BR/en/es) lendo só `url` + `.sig` publicados; verificado ponta a ponta com
  os `.sig` reais do `tauri signer` (assinatura confere — Tarefa 8). **Confirmado.**
- **`uploadUpdaterJson: false`:** é opção do `tauri-action`, não do
  `tauri.conf.json`; o `latest.json` mora no Pages. **Confirmado** (doc + o cliente
  consome o arquivo do Pages/servidor de teste, Tarefa 8).
- **Ordem/assinatura do atualizador (passo 4 da Seção 21):** o `.sig` do artefato
  é gerado **após** o empacotamento e o cliente o verifica sobre os bytes do
  artefato baixado. **Confirmado** no harness (a assinatura casa com o artefato).
- **release-please config (forma):** tag por pacote/módulo e `draft: true`
  expressos na config. A **forma** está definida; o comportamento real é "a
  conferir" (abaixo).

O que fica **"a conferir" — exige o repositório de teste no GitHub** (não
alcançável aqui: `gh` não autenticado, sem repo descartável; criar/rodar é do
usuário, Seção 20):
- **release-please (comportamento):** se cria a release como **rascunho** e com
  **tag por pacote**; se `extra-files` são relativos ao pacote; como o `Cargo.lock`
  acompanha a versão; se o `release-type: rust` atualiza o `Cargo.toml` sem
  anotação; **qual token mais restrito** (PAT vs. GitHub App) funciona. (decisão 6)
- **Releases imutáveis / atestados de procedência:** quais planos e visibilidades
  aceitam; como convivem com o rascunho do release-please.
- **Lockfile de workflows:** formato, cobertura e disponibilidade.
- **Zenodo:** fica para depois do spike 5 (decisão 8) — só anotado.

> Reprodutível sem GitHub: `make_latest_json` e os harness de rede usam servidor
> estático local (`127.0.0.1`). O que depende de GitHub Actions/releases foi
> deixado como rascunho + "a conferir", com o motivo, como o gate da Tarefa 9
> permite ("registrar se o plano gratuito/indisponibilidade impedir").
