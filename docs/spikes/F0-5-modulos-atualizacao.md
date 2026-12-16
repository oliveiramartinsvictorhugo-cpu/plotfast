# Spike F0-5 — Fluxo de módulos e atualização (relatório)

Status: **em andamento** (Tarefa 1 concluída; Tarefas 2–11 pendentes).
Última atualização: 2026-12-15.
Protótipo: `spikes/f0-5-modulos-atualizacao/` (ainda só a crate de verificação
de dependências; a casca Tauri é a Tarefa 2).
Spec: `.kiro/specs/f0-5-modulos-atualizacao/`.

## 1. Objetivo e critérios

Validar, com um repositório de teste, que o fluxo de **módulos** (`.plotfast-module`)
e de **atualização do app** funciona de ponta a ponta: baixar módulo, conferir
**hash e assinatura**, instalar/reverter, e atualizar o app por **`latest.json`**
com assinatura obrigatória (Seções 4, 6, 20 e 21 do plano).

| # | Critério do gate | Alvo | Estado |
| --- | --- | --- | --- |
| 1 | `registry.json`/`latest.json` assinados e estáticos; cliente sem API do GitHub; ETag | repo/servidor de teste | pendente (Tarefas 4, 5, 8) |
| 2 | Download confere SHA-256 **e** assinatura; falha → quarentena com msg clara | caso bom + 2 falhas | pendente (Tarefa 6) |
| 3 | `manifest.json` validado; `version`==tag; filtro `engines.plotfast` | — | pendente (Tarefas 4, 5) |
| 4 | Instalação em etapas (tmp→ativa, somente leitura) + reverter v2→v1 sem baixar | — | pendente (Tarefa 6) |
| 5 | Atualização do app por `latest.json`: valida inteiro, não rebaixa, assinatura obrigatória, aceite | 3 casos de versão + assinatura inválida | pendente (Tarefa 8) |
| 6 | `uploadUpdaterJson: false`; `latest.json` gerado sem segredos | — | pendente (Tarefa 8) |
| 7 | Pendências "a conferir" da Seção 20 (release-please, imutabilidade, assinatura do atualizador) | com resultado | pendente (Tarefa 9) |
| 8 | Módulo carrega sem reiniciar | — | pendente (Tarefa 7) |

## 2. Tarefa 1 — Escolha e registro do esquema de assinatura e das crates — CONCLUÍDA

### Decisão
Crates escolhidas para o caminho de distribuição e confiança (HTTP, ZIP,
assinatura, hash, codificação), verificadas numa crate isolada **sem Tauri**
(`spikes/f0-5-modulos-atualizacao/verify-deps/`), como no F0-4 Tarefa 1:

| Papel | Crate | Versão | Licença |
| --- | --- | --- | --- |
| Cliente HTTP (JSON estático + asset, sem API do GitHub) | `ureq` (`native-tls-no-default`, `json`) | 3.6 | MIT OR Apache-2.0 |
| Descompactar `.plotfast-module` (ZIP, entrada não confiável) | `zip` (`deflate`, sem AES) | 9.9 | MIT |
| Verificar assinatura do atualizador (minisign do Tauri) | `minisign-verify` | 0.3 | MIT |
| Assinar/verificar assinatura de módulos (chave separada) | `ed25519-compact` | 2.6 | MIT |
| SHA-256 do pacote vs. `registry.json` | `sha2` | 0.11 | MIT OR Apache-2.0 |
| Codificação de hashes/chaves nos índices | `hex` / `base64` | 0.4 / 0.22 | MIT OR Apache-2.0 |
| JSON de manifest/registry/latest | `serde` / `serde_json` | 1 | MIT OR Apache-2.0 |

Duas assinaturas **independentes** (Seção 21): a do **atualizador** (minisign,
`.sig` sobre o pacote de atualização) e a de **módulos** (Ed25519 destacada sobre
o conjunto do `.plotfast-module` e sobre o `registry.json`). Ambas usam a mesma
primitiva Ed25519, mas chaves distintas — o vazamento de uma não entrega a outra.

### Decisões que o `cargo deny` forçou (e por quê)
A verificação de licenças/advisories do `cargo deny` reprovou as escolhas iniciais
e levou a trocas deliberadas (registradas em `THIRD_PARTY.md`):

1. **`zip` 2.x → 9.x.** O ramo 2.x acumula seis RUSTSEC (2026-0367/0368/0369/0429/
   0545/0548): symlink escape para fora do destino, preservação de bits SUID/SGID,
   `abort()` do processo por `uncompressed_size` declarado e divergência entre o
   header local e o diretório central. Como o `.plotfast-module` é entrada **não
   confiável**, o ramo 9 (que corrige essas falhas) é obrigatório. Sem `aes-crypto`
   (não há ZIP cifrado). A extração ainda deve ligar `enforce_header_consistency`
   (a conferir na Tarefa 6).
2. **Assinatura de módulos por `ed25519-compact`, não `ed25519-dalek`.** O
   `ed25519-dalek` arrasta `curve25519-dalek` 4.1.3, com a RUSTSEC-2026-0620 (bug
   do backend **AVX-512**, só em build nightly/avx512 — não é o nosso caso, mas o
   `cargo deny` reprova de qualquer modo). `ed25519-compact` é Rust puro, a mesma
   base que o `minisign-verify` usa, e remove `curve25519-dalek` do grafo.
3. **TLS do `ureq` por `native-tls-no-default`.** A feature `rustls` (padrão) e a
   `native-tls` simples puxam `webpki-roots`/`webpki-root-certs`
   (**CDLA-Permissive-2.0**), fora da allow-list de `deny.toml`; entrar exigiria
   ADR. A variante `-no-default` usa o TLS e os **certificados raiz do SO**, sem
   esse bundle — também o que a TI de laboratório espera (Seção 21). Não abri ADR
   para CDLA-2.0; se a Fase 1 preferir `rustls`, isso vira um ADR próprio.

### Verificado (rodei)
Na crate `verify-deps/` (Windows, `cargo 1.100.1`, `cargo-deny 0.22.3`):
- `cargo test` → **5/5** (`sha256_known_vector`, `minisign_verify_rejects_invalid_inputs`,
  `ed25519_detached_sign_and_verify` com caso bom + adulteração + chave errada,
  `encoding_roundtrip`, `registry_json_shape`). Os testes exercitam a API real de
  cada crate (SHA-256, parsing minisign, assinatura/verificação Ed25519, base64/hex,
  JSON), não só a compilação.
- `cargo clippy --all-targets` → limpo (0 avisos).
- `cargo fmt --check` → exit 0.
- `cargo deny --config ..\..\..\deny.toml check` → **`advisories ok, bans ok,
  licenses ok, sources ok`** (exit 0). Grafo de **128 crates** (sem a raiz), todas
  sob licenças já permitidas.

### Entregue
- `spikes/f0-5-modulos-atualizacao/verify-deps/` (`Cargo.toml` + `src/lib.rs` com
  as helpers `sha256_hex`/`sha256_matches` e os testes; `license = "Apache-2.0"`,
  `publish = false`).
- `spikes/f0-5-modulos-atualizacao/.gitignore` (não versiona chaves de teste,
  pacotes, índices, assets, `target/`).
- Entrada de `THIRD_PARTY.md` (seção "Spike F0-5"), com a tabela de crates e as
  três decisões forçadas pelo `cargo deny`.

### Pendências herdadas para as próximas tarefas
- O esquema exato do que a **assinatura de módulo** cobre (por arquivo vs. conjunto)
  é decidido na Tarefa 4.
- A API do atualizador do Tauri (`updater_builder().endpoints/pubkey/proxy`),
  `tauri-action` (`uploadUpdaterJson`) e `tauri signer generate/sign` continua
  "a conferir" e será confirmada na Tarefa 2/3 (ainda sem Tauri no grafo aqui).
- Só Windows nesta tarefa; a validação em macOS/WKWebView e Linux/WebKitGTK fica
  para as Tarefas 10/11.
