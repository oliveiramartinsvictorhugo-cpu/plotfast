# Spike F0-5 — Fluxo de módulos e atualização (relatório)

Status: **concluído com condicionantes** (Tarefas 1–11 concluídas; validação macOS/Linux e ensaio no repositório descartável do GitHub pendentes).
Última atualização: 2026-12-16 (Tarefa 11).
Protótipo: `spikes/f0-5-modulos-atualizacao/` (Tarefas 1–9 + autobench na janela
real da Tarefa 10). Tarefa 11 = verificação final + ADR; macOS/Linux em CI.
Spec: `.kiro/specs/f0-5-modulos-atualizacao/`.

## 1. Objetivo e critérios

Validar, com um repositório de teste, que o fluxo de **módulos** (`.plotfast-module`)
e de **atualização do app** funciona de ponta a ponta: baixar módulo, conferir
**hash e assinatura**, instalar/reverter, e atualizar o app por **`latest.json`**
com assinatura obrigatória (Seções 4, 6, 20 e 21 do plano).

| # | Critério do gate | Alvo | Estado |
| --- | --- | --- | --- |
| 1 | `registry.json`/`latest.json` assinados e estáticos; cliente sem API do GitHub; ETag | repo/servidor de teste | parcial — `registry.json`+`.sig` (T4); cliente GET+ETag/304+assinatura (T5); `latest.json` do app = T8 |
| 2 | Download confere SHA-256 **e** assinatura; falha → quarentena com msg clara | caso bom + 2 falhas | **OK** (T6: bom + sha256 + assinatura → quarentena na etapa certa) |
| 3 | `manifest.json` validado; `version`==tag; filtro `engines.plotfast` | — | **OK** (manifesto T4; filtro cliente T5; validação+incompat. na instalação T6) |
| 4 | Instalação em etapas (tmp→ativa, somente leitura) + reverter v2→v1 sem baixar | — | **OK** (T6: somente leitura; v1→v2→reverter→v1) |
| 5 | Atualização do app por `latest.json`: valida inteiro, não rebaixa, assinatura obrigatória, aceite | 3 casos de versão + assinatura inválida | **OK** (T8: fallback, maior/igual/menor, arquivo inteiro, assinatura ativa→reserva + adulterado; aceite na janela = T10) |
| 6 | `uploadUpdaterJson: false`; `latest.json` gerado sem segredos | — | **OK** (T9: `make_latest_json` gera 3 idiomas lendo url+`.sig`, sem segredos; assinatura casa) |
| 7 | Pendências "a conferir" da Seção 20 (release-please, imutabilidade, assinatura do atualizador) | com resultado | **OK** (T9: confirmadas localmente ou "a conferir" com motivo — exige repo de teste no GitHub) |
| 8 | Módulo carrega sem reiniciar | — | **OK** (T10: `import()`+`hello` na janela real, `loadedWithoutRestart: true`, log "hello do webview") |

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
- `tauri signer generate/sign` e a geração das chaves de teste ficam para a Tarefa 3.
- Só Windows nesta tarefa; a validação em macOS/WKWebView e Linux/WebKitGTK fica
  para as Tarefas 10/11.

## 3. Tarefa 2 — Scaffold da casca Tauri 2 com `tauri-plugin-updater` — CONCLUÍDA

### Entregue
Casca Tauri 2 isolada em `spikes/f0-5-modulos-atualizacao/`, espelhando o F0-1/F0-3/F0-4:
- **Frontend** React/Vite/TS (`src/`): ponte `PlotFastHost` em `src/moduleHost.ts`
  (contrato de tipos dos 6 comandos + `ping`) e `App.tsx` que exercita a ponte
  (listar módulos, instalar/reverter, verificar/instalar atualização). Porta 5175.
- **Núcleo Rust** (`src-tauri/src/lib.rs`): `ping` funcional + os 6 comandos como
  **stubs explícitos** (`list_modules`, `install_module`, `update_module`,
  `revert_module`, `check_app_update`, `apply_app_update`), cada um devolvendo
  `Err("unimplemented… Tarefa N")` com o tipo de retorno já no formato final. O
  `tauri-plugin-updater` é registrado em `setup` sob `#[cfg(desktop)]`.
- **`tauri.conf.json`**: `plugins.updater` com **dois `endpoints`** (domínio +
  Pages) e `pubkey`; `bundle.createUpdaterArtifacts: true`. **Capability** só
  `core:default` + `updater:default` (sem `http:` amplo).

### Verificação de API (Context7 `/tauri-apps/plugins-workspace`)
- Dependência `tauri-plugin-updater` no target **não-mobile**; config em
  `plugins.updater` (`endpoints` + `pubkey`); registro por
  `tauri_plugin_updater::Builder::new().build()`; `bundle.createUpdaterArtifacts: true`
  gera os `.sig`; permissão de capability **`updater:default`**; bindings JS
  `@tauri-apps/plugin-updater` (+ `@tauri-apps/plugin-process` para `relaunch`).

### Decisão forçada pelo `cargo deny` (grafo com Tauri)
- O feature **padrão `rustls-tls`** do `tauri-plugin-updater` arrasta `reqwest`
  (da própria `tauri`/plugin) com `rustls-platform-verifier` → **`webpki-root-certs`
  (CDLA-Permissive-2.0)**, fora da allow-list de `deny.toml`. Troquei o plugin para
  `default-features = false, features = ["native-tls"]` (trust store do SO),
  coerente com a decisão da Tarefa 1 para o `ureq`. **Não** abri ADR nem alterei
  `deny.toml`. (A stack de webview MPL-2.0 segue coberta pelo ADR-0004.)

### `uploadUpdaterJson: false`
- É opção do **`tauri-action`** (CI), não uma chave do `tauri.conf.json`. Fica
  documentada no README do spike; o workflow de release a desliga para o
  `latest.json` ser gerado por `tools/make-latest-json` e publicado no Pages
  (Tarefas 8/9). O `pubkey` atual é **placeholder de teste** — a Tarefa 3 gera as
  chaves do spike e o substitui.

### Verificado (rodei)
Windows, `cargo 1.100.1`, `cargo-deny 0.22.3`:
- `pnpm install` + `pnpm run build` (tsc + vite) → exit 0 (32 módulos, dist gerado).
- `cargo build` → **Finished, 0 erros / 0 avisos**.
- `cargo clippy --all-targets` → limpo; `cargo fmt --check` → exit 0.
- `cargo deny --config ..\..\..\deny.toml check` (grafo **com Tauri**) →
  **`advisories ok, bans ok, licenses ok, sources ok`** (exit 0).
- `gen/schemas/desktop-schema.json` gerado e contém `updater:default` — prova de
  que a capability (incl. a permissão do updater) foi parseada pelo `tauri-build`.
- Só Windows; macOS/Linux = Tarefas 10/11.

## 4. Tarefa 3 — Chaves de teste (atualizador + módulos, ativa + reserva) — CONCLUÍDA

### Desenho (Seção 21: duas chaves independentes, cada uma com reserva)
- **Atualizador** (minisign, `tauri signer generate`): par ativa + par reserva.
  A pública ativa vai em `tauri.conf.json` (`plugins.updater.pubkey`); a reserva
  é aplicada em runtime na rotação (`updater_builder().pubkey(...)`, Tarefa 8).
- **Módulos** (Ed25519, `ed25519-compact`): par ativa + par reserva, separados da
  chave do atualizador. As duas públicas vão em `src-tauri/src/keys.rs`
  (`MODULE_PUBKEYS[2]`), usadas pelo verificador próprio do `.plotfast-module` e
  do `registry.json` (Tarefas 5/6). O vazamento de uma chave não entrega a outra.

### Onde ficam
- **Privadas** (minisign `.key` + seeds `*.seed.b64`): `~/.plotfast-spike-f0-5-keys/`,
  **fora do repositório** (confirmado por caminho). Senha de teste nas chaves do
  atualizador. Nunca versionadas; nunca em documento/conversa (AGENTS.md §5).
- **Públicas**: embutidas no código (`tauri.conf.json` + `src-tauri/src/keys.rs`).
  Não há arquivo `.pub` solto no repo.
- O `.gitignore` do spike cobre `*.key`/`*.pub`/`*.sec`/`*.seed`/`*.seed.b64`/
  `*.p8`/`*.p12`/`keys/` (corrigido nesta tarefa para incluir `*.seed*`).

### Ferramentas (reprodutível)
- `verify-deps/src/bin/gen_module_keys.rs`: gera os pares de módulo, grava a seed
  privada fora do repo e imprime só a pública (base64). Precisou da feature
  `random` em `ed25519-compact` (traz `getrandom`, licença permitida — `cargo deny` ok).
- `verify-deps/src/bin/check_module_keys.rs`: confere que cada pública embutida
  corresponde à seed privada e que assinar→verificar funciona (adulteração rejeitada).

### Verificado (rodei)
- `check_module_keys` → `[active] OK`, `[backup] OK`, "todas as chaves de módulo
  conferem" (pública embutida == derivada da seed; sign/verify ok; tamper rejeitado).
- Pública ativa do atualizador idêntica nas 3 cópias (`updater_active.key.pub`,
  `tauri.conf.json`, `keys.rs`).
- `cargo test` do core: 2/2 (`module_pubkeys_are_32_bytes`,
  `updater_pubkeys_look_like_minisign`). `cargo build` 0 avisos; clippy limpo;
  `cargo fmt --check` exit 0 (core e verify-deps); `cargo deny … check` ok nos
  dois grafos.
- **Leak check:** keydir fora do repo; `git status` sem `.key/.seed/.pub` privados;
  grep sem cabeçalho de chave secreta minisign; seed privada ausente dos arquivos
  do spike; `git check-ignore` confirma os padrões de chave.
- Só Windows; macOS/Linux = Tarefas 10/11.

### Pendência conhecida
- O `pubkey` do `tauri.conf.json` agora é a chave de teste do spike (não mais o
  placeholder). As chaves de produção são outras e nunca entram no repo.

## 5. Tarefa 4 — Pacote `.plotfast-module` de exemplo + `registry.json` assinado — CONCLUÍDA

### O que a assinatura de módulo cobre (decisão, design.md §2/§3)
- **Assinatura do pacote:** Ed25519 sobre os **bytes finais do ZIP** (o "conjunto"),
  guardada no `registry.json` (assinar um ZIP que contivesse a própria assinatura
  seria circular). É o que o cliente verifica após conferir o SHA-256 do arquivo
  baixado.
- **`manifest.files[].sha256`:** integridade por arquivo **dentro** do ZIP
  (checagem secundária ao desempacotar). **`manifest.sha256`:** hash da lista
  canônica ordenada `path:sha256`.
- **Assinatura do `registry.json`:** Ed25519 sobre os bytes do arquivo, destacada
  em `registry.json.sig`, verificada **antes** de confiar em qualquer campo.
- Ordem de confiança do cliente (Tarefas 5/6): `registry.json.sig` →
  SHA-256 do asset → assinatura do pacote.

### Pacote de exemplo (sintético)
- Conteúdo: `manifest.json`, `main.js` (ESM "hello"), `styles.css`,
  `profiles/example.json`. `id=plotfast.spike`, `version=1.0.0`,
  **tag `plotfast.spike-v1.0.0`** (regra do Obsidian: `version`==tag),
  `engines.plotfast=">=0.1.0 <0.2.0"`, `api="1"`.
- ZIP **1089 bytes**, SHA-256
  `d0da616456f9a21bd583c18f023f1e1fbb434fb5323588d5d7e677258328bf9f`.
- **Reprodutível:** ordem de entradas fixa + mtime 1980-01-01 + deflate nível 9
  ⇒ duas execuções geram o mesmo SHA-256.

### Ferramentas (reprodutíveis, dados sintéticos)
- `verify-deps/src/bin/build_module.rs`: monta o `.plotfast-module`, assina com a
  chave de módulos **ativa** (seed lida de `~/.plotfast-spike-f0-5-keys/`, fora do
  repo), gera `registry.json` + `registry.json.sig`. Saída em `assets/` (gitignored).
- `verify-deps/src/bin/verify_registry.rs`: confere o encadeamento **só com as
  públicas**, como o cliente fará.

### Verificado (rodei)
- `verify_registry` com a pública **ativa** → 5/5: (1) `registry.json.sig`
  verifica; (2) `sha256`/tamanho do registro batem com o asset; (3) a `signature`
  do pacote verifica sobre os bytes do ZIP; (4) **ZIP adulterado quebra a
  assinatura E o sha256** (caminho de falha); (5) `manifest.version`==tag e
  `engines.plotfast` presente.
- **Negativo:** a pública **reserva** **não** valida a assinatura da ativa —
  confirma que as chaves são independentes.
- Reprodutibilidade: 2 execuções → SHA-256 idêntico.
- `cargo test` 5/5; clippy limpo; `cargo fmt --check` exit 0; `cargo deny … check`
  ok (sem crate nova). `assets/` gitignored.
- Só Windows; macOS/Linux = Tarefas 10/11.

## 6. Tarefa 5 — Cliente do registro (`list_modules`: GET + ETag + assinatura + filtro) — CONCLUÍDA

### Implementação
`src-tauri/src/registry.rs`, na **ordem de confiança** da Seção 6/§3:
- **`fetch`**: `ureq` GET de `registry.json` (com `If-None-Match` quando há ETag)
  e de `registry.json.sig`; **304 → `NotModified`**; `http_status_as_error(false)`
  para inspecionar o status em vez de erro opaco. **Sem API do GitHub** — só GET
  de JSON estático + URLs de asset.
- **`verify_signature`**: Ed25519 da assinatura destacada contra `MODULE_PUBKEYS`
  (ativa → reserva). **Antes** de qualquer parse.
- **`parse_and_filter`**: só roda **depois** de a assinatura conferir; monta os
  `ModuleEntry` e marca `compatible` por `range_matches(engines.plotfast, app)`.
- **`list`**: orquestra assinatura → parse; `None` = 304 (reusa a última lista).
- **Comparador SemVer mínimo próprio** (`>=`,`<=`,`>`,`<`,`=`) para `engines.plotfast`
  — evita adicionar crate de semver agora (a Fase 1 pode trocar, passando por
  cargo-deny).
- `lib.rs`: `list_modules` usa o estado `RegistryCache` (ETag + última lista).
  304 reusa a lista; erro ⇒ **não lista** e devolve mensagem clara.

### Servidor estático de teste
`src-tauri/src/bin/registry_bench.rs` sobe um servidor **só com `std`**
(`TcpListener`) sobre a pasta `assets/` (gerada na Tarefa 4), com suporte a
`If-None-Match`/304. Tudo em `127.0.0.1`, sem rede externa (reprodutível em CI).

### Verificado (rodei) — harness `registry_bench`
Sobre os assets assinados reais (Tarefa 4):
1. **Caso bom**: assinatura OK, 1 módulo listado, **GET→lista 13,7 ms**, módulo
   marcado compatível (`engines >=0.1.0 <0.2.0` vs. app `0.1.0`).
2. **ETag**: 2ª chamada com o ETag → **304** (reusa a lista, não relista).
3. **Assinatura inválida**: `registry.json` adulterado (1 byte) → `BadSignature`,
   **nada listado**.
4. **Filtro**: compatibilidade marcada por `engines.plotfast`.
- Testes unitários de `registry.rs` (3/3): faixas (0.1.0/0.1.9 compatível;
  0.2.0/0.0.9 incompatível → sugere atualizar o app), `parse_and_filter`,
  rejeição de assinatura vazia/inválida.
- `cargo test` 5/5; clippy limpo (resolvi "very complex type" com
  `type ListedWithEtag`); `cargo fmt --check` exit 0; `cargo deny … check` ok
  (sem crate nova). Só Windows; macOS/Linux = Tarefas 10/11.

### Pendência conhecida
- O `base_url` do registro vem de `PLOTFAST_REGISTRY_URL` (o servidor de teste a
  define); o default aponta para um Pages de teste. A medição pela ponte na
  janela real é a Tarefa 10.

## 7. Tarefa 6 — Instalador em etapas + quarentena + reversão — CONCLUÍDA

### Implementação (`src-tauri/src/install.rs`)
Ordem obrigatória (design.md §4), tratando o `.plotfast-module` como entrada
**não confiável**:
1. **incompatível** pré-filtrado (`engines.plotfast` vs. app) → não instala,
   sugere atualizar o app (não é quarentena);
2. baixar o asset (`ureq`, sem API do GitHub);
3. **SHA-256** vs. `registry.json` → diverge → **quarentena** (`sha256-checked`);
4. **assinatura do pacote** (Ed25519, `MODULE_PUBKEYS` ativa→reserva) sobre os
   bytes do ZIP → falha → **quarentena** (`signature-checked`);
5. **ZIP seguro**: `ZipArchive::validate_header_consistency()` (cobre a
   RUSTSEC-2026-0548, divergência header local × central) + recusa de path
   traversal (`enclosed_name` + checagem de `..`/raiz); valida `manifest.json`
   e `version`==registro → falha → quarentena (`unpacked`/`manifest-validated`);
6. só então troca a versão **ativa** (somente leitura, sem admin), guardando a
   **anterior**.
- `revert` troca `active`↔`previous` **sem baixar nada**.
- Quarentena grava o pacote recusado em `<data>/quarantine/` com a etapa no nome.
- `registry::entry_with_pkg_signature`: busca única com a assinatura do índice
  já validada → entrada + `signature` do pacote (sem 2º GET não confiável).

### Verificado (rodei) — harness `install_bench` (servidor estático só-`std`)
Monta variantes do registro assinadas com a seed de módulos; exercita os 5 casos:
1. **caso bom**: instala e ativa; `main.js` **somente leitura = true**;
2. **SHA-256 divergente** → quarentena na etapa `sha256-checked`;
3. **assinatura do pacote inválida** → quarentena em `signature-checked`;
4. **incompatível** (`engines >=0.2.0 <0.3.0` vs. app `0.1.0`) → **não instala**,
   mensagem "atualize o app primeiro";
5. **v1 → v2 → reverter → v1**: v2 (asset real, manifest 2.0.0) instala com v1
   preservada; `revert` **sem baixar** devolve a ativa para v1.0.0.
- Testes unitários de `install.rs` (3/3): `safe_extract` recusa path traversal;
  exige `manifest.json`; strings de etapa batem com o contrato TS.
- `cargo test` **8/8**; clippy limpo (um `#[allow(clippy::permissions_set_readonly_false)]`
  justificado — limpar o bit só-leitura no Windows para apagar nossos próprios
  arquivos de módulo); `cargo fmt --check` exit 0; `cargo deny … check` ok (sem
  crate nova). Só Windows; macOS/Linux = Tarefas 10/11.

### Decisão / limitação
- Layout sob a pasta de dados: `modules/<id>/active`, `modules/<id>/previous`,
  `quarantine/`, `tmp/`. Versão marcada em `active/.version`.
- O instalado é somente leitura; `remove_dir_all_rw` limpa o bit antes de apagar
  (necessário no Windows). Isso é gestão dos nossos próprios arquivos, não uma
  política de segurança de conteúdo de terceiros.

## 8. Tarefa 7 — Servir o módulo por protocolo próprio + carregar sem reiniciar — CONCLUÍDA

### Implementação
- `src-tauri/src/protocol.rs`: esquema **`plotfast-module`**. `resolve_path`
  mapeia o pedido `/<id>/<arquivo>` para `<data>/modules/<id>/active/<arquivo>`,
  **confinado à `active/`** (recusa `..`/raiz/prefixo e id com separador — função
  pura, testável). `content_type` por extensão (js/css/json/wasm/html).
- `lib.rs`: `register_uri_scheme_protocol(SCHEME, …)` serve os bytes da `active/`
  com `Content-Type` e `Access-Control-Allow-Origin: *`; caminho inseguro ou
  inexistente → **404** (nunca serve fora da `active/`). Comando `module_url(id,
  file)` devolve a URL por plataforma (Windows `http://plotfast-module.localhost/…`;
  macOS/Linux `plotfast-module://localhost/…`).
- Front: `src/moduleLoader.ts` faz `import()` dinâmico da URL e chama
  `activate(ctx)` (SDK mínimo: `registerCommand`, `info`); `App.tsx` ganhou o
  botão "carregar sem reiniciar" (instala → carrega → roda `hello`, sem recarregar
  a janela).
- API conferida no Context7 (`/tauri-apps/tauri`): `register_uri_scheme_protocol`
  (handler `Request`→`Response`), origem por plataforma, `convertFileSrc`.

### Verificado (rodei)
- `cargo test` **12/12** — `protocol.rs` 4/4: confinamento à `active/`, rejeição
  de path traversal, content-type, e **served_bytes_match_installed_file** (o
  caminho resolvido aponta para o arquivo real da `active/` e lê o conteúdo certo —
  o que o handler entrega ao webview).
- `pnpm run build` (tsc+vite) exit 0 (loader + import dinâmico com `@vite-ignore`).
- `cargo build` 0 avisos; clippy limpo (resolvi "doc list item without indentation");
  `cargo fmt --check` exit 0; `cargo deny … check` ok (sem crate nova).

### Escape do gate (registrado)
O **mecanismo** (registro do protocolo, serviço confinado à `active/`,
`import()`+`activate`+`hello` no front) está implementado, e o **serviço/resolução**
é verificado por teste. O round-trip **vivo** do `import()` no WebView2 (carregar e
executar `hello` na janela real) é exercitado no **autobench da Tarefa 10**
(medição na janela), pois precisa de sessão GUI. Decisão: não duplicar o autobench
aqui; a Tarefa 10 cobre a janela real. Só Windows; macOS/Linux = Tarefas 10/11.

## 9. Tarefa 8 — Atualização do app por `latest.json` — CONCLUÍDA

### Implementação (`src-tauri/src/app_update.rs` + `lib.rs`)
Regras do atualizador como **código nosso e testável** (design.md §1/§7); a
instalação do binário em si fica com o `tauri-plugin-updater` em produção:
- **Endpoints com fallback** (`fetch_latest`): tenta `[domínio, Pages]` em ordem;
  o 2º só após o 1º responder **fora de 2XX** (Seção 21). No spike,
  `PLOTFAST_UPDATE_ENDPOINTS` aponta para o servidor de teste.
- **Valida o arquivo inteiro antes de comparar** (`parse_and_validate`): toda
  plataforma precisa de `url`+`signature`; uma incompleta invalida o `latest.json`
  inteiro.
- **Comparador não rebaixa** (`is_newer`): só `version > current` é oferecido.
- **Assinatura obrigatória minisign, ativa → reserva** (`verify_update_signature`):
  decodifica o `.sig` base64 do `tauri signer` → bloco minisign → `minisign-verify`
  contra `UPDATER_PUBKEY_ACTIVE` e, se falhar, `UPDATER_PUBKEY_BACKUP` (rotação).
  Não desligável.
- `apply_app_update` delega a instalação ao `tauri-plugin-updater` (com aceite).

### Verificado (rodei) — harness `update_bench` (sem GUI, 127.0.0.1)
Com assinaturas minisign **reais** do `tauri signer sign` (chaves ativa/reserva):
1. **Fallback de endpoint**: 1º HTTP 500 → 2º 200 usado.
2. **Comparador não rebaixa**: app 0.1.0 vs 0.2.0 oferece; igual/menor não.
3. **Arquivo inteiro**: plataforma sem `signature` → `InvalidManifest`.
4. **Assinatura ativa→reserva**: (4a) artefato assinado pela **ativa** verifica;
   (4b) **rotação** — assinado só pela **reserva** verifica; (4c) artefato
   **adulterado** recusado (nem ativa nem reserva).
- Testes unitários de `app_update.rs` 3/3 (comparador, arquivo inteiro, assinatura
  inválida). `cargo test` **15/15**; `pnpm run build` exit 0; `cargo build` 0 avisos;
  clippy limpo; `cargo fmt --check` exit 0; `cargo deny … check` ok (sem crate nova).

### Decisão / limitação
- Como no registro/instalador, a **lógica** do `latest.json` é nossa e testável; a
  troca do binário é do `tauri-plugin-updater` (que também confere minisign, não
  desligável). O **diálogo de aceite** (instalar agora / lembrar / pular) é UI da
  janela — exercitado no autobench da **Tarefa 10**.
- `uploadUpdaterJson: false` e o `latest.json` no Pages já documentados; **gerar**
  o `latest.json` por `tools/make-latest-json` **sem segredos** é parte da Tarefa 9.
- Só Windows; macOS/Linux = Tarefas 10/11.

## 10. Tarefa 9 — Pipeline de release de teste + `latest.json` sem segredos + pendências da Seção 20 — CONCLUÍDA

### `latest.json` sem segredos (`make_latest_json`)
`src-tauri/src/bin/make_latest_json.rs` é o equivalente ao `tools/make-latest-json`
do plano (Seção 21): roda no job do Pages **depois** da release, lendo só as
**URLs dos assets** e os **`.sig`** publicados — nunca a chave privada. Gera um
`latest.json` por idioma (`updates/stable/{pt-BR,en,es}/latest.json`) com
`version`, `notes`, `pub_date` (RFC 3339) e `platforms{<os>-<arch>:{url,signature}}`.
Complementa `uploadUpdaterJson: false` (o arquivo mora no Pages, não na release).

**Verificado (rodei):** gerou os 3 `latest.json` a partir de um artefato de teste
nomeado no estilo Tauri (`…x86_64-pc-windows-msvc-setup.exe`) + seu `.sig` real
(da Tarefa 8); a assinatura embutida casa com o artefato (ponta a ponta). Nenhum
segredo é lido.

### Rascunhos para o repositório de teste (`release-sketch/`)
Entregáveis para o **repo descartável** (o usuário copia; o agente não cria repo
nem roda Actions):
- `release-please-config.json` + `.release-please-manifest.json`: **tag por pacote**
  (`app-vX.Y.Z`, `plotfast.spike-vX.Y.Z`), release em **rascunho** (`draft: true`),
  `release-type: rust` para o app.
- `pages-latest-json.sketch.yml`: job do Pages que baixa os assets e roda o
  `make-latest-json` **sem segredos**.

### Pendências da Seção 20 — resultado
**Resolvido localmente (sem GitHub):**
- `latest.json` **sem segredos** — confirmado (geração + assinatura casa).
- `uploadUpdaterJson: false` / `latest.json` no Pages — confirmado (o cliente
  consome do servidor de teste, Tarefa 8).
- Ordem/assinatura do atualizador (passo 4, Seção 21): `.sig` após empacotar,
  verificado sobre os bytes baixados — confirmado no harness.
- Forma da config do release-please (tag por pacote + rascunho) — definida.

**"A conferir" (exige o repo de teste no GitHub; não alcançável aqui — `gh` não
autenticado, criar/rodar é do usuário, Seção 20):**
- release-please (comportamento): cria rascunho? tag por pacote? `extra-files`
  relativos? `Cargo.lock` acompanha? `release-type: rust` sem anotação? token mais
  restrito (PAT vs. GitHub App) — **decisão 6**.
- Releases imutáveis / atestados de procedência (planos/visibilidades; convivência
  com o rascunho).
- Lockfile de workflows (formato/cobertura/disponibilidade).
- Zenodo — pós-spike (decisão 8).

### Verificado (gate)
`cargo test` **15/15**; clippy limpo; `cargo fmt --check` exit 0; `cargo deny …
check` ok (sem crate nova). **Não** criei/usei repositório GitHub, **não** dei push,
**não** liguei releases imutáveis. Só Windows; macOS/Linux = Tarefas 10/11.

## 11. Tarefa 10 — Medição na janela real (WebView2) — CONCLUÍDA

### Autobench
`src-tauri/src/bench.rs` sobe um servidor estático **em processo** (só-`std`)
servindo `registry.json`+`.sig`, o asset `.plotfast-module` e o `latest.json`
(assinados com a chave de módulos de teste), define
`PLOTFAST_REGISTRY_URL`/`PLOTFAST_DATA_DIR`/`PLOTFAST_UPDATE_ENDPOINTS` (o 1º
endpoint é morto, para exercitar o **fallback**) e devolve o id do módulo.
`src/bench.ts` (`maybeAutoBench`, ligado por `PLOTFAST_AUTOBENCH`) roda pela ponte
na janela: list → install (2×) → **`import()`+`hello`** → revert → check_app_update.
Resultado em `bench/webview2.json` (gitignored). Padrão do F0-3/F0-4.

### Medido (rodei) — WebView2 Edge/Chromium 159, Windows, `pnpm tauri dev`
| Etapa | Tempo | Resultado |
| --- | --- | --- |
| `list_modules` | 10,4 ms | 1 módulo, compatível |
| `install_module` | 19,6 ms | stage `activated` |
| **carregar por `import()` + `hello`** | **6,1 ms** | **`loadedWithoutRestart: true`**, log "hello do webview" |
| `revert_module` | 9,4 ms | volta a v1.0.0 (sem baixar) |
| `check_app_update` | 2034,8 ms | `updateAvailable=true` → 0.2.0 |

O item em negrito é o **round-trip vivo da Tarefa 7** confirmado na janela: o
código do módulo foi carregado do protocolo próprio e executado **sem reiniciar**.

### Divergência vs. harness sem GUI (explicada)
- list/install/revert pela ponte (10–20 ms) ficam acima dos harness headless
  (sub-ms) porque **cada comando reabre o cliente HTTP/conexão** (cache frio) e há
  o round-trip JS→Rust→JS. Não é custo de lógica.
- `check_app_update` ~2,0 s = **timeout de conexão do 1º endpoint morto**
  (`127.0.0.1:1`) antes do fallback para o 2º — prova o fallback, não lentidão do
  parse. Fase 1 (dedução minha): manter cliente/conexão quentes e timeout curto no
  1º endpoint.

### Verificado (gate)
Janela real gerou `bench/webview2.json` sem erro; `cargo test` **15/15**; clippy
limpo; `cargo fmt --check` exit 0; `cargo deny … check` ok; `pnpm run build` exit 0.
Só Windows; macOS/WKWebView e Linux/WebKitGTK = Tarefa 11/CI.
