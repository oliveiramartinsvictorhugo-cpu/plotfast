# Dependências de terceiros — registro de licenças

> Toda crate Rust ou dependência C++ nova passa por checagem de licença
> (`cargo deny check` no lado Rust) **antes** de entrar, e é registrada aqui
> (steering `rust-native.md`; Seção 19 do plano). As licenças permitidas estão
> em `deny.toml`; mudar aquela lista exige ADR (Seção 20).

## Rust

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
