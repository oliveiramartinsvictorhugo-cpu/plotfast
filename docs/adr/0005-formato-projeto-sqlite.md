# 0005. Formato do projeto `.plotfast` baseado em SQLite

Status: Aceita, condicionada à validação em macOS e Linux
Data: 2026-12-15

## Contexto

O Spike F0-4 avaliou um projeto sintético SQLite de 200 MB, com abertura por
metadados, leitura sob demanda dos arrays, gravações incrementais e recuperação
após encerramento abrupto. O relatório está em
[`docs/spikes/F0-4-sqlite-200mb.md`](../spikes/F0-4-sqlite-200mb.md).

No Windows, o arquivo gerado mediu 200,1 MB. A abertura com validação e árvore
teve mediana de 223 ms; a árvore só de metadados levou 0,91 ms. O commit
incremental headless teve mediana de 0,158 ms. O harness passou por 45 quedas,
15 em cada ponto, sem falhas de integridade ou alteração dos dados brutos. O
WebView2 mediu 225,2 ms para abrir e montar a árvore. Os commits pela ponte
mediram 6,03 ms porque o comando reabre a conexão a cada chamada; a Fase 1 deve
manter uma conexão quente por projeto.

As medições foram feitas apenas no Windows (MSVC/WebView2). Não há resultados
executados em macOS/WKWebView ou Linux/WebKitGTK nesta revisão.

## Alternativas

1. **SQLite em arquivo único com WAL e arrays em blocos**: transações atômicas,
   recuperação integrada, consulta de metadados e leitura parcial dos arrays.
2. **Formato binário próprio**: exigiria implementar transações, recuperação,
   índices e evolução do esquema.
3. **Arquivos separados para metadados e arrays**: aumenta a complexidade de
   movimentação, consistência e recuperação de projetos.

## Decisão

Adotar SQLite como base do formato `.plotfast`, com estas diretrizes para a
implementação da Fase 1:

- `PRAGMA application_id = 0x504C4654` identifica o arquivo como projeto
  PlotFast; `user_version` registra a versão do esquema.
- Usar WAL para salvamento incremental e recuperação. O spike usou
  `synchronous=NORMAL`; a política final de durabilidade deve ser explicitada
  na implementação da Fase 1.
- Armazenar arrays em BLOBs divididos em blocos de **256 KiB**, lidos sob
  demanda. Manter os blocos **sem compressão** inicialmente; reavaliar a
  compressão na Fase 1 com perfis de dados representativos.
- Manter **uma conexão SQLite quente por projeto aberto** no núcleo, em vez de
  abrir uma conexão em cada comando.
- Tratar esta decisão como condicionada: validar build, integridade, WAL,
  recuperação e comportamento de abertura em macOS/WKWebView e Linux/WebKitGTK
  antes de considerar o formato confirmado para os três sistemas suportados.

## Consequências

- O formato oferece transações e recuperação do SQLite e permite carregar
  metadados sem materializar os arrays completos.
- A camada de projeto deve controlar ciclo de vida e checkpoint da conexão
  quente; conexões concorrentes continuam sujeitas à serialização de escrita
  do SQLite.
- A escolha de 256 KiB e ausência inicial de compressão vem de benchmark
  sintético no Windows e permanece revisável com dados representativos.
- Até a validação em macOS e Linux, compatibilidade multiplataforma é
  **a conferir**. Não interpretar este ADR como evidência de teste nesses SOs.

## Revisão

Revisar após executar os gates de F0-4 em macOS e Linux. Reabrir também se
medições com dados representativos mostrarem que outro tamanho de bloco,
compressão ou política de conexão oferece resultado melhor.
