# Design — Spike 5 (`F0-5`): Fluxo de módulos e atualização

## Escopo do Experimento
Experimento isolado de viabilidade (teto de esforço sugerido: até 2 semanas focadas). Valida **quatro coisas**, nada além (Seção 4, tabela de Spikes, linha 5):

1. **Baixar** um `.plotfast-module` a partir de um `registry.json` estático assinado servido no Pages (ou servidor estático equivalente) de um repositório de teste **descartável**.
2. **Conferir SHA-256 e assinatura** do pacote antes de ativá-lo; falha → **quarentena** com mensagem clara.
3. **Instalar** em etapas (temporária → troca da versão ativa), com a versão anterior preservada para **reverter**.
4. **Atualizar o app** pelo atualizador do Tauri lendo um `latest.json` no Pages, com assinatura obrigatória conferida antes de instalar e comparador que não rebaixa.

Fora deste spike: UI final do Gerenciador de módulos, SDK completo, assinatura de código do sistema (Authenticode/Developer ID), instaladores de produção, módulos de terceiros. Ver `requirements.md` → "Fora de escopo".

> **Nota de verificação:** A API exata do atualizador do Tauri 2 (`updater_builder().endpoints(...)`, `.pubkey(...)`, `.proxy(...)`; formato do `latest.json`; comportamento do `installMode` no Windows), do `tauri-action` (`uploadUpdaterJson`), de `tauri signer generate`/`sign`, e das crates Rust de HTTP/ZIP/assinatura está marcada **"a conferir"** nos pontos indicados. Confirmar contra a documentação oficial (Context7 / páginas do Tauri lidas em 12–13/11/2026 na Seção 21) **no início da implementação**, antes de escrever o código que depende dessas assinaturas.

## Hierarquia de autoridade seguida
`docs/adr/` (0001 Tauri 2 + ponte Host; 0005 formato de projeto) > `Plano (parte 3) — seção 26.md` (não toca em distribuição) > `PlotFast Desktop — plano de criação.md` **Seções 4, 6 e 20** > `Plano (parte 2) — seções 21 a 25.md` **Seção 21**. Decisões que este design concretiza:

- **Seção 6, "Anatomia de um pacote `.plotfast-module`":** ZIP com `manifest.json` + código da interface (ESM, CSS, workers, WebAssembly) + perfis/modelos/traduções + binários nativos por plataforma (`bin`). Campos `files`, `sha256`, `signature` dão integridade de cada arquivo e assinatura do conjunto (inspirado no Tauri updater).
- **Seção 6, "Registro e distribuição", itens 1–5:** a CI gera o pacote, calcula SHA-256 e assina com a chave de módulos; a release recebe o pacote como asset, com a versão do manifesto igual à da tag; uma ação regenera e assina o `registry.json` e o publica no Pages; o app baixa o índice com ETag, valida a assinatura, mostra os módulos, baixa o asset, e **antes de ativar** confere SHA-256 e assinatura — se falhar, **quarentena** + mensagem clara. O cliente usa **apenas JSON estático e URLs de asset**.
- **Seção 6, "Compatibilidade e atualização":** SemVer; filtro de `engines.plotfast`; reverter (versão anterior no disco); instalação por usuário, somente leitura; **sem reiniciar** (validar no spike 5).
- **Seção 21, "O que se distribui" / "Atualização do app" / "Atualização dos módulos" / "Chaves e credenciais" / "Rotação e perda da chave do atualizador":** `latest.json` por canal/idioma no Pages; `uploadUpdaterJson: false`; assinatura do atualizador sobre o arquivo final; comparador `update.version > current`; duas chaves públicas (ativa + reserva); chave de módulos separada da do atualizador.
- **Seção 20, passos 8 e 9 + decisões 6 e 8:** spike 5 no repositório descartável, vira ADR; release-please com tag por módulo e release em rascunho; chaves geradas fora do repositório.
- **Steering `rust-native.md`:** núcleo Rust fino (registro de módulos, chaveiro, atualizador) atrás de `PlotFastHost`; nenhuma crate nova sem `cargo deny check` + `THIRD_PARTY.md`.

## Arquitetura do Experimento

```
┌──────── webview (TS/React/Vite) — mínimo ───────────────┐
│  UI: "listar módulos" (do registry.json), "instalar",    │
│  "atualizar módulo", "reverter", "verificar atualização  │
│  do app", diálogo de aceite, estado de quarentena,       │
│  cronômetros / log do que foi conferido                  │
└───────────────┬──────────────────────────────────────────┘
                │ PlotFastHost (ponte TS) → invoke(...)
┌───────────────▼──────────────────────────────────────────┐
│  Núcleo Rust (Tauri 2)                                     │
│   Cliente do registro:                                     │
│     - GET registry.json (ETag) → valida assinatura (chave  │
│       pública de módulos) → lista; sem API do GitHub       │
│   Instalador de módulo (em etapas):                        │
│     - baixa asset → SHA-256 vs. registry → verifica        │
│       assinatura do ZIP → descompacta em tmp →             │
│       valida manifest + engines.plotfast → troca a versão  │
│       ativa (somente leitura) → guarda a anterior          │
│     - falha em qualquer etapa → quarentena + msg clara     │
│   Protocolo de servir módulo (asset: / plotfast-module:)   │
│   Atualizador do app (plugin updater do Tauri):            │
│     - endpoints [domínio, Pages]; lê latest.json           │
│     - valida arquivo inteiro → compara versão (não         │
│       rebaixa) → confere assinatura (ativa→reserva) →      │
│       instala com aceite                                   │
└───────────────┬────────────────────────────────────────────┘
                │ HTTPS (apenas índices estáticos + assets)
┌───────────────▼────────────────────────────────────────────┐
│  Repositório de teste descartável (Pages / estático)        │
│   registry.json (assinado)  latest.json (por canal/idioma)  │
│   assets: exemplo.plotfast-module (+ .sig)                  │
│           app-update artefato (+ .sig)                      │
└──────────────────────────────────────────────────────────────┘
```

A verificação de assinatura e a montagem/assinatura dos índices são o coração do spike. Os **números duros** (download+verificação, instalação em etapas, atualização do app) vêm de um **harness em Rust sem GUI** (reprodutível em CI); a casca Tauri existe para exercitar o caminho pela ponte e o diálogo de aceite. O servidor estático pode ser o Pages do repositório descartável ou um servidor estático local **fiel** (mesmos ETag/URLs/JSON) quando o Pages não estiver disponível — a escolha fica registrada no relatório.

## Decisões de design a medir

### 1. Chaves de assinatura de teste (duas, independentes)
- **Chave do atualizador:** par gerado por `tauri signer generate -w <arquivo>` com senha (**assinatura obrigatória**, Seção 21). A **pública** entra no `tauri.conf.json` do app de teste; a **privada** só no ambiente local do harness/CI de teste, **nunca** versionada.
- **Chave de módulos:** par separado (assina cada `.plotfast-module` e o `registry.json`). Algoritmo e ferramenta **a conferir**: avaliar reutilizar o esquema do `tauri signer` (minisign/ed25519) para a assinatura de módulos vs. uma crate dedicada (ex.: `ed25519-dalek` + `minisign`-compatível). Registrar a escolha com justificativa e `cargo deny`.
- **Rotação (ensaio):** gerar também uma **reserva** de cada chave; o app de teste embute **duas** públicas (ativa + reserva). O harness assina uma versão com a reserva e confirma o fallback. *(API `updater_builder().pubkey(...)` e o ponto de falha da conferência: a conferir)*
- **Invariante:** vazamento de uma chave não entrega a outra; privadas fora do repo; nada em conversa/documento (AGENTS.md §5; Seção 21).

### 2. Pacote `.plotfast-module` de exemplo (mínimo)
- ZIP com: `manifest.json`; um módulo ESM + CSS triviais ("hello técnica"); um `profiles/` de exemplo; opcionalmente **um binário de teste** declarado em `bin` por tripla de plataforma (para exercitar o caminho `externalBin`, Seção 4/21). Dados sintéticos, nada real (AGENTS.md §3).
- `manifest.json` (campos mínimos da Seção 6):

```json
{
  "id": "plotfast.spike",
  "name": "Spike Module",
  "version": "1.0.0",
  "engines": { "plotfast": ">=0.1.0 <0.2.0" },
  "api": "1",
  "activationEvents": ["onCommand:plotfast.spike.hello"],
  "contributes": { "commands": [{ "id": "plotfast.spike.hello", "title": "Hello" }] },
  "dependencies": {},
  "permissions": [],
  "files": [{ "path": "main.js", "sha256": "<hex>" }],
  "sha256": "<hash do conjunto ou lista por arquivo>",
  "signature": "<assinatura do conjunto com a chave de módulos>"
}
```

- A **versão do manifesto == tag** da release do módulo (`plotfast.spike-v1.0.0`), conferida pela CI de teste (regra do Obsidian, Seção 6 item 2). O formato exato de `files`/`sha256`/`signature` (por arquivo vs. do conjunto; o que a assinatura cobre) é **decidido e registrado** no spike. *(a conferir: o que o Tauri updater assina serve de inspiração, mas a assinatura de módulo é código nosso)*

### 3. `registry.json` estático e assinado
- Campos (Seção 6, item 3): por módulo, `id`, `version`(es), faixas de compatibilidade (`engines.plotfast`), `url` do asset, `sha256`, tamanho e changelog. O índice inteiro é **assinado** com a chave de módulos (assinatura destacada, ex.: `registry.json` + `registry.json.sig`).
- O cliente: `GET` com **ETag** (304 quando não mudou); valida a assinatura **antes** de confiar em qualquer campo; só então lista e, por escolha do usuário, baixa o asset. **Sem API do GitHub** — apenas JSON estático e URLs de asset (Seção 6, item 4; invariante "nenhum conteúdo remoto").

### 4. Verificação de integridade e caminho de quarentena
Ordem obrigatória na instalação do módulo (Seção 6 item 5; Seção 21 "Instalação em etapas"):

1. Baixar o asset para uma **pasta temporária**.
2. Conferir **SHA-256** do arquivo baixado contra o valor do `registry.json`.
3. Conferir a **assinatura** do conjunto com a **chave pública de módulos**.
4. Descompactar o ZIP em tmp; validar `manifest.json` (campos mínimos; `version` SemVer; `engines.plotfast`).
5. Conferir **filtro de compatibilidade**: `engines.plotfast` cobre a versão do app de teste? Se não, **não instala** e sugere atualizar o app.
6. **Só então** mover para a pasta de dados do usuário e tornar a versão ativa (somente leitura), guardando a anterior.

Qualquer falha em 2–5 → o pacote vai para **quarentena** (pasta separada), o módulo **não** é ativado, e a UI mostra **mensagem clara** (qual etapa falhou). O teste exercita: caso bom; **hash adulterado** (etapa 2); **assinatura inválida** (etapa 3); **incompatível** (etapa 5).

### 5. Instalação em etapas, pastas e reversão
- **Pastas** (dedução minha, a confirmar no spike): `modules/<id>/<version>/` para a versão ativa, `modules/<id>/previous/` para a anterior, `quarantine/` para pacotes recusados, tudo sob a pasta de dados do usuário; **somente leitura** após instalado; **sem administrador**.
- **Reverter:** "Voltar à versão anterior" reativa a `previous` **sem baixar nada** (Seção 6/21). Teste: instala v1 → atualiza v2 → reverte v1.
- **Módulo em uso:** a troca de versão só com as "abas" do módulo fechadas (dedução minha, Seção 21) — no spike basta confirmar o ponto de troca; a UI de abas é da Fase 1.

### 6. Servir o módulo sem reiniciar
- O núcleo serve os arquivos do módulo por um **protocolo próprio** (ex.: `asset:`/custom protocol do Tauri) e carrega o código **sob demanda** (Seção 6, "Sem reiniciar — validar no spike 5"). *(nome/registro do protocolo custom: a conferir na doc do Tauri)*
- Gate: instalar/ativar o módulo de exemplo e carregá-lo **sem reiniciar** o app. Se não for alcançável, registrar o motivo e a decisão no relatório.

### 7. Atualizador do app (`latest.json`)
- **Endpoints:** dois endereços (`[domínio, Pages]`); o segundo só é tentado após resposta fora de 2XX (Seção 21). No spike, os dois podem apontar para o mesmo servidor estático de teste, com um caso de erro no primeiro para exercitar o fallback.
- **`latest.json`** (formato do Tauri, a conferir): `version`, e por plataforma `<os>-<arch>` → `url` + `signature`; `notes` e `pub_date` (RFC 3339) opcionais. O app **valida o arquivo inteiro antes de comparar versões** (plataforma incompleta invalida tudo).
- **Comparador:** só aceita `version > current` — **não rebaixa**. Casos de teste: maior (oferece), igual (não oferece), menor (não oferece).
- **Assinatura:** confere com a pública do atualizador (ativa → reserva) **antes de instalar**; conferência **não desligável**. Caso de teste: assinatura inválida → **recusa**, avisa e aponta a página de download; evento só no log.
- **Aceite:** diálogo com versão/tamanho/notas e módulos afetados; **instalar agora / lembrar depois / pular**. Nada instala sem aceite.
- **`uploadUpdaterJson: false`** no `tauri-action`; o `latest.json` é gerado por `tools/make-latest-json` (equivalente) **sem segredos**, lendo as URLs e os `.sig` dos assets já publicados (Seção 21).

### 8. Pipeline de release de teste (pendências da Seção 20)
A medir no repositório descartável (ou registrar como "a conferir" se o plano gratuito impedir):
- **release-please:** release como **rascunho**? **tag por pacote/módulo** (`plotfast.spike-vX.Y.Z`, `app-vX.Y.Z`)? `extra-files` relativos ao pacote? `Cargo.lock` acompanhando? **token mais restrito** (PAT vs. GitHub App)? (decisão 6).
- **Imutabilidade / atestados de procedência:** planos/visibilidades que aceitam; convivência com o rascunho do release-please.
- **Lockfile de workflows** e **assinatura do atualizador** sobre o arquivo final (passo 4 da "Ordem das assinaturas", Seção 21).
- **Zenodo:** fica para depois do spike 5 (decisão 8) — só anotar.

## Métricas e metas (confirmadas por medição)

| Métrica | Meta (ordem de grandeza, a confirmar) | Como medir |
| --- | --- | --- |
| `GET registry.json` + validação de assinatura | < ~200 ms (índice pequeno, local/Pages) | harness: tempo do GET ao "lista pronta" |
| Download + SHA-256 + assinatura do módulo de exemplo | depende do tamanho; registrar com o tamanho real | harness: por etapa |
| Instalação em etapas (tmp → ativa) | < ~1 s para o módulo de exemplo | harness + ponte |
| Reverter v2 → v1 (sem baixar) | ~instantâneo | harness |
| Verificar atualização do app (`latest.json`) | < ~500 ms | harness |
| Fallback de endpoint (1º erro → 2º) | tentado só após não-2XX | caso de teste |
| Fallback de chave (ativa falha → reserva) | conferência tenta a reserva | caso de teste |

As metas são **de ordem de grandeza**; os números reais entram em `docs/spikes/F0-5-modulos-atualizacao.md`.

## Riscos e pontos de atenção
- **Assinatura de módulo é código nosso** (diferente do updater do Tauri): escolher um esquema simples e bem documentado (ed25519/minisign) e **testar os caminhos de falha**, não só o feliz. Risco de aceitar um pacote adulterado se a ordem de verificação for frouxa.
- **Pages em repositório gratuito/privado:** imutabilidade e alguns recursos da Seção 20 podem não existir no plano gratuito; registrar como "a conferir" sem inventar comportamento.
- **`uploadUpdaterJson`** ligado por padrão no `tauri-action` **contraria** a Seção 20 (arquivo no Pages); confirmar que desligá-lo não quebra o fluxo.
- **Motor nativo (`externalBin`) na atualização:** a issue 15134 do Tauri (Seção 21) relata que o NSIS não substituiu o motor em reinstalação da mesma versão com ele em execução; o spike atualiza o app **com o motor aberto** e toda mudança no motor sai com versão nova do app. *(a conferir)*
- **Nenhuma crate nova sem `cargo deny` + `THIRD_PARTY.md`** (cliente HTTP, ZIP, verificação de assinatura). O grafo com Tauri já falha em `licenses` por MPL-2.0 (ADR-0004); reutilizar a decisão existente, não abrir nova.
- **Chaves de teste nunca viram produção** e nunca são versionadas (AGENTS.md §5).
