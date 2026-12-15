# 0004. Permitir MPL-2.0 em dependências transitivas

Status: Aceita
Data: 2026-12-15

## Contexto

A política de licenças do projeto (`deny.toml`, Seção 19) nega qualquer licença
que não esteja explicitamente na allow-list. O comentário do `deny.toml` registra
que **MPL-2.0 e LGPL são revisadas caso a caso, fora da lista até haver ADR**, e
que mudar a lista de licenças exige um ADR (Seção 20). Este ADR é essa revisão
para a MPL-2.0.

Duas partes centrais da pilha já fixada arrastam MPL-2.0 por dependência
transitiva:

- **Stack de webview do Tauri 2 (Rust):** ao adicionar o Tauri no scaffold do
  Spike F0-4 (Tarefa 2), o `cargo deny check` passou a falhar em `licenses`
  porque as crates `cssparser`, `cssparser-macros`, `selectors`, `dtoa-short` e
  `option-ext` são **MPL-2.0**. É pré-existente: o grafo dos Spikes F0-1 e F0-3
  produz a mesma rejeição (verifiquei rodando `cargo deny` nos dois grafos).
- **Eigen 3.4.0 (C++):** a biblioteca distribuída é **MPL-2.0** (a conferir no
  arquivo `COPYING` da distribuição; partes históricas sob LGPL/BSD não são
  usadas pelos cabeçalhos que o PlotFast inclui). Eigen e Ceres 2.1.0 já estão
  fixados por ADR-0003 e pela Seção 4; o lado C++ não é coberto por `cargo deny`,
  mas a política de licença do projeto precisa ser coerente entre Rust e C++.

A MPL-2.0 é uma licença de copyleft **fraca, por arquivo**: obriga a
disponibilizar o código-fonte dos **arquivos MPL modificados**, mas não contamina
o restante do aplicativo nem exige abrir o código próprio do PlotFast. O projeto
**não modifica** essas dependências; apenas as consome como vêm do crates.io / da
distribuição oficial. Nenhum código de terceiros é copiado (AGENTS.md §3).

## Alternativas

1. **Permitir MPL-2.0 na allow-list (escolhida).** Desbloqueia `cargo deny check`
   no grafo com Tauri e alinha a política ao Eigen já fixado. Risco jurídico
   baixo, pois não modificamos os arquivos MPL.
2. **Substituir as dependências MPL.** Inviável: `cssparser`/`selectors` são a
   base do webview do Tauri e o Eigen é escolha fixa do motor numérico. Trocar
   qualquer um sairia do escopo e contraria ADR-0001 e ADR-0003.
3. **Fazer `fork` sem MPL / vendorizar.** Não resolve a licença e aumenta a
   superfície de manutenção; sem benefício.
4. **Manter MPL fora da lista e conviver com `cargo deny` falhando.** Quebra o
   gate de qualidade (Seção 19) para todos os spikes com Tauri; inaceitável.

## Decisão

Adicionar `MPL-2.0` à lista `[licenses].allow` do `deny.toml`, permitindo-a para
**dependências transitivas não modificadas** (crates de terceiros e Eigen 3.4.0).

Condições que acompanham a decisão:

- As dependências MPL **não são modificadas**; são consumidas como publicadas. Se
  alguma vier a ser modificada, a obrigação de disponibilizar o fonte do arquivo
  alterado vale e deve ser registrada em `THIRD_PARTY.md`.
- LGPL, GPL, AGPL e licenças não comerciais **continuam negadas** por omissão;
  cada uma exigiria seu próprio ADR.
- Esta decisão **não** copia código de oráculos/referências (AGENTS.md §3), que
  seguem banidos em `[bans].deny`.

## Consequências

- `cargo deny check` passa limpo no grafo com Tauri (Rust), destravando o gate de
  qualidade dos Spikes F0-1, F0-3 e F0-4.
- A política de licença fica coerente com o Eigen 3.4.0 (MPL-2.0) já fixado.
- `THIRD_PARTY.md` passa a listar as dependências MPL-2.0 relevantes; a
  obrigação da MPL (fonte dos arquivos MPL, se modificados) fica registrada.
- Qualquer licença fora da allow-list continua falhando o build, como antes.

## Revisão

Reavaliar se o projeto passar a **modificar** uma dependência MPL (aí a
obrigação de fonte muda de figura) ou se a lista de dependências MPL mudar de
forma relevante. Mudanças na allow-list de licenças continuam exigindo ADR.
