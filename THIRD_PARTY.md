# Dependências de terceiros — registro de licenças

> Toda crate Rust ou dependência C++ nova passa por checagem de licença
> (`cargo deny check` no lado Rust) **antes** de entrar, e é registrada aqui
> (steering `rust-native.md`; Seção 19 do plano). As licenças permitidas estão
> em `deny.toml`; mudar aquela lista exige ADR (Seção 20). Dependências
> JavaScript/TypeScript seguem a mesma regra de registro e ficam na seção
> própria abaixo (a verificação automatizada do grafo npm é definida na Fase 1 /
> Q0; Seções 11 e 19).

## JavaScript / TypeScript (monorepo)

### F1-1 — espinha dorsal do monorepo (ferramentas de desenvolvimento)

Dependências **de desenvolvimento** (não entram no instalador) adicionadas na
Tarefa 2 do F1-1 (`.kiro/specs/f1-1-monorepo-e-nucleo/`) para `typecheck` e
testes dos pacotes. Todas permissivas e sem alertas.

| Pacote (npm) | Versão | Licença SPDX | Escopo | Uso |
| --- | --- | --- | --- | --- |
| `typescript` | ~5.9 | Apache-2.0 | devDependency (raiz) | `tsc --noEmit` (typecheck dos pacotes) |
| `vitest` | ^5.1 | MIT | devDependency (raiz) | runner de testes dos pacotes |
| `@types/node` | ^26 | MIT | devDependency (raiz) | tipos de Node (usados por `@plotfast/core`) |

As transitivas de `vitest` (ex.: `vite`, `esbuild`, `@vitest/*`, `tinypool`,
`chai`) são MIT/ISC/Apache-2.0/BSD (permissivas). A verificação de licença de
todo o grafo npm (ferramenta a escolher, Seção 11) roda na CI; nesta tarefa, as
licenças diretas foram conferidas uma a uma (`pnpm view <pkg> license`).

## Rust

### Núcleo de produção — `apps/desktop/src-tauri` (crate `plotfast-core`)

Casca Tauri 2 + driver SQLite do núcleo, montados na Tarefa 4 do F1-1
(`.kiro/specs/f1-1-monorepo-e-nucleo/`). A escolha do driver é a mesma validada
no Spike F0-4 (ADR-0005): `bundled` compila a amalgamação oficial do **SQLite**
(C, domínio público) para o comportamento documentado de WAL/`integrity_check`/
BLOB incremental.

| Crate | Versão | Licença SPDX | Em `deny.toml` `allow`? | Uso |
| --- | --- | --- | --- | --- |
| `tauri` | 2 (2.13.x) | Apache-2.0 OR MIT | sim | casca do app, comandos/ponte |
| `tauri-build` | 2 | Apache-2.0 OR MIT | sim | build script da casca Tauri |
| `rusqlite` | 0.44 | MIT | sim | driver SQLite do `.plotfast`; features `bundled`+`blob`+`wal` |
| `serde` / `serde_json` | 1 | MIT OR Apache-2.0 | sim | serialização dos DTOs da ponte |

As transitivas do Tauri (stack de webview `wry`/`tao`/`webview2-com`, `cssparser`
etc.) e do `rusqlite` (`libsqlite3-sys` MIT, mais `fallible-iterator`,
`hashlink`, `bitflags`, `cc`…) são permissivas **ou** MPL-2.0 (estas cobertas
por ADR-0004 — ver seção própria abaixo). `cargo deny --config deny.toml check`
sobre o grafo de produção (com Tauri + rusqlite) passa limpo: **`advisories ok,
bans ok, licenses ok, sources ok`** (exit 0, verificado na Tarefa 4).

### Spike F0-4 — projeto `.plotfast` (SQLite)

Driver SQLite escolhido no Spike 4 (`.kiro/specs/f0-4-sqlite-200mb/`). O
`bundled` compila a amalgamação oficial do **SQLite** (C), de domínio público,
garantindo o comportamento documentado de WAL, `integrity_check` e I/O
incremental de BLOB exigido pelo spike.

| Crate | Versão | Licença SPDX | Em `deny.toml` `allow`? | Uso |
| --- | --- | --- | --- | --- |
| `rusqlite` | 0.44 | MIT | sim | API segura sobre o SQLite; features `bundled`+`blob`+`wal` (PRAGMAs, BLOB incremental, `wal_checkpoint_v2`) |
| `libsqlite3-sys` | 0.41 (transitiva) | MIT | sim | FFI + amalgamação do SQLite (feature `bundled`) |
| `sha2` | 0.11 | MIT OR Apache-2.0 | sim | SHA-256 do `.plotfast` gerado (gate de reprodutibilidade da Tarefa 3) |
| `zstd` (+ `zstd-safe`, `zstd-sys`) | 0.14 | BSD-3-Clause | sim | compressão por bloco avaliada na Tarefa 7 (só no `blob_bench`) |

Dependências transitivas trazidas por `rusqlite = { features = ["bundled", "blob"] }`
(do `Cargo.lock` do spike, 22 pacotes): `fallible-iterator` 0.3,
`fallible-streaming-iterator` 0.1, `hashlink` 0.12, `hashbrown` 0.17,
`foldhash` 0.2, `smallvec` 1.16, `bitflags` 2.13, `cc` 1.14, `shlex` 2.0,
`find-msvc-tools` 0.1, `vcpkg` 0.2, `pkg-config` 0.3. Todas sob MIT, Apache-2.0,
BSD ou Zlib (permissivas já em `deny.toml`). A conformidade foi verificada por
`cargo deny check` sobre o grafo **só-SQLite** da Tarefa 1 (sem Tauri):
`advisories ok, bans ok, licenses ok, sources ok` — ver
`docs/spikes/F0-4-sqlite-200mb.md` §Tarefa 1.

### Spike F0-5 — fluxo de módulos e atualização

Crates escolhidas na Tarefa 1 do Spike 5 (`.kiro/specs/f0-5-modulos-atualizacao/`)
para o caminho de **distribuição e confiança**: baixar o `registry.json`/asset,
conferir **SHA-256 e assinatura** do `.plotfast-module`, descompactar o ZIP e
conferir a **assinatura do atualizador** (`latest.json`). Verificadas numa crate
isolada **sem Tauri** (`spikes/f0-5-modulos-atualizacao/verify-deps/`), como no
F0-4 Tarefa 1, para checar o grafo próprio antes do scaffold (Tarefa 2).

| Crate | Versão | Licença SPDX | Em `deny.toml` `allow`? | Uso |
| --- | --- | --- | --- | --- |
| `ureq` | 3.6 | MIT OR Apache-2.0 | sim | cliente HTTP bloqueante; só JSON estático + download de asset, **sem API do GitHub** (Seção 6 item 4) |
| `zip` | 9.9 | MIT | sim | descompactar o `.plotfast-module` (entrada **não confiável**); ramo 9 corrige as RUSTSEC do 2.x |
| `minisign-verify` | 0.3 | MIT | sim | **verificar** a assinatura do atualizador (esquema minisign do Tauri, Seção 21); Ed25519 em Rust puro |
| `ed25519-compact` | 2.6 | MIT | sim | assinar/verificar a **assinatura de módulos** (chave separada da do atualizador); mesma base Ed25519 do minisign |
| `sha2` | 0.11 | MIT OR Apache-2.0 | sim | SHA-256 do pacote vs. `registry.json` (Seção 6 item 5) |
| `hex` | 0.4 | MIT OR Apache-2.0 | sim | codificar/decodificar hashes nos índices |
| `base64` | 0.22 | MIT OR Apache-2.0 | sim | codificar chaves/assinaturas nos índices |
| `serde` / `serde_json` | 1 | MIT OR Apache-2.0 | sim | `manifest.json`, `registry.json`, `latest.json` |

O grafo resolvido tem **128 crates** (sem a raiz), todas sob licenças já na
allow-list de `deny.toml` (MIT, Apache-2.0, BSD, ISC, Zlib, Unicode-3.0,
CC0-1.0/MIT-0, e expressões `OR` que incluem um arm permitido). `cargo deny check`
passa limpo: **`advisories ok, bans ok, licenses ok, sources ok`** (exit 0) —
ver `docs/spikes/F0-5-modulos-atualizacao.md` §Tarefa 1.

**Decisões de seleção que o `cargo deny` forçou (Tarefa 1):**
- **`zip` 2.x → 9.x.** O ramo 2.x tem seis RUSTSEC (RUSTSEC-2026-0367/0368/0369/0429/0545/0548:
  symlink escape para fora do destino, preservação de bits SUID/SGID, `abort()`
  por `uncompressed_size` declarado, divergência entre header local e diretório
  central). Como o `.plotfast-module` é entrada **não confiável**, o ramo 9
  (correções incluídas) é obrigatório. Sem a feature `aes-crypto` (não usamos ZIP
  cifrado). Na extração ainda cabe habilitar `enforce_header_consistency` na
  implementação (design.md §4) — a conferir na Tarefa 6.
- **Assinatura de módulos por `ed25519-compact`, não `ed25519-dalek`.** O
  `ed25519-dalek` arrasta `curve25519-dalek` 4.1.3, com a RUSTSEC-2026-0620
  (bug aritmético do backend **AVX-512**). Não nos afeta no build estável/não-AVX-512,
  mas o `cargo deny` reprova de qualquer modo. Trocar para `ed25519-compact`
  (Rust puro, a mesma base que o `minisign-verify` usa) remove `curve25519-dalek`
  do grafo e mantém uma única implementação de Ed25519.
- **TLS do `ureq` por `native-tls-no-default`.** A feature `rustls` (padrão) e a
  `native-tls` simples puxam `webpki-roots`/`webpki-root-certs`, que são
  **CDLA-Permissive-2.0** — licença permissiva, mas **fora** da allow-list; entrar
  exigiria ADR (Seção 20). A variante `native-tls-no-default` usa o TLS e os
  **certificados raiz do SO** (SChannel/Secure Transport/OpenSSL), sem esse bundle,
  o que também é o que a TI de laboratório espera (Seção 21). Decisão: **não** abrir
  ADR para CDLA-2.0 nesta tarefa; se a Fase 1 preferir `rustls`, a adição de
  CDLA-2.0 à allow-list vira um ADR próprio.

> **Chaves de assinatura:** as chaves do atualizador e de módulos (ativa + reserva)
> são de **teste**, geradas na Tarefa 3, **nunca** versionadas (ver
> `spikes/f0-5-modulos-atualizacao/.gitignore`) e **nunca** iguais às de produção
> (AGENTS.md §5; Seção 21).

### Dependências MPL-2.0 (transitivas, não modificadas) — ADR-0004

A stack de webview do Tauri 2 arrasta crates **MPL-2.0** por dependência
transitiva. O ADR-0004 permite MPL-2.0 para dependências transitivas não
modificadas; com isso `cargo deny check` passa limpo no grafo com Tauri
(`advisories ok, bans ok, licenses ok, sources ok`, exit 0).

| Crate | Licença SPDX | Origem |
| --- | --- | --- |
| `cssparser` | MPL-2.0 | stack de CSS do webview (Tauri) |
| `cssparser-macros` | MPL-2.0 | idem |
| `selectors` | MPL-2.0 | idem |
| `dtoa-short` | MPL-2.0 | idem |
| `option-ext` | MPL-2.0 | diretórios de sistema (Tauri) |

Nenhuma dessas crates é modificada; são consumidas como publicadas no crates.io.
Se alguma vier a ser modificada, a obrigação da MPL (disponibilizar o fonte do
arquivo alterado) vale e deve ser registrada aqui (ADR-0004).

> **Eigen 3.4.0 (C++):** MPL-2.0 (a conferir no `COPYING` da distribuição). Não
> é crate; não aparece no grafo do `cargo deny`, mas a permissão de MPL-2.0 do
> ADR-0004 mantém a política coerente com o Eigen já fixado (Seção 4, ADR-0003).

> **SQLite (C):** domínio público (sem direitos reservados); embutido via
> `libsqlite3-sys` com a feature `bundled`. Não é uma crate; não aparece no
> grafo do `cargo deny`, mas fica registrado aqui por transparência.

> **Pendente (Tarefa 7):** se o spike adotar compressão por bloco dos arrays
> (ex.: `zstd`/`lz4`), a crate correspondente será checada e adicionada aqui.
