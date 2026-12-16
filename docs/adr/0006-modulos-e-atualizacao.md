# 0006. Distribuição de módulos e atualização do aplicativo

Status: Aceita, condicionada à validação em macOS/Linux e ao ensaio no repositório descartável do GitHub
Data: 2026-12-16

## Contexto

O Spike F0-5 avaliou a distribuição de módulos `.plotfast-module` e a
atualização do aplicativo por índices JSON estáticos. O relatório e os dados
medidos estão em [`docs/spikes/F0-5-modulos-atualizacao.md`](../spikes/F0-5-modulos-atualizacao.md).

No Windows, foram exercitados a validação do `registry.json`, ETag/304,
download, SHA-256, assinatura, instalação em etapas, quarentena, reversão,
carregamento por protocolo próprio sem reiniciar e validação de atualização
por `latest.json`. O autobench na janela WebView2 mediu lista em 10,4 ms,
instalação em 19,6 ms, carregamento do módulo em 6,1 ms, reversão em 9,4 ms e
checagem de atualização em 2034,8 ms (inclui o timeout do primeiro endpoint,
antes do fallback).

As medições e testes de interface foram feitos somente no Windows/WebView2.
macOS/WKWebView e Linux/WebKitGTK ainda precisam de validação. O comportamento
de release-please, releases imutáveis/atestados e lockfile de workflows também
não foi observado em um repositório descartável real do GitHub; os rascunhos
locais não comprovam esses comportamentos.

## Alternativas

1. **Pacotes e índices assinados, servidos como arquivos estáticos**: cliente
   independente da API do GitHub; validação criptográfica antes da ativação.
2. **Instalação direta de conteúdo sem assinatura**: menor implementação, mas
   permite que conteúdo alterado seja ativado.
3. **Distribuição de módulos pela API do GitHub em tempo de execução**: acopla o
   cliente à API e à autenticação/limites do serviço.
4. **Atualização do aplicativo por mecanismo próprio**: duplicaria a troca do
   binário e a recuperação já fornecidas pelo plugin updater do Tauri.

## Decisão

Adotar o fluxo a seguir para a implementação da Fase 1, condicionado aos gates
multiplataforma e ao ensaio no repositório descartável do GitHub:

- Empacotar módulos como `.plotfast-module` (ZIP). Assinar o conjunto de bytes
  do pacote com **Ed25519**, usando `ed25519-compact`; publicar também o SHA-256
  no `registry.json` assinado. Manter chaves de módulos separadas das chaves do
  atualizador.
- O cliente consome JSON estático e assets, sem API do GitHub. Validar a
  assinatura do registro antes de confiar em seus campos; na instalação,
  conferir SHA-256 e assinatura do pacote antes de extrair/ativar. Validar
  identidade, versão e `engines.plotfast` do manifesto contra o registro e o
  app. Falhas de integridade, assinatura ou manifesto vão para **quarentena**
  com uma mensagem identificando a etapa; não ativar pacote recusado.
- Instalar em etapas, preservando a versão anterior para reversão sem novo
  download. Servir os módulos instalados por protocolo próprio do aplicativo e
  carregar o módulo sob demanda, sem reiniciar a janela.
- Atualizar o aplicativo com o `tauri-plugin-updater`, usando assinaturas
  **minisign** obrigatórias. Manter chave pública ativa e reserva para rotação;
  testar a assinatura com ambas. Privadas ficam fora do repositório e dos
  índices públicos.
- Publicar `latest.json` por canal/idioma como arquivo estático. Gerá-lo apenas
  a partir de URLs e arquivos `.sig` dos assets publicados, sem segredos, e
  configurar `uploadUpdaterJson: false`. O cliente valida o documento inteiro,
  usa fallback de endpoint e nunca oferece downgrade. A instalação requer
  aceite explícito do usuário.
- O ensaio real de release-please, imutabilidade/atestados e lockfile de
  workflows deve ocorrer em um **repositório descartável do GitHub**. A
  conclusão deste ADR não afirma que esses itens já foram confirmados.

## Consequências

- Os fluxos de módulo e atualizador têm chaves distintas e verificações
  obrigatórias antes de ativar conteúdo ou instalar um binário.
- A chave reserva permite preparar rotação sem aceitar pacotes não assinados.
  Operação, armazenamento e recuperação das chaves privadas exigem processo
  operacional próprio antes de releases de produção.
- Protocolo próprio e importação dinâmica permitem carregar módulos sem
  reiniciar; o código de módulo executa no contexto do WebView e precisa de
  permissões/SDK limitados na Fase 1.
- A decisão permanece **condicionada** até validar build, protocolo, assinatura,
  instalação e atualização em macOS e Linux e executar o ensaio de workflow no
  repositório descartável do GitHub.

## Revisão

Revisar após os ensaios multiplataforma e do repositório descartável. Reabrir se
o modelo de assinatura, a rotação de chaves ou a publicação estática exigir
mudança, ou se a revisão de segurança da Fase 1 encontrar uma fronteira de
permissões insuficiente para módulos.
