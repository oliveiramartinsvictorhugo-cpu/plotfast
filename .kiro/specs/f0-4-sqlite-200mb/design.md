# Design — Spike 4 (`F0-4`): Projeto `.plotfast` (SQLite) de 200 MB

## Escopo do Experimento
Experimento isolado de viabilidade (teto de esforço sugerido: até 2 semanas focadas). Valida **quatro coisas**, nada além:
1. Um `.plotfast` SQLite de **~200 MB** (gerado sinteticamente) **abre rápido** no núcleo Rust, sem materializar os BLOBs grandes.
2. Uma alteração típica faz **salvamento incremental** em **WAL** — regrava só as páginas afetadas.
3. Fechar o processo **à força** no meio de escritas deixa o arquivo **recuperável** e consistente na reabertura, com aviso do que foi recuperado.
4. Mede o impacto de **BLOBs divididos em blocos** e **decide a compressão** dos arrays (Seção 5).

Fora deste spike: esquema definitivo, migrações, UI de projeto, leitores reais, proveniência, Drive. Ver `requirements.md` → "Fora de escopo".

> **Nota de verificação:** A API exata do driver SQLite em Rust (abrir conexão, `PRAGMA journal_mode=WAL`, `wal_checkpoint`, `integrity_check`, acesso incremental a BLOB) está marcada como **"a conferir"** nos pontos indicados: o Context7 não estava conectado nesta sessão, então os nomes de método/assinatura devem ser confirmados contra a documentação do driver escolhido no início da implementação.

## Hierarquia de autoridade seguida
`docs/adr/` > `Plano (parte 3) — seção 26.md` (não toca em persistência) > `PlotFast Desktop — plano de criação.md` Seções 4 e 5. Decisões que este design concretiza:
- Seção 5, "Por que SQLite": **arquivo único**, `application_id` no cabeçalho, **gravação atômica e incremental**, **WAL**, consultável por SQL, longevidade. Avisos: escritas serializadas entre processos; banco malicioso aberto por engano (tratado na Seção 4).
- Seção 5, esboço de esquema: `sample`, `measurement`, `raw_file`, `dataset`, `step`, `analysis`, `figure`, `history` — e a frase "o spike 4 mede o desempenho com **arrays em BLOBs divididos em blocos** e **define a compressão**".
- Seção 5, "Desfazer, refazer e recuperação": cada ação é comando com inverso em `history`; **salvamento contínuo** a cada alteração em WAL; após queda, reabre no último estado consistente e **avisa o que foi recuperado**.
- Seção 4, Spike 4: "abre e salva rápido? — salvamento incremental e recuperação após fechar à força"; abertura de banco potencialmente malicioso.
- Steering `rust-native.md`: núcleo Rust fino atrás de `PlotFastHost`; nenhuma crate nova sem `cargo deny` + `THIRD_PARTY.md`.

## Arquitetura do Experimento

```
┌────────── webview (TS/React/Vite) — mínimo ─────────┐
│  UI: "gerar projeto 200 MB", "abrir", árvore (só     │
│  metadados), "aplicar alteração", "matar à força",   │
│  "reabrir + relatório de recuperação", cronômetros    │
└───────────────┬──────────────────────────────────────┘
                │ PlotFastHost (ponte TS) → invoke(...)
┌───────────────▼──────────────────────────────────────┐
│  Núcleo Rust (Tauri 2) — camada de projeto             │
│   - abrir/validar (application_id, user_version,       │
│     integrity_check)                                   │
│   - journal_mode = WAL; synchronous = NORMAL           │
│   - ler árvore (metadados) sem carregar BLOBs          │
│   - acesso incremental a BLOB (lazy, por bloco)        │
│   - transação pequena (step/figure/history) + commit   │
│   - checkpoint do WAL sob controle                     │
│   - harness de "matar à força" (subprocesso)           │
└───────────────┬────────────────────────────────────────┘
                │ arquivo único no disco
┌───────────────▼────────────────────────────────────────┐
│  projeto.plotfast  (+ -wal, -shm enquanto aberto)       │
│   SQLite; arrays grandes como BLOB em blocos            │
└──────────────────────────────────────────────────────────┘
```

A medição de durabilidade exige um **processo gravador separado** que possa ser morto (kill) no meio de uma transação; o núcleo Rust do spike atua como gravador e como leitor/validador na reabertura. A casca Tauri existe para exercitar o caminho pela ponte e cronometrar na UI, mas os números duros de durabilidade vêm de um **harness em Rust** que roda sem GUI (reprodutível em CI).

## Decisões de design a medir

### 1. Driver SQLite em Rust
- **Escolha inicial:** um driver que empacote o **SQLite oficial (C)** para garantir o comportamento documentado de WAL e `integrity_check` (ex.: `rusqlite` sobre `libsqlite3`). A alternativa pure-Rust fica como plano B se houver impedimento de licença/portabilidade.  *(assinaturas exatas: a conferir na doc do driver)*
- **Checagem obrigatória:** `cargo deny check` na crate escolhida e nas transitivas; registro em `THIRD_PARTY.md`. SQLite é domínio público; o driver Rust costuma ser MIT/Apache-2.0 (**a conferir**).
- Núcleo fino atrás de `PlotFastHost`: a UI nunca fala SQL direto; chama comandos Rust (`open_project`, `project_tree`, `apply_change`, `reopen_and_report`).

### 2. PRAGMAs de persistência (Seção 5)
- `PRAGMA application_id = 0x504C4654;` escrito na criação; **conferido na abertura** — valor errado = "não é um `.plotfast`".
- `PRAGMA user_version = <schema_version>;` para migração (só leitura se versão maior; não implementado aqui, mas registrado).
- `PRAGMA journal_mode = WAL;` — base do salvamento incremental e da recuperação.
- `PRAGMA synchronous = NORMAL;` — recomendado com WAL; durável contra queda de processo (que é o teste); perda só em queda de SO/energia (fora do escopo do kill de processo). O trade-off `NORMAL` × `FULL` é **medido** e registrado.
- `PRAGMA wal_autocheckpoint` e checkpoint manual (`PRAGMA wal_checkpoint(TRUNCATE/PASSIVE)`) — controla o crescimento do `-wal`; medir o custo. *(nomes exatos: a conferir)*
- `PRAGMA integrity_check;` na reabertura após kill — gate de "não corrompeu".

### 3. Arrays em BLOBs divididos em blocos (a medir, Seção 5)
Os arrays grandes (`dataset.data`, `raw_file.content`) não cabem bem num único BLOB gigante se o acesso for parcial. Duas formas, a comparar por medição:

| Opção | Como | Prós | Contras |
| --- | --- | --- | --- |
| **A. BLOB único por dataset** | uma linha `dataset.data` com o array inteiro | simples; leitura sequencial rápida | abertura/leitura parcial carrega tudo; salvamento reescreve o BLOB inteiro |
| **B. BLOB em blocos** | tabela `dataset_chunk(dataset_id, chunk_index, bytes)` com blocos de tamanho fixo | leitura sob demanda (lazy) por faixa; alteração local regrava poucos blocos | mais linhas; overhead de índice; escolher o tamanho de bloco |

**Escolha inicial:** **Opção B**, pois é a que a Seção 5 cita ("BLOBs divididos em blocos") e a que sustenta abertura rápida (critério 2) e salvamento incremental (critério 3). **Tamanho de bloco candidato:** 64 KiB, 256 KiB e 1 MiB — **medir** abertura, leitura aleatória e custo de commit em cada um; registrar o vencedor com números. Acesso incremental a BLOB do SQLite (`blob_open`/offset) pode evitar copiar o bloco inteiro *(API a conferir)*.
- O tamanho-alvo do arquivo (~200 MB) é atingido pela composição: ex., **N datasets × M pontos float64** mais alguns `raw_file.content` embutidos. A composição exata (quantas amostras/medições, quantos pontos por dataset) é fixada no gerador e registrada no relatório; o alvo é **200 MB ± 10 MB** (dedução minha; ajustar após a primeira geração).

### 4. Compressão dos arrays (decisão do spike, Seção 5)
Medir, por bloco, o par (razão de compressão, tempo de abertura/salvamento) para decidir:

| Opção | Efeito esperado | A medir |
| --- | --- | --- |
| **Sem compressão** | abertura/leitura mais rápidas; arquivo maior | baseline |
| **Compressão rápida por bloco** (ex.: `zstd` nível baixo, ou `lz4`) | arquivo bem menor; CPU na abertura/salvamento | se o tempo de abertura ainda cumpre o alvo |

Dados científicos (séries x/y suaves, float64) costumam comprimir bem; a decisão é "compensa?". Qualquer crate de compressão passa por `cargo deny` + `THIRD_PARTY.md`. A escolha final (incluindo "nenhuma") é registrada no relatório com os números que a justificam.

### 5. Abertura rápida (critério 2)
- Abrir a conexão + validar `application_id`/`integrity_check` é barato; o custo real é **não** carregar BLOBs.
- A "árvore do projeto" (explorador: amostras → medições → datasets) lê **apenas colunas de metadados** (`id`, `name`, `technique`, `n_rows`, contagem de blocos), nunca `content`/`data`. Consultas indexadas; `PRAGMA` de cache ajustado e medido.
- Arrays carregam **sob demanda** quando o usuário abre um dataset específico — fora do caminho crítico da abertura.
- **Métrica:** cronometrar "open → árvore pronta". Alvo de ordem de grandeza (dedução minha, a confirmar por medição): **≤ ~1 s** num disco típico para 200 MB, já que só metadados são lidos. O número real e o ambiente ficam no relatório.

### 6. Salvamento incremental em WAL (critério 3)
- Cada alteração do usuário é uma **transação pequena**: inserir um `step`/`figure` e a linha de `history` (comando + inverso). Commit grava só as páginas tocadas no `-wal`.
- **Medir:** tempo de commit de uma alteração pequena (alvo: milissegundos, independente dos 200 MB); crescimento do `-wal`; custo do `wal_checkpoint`. Comparar explicitamente com o custo hipotético de reescrever o arquivo inteiro (que o formato evita) — evidência do "incremental".
- Política de checkpoint: `wal_autocheckpoint` padrão + checkpoint manual em pontos lógicos (ex.: ao fechar). Registrar o efeito no tamanho do `-wal` e na latência percebida.

### 7. Recuperação após fechamento à força (critério 4) e durabilidade do histórico (critério 5)
- **Harness de queda:** um processo gravador inicia uma transação longa/sequência de transações e um controlador o **mata com kill** (encerramento abrupto, não `.close()`) em pontos variados: (a) antes do commit, (b) logo após o commit mas antes do checkpoint, (c) durante o checkpoint. ≥N repetições por ponto (N definido no relatório; sugestão: 10 cada).
- **Reabertura:** nova conexão; o SQLite recupera do `-wal`. Verificações: `integrity_check == ok`; nenhuma transação pela metade visível; os dados brutos (`raw_file`/`dataset`) inalterados (SHA-256 confere); a pilha de `history` coerente (a última alteração confirmada presente; a não confirmada ausente).
- **Aviso ao usuário:** o comando `reopen_and_report` devolve um resumo do que foi recuperado/descartado (ex.: "1 alteração não confirmada descartada; projeto no estado da alteração #K"). Espelha a regra da Seção 5 ("avisa o que foi recuperado").
- **Desfazer/refazer entre sessões (critério 5):** após a reabertura, exercitar desfazer e refazer lendo `history`; confirmar que continuam do ponto esperado.

### 8. Configuração Tauri
- Casca Tauri 2 mínima (como no F0-1/F0-3). O `.plotfast` fica num diretório de trabalho do spike; o caminho é validado antes de abrir (não abrir caminho fora do esperado sem necessidade).
- Nenhuma capability de rede; apenas FS local para o arquivo do projeto. O arquivo aberto é tratado como **não confiável** na abertura (valida `application_id`/`integrity_check` antes de usar).

## Layout de pastas do spike
Isolado, como no F0-1/F0-3:
```
spikes/f0-4-sqlite-200mb/
  src/                      # webview mínimo (TS/React): botões + cronômetros
  src-tauri/                # núcleo Rust do spike: camada de projeto + comandos
    src/project/            # open/validate, tree, apply_change, recovery
    src/bin/gen_project.rs  # gerador determinístico do .plotfast ~200 MB
    src/bin/crash_harness.rs# gravador que pode ser morto à força
  bench/                    # saídas de medição (JSON), gitignored
  README.md
```
Dados apenas sintéticos (gerador com semente fixa); nada vai para o repositório além de código e scripts. O `.plotfast` de 200 MB **não** é versionado (gitignore). A camada de projeto definitiva mora depois no monorepo (`apps/desktop/src-tauri/`), coberta por `rust-native.md`; aqui é descartável.

## Riscos e mitigações
| Risco | Mitigação |
| --- | --- |
| Driver SQLite pure-Rust não reproduzir exatamente o WAL/recovery do SQLite oficial | Preferir driver que empacote o SQLite C; medir recovery com o driver real; registrar no relatório/ADR |
| `synchronous=NORMAL` não durar contra kill no momento certo | Kill mata o **processo**, não o SO; WAL+NORMAL é durável contra isso (a conferir por medição); registrar o caso de queda de SO/energia como fora do escopo |
| 200 MB gerado não refletir o perfil real de dados | Documentar a composição; usar séries float64 realistas (suaves, com ruído) para a compressão não ficar irrealista; marcar como "perfil sintético" |
| `integrity_check` lento em 200 MB mascarar o tempo de abertura | Separar a medição: abertura normal (sem integrity_check pesado) vs. verificação pós-kill; registrar os dois tempos |
| Tamanho de bloco errado degradar abertura ou commit | Medir 64 KiB/256 KiB/1 MiB; escolher pelo trade-off e registrar |
| Compressão inflar o tempo de abertura além do alvo | Medir com/sem; só adotar se o alvo de abertura continuar cumprido |
| `-wal`/`-shm` órfãos ou crescimento sem limite | Medir crescimento; checkpoint manual no fechamento; documentar a política |
| Crate nova (driver, compressão) com licença incompatível | `cargo deny check`; registrar em `THIRD_PARTY.md`; sem entrada = não usa |
| Kill não atômico no Windows vs. Unix | Harness usa kill de processo da plataforma; repetir em pontos variados; medir em Windows e (CI) macOS/Linux |

## Verificação planejada
- `cargo fmt --check`, `cargo clippy --locked`, `cargo test` no `src-tauri` do spike (inclui testes da camada de projeto e do `FrameReader`/recovery).
- `cargo deny check` no grafo de dependências do spike; atualizar `THIRD_PARTY.md`.
- `pnpm exec tsc --noEmit` / `pnpm exec vite build` no frontend do spike.
- **Medição de durabilidade (scriptada, sem GUI):** rodar o `crash_harness` ≥N vezes por ponto de kill; para cada reabertura registrar `integrity_check`, SHA-256 dos dados brutos, estado do `history`.
- **Medição de desempenho:** tempo de abertura (open→árvore), tempo de commit incremental, crescimento do `-wal`, custo do checkpoint, por tamanho de bloco e por opção de compressão.
- Registrar tudo em `docs/spikes/F0-4-sqlite-200mb.md` e confirmar/reprovar SQLite+WAL como formato `.plotfast`.
