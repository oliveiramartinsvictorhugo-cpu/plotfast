# Requirements — F1-1: Monorepo real e núcleo de projeto `.plotfast`

## Objetivo

Inicializar o **monorepo de produção** do PlotFast Desktop (hoje só há esqueleto
de diretórios do marco Q0, spikes isolados e documentação) e implementar o
primeiro código de produção da **Fase 1** (marco Q1):

1. **Espinha dorsal do monorepo** — `pnpm-workspace.yaml`, `package.json` raiz,
   workspace Cargo em `apps/desktop/src-tauri/`, e os cinco pacotes
   `packages/core`, `packages/ui`, `packages/figures`, `packages/fit`,
   `packages/sdk` com esqueletos compiláveis.
2. **Ponte `PlotFastHost`** — a interface TypeScript desacoplada (ADR-0001,
   decisão 24.6) com implementação Tauri e implementação de navegador (testes e
   versão leve), por onde todo acesso a sistema de arquivos, SQLite e *sidecar*
   passa.
3. **Núcleo de projeto `.plotfast`** — abertura/validação do arquivo SQLite WAL
   com **uma conexão quente por projeto** (ADR-0005), montagem da **árvore de
   metadados** do explorador sem materializar os arrays, e a **pilha de
   desfazer/refazer** gravada na tabela `history`, que sobrevive a fechar e
   reabrir.

Esta é a tarefa `F1-1` da parte "Projeto `.plotfast`" da Fase 1 (Seção 22):
*"SQLite com salvamento automático, passos gravados, desfazer, recuperação e
migração entre versões do formato (Seção 5)"*, com critério de aceite *"Toda
ação é desfazível (conteúdo idêntico, por hash, depois de aplicar e desfazer) e
recuperação depois de fechar à força, com o projeto de 200 MB do spike 4"*.

### O que esta spec entrega e o que ela deixa para depois

Esta spec entrega a **base do núcleo** (host + ciclo de vida do projeto + árvore
+ desfazer/refazer + recuperação) sobre o monorepo real. Os comandos de domínio
que *produzem* passos, figuras e análises concretos (importação, tabela,
fórmulas, motor gráfico, ajuste) são das tarefas seguintes da Fase 1 (Seções 7,
8, 9, 11 e 26) e ficam **fora de escopo** aqui, exceto pelo mínimo necessário
para provar o ciclo aplicar/desfazer/refazer de ponta a ponta.

## Fonte autoritativa

Hierarquia (AGENTS.md §1): `docs/adr/` > `Plano (parte 3) — seção 26.md` (não
toca em persistência nem monorepo) > restante de `planejamento/plano_escrito/`.

- **ADR-0001** (Tauri 2 + ponte `PlotFastHost`): núcleo fino em Rust, interface
  TypeScript/React/Vite; *todo* acesso a FS, SQLite e *sidecar* passa pela ponte.
  Se um critério crítico da Fase 0 falhar, o Electron assume **trocando apenas a
  ponte** — por isso a ponte é uma interface, não chamadas `invoke` espalhadas.
- **ADR-0004** (MPL-2.0 em dependências transitivas): a *stack* de webview do
  Tauri arrasta MPL-2.0; a allow-list de `deny.toml` já cobre isso. Nenhuma crate
  nova sem `cargo deny` limpo e registro em `THIRD_PARTY.md`.
- **ADR-0005** (formato `.plotfast` em SQLite): diretrizes obrigatórias da Fase 1
  — `application_id = 0x504C4654`, `user_version` = versão de esquema, **WAL**
  (política de durabilidade a explicitar), arrays em **BLOBs de 256 KiB** sem
  compressão inicialmente, e **uma conexão quente por projeto** (não reabrir a
  cada comando, que foi o gargalo de 6 ms medido no spike).
- **Seção 4** (arquitetura, camadas, ponte Host, "onde cada cálculo roda") e
  **Seção 5** (modelo de dados, entidades, processamento não destrutivo,
  desfazer/refazer/recuperação, proveniência, esboço de esquema).
- **Seção 11** (o que é núcleo vs. módulo Plot): o núcleo sempre traz importar
  texto, tabela, gráfico simples, exportar, **desfazer/refazer e histórico**.
- **Steering `rust-native.md`:** núcleo Rust fino (SQLite `.plotfast`, registro
  de módulos, OAuth, chaveiro, atualizador) **atrás da ponte `PlotFastHost`**;
  nenhuma crate nova sem `cargo deny` + `THIRD_PARTY.md`.
- **Pacote de Arranque Q0** (`packages/README.md`, `apps/README.md`): o layout
  dos cinco pacotes e de `apps/desktop/` já está documentado; esta spec o
  materializa.

**Herança do Spike F0-4** (`docs/spikes/F0-4-sqlite-200mb.md`, spec
`.kiro/specs/f0-4-sqlite-200mb/`): o spike validou SQLite/WAL, mediu abertura
(mediana 223 ms, dominada pelo `integrity_check`), salvamento incremental
(mediana 0,16 ms), recuperação (45 quedas, 0 falhas) e fixou 256 KiB sem
compressão. O código do spike (`schema.rs`, `project.rs`, `tree.rs`, `save.rs`,
`recovery.rs`, `projectHost.ts`) é **referência de extração**, não produção: o
esquema do spike é esboço de medição; o esquema e a API de produção são decididos
aqui à luz dessas medições.

## Invariantes do produto aplicáveis (AGENTS.md §3)

- **Arquivo único e identificado:** `PRAGMA application_id = 0x504C4654` ("PLFT")
  e `user_version` para o esquema. Abertura rejeita quem não bate.
- **Dado bruto imutável:** `raw_file`/`dataset` nunca são reescritos; correções
  são `step`s (parâmetros, não cópias de arrays). O núcleo nunca oferece caminho
  que edite dados brutos.
- **Reversibilidade total:** *toda* ação que altera dados ou figura é um comando
  com inverso na tabela `history`; desfazer/refazer **sobrevivem a fechar e
  reabrir** e não têm limite prático.
- **Erro ausente é `"desconhecido"`, nunca zero.**
- **Massa e massa molar** vêm do usuário; o núcleo nunca as deduz de nome de
  arquivo ou cabeçalho (relevante quando `sample` ganhar escrita).
- **Privacidade:** nenhum dado real entra no repositório; os testes usam o
  `.plotfast` sintético do gerador do spike (semente fixa) ou projetos criados em
  código.
- **Abertura de arquivo não confiável:** um `.plotfast` pode ser malicioso ou
  corrompido; a abertura valida `application_id`/esquema e trata falha de
  integridade como erro claro, nunca como silêncio (Seção 4).
- **Licenças:** nenhuma crate Rust ou pacote npm novo sem `cargo deny` limpo /
  verificação de licença do JS e registro em `THIRD_PARTY.md`.

## Requisitos

### R1 — Espinha dorsal do monorepo (pnpm + Cargo)

**História:** Como desenvolvedor do PlotFast, quero um monorepo real com os
comandos da CI funcionando, para que núcleo e pacotes evoluam sem retrabalho e a
troca Kiro ↔ Codex aconteça pelo repositório.

Critérios de aceite:
1. Existe `pnpm-workspace.yaml` na raiz que inclui `apps/*` e `packages/*`, e um
   `package.json` raiz com os scripts previstos em AGENTS.md §4 (`lint`,
   `typecheck`, `test`) delegando aos pacotes.
2. Existe um **workspace Cargo** com `Cargo.toml` em `apps/desktop/src-tauri/`
   (membro do workspace; `packages/core` em Rust entra como membro se/quando
   tiver crate — ver R3). `cargo fmt --check`, `cargo clippy --workspace
   --locked` e `cargo test --workspace --locked` rodam limpos.
3. Os cinco pacotes existem com `package.json` próprio, compiláveis/typáveis:
   - `packages/core` — modelo de dados `.plotfast`, processamento não destrutivo,
     proveniência (camada TS que fala com o host; a lógica SQLite vive no Rust).
   - `packages/ui` — componentes de interface compartilhados (esqueleto).
   - `packages/figures` — motor gráfico próprio (esqueleto; ADR-0002).
   - `packages/fit` — ajuste e numérica (esqueleto).
   - `packages/sdk` — SDK de módulos (esqueleto; `api` 1).
4. `pnpm install --frozen-lockfile`, `pnpm run typecheck` e `pnpm test` passam na
   raiz; o lockfile (`pnpm-lock.yaml`) é commitado.
5. Nenhuma dependência nova (npm ou crate) entra sem registro em
   `THIRD_PARTY.md` e `cargo deny ... check` limpo no grafo com Tauri (ADR-0004).
6. O esqueleto de `apps/desktop/` **não** reaproveita os spikes como base; os
   spikes continuam isolados em `spikes/`.

### R2 — Ponte `PlotFastHost` (interface desacoplada)

**História:** Como arquiteto, quero que a interface só fale com o sistema por uma
interface `PlotFastHost`, para isolar o runtime e permitir trocar Tauri por
Electron (plano B) ou por um host de navegador nos testes, sem reescrever o
resto.

Critérios de aceite:
1. Existe uma **interface TypeScript `PlotFastHost`** (em `packages/core` ou
   `packages/sdk`, decidido no design) que declara as operações de projeto desta
   spec (ciclo de vida, árvore, aplicar/desfazer/refazer, recuperação) sem expor
   SQL nem `invoke` ao chamador.
2. Existe uma **implementação Tauri** (`TauriHost`) que traduz a interface em
   comandos Tauri contra o núcleo Rust.
3. Existe uma **implementação de navegador** (`BrowserHost` / host em memória)
   usável em Vitest e na versão leve, que satisfaz o mesmo contrato sem Tauri
   (pode usar SQLite em memória/WASM ou um backend de teste — decidido no design).
4. O webview **nunca** chama `invoke` diretamente para operações de projeto: todo
   acesso passa pela interface. Um teste de contrato roda a mesma bateria contra
   `BrowserHost` (e, onde a CI permitir, contra `TauriHost`).
5. A fronteira de privilégio é explícita: a `capabilities` do Tauri permite
   apenas os comandos do núcleo; sem conteúdo remoto, sem rede nesta fase.
6. Arrays grandes atravessam a ponte como **binário** (`ArrayBuffer`), nunca como
   JSON de números (Seção 4) — o contrato de leitura de bloco reflete isso.

### R3 — Núcleo de projeto `.plotfast`: conexão quente e ciclo de vida

**História:** Como usuário, quero abrir um projeto `.plotfast` e tê-lo utilizável
de imediato, com o app mantendo o arquivo aberto e salvando sozinho, sem reabrir
o banco a cada ação.

Critérios de aceite:
1. O núcleo Rust mantém **uma conexão SQLite quente por projeto aberto**
   (ADR-0005), com ciclo de vida explícito: abrir → usar → fechar/checkpoint. O
   estado gerenciado do Tauri guarda a conexão; comandos **não** reabrem o
   arquivo (corrige o gargalo de ~6 ms/commit medido no spike).
2. A abertura aplica os PRAGMAs de produção: `journal_mode = WAL`, a **política
   de durabilidade explícita** (`synchronous` escolhido e justificado no design —
   ADR-0005 pede isso), e valida `application_id` e `user_version`.
3. Abertura de arquivo inválido/corrompido falha com **erro claro e tipado**
   (`NotPlotfast`, `IntegrityFailed`, `SchemaTooNew`), nunca silêncio.
4. **Migração só para frente** no desenho: `user_version` controla o esquema; um
   arquivo de versão maior abre em **somente leitura** com aviso (a migração de
   dados em si pode ser stub nesta spec, mas a porta e o aviso existem).
5. Fechar o projeto faz **checkpoint** do WAL de forma controlada e libera a
   conexão; abrir outro projeto não vaza a conexão do anterior.
6. A conexão quente serializa escritas (limite conhecido do SQLite); o design
   registra como múltiplas janelas/escritas concorrentes se comportam (ao menos:
   não corromper; comportamento completo de concorrência fica para depois).

### R4 — Árvore de metadados do explorador

**História:** Como usuário, quero ver a árvore Projeto → Amostras → Medições
(agrupadas por técnica) assim que o projeto abre, sem esperar o carregamento dos
arrays grandes.

Critérios de aceite:
1. O núcleo monta a árvore **só com metadados** (amostras, medições por técnica,
   ids/contagens de dataset), **sem materializar nenhum BLOB** de array (Seção 5,
   "O explorador do projeto segue essa árvore").
2. Os arrays são lidos **sob demanda** (lazy), por bloco de 256 KiB, só quando
   pedidos (contrato `readChunk`/equivalente), devolvidos como binário.
3. A técnica "Genérica" aceita medição **sem amostra**, agrupada em "Dados
   avulsos" (Seção 11) — o modelo e a árvore acomodam isso.
4. Montar a árvore do projeto de 200 MB do spike fica em tempo interativo
   (herda a medição de ~0,9 ms só-metadados; a meta não regride de forma
   grosseira — medido, não assumido).

### R5 — Pilha de desfazer/refazer durável

**História:** Como usuário, quero desfazer e refazer qualquer ação sem limite
prático, com o estado preservado depois de fechar e reabrir o projeto.

Critérios de aceite:
1. Toda ação que altera dados/figura é gravada como **comando com inverso** na
   tabela `history` (`command`, `patch_json`, `inverse_json`), numa transação
   única (Seção 5).
2. **Desfazer** aplica o inverso do último comando ativo; **refazer** reaplica;
   ambos atualizam o ponteiro de posição do histórico de forma consistente.
3. **Idempotência verificável:** aplicar um comando e depois desfazê-lo deixa o
   conteúdo **idêntico por hash** ao estado anterior — é o critério de aceite da
   Fase 1 ("conteúdo idêntico, por hash, depois de aplicar e desfazer"). Há teste
   automatizado que compara o hash antes/depois.
4. Desfazer/refazer **sobrevivem a fechar e reabrir**: após reabrir, o ponteiro e
   a pilha continuam do ponto esperado (Seção 5, "continuam depois de fechar e
   reabrir").
5. Existe o conceito de **ponto de controle nomeado** (marca uma posição do
   histórico) no modelo, ainda que a UI completa fique para depois.
6. Uma colagem/ação em lote é **um único item** do histórico (desfazer volta tudo
   de uma vez) — o contrato de comando permite granularidade de lote.

### R6 — Recuperação após fechamento à força

**História:** Como usuário, quero que uma queda de energia ou um `kill` não
corrompa meu projeto, e que o app me diga o que recuperou ao reabrir.

Critérios de aceite:
1. Matar o processo durante uma escrita deixa o arquivo **recuperável**: ao
   reabrir, o WAL volta ao **último estado consistente** (nenhuma transação pela
   metade visível), `integrity_check` = `ok`, e o app **informa o que foi
   recuperado** (ex.: última transação não confirmada descartada).
2. A pilha `history` escrita e confirmada antes da queda está **presente e
   coerente** na reabertura (R5.4).
3. O `integrity_check` **não** roda em toda abertura (ele domina os 223 ms
   medidos): a política é rodá-lo após detecção de encerramento sujo / na
   recuperação, não no caminho feliz (achado da Tarefa 4 do spike). O design
   define como o encerramento sujo é detectado.
4. Há teste repetível de recuperação (herda o harness de kill do spike, N quedas
   em pontos diferentes; nenhuma corrompe o arquivo nem altera dados brutos).

### R7 — Qualidade, testes e handoff

Critérios de aceite:
1. Os comandos de AGENTS.md §4 rodam limpos para o que esta spec toca:
   `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, `cargo fmt --check`,
   `cargo clippy --workspace --locked`, `cargo test --workspace --locked`,
   `cargo deny ... check`.
2. Cobertura mínima: teste de contrato da ponte (R2.4), ciclo
   aplicar/desfazer/refazer com igualdade por hash (R5.3), durabilidade pós-kill
   (R6.4), abertura rejeitando arquivo inválido (R3.3).
3. `THIRD_PARTY.md` atualizado com qualquer dependência nova (driver SQLite de
   produção, utilitários); versões e SPDX registrados.
4. Ao concluir ou pausar, `tasks.md` é marcado e `docs/devlog/AAAA-MM-DD.md` é
   atualizado (Feito / Decidido / Em aberto / Próximo); descobertas relevantes em
   `docs/memory/`.
5. **Multiplataforma a conferir:** como o spike mediu só no Windows e o ADR-0005
   é condicionado a macOS/Linux, esta spec registra o que ficou validado só no
   Windows e deixa a validação dos três webviews para a CI, sem afirmar o que não
   foi medido.

## Fora de escopo (tarefas seguintes da Fase 1+)

- Importação real (arquivo, colagem, Excel, perfis de instrumento) — Seção 7.
- Tabela (`Glide Data Grid`), fórmulas e estatística — Seção 11, tarefas F1-x.
- Motor gráfico, exportação, hotbar e quebra de eixo — Seções 8 e 26.
- Ajuste de curvas e os três motores — Seção 9.
- Gerenciador de módulos, download/assinatura de `.plotfast-module` — Seção 6.
- Casca completa do app, temas, acessibilidade WCAG — Seção 10.
- Importador do JSON `plotfast-analysis-3` do HTML legado — Seção 5.
- Google Drive e sincronização — Seção 18.
- Migração de dados real entre versões de esquema (aqui só a porta + aviso).
- Compressão dos BLOBs (ADR-0005 mantém sem compressão; reavaliar com dados
  representativos, fora desta spec).
- Criptografia do arquivo.
