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
| `rusqlite` | 0.44 | MIT | sim | API segura sobre o SQLite; abertura, PRAGMAs, BLOB incremental |
| `libsqlite3-sys` | 0.41 (transitiva) | MIT | sim | FFI + amalgamação do SQLite (feature `bundled`) |

Dependências transitivas trazidas por `rusqlite = { features = ["bundled", "blob"] }`
(do `Cargo.lock` do spike, 22 pacotes): `fallible-iterator` 0.3,
`fallible-streaming-iterator` 0.1, `hashlink` 0.12, `hashbrown` 0.17,
`foldhash` 0.2, `smallvec` 1.16, `bitflags` 2.13, `cc` 1.14, `shlex` 2.0,
`find-msvc-tools` 0.1, `vcpkg` 0.2, `pkg-config` 0.3. Todas sob MIT, Apache-2.0,
BSD ou Zlib (permissivas já em `deny.toml`). A conformidade foi verificada por
`cargo deny check` sobre o grafo **só-SQLite** da Tarefa 1 (sem Tauri):
`advisories ok, bans ok, licenses ok, sources ok` — ver
`docs/spikes/F0-4-sqlite-200mb.md` §Tarefa 1.

> **Bloqueio conhecido (grafo com Tauri):** ao adicionar o Tauri na Tarefa 2, o
> `cargo deny check` passa a falhar em `licenses` por crates **MPL-2.0** da
> stack de webview do Tauri (`cssparser`, `cssparser-macros`, `selectors`,
> `dtoa-short`, `option-ext`). MPL-2.0 não está na allow-list de `deny.toml`,
> que exige **ADR** para incluí-la (Seção 20). É pré-existente (afeta também
> F0-1/F0-3) e aguarda decisão do usuário; nenhuma crate foi alterada por isso.

> **SQLite (C):** domínio público (sem direitos reservados); embutido via
> `libsqlite3-sys` com a feature `bundled`. Não é uma crate; não aparece no
> grafo do `cargo deny`, mas fica registrado aqui por transparência.

> **Pendente (Tarefa 7):** se o spike adotar compressão por bloco dos arrays
> (ex.: `zstd`/`lz4`), a crate correspondente será checada e adicionada aqui.
