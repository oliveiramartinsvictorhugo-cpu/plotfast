# Requirements — Spike 4 (`F0-4`): Projeto `.plotfast` (SQLite) de 200 MB

## Objetivo
Validar que um projeto `.plotfast` (um único arquivo **SQLite**) de **~200 MB**, aberto pelo núcleo **Rust** do aplicativo **Tauri 2**, atende a três propriedades do plano (Seções 4 e 5):

1. **Abertura rápida:** o projeto abre e fica utilizável em tempo aceitável, sem carregar os arrays grandes de uma vez.
2. **Salvamento incremental:** uma alteração regrava apenas as páginas afetadas (modo **WAL**), não o arquivo inteiro.
3. **Recuperação após fechamento à força:** depois de matar o processo no meio de escritas, o projeto **reabre em um estado consistente** e informa o que foi recuperado.

Este spike mede o **caminho de persistência** e a **durabilidade**; não implementa a UI de projeto, o explorador, nem os leitores/importadores definitivos. O esquema aqui é um esboço de medição, não o esquema final — o esquema de produção é decidido na Fase 1 à luz destas medições.

## Fonte autoritativa
Hierarquia (AGENTS.md §1): `docs/adr/` > `Plano (parte 3) — seção 26.md` (não toca em persistência) > `PlotFast Desktop — plano de criação.md` **Seção 4** (Spikes da Fase 0; "um banco malicioso pode ser aberto por engano") e **Seção 5** (modelo de dados, SQLite como formato de arquivo, WAL, não destrutivo, histórico com inverso, esboço de esquema). Steering `rust-native.md`: núcleo Rust fino (SQLite `.plotfast`) atrás da ponte `PlotFastHost`; nenhuma crate nova sem checagem de licença (`cargo deny`) e registro em `THIRD_PARTY.md`.

Enunciado do gate (Seção 4, tabela de Spikes, linha 4): *"Um projeto .plotfast (SQLite) de 200 MB abre e salva rápido? — Salvamento incremental e recuperação após fechar à força."* O spike 4 também **mede o desempenho com arrays em BLOBs divididos em blocos e define a compressão** (Seção 5, após o esboço de esquema).

## Invariantes do produto aplicáveis
- **Arquivo único e identificado:** `PRAGMA application_id = 0x504C4654` ("PLFT") e `user_version` para o esquema (Seção 5). O arquivo precisa ser reconhecível como `.plotfast`.
- **Gravação atômica e incremental:** modo **WAL**; uma queda regrava só as páginas alteradas e não corrompe o projeto (Seção 5, "Por que SQLite").
- **Dado bruto imutável:** `raw_file`/`dataset` nunca são editados; correções são `step`s (parâmetros, não cópias de arrays). O spike exercita escrita de novos passos/figuras, nunca reescrita dos dados brutos (Seção 5, "Processamento não destrutivo").
- **Reversibilidade:** cada ação é um comando com seu inverso na tabela `history`; desfazer/refazer **sobrevivem a fechar e reabrir** (AGENTS.md §3; Seção 5).
- **Erro ausente é `"desconhecido"`, nunca zero** (AGENTS.md §3) — relevante se o spike exibir qualquer métrica derivada de dados incompletos/recuperados.
- **Privacidade:** o projeto de 200 MB é **gerado sinteticamente em código**; nenhum dado bruto de fabricante, planilha privada ou nome pessoal entra no repositório (AGENTS.md §3; dados reais vão para `plotfast-test-data`).
- **Abertura de arquivo não confiável:** um `.plotfast` pode ser malicioso ou corrompido; a abertura valida `application_id`/`user_version` e trata falha de integridade como erro claro, nunca como silêncio (Seção 4, "um banco malicioso pode ser aberto por engano").
- **Migração só para frente:** fora do escopo de implementação aqui, mas a estrutura não pode impedir cópia de segurança antes de migrar nem abrir versão maior em somente-leitura (Seção 5).
- **Licenças:** nenhuma crate nova (SQLite driver, compressão) sem checagem (`cargo deny`) e registro em `THIRD_PARTY.md` (steering `rust-native.md`).

## Critérios de Aceite (Gate do Spike 4)
1. **Gerar um `.plotfast` de ~200 MB reprodutível:**
   - Um gerador determinístico (semente fixa) produz um `.plotfast` SQLite de **~200 MB** com o esboço de esquema da Seção 5, com `application_id`/`user_version` corretos e arrays grandes gravados como **BLOBs divididos em blocos** (ver `design.md` para tamanho de bloco).
   - O tamanho-alvo (±X MB, definido no `design.md`) e a composição (quantas amostras/medições/datasets, quantos pontos) ficam documentados; nenhum dado real é usado.

2. **Abertura rápida:**
   - O núcleo Rust abre o projeto e deixa a árvore do explorador (amostras → medições → datasets, **metadados apenas**) disponível em tempo aceitável, **sem** materializar os BLOBs grandes.
   - Métrica mensurável: tempo "do open à árvore pronta" abaixo de um alvo definido no `design.md` (meta de ordem de grandeza, confirmada por medição real), com os arrays carregados **sob demanda** (lazy).

3. **Salvamento incremental (WAL):**
   - Com WAL ligado, uma alteração típica (novo `step`, nova `figure`, entrada de `history`) regrava **apenas as páginas afetadas**; o custo do salvamento **não escala com os 200 MB**.
   - Evidência mensurável: tempo de commit de uma alteração pequena; crescimento do `-wal` e efeito do checkpoint; comparação explícita contra o custo de reescrever o arquivo inteiro (que o formato evita).

4. **Recuperação após fechamento à força:**
   - Matar o processo (kill, não shutdown limpo) **durante** uma transação de escrita deixa o arquivo em estado recuperável: na reabertura, o SQLite/WAL volta ao **último estado consistente** (nenhuma transação pela metade visível), a integridade passa (`PRAGMA integrity_check` = `ok`), e o app **informa o que foi recuperado** (ex.: a última transação não confirmada foi descartada).
   - O teste é **repetível** (várias execuções de kill em pontos diferentes da escrita) e nenhuma delas produz um arquivo corrompido ou dados brutos alterados.

5. **Durabilidade do desfazer/refazer entre sessões:**
   - A pilha de `history` (comando + inverso) escrita antes do kill está **presente e coerente** na reabertura, de modo que desfazer/refazer continuam do ponto esperado (Seção 5, "continuam depois de fechar e reabrir").

6. **Decisão de BLOBs em blocos e compressão:**
   - O spike **mede** o impacto do tamanho de bloco do BLOB (leitura aleatória vs. sequencial, abertura, salvamento) e **decide a compressão** dos arrays (sim/não, qual algoritmo, trade-off tamanho × tempo de abertura), registrando a escolha com números reais.

7. **Relatório final:**
   - Registrar medições reais (tamanho do arquivo, tempo de abertura, tempo de commit incremental, resultado de ≥N quedas forçadas com `integrity_check`, impacto do tamanho de bloco, decisão de compressão, plataformas cobertas e horas gastas) em `docs/spikes/F0-4-sqlite-200mb.md` e **confirmar ou reprovar** a escolha do SQLite/WAL como formato `.plotfast` (alimenta o ADR do formato de projeto, a conferir).

## Fora de escopo (reservado para a Fase 1+)
- Esquema `.plotfast` definitivo, migrações versionadas e a cópia de segurança automática antes de migrar (Seção 5).
- UI do explorador de projeto, `Glide Data Grid`, fórmulas e o módulo Plot (Seção 11).
- Leitores/importadores reais de instrumento e o importador do JSON `plotfast-analysis-3` do HTML legado (Seções 5 e 7).
- Proveniência completa / texto de Métodos, `claims/` e oráculos (Seções 5 e 19).
- Integração com Google Drive e sincronização (Seção 18).
- Concorrência entre processos/múltiplas janelas sobre o mesmo arquivo além do mínimo para validar o travamento do SQLite.
- Criptografia do arquivo e qualquer política de segurança além de validar `application_id`/`integrity_check` na abertura.
