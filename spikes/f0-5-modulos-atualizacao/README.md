# Spike F0-5 — Fluxo de módulos e atualização (casca Tauri 2)

Experimento isolado da Fase 0. Valida baixar um `.plotfast-module`, conferir
**hash e assinatura**, instalar/reverter e **atualizar o app por `latest.json`**
(`tauri-plugin-updater`), com um repositório de teste. Spec:
`.kiro/specs/f0-5-modulos-atualizacao/`. Relatório: `docs/spikes/F0-5-modulos-atualizacao.md`.

## Estado

- **Tarefa 1 (crates):** concluída em `verify-deps/` (ver `THIRD_PARTY.md` §"Spike F0-5").
- **Tarefa 2 (este scaffold):** casca Tauri 2 com `tauri-plugin-updater`, ponte
  `PlotFastHost` e os comandos `list_modules`/`install_module`/`update_module`/
  `revert_module`/`check_app_update`/`apply_app_update` como **stubs** (lógica
  real nas Tarefas 5–8).

## Estrutura

- `src/` — frontend React/Vite/TS; ponte em `src/moduleHost.ts`.
- `src-tauri/` — núcleo Rust fino (comandos + registro do updater).
- `verify-deps/` — crate de verificação de dependências da Tarefa 1 (sem Tauri).

## Rodar

```sh
pnpm install
pnpm run build        # tsc + vite
cd src-tauri && cargo build
```

Porta do dev server: **5175** (F0-3 usa 5174... na verdade 5173; F0-4 usa 5174).

## Notas de configuração do atualizador (Seção 4/21)

- O `latest.json` mora no **Pages** (Seção 20). Em `tauri.conf.json`,
  `plugins.updater.endpoints` lista **dois** endereços (domínio + Pages); o
  segundo só é tentado após o primeiro responder fora de 2XX.
- `plugins.updater.pubkey` é a chave **pública** do atualizador. O valor atual é
  um **placeholder de teste** (a chave pública do app de teste do próprio plugin
  do Tauri; não é segredo). A **Tarefa 3** gera as chaves de teste do spike
  (ativa + reserva) e substitui este valor. A chave **privada** nunca é
  versionada (ver `.gitignore`).
- `bundle.createUpdaterArtifacts: true` faz o Tauri gerar os artefatos `.sig`
  usados pelo atualizador.
- **`uploadUpdaterJson: false`**: isso é opção do `tauri-action` (CI), não uma
  chave do `tauri.conf.json`. O workflow de release a desliga para o `latest.json`
  ser gerado por `tools/make-latest-json` e publicado no Pages, não na release
  (Tarefas 8/9).
- A assinatura do updater é **minisign** (Ed25519). A assinatura de **módulos** é
  separada (`ed25519-compact`), com a própria chave (Seção 21).

## Rede

A capability do webview tem só `core:default` + `updater:default`. O webview
**não** fala com a rede diretamente: o download de `registry.json`/assets é feito
pelo núcleo Rust (`ureq`), e o atualizador contata apenas os `endpoints`
configurados. Não há permissão `http:` ampla.
