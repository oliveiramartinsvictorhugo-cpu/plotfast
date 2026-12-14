# PlotFast Desktop — plano de criação (parte 2)&#32;

Continuação de PlotFast Desktop — plano de criação (seções 1 a 20). Esta aba traz as seções 21 a 25: distribuição e atualização, roadmap, riscos, decisões do usuário e apêndices, com a mesma numeração e as mesmas regras de redação.

## 21. Distribuição e atualização

Esta seção decide como o PlotFast chega ao computador do usuário e como se mantém atualizado: formatos por sistema, a escolha dos módulos “na hora do download”, a assinatura de código, o atualizador, as versões offline e portátil, os gerenciadores de pacotes, o site e a privacidade. Ela fecha o que as seções 6, 19 e 20 deixaram para cá: o `latest.json` mora no Pages (seção 20), a seção 19 pede pacotes e instaladores assinados nos critérios de marco e o passo 9 da implantação inicial (seção 20) remete ao procedimento de chaves. As páginas do Tauri sobre o atualizador e sobre a assinatura no Windows foram lidas em 12/11/2026; as demais, em 13/11/2026.

**Recomendo instaladores nativos do Tauri (NSIS no Windows, DMG no macOS, AppImage e `.deb` no Linux), atualização pelo atualizador do Tauri com um `latest.json` por canal e por idioma no Pages, builds sem assinatura só para testadores e assinatura antes da primeira versão pública: Developer ID com notarização no macOS e, no Windows, SignPath Foundation (se a licença for aberta e sem dupla licença comercial) ou certificado OV com assinatura na nuvem.** Dois fatos pesam nessas escolhas: o serviço de assinatura da Microsoft (Azure Artifact Signing) não atende o Brasil, e o Flathub restringe código feito com IA. O que cabe ao usuário decidir está no fim da seção.

### O que se distribui

| Artefato | Para quem | Onde fica | Como é verificado |
| --- | --- | --- | --- |
| Instalador do app (núcleo e Plot genérico) | Quem instala pela primeira vez | Assets da release `app-vX.Y.Z`, imutável (seção 20) | Assinatura de código do sistema e assinatura do atualizador (arquivo `.sig`) |
| Atualização do app | App já instalado | Os mesmos assets, descritos por um `latest.json` por canal e por idioma no Pages | Chave do atualizador, conferida pelo app antes de instalar |
| Módulos (`.plotfast-module`) | O app | Assets das releases `<id>-vX.Y.Z` | Chave de módulos e SHA-256 listado no `registry.json` assinado (seção 6) |
| Índices (`registry.json` e `latest.json`) | O app e o site | Pages, regenerados no fim do job de release | O `registry.json` é assinado; no `latest.json` a assinatura está em cada pacote |
| Pacote offline do laboratório | Computadores sem internet | Pasta gerada pelo próprio app (“Preparar pacote offline”) | As mesmas conferências, mais um `SHA256SUMS.txt` |
| Versão portátil do Windows | Quem não pode instalar | ZIP do executável, nas releases do app | SHA-256 e, se houver, a assinatura do executável |
| Site e documentação | Todos | Pages | HTTPS do Pages |

### Sistemas e formatos

A página de distribuição do Tauri lista, para o Windows, instaladores e a Microsoft Store; para o macOS, o `.app`, o DMG e a Mac App Store; para o Linux, `.deb`, `.rpm`, AppImage, Flatpak, Snap e AUR. A tabela diz o que o plano usa e em que fase (marcos Q0 a Q4 na seção 19; as datas ficam na seção 22).

| Sistema | Formato | O que li | Fase |
| --- | --- | --- | --- |
| Windows (x64) | Instalador NSIS (`-setup.exe`) | Com `installMode` no padrão, instala só para o usuário atual, em `%LOCALAPPDATA%`, sem administrador; pode ser gerado fora do Windows, com ressalvas | 1 |
| Windows, para a TI | MSI (WiX), por máquina | Só pode ser criado no Windows; `bundle.windows.wix.language` gera um instalador por idioma | 2 |
| Windows ARM64 | NSIS para ARM64 | Alvo `aarch64-pc-windows-msvc`; o app é nativo, mas o instalador NSIS roda emulado em x86 | 7, por demanda |
| macOS, Apple Silicon | DMG e `.app` | Alvo `aarch64-apple-darwin`; fora da App Store pede Developer ID e notarização | 1 (testadores) |
| macOS, Intel | DMG e `.app` | Alvo `x86_64-apple-darwin`, construído no executor Apple Silicon; o aviso do GitHub diz que não haverá executor Intel depois que a imagem do macOS 15 sair de uso, no outono de 2027 | 2, em melhor esforço |
| Linux x86\_64 | AppImage | Portátil e sem depender dos pacotes do sistema; o arquivo passa de 2–6 MB para mais de 70 MB; deve ser construído no sistema mais antigo que se quer atender (a página cita Ubuntu 22.04 e Debian 12) | 1 |
| Linux x86\_64 | `.deb` | Debian e Ubuntu; a página do `.deb` não li (a conferir) | 1 |
| Linux x86\_64 | `.rpm` | Fedora e openSUSE; mesma regra do sistema mais antigo, por causa da versão mínima da glibc; assinatura GPG por variável de ambiente | 2 |
| Linux ARM64 | AppImage, `.deb` e `.rpm` | O `linuxdeploy` não faz compilação cruzada de AppImage para ARM; os executores ARM do GitHub só valem em repositório público | 7, por demanda |
| Flatpak, Microsoft Store e Mac App Store | Nenhum | Fora do plano inicial (ver “Gerenciadores de pacotes” e “Assinatura de código”) | Só por decisão do usuário |

**Mínimos de sistema.** A página de versões de webview do Tauri não fixa um mínimo de sistema para o Tauri 2. Ela diz que o WebView2 se atualiza sozinho, que o WebKit do macOS acompanha a versão do sistema (versões sem suporte da Apple deixam de receber atualizações do WebKit) e que no Linux o WebKitGTK depende da distribuição (a versão 2.36, do Ubuntu 22.04, corresponde ao WebKit 614.1.6). Proponho declarar como suportado só o que a matriz da seção 19 testa: Windows 11, macOS em Apple Silicon e Ubuntu 22.04 mais uma distribuição mais nova; o resto fica como “deve funcionar, sem teste” (dedução minha). Os mínimos reais saem do spike 1, a partir dos recursos de navegador que o motor gráfico (seção 26), os workers e o WebAssembly exigem; a página sugere mapear a versão do WebKit para a do Safari e consultar o caniuse.com.

### Instalação, pastas e desinstalação

- **Windows.** O NSIS por usuário, sem administrador, é o padrão; `perMachine` e `both` pedem administrador. O WebView2 tem cinco modos em `bundle.windows.webviewInstallMode.type`: `downloadBootstrapper` (padrão, acrescenta 0 MB e precisa de internet), `embedBootstrapper` (cerca de 1,8 MB), `offlineInstaller` (cerca de 127 MB, funciona sem internet), `fixedRuntime` (cerca de 180 MB, com o runtime num caminho próprio) e `skip` (o app não abre sem o runtime). A CI gera dois instaladores NSIS por versão: o comum, com `downloadBootstrapper`, e o do laboratório, com `offlineInstaller`. A versão mínima do WebView2 (`minimumWebview2Version`) só se fixa depois do spike 1.
- **Motor nativo.** O Tauri pede o binário com o sufixo do alvo no nome (como `nome-x86_64-unknown-linux-gnu`) e a lista em `bundle.externalBin`; a página não fala de assinar o motor, o que o F0-3 e o spike 5 ensaiam. Um relato no repositório do Tauri (issue 15134, que li sem data nem estado) diz que o instalador NSIS não substituiu o motor numa reinstalação da mesma versão com ele em execução; o ensaio do spike 5 atualiza o app com o motor aberto, e toda mudança no motor sai com versão nova do app. O motor é compilado com a biblioteca de execução do C++ ligada de forma estática (dedução minha), porque a validação do winget acusa erro quando a dependência do runtime do C++ não se resolve (página lida em 13/11/2026).
- **macOS.** O usuário arrasta o `.app` para Applications. O link `plotfast://` só funciona com o app instalado em `/Applications` (página do plugin de deep link).
- **Linux.** O AppImage roda com `chmod a+x`; se for movido, o link `plotfast://` deixa de funcionar, e o assistente do primeiro uso passa a ser o caminho principal. O `.deb` e o `.rpm` instalam em `/usr`.
- **Dados do usuário.** Projetos ficam onde o usuário os salva (seção 5); módulos e configurações ficam na pasta de dados do usuário (seção 6). O desinstalador não apaga projetos e pergunta antes de apagar módulos e configurações, com “manter” como padrão (dedução minha).

### Escolher os módulos na hora do download

A seção 6 decidiu que o assistente do primeiro uso é o caminho padrão (cartões com descrição e tamanho, instalação em segundo plano) e deixou duas melhorias para a seção 24: uma página de download com caixas de seleção e um instalador com página de componentes, só para Windows. Aqui está como a primeira se faz sem a segunda.

**Recomendo a página “Baixar” com caixas de seleção, que entrega o mesmo instalador a todos e um botão “Instalar os módulos escolhidos”, que abre o app por um link `plotfast://`; o instalador com página de componentes não entra.**

1. Na página “Baixar”, o usuário marca os módulos, ou um pacote como “Química inorgânica”, e vê o tamanho total, calculado no navegador a partir de uma cópia do `registry.json` publicada no próprio site.
2. O site detecta o sistema e oferece o instalador certo, com o SHA-256 e a lista dos outros formatos.
3. Depois de instalar, o botão “Instalar os módulos escolhidos” abre `plotfast://setup?modules=plotfast.ir,plotfast.tga`. O app abre o assistente com esses módulos marcados e pede confirmação.
4. Se o app não estiver instalado, ou o link não abrir, o assistente mostra os mesmos cartões e o usuário marca à mão.

Três detalhes de implementação:

- **O link só carrega identificadores.** O app confere cada identificador contra o registro assinado antes de baixar qualquer coisa e mostra o que vai instalar. A página do plugin avisa que um link pode ser forjado, passando o endereço como argumento de linha de comando, e que o código deve validá-lo.
- **Configuração do plugin.** O esquema vai em `plugins > deep-link > desktop > schemes`. No Windows e no Linux o registro acontece na instalação; no macOS não há registro em tempo de execução. O plugin `single-instance`, com o recurso `deep-link`, entrega o link ao app que já está aberto e tem de ser o primeiro plugin registrado.
- **Pacote do laboratório.** Em “Arquivo > Preparar pacote offline”, o usuário escolhe o sistema e os módulos; o app baixa o instalador (no Windows, o do laboratório) e os módulos, confere SHA-256 e assinaturas e grava uma pasta com um `SHA256SUMS.txt` e um `LEIA-ME`. No computador sem internet, o assistente oferece “Instalar de uma pasta”, e o `.plotfast-module` também pode ser arrastado para a janela (seção 6). O desenho é meu (dedução minha) e entra no spike 5; a alternativa, publicar um instalador completo para cada combinação de módulos, multiplicaria os arquivos.

O instalador com página de componentes (NSIS personalizado) fica de fora porque só existiria no Windows, porque os módulos mudam de versão sem novo instalador e porque a conferência de assinatura já mora no app (dedução minha). Um instalador “de rede”, que baixa os módulos escolhidos, seria um projeto à parte; só se reavalia se o assistente se mostrar insuficiente.

### Assinatura de código

Há três assinaturas independentes, e confundi-las leva a erros de projeto. A assinatura de código do sistema (Authenticode no Windows; Developer ID com notarização no macOS) diz ao Windows e ao macOS quem publicou o instalador e evita os alertas na abertura. A assinatura do atualizador (arquivo `.sig`) diz ao app já instalado que uma atualização vem de quem tem a chave. A assinatura de módulos (seção 6) diz ao app que um módulo e o `registry.json` vêm de quem tem a chave de módulos. Cada uma tem a sua chave, e o vazamento de uma não entrega as outras (dedução minha).

**Recomendo tratar a assinatura de código como condição da primeira versão pública e abrir os pedidos cedo, porque os prazos de aprovação não dependem de nós e eu não li nenhum deles (a conferir): a inscrição na Apple e, se o caminho for um certificado OV, a validação de identidade começam no marco Q0; a SignPath, que só aceita projeto já lançado, entra com a primeira versão de testadores.** O único prazo que li é o do Azure Artifact Signing (de 1 a 20 dias úteis), que não atende o Brasil. Até a primeira versão pública, as versões de testadores saem sem assinatura no Windows e com assinatura ad hoc no macOS, com o aviso e as instruções de abertura na documentação.

#### Windows

Sem assinatura, o SmartScreen alerta ao abrir o instalador baixado, e o Smart App Control, quando está ligado, pode bloquear o app; a página do Tauri diz que esse recurso só se desliga por inteiro, o que não se pode pedir a um usuário. Desde 2024 nem o certificado EV dá reputação imediata no SmartScreen, e a página recomenda assinar sempre com o mesmo certificado, para a reputação se acumular. A tabela reúne as opções.

| Opção | O que li | Custo | No plano |
| --- | --- | --- | --- |
| Azure Artifact Signing (antes Trusted Signing) | O Tauri tem guia com a ferramenta `artifact-signing-cli`. A confiança pública vale só para organizações nos EUA, no Canadá, na União Europeia, no Reino Unido, na Austrália, na Nova Zelândia, no Japão, na Coreia do Sul, em Singapura, na Suíça, na Noruega e em Israel, e para pessoas físicas nos EUA e no Canadá. O Brasil não consta, e a região Brazil South do Azure não conta para a elegibilidade. Uma issue do repositório da ação (número 42) não traz previsão de ampliar | Cerca de US$ 9,99 por mês (página de opções da Microsoft, que lista menos países que o guia rápido) | Descartado; reavaliar só se o Brasil entrar na lista |
| SignPath Foundation | Programa para projetos de código aberto. O certificado é emitido para a SignPath Foundation, que aparece como editora; há conectores para GitHub e Jenkins; os termos listam EXE e MSI. As condições vêm logo abaixo | A página que li não traz preço nem limites (a conferir) | Primeira opção, se a licença permitir |
| Certificado OV de uma autoridade certificadora | A Microsoft dá de US$ 150 a 300 por ano e diz que, desde junho de 2023, a chave fica em módulo de segurança (HSM) ou token. O guia de OV do Tauri só vale para certificados emitidos antes de 1/6/2023; para os novos, a página mostra o `signCommand` e cita a ferramenta `relic` com o Azure Key Vault | US$ 150 a 300 por ano | Segunda opção; a validação de identidade (pessoa física ou organização) e o uso do serviço de assinatura nos executores do GitHub ficam a conferir |
| Certificado EV | A Microsoft cita US$ 400 ou mais e não lista vantagem de reputação; o Tauri diz que o EV deixou de dar reputação imediata no SmartScreen em 2024 | US$ 400 ou mais | Fora do plano |
| Microsoft Store | O MSIX é gratuito e a Store assina de novo, mas o Tauri só gera EXE e MSI; listar um EXE ou MSI exige instalador offline, que se atualiza sozinho e é assinado por autoridade confiável | Sem custo de assinatura para o MSIX | Fora do plano inicial |
| Sem assinatura | O SmartScreen alerta, e o Smart App Control pode bloquear | Nenhum | Só para testadores |

Condições da SignPath Foundation, nos termos que li:

- **Licença.** Aprovada pela OSI, sem dupla licença comercial em nenhum componente e sem componente proprietário. Isso liga a escolha à decisão de licença da seção 24; um módulo fechado, vendido à parte, seria um componente proprietário (dedução minha).
- **Projeto.** Mantido e com versão já lançada, e por isso o pedido espera a primeira versão de testadores.
- **Página.** Uma política de assinatura de código, com a equipe e a privacidade, ligada às páginas inicial e de download; ela entra no site (ver “Site e documentação”).
- **Pessoas.** Autenticação em dois fatores e aprovação manual de cada release, o que combina com os aprovadores do ambiente `release` (seção 20).
- **Editora.** O certificado sai em nome da SignPath Foundation, que o Windows mostra como editora, e não o nome do grupo; um certificado OV mostraria o titular validado (dedução minha).
- **Integração.** Conectores para GitHub e Jenkins; os termos listam EXE e MSI e não citam NSIS nem DLL (a conferir).

Como a SignPath assina por pedido, com aprovação manual, ela não cabe dentro de uma única chamada de `tauri build` (dedução minha). O desenho a ensaiar no spike 5 tem etapas: construir sem empacotar, enviar o executável do app e o motor nativo, empacotar com os arquivos assinados, enviar os instaladores, baixar o resultado e só então gerar a assinatura do atualizador e os SHA-256 (ver “Ordem das assinaturas no job de release”). São duas aprovações por release, e a página do Tauri não descreve essa integração (a conferir). Com um certificado OV, a assinatura é direta, por `signCommand`, e o job fica mais simples.

#### macOS

Fora da App Store, o Tauri pede um certificado Developer ID Application e a notarização, e só o titular da conta (Account Holder) cria o certificado. O guia lista como pré-requisitos a inscrição paga no Apple Developer Program, de US$ 99 por ano (o plano gratuito não notariza), e um dispositivo Apple. A página de inscrição da Apple aceita pessoa física, exige autenticação em dois fatores e maioridade legal, e dá o preço em moeda local onde houver; não achei lista de países, então a aceitação de um titular brasileiro fica a conferir.

O job de release usa as variáveis que o guia nomeia: `APPLE_CERTIFICATE` (o `.p12` em base64), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` e `KEYCHAIN_PASSWORD`, para assinar; para notarizar, a chave da API do App Store Connect (`APPLE_API_ISSUER`, `APPLE_API_KEY` e `APPLE_API_KEY_PATH`) ou um ID Apple com senha (`APPLE_ID` e `APPLE_PASSWORD`). Recomendo a chave da API: ela não depende da senha pessoal de uma conta e se revoga sem trocar essa senha (dedução minha). O arquivo `.p8` da chave só pode ser baixado uma vez, e por isso vai para as duas cópias offline.

Para testadores, a assinatura ad hoc (`signingIdentity` com o valor `-`) só evita a mensagem de app “danificado” no Apple Silicon; o aviso de desenvolvedor não identificado continua. O testador libera o app em Ajustes do Sistema, Privacidade e Segurança, botão “Abrir Mesmo Assim”, digita a senha de login, e o botão aparece por cerca de uma hora depois da tentativa de abrir (página de suporte da Apple, lida em 13/11/2026).

O motor nativo (`externalBin`) dentro do `.app` também precisa de assinatura, e a notarização costuma exigir o runtime reforçado (hardened runtime), que pode pedir permissões (entitlements) para executar o motor; a página do Tauri não trata disso, e não li a página da Apple sobre o tema (a conferir no F0-3 e no spike 5). Há ainda um motivo a mais para assinar: o Homebrew 5.0.0 (12/11/2025) passou a tratar casks sem assinatura como obsoletos (ver “Gerenciadores de pacotes”).

#### Linux

Nas páginas que li, o Tauri trata de assinatura no Linux só para o `.rpm`: a chave GPG vai na variável `TAURI_SIGNING_RPM_KEY`, com a senha numa variável de mesmo prefixo (nome exato a conferir). Para o AppImage e o `.deb`, o plano publica o SHA-256 na página de download e conta com a assinatura do atualizador; a página do `.deb` não li (a conferir). O `.rpm` assinado entra na fase 2, junto com o formato, e a chave GPG pública vai no site.

#### Reputação e antivírus

Usar sempre o mesmo certificado importa porque a reputação do SmartScreen se acumula nele (página do Tauri). O job do Windows roda uma varredura do Microsoft Defender no instalador final antes de publicar, e uma detecção interrompe a publicação até ser analisada (dedução minha; ferramenta e comando a conferir no spike 5). Se o Defender acusar um falso positivo, a página do winget manda enviar o arquivo à equipe do Defender; o winget faz um teste dinâmico com o Defender em cada submissão (página lida em 13/11/2026).

#### Ordem das assinaturas no job de release

A ordem importa, porque qualquer alteração nos bytes de um arquivo invalida uma assinatura calculada antes (dedução minha; o spike 5 confere cada passo):

1. Compilar o app e o motor nativo para cada sistema e arquitetura.
2. Assinar o motor e o executável do app (Windows e macOS), antes do empacotamento.
3. Gerar os instaladores e assinar cada um; no macOS, notarizar o `.app` e anexar o tíquete da notarização.
4. Gerar a assinatura do atualizador (`.sig`) sobre o arquivo final, depois de todas as assinaturas anteriores.
5. Calcular os SHA-256 dos arquivos finais, montar os módulos e assinar o `registry.json` com a chave de módulos.
6. Publicar a release e, por último, o Pages (`latest.json` e `registry.json`), com a aprovação do ambiente `pages` (seção 20).

No macOS, os passos 2 e 3 são feitos pelo Tauri a partir das variáveis de ambiente; no Windows, dependem da opção escolhida. O ponto que o spike confere é o 4: a assinatura do atualizador precisa valer para o arquivo que o usuário realmente baixa.

### Chaves e credenciais de assinatura

A seção 19 guarda as chaves e os certificados num ambiente `release` com aprovadores obrigatórios, e a seção 20 diz quem aprova. A tabela lista o que existe, onde fica e o que fazer se algo se perder ou vazar. O que digo sobre a chave do atualizador vem da página do Tauri.

| Chave ou credencial | Para que serve | Onde fica | Se se perder ou vazar |
| --- | --- | --- | --- |
| Chave do atualizador (par gerado por `tauri signer generate`) | Assina os pacotes de atualização; o app só instala o que confere com a chave pública | Privada: segredo do ambiente `release` (`TAURI_SIGNING_PRIVATE_KEY` e, se houver senha, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`) e duas cópias offline. Pública: no `tauri.conf.json` | Perdida: a página diz que não se publica mais atualização para quem já instalou. Vazada: com ela e o controle do endereço de atualização, alguém serviria um pacote falso. Resposta: chave reserva (ver “Rotação e perda da chave do atualizador”) |
| Chave de módulos | Assina cada `.plotfast-module` e o `registry.json` (seção 6) | Privada: ambiente `release` e duas cópias offline. Pública: no app, com uma reserva | Troca pela reserva numa versão nova do app, e a chave antiga entra na lista de revogação (seção 6) |
| Credencial de assinatura do Windows | SignPath: o token do conector e a política de assinatura. OV: a credencial do serviço de assinatura da autoridade | Ambiente `release` | Revogar no serviço e emitir outra; no caso do OV, pedir a revogação do certificado à autoridade (a conferir) |
| Certificado Developer ID e chave da API de notarização | Assinar e notarizar no macOS | Ambiente `release` (`APPLE_CERTIFICATE` e as outras variáveis); o `.p12` e o `.p8` também ficam nas cópias offline | Revogar na conta Apple e criar outros (a conferir) |
| Chave GPG do `.rpm` | Assina o pacote RPM (fase 2) | Ambiente `release` (`TAURI_SIGNING_RPM_KEY`) | Gerar outra e publicar a nova chave pública no site |

Fora da tabela fica o token do release-please, o quarto segredo da seção 20, que não assina nada. As regras que valem para todas as chaves:

- **Geração.** As chaves do atualizador e de módulos são geradas fora do CI, num computador de confiança, com senha (`tauri signer generate -w` com o caminho do arquivo). A chave reserva é gerada junto e nunca vai ao CI: só sai do cofre offline para uma rotação.
- **Cópias.** Duas cópias offline, em mídias e lugares diferentes, e a senha num gerenciador de senhas. Quem guarda a segunda cópia, e se uma pessoa de confiança guarda uma terceira, é decisão do usuário: com um só mantenedor, perder o próprio acesso é um risco real (dedução minha).
- **Segredo não circula.** Nenhuma chave aparece no chat, neste documento, no repositório ou numa issue; a varredura de segredos da seção 19 inclui o formato das chaves do Tauri (a conferir).
- **Variáveis.** A página do Tauri diz que arquivos `.env` não funcionam para a chave do atualizador: ela tem de estar no ambiente do processo, o que o job faz a partir do segredo do ambiente `release`. Em `pubkey` vai o conteúdo da chave pública, e não o caminho do arquivo.
- **Revisão.** O CODEOWNERS (seção 20) inclui `src-tauri/tauri.conf.json` (chave pública e endereços de atualização) e o código do atualizador: trocar a `pubkey` ou os `endpoints` numa PR redirecionaria as atualizações (dedução minha).

#### Rotação e perda da chave do atualizador

A página do Tauri não traz procedimento de rotação e avisa que perder a chave impede publicar atualizações para quem já instalou. Na API do construtor do atualizador, ela inclui a troca da chave pública em tempo de execução e cita a rotação como motivo. Meu desenho (dedução minha, a ensaiar no spike 5) guarda duas chaves públicas no app: a ativa, no `tauri.conf.json`, e uma reserva, cujo par é gerado junto e fica só offline, com a parte pública no código do app desde a primeira versão pública. Se a ativa se perder ou vazar, a versão seguinte é assinada com a reserva; o app que não consegue conferir a assinatura com a ativa tenta de novo com a reserva (por `updater_builder().pubkey(...)`), e a versão nova traz outra reserva. O ponto exato em que a conferência falha e o que a API devolve entram no ensaio. Como o `latest.json` tem uma só assinatura por plataforma, cada versão é assinada por uma única chave.

| Cenário | Quem recebe a atualização sozinho | O que fazer |
| --- | --- | --- |
| Ativa perdida, sem vazamento | Quem tem a reserva embutida (toda versão pública) | Assinar a versão seguinte com a reserva, que passa a ser a ativa; gerar outra reserva; explicar nas notas da versão |
| Ativa vazada | O mesmo grupo | O mesmo, mais o aviso S1 (seção 19) e a retirada do `latest.json` até a versão nova sair. Com a chave vazada, quem também controlasse o endereço de atualização (a página exige TLS) poderia servir um pacote que o app aceitaria |
| Ativa e reserva perdidas | Ninguém | Gerar um par novo, publicar um instalador novo e avisar no site; quem já instalou reinstala à mão, porque a página não dá outra saída |
| Reserva vazada | Todos, como antes | Gerar outra reserva e embuti-la na próxima versão, assinada pela ativa |
| Troca por precaução | Todos | Como no primeiro caso, sem pressa; o ensaio do spike 5 percorre esse caminho no repositório de teste |

O comparador padrão do Tauri só aceita uma versão maior que a instalada (`update.version > current`), e o plano o mantém: um `latest.json` antigo, reposto por engano ou por alguém, não rebaixa o app (dedução minha). Voltar a uma versão anterior é publicar uma versão nova, maior, com o conteúdo da anterior (ver “Atualização do app”).

A chave de módulos é mais simples de girar, porque a conferência é código nosso: o app aceita uma lista de chaves públicas (ativa e reserva) e uma lista de chaves revogadas. Essa lista viaja com as versões do app, assinadas pela chave do atualizador, e não só no registro: quem vazou a chave de módulos poderia assinar um registro sem a própria revogação (dedução minha). Por isso as duas chaves são separadas de propósito.

### Atualização do app

O app consulta uma lista de endereços (`plugins > updater > endpoints`, no `tauri.conf.json`) para saber se há versão nova. Segundo a página do Tauri (lida em 12/11/2026), os endereços de produção exigem TLS, e o endereço seguinte da lista só é tentado depois de uma resposta fora da faixa 2XX. A resposta é um `latest.json` com `version` e, para cada plataforma (`<sistema>-<arquitetura>`), `url` e `signature`; `notes` e `pub_date` (data no formato RFC 3339) são opcionais. O app valida o arquivo inteiro antes de comparar versões, e por isso uma plataforma incompleta invalida o arquivo para todas. Antes de instalar, ele confere a assinatura com a chave pública, e a página diz que essa conferência não se desliga. No Windows o app se fecha durante a instalação, e `installMode` aceita `passive` (o padrão), `basicUi` e `quiet`.

O `tauri-action` gera um `latest.json` por conta própria e supõe que a release do GitHub é o endereço de atualização (`uploadUpdaterJson`, ligado por padrão; README lido em 13/11/2026), o que contraria a seção 20, onde o arquivo mora no Pages. O plano desliga a opção (`uploadUpdaterJson: false`) e gera os arquivos com `tools/make-latest-json`, que roda no último job, o do Pages, depois da aprovação do ambiente `pages` e sem segredos: ele lê da release já publicada os endereços dos assets e os arquivos `.sig`, confere que cada plataforma tem `url` e `signature` e grava um arquivo por canal e por idioma. Só o campo `notes` muda de um idioma para outro, e vem das notas “O que mudou” de `docs/releases/app/` (seção 20).

**Recomendo dois canais, `stable` e `beta`, verificação ao abrir o app e a cada 24 horas, nenhuma instalação sem o aceite do usuário e dois endereços de atualização desde a primeira versão pública.** O comportamento, item por item:

- **Canais.** O padrão é `stable`; o usuário escolhe `beta` em Configurações, com o aviso de que versões beta podem ter erros. Cada canal tem um `latest.json` por idioma (`pt-BR`, `en` e `es`, como nas notas da seção 20), em endereços como `updates/stable/pt-BR/latest.json` no Pages, e o app monta o endereço certo a cada verificação com `updater_builder().endpoints(...)` (API lida em 12/11/2026). O `stable` lista só versões sem sufixo de pré-lançamento, como `1.3.0`; o `beta` lista a maior entre as pré-lançadas e as estáveis (a seção 20 deixou as pré-lançadas fora do estável). A ordem é a do SemVer: `1.4.0-beta.2` vale menos que `1.4.0`, e por isso quem está no beta recebe o estável quando ele sai. Quem volta do beta para o estável espera uma versão estável maior que a sua, porque o comparador não rebaixa (dedução minha).
- **Endereços.** Os apps instalados guardam os endereços no `tauri.conf.json`, e só uma atualização entregue pelo endereço antigo pode trocá-los. Por isso a organização, o repositório e o domínio têm de estar definidos antes da primeira versão pública (seção 24), e a lista leva dois endereços: o domínio do projeto, se existir, e o do Pages, que só é tentado se o primeiro responder com erro. Se a organização ou o repositório mudar de nome, o endereço do Pages muda, e o que o GitHub faz com o endereço antigo eu não li (a conferir).
- **Verificação.** Ao abrir o app e a cada 24 horas enquanto ele estiver aberto, a menos que o modo offline esteja ligado, e também em Ajuda > Verificar atualizações (dedução minha). O que a verificação envia ao servidor está em “Privacidade e telemetria”.
- **Diálogo.** Mostra a versão, o tamanho, as notas “O que mudou” no idioma do app e os módulos afetados (item seguinte), com três ações: instalar agora, lembrar depois e pular esta versão. Nada se instala sem o aceite do usuário, e o app salva o projeto aberto antes de fechar para instalar (seção 5).
- **Módulos.** Se um módulo instalado não declara compatibilidade com a versão nova (`engines.plotfast`, seção 6), o diálogo diz quais módulos serão atualizados junto com o app e quais ficariam desativados até existir versão compatível, e o usuário pode adiar. A atualização não altera projetos, resultados nem preferências; projetos de versões antigas seguem as regras de versão do formato (seção 5).
- **Versão congelada.** Em Configurações, “Não verificar atualizações” desliga a verificação, e a política de TI (ver “Instituições e laboratórios”) pode fixar a versão. Quem precisa reproduzir uma análise com uma versão exata baixa o instalador dela: as releases são imutáveis (seção 20).
- **Falhas.** Sem rede ou com resposta inválida, a verificação falha em silêncio e o motivo vai para o log do app; o usuário só vê mensagem se pediu a verificação. Se a assinatura não conferir, o app não instala, avisa que a atualização foi recusada e aponta a página de download; o evento fica só no log do app.
- **Reversão.** Não há reversão automática. A página “Versões anteriores” do site lista cada instalador com o SHA-256, e instalar uma versão mais antiga por cima é manual (como o NSIS e o DMG se comportam nesse caso eu não li: a conferir no spike 5). Para retirar uma versão ruim, o fluxo do Pages passa a apontar o `latest.json` para a última versão boa e publica depois uma versão nova, maior, com o conteúdo da boa; quem já instalou a ruim recebe a nova pelo caminho normal (o comparador está em “Rotação e perda da chave do atualizador”).

O atualizador do app não serve a todos os formatos. A tabela diz o que o plano espera de cada um.

| Formato | Atualização dentro do app | Base |
| --- | --- | --- |
| NSIS (Windows) | Sim; o `latest.json` aponta o instalador comum, porque quem atualiza já tem o WebView2 | Li: o app se fecha durante a instalação e `installMode` escolhe a interface. O instalador do laboratório só serve à primeira instalação (dedução minha) |
| MSI (Windows, TI) | Desligada por padrão; a política de TI pode ligá-la | Dedução minha: a TI controla as versões por implantação |
| DMG e `.app` (macOS) | Sim | A conferir no spike 5, depois da notarização |
| AppImage | Sim | A conferir no spike 5; não li o que o atualizador exige no Linux |
| `.deb` e `.rpm` | Parto de que não: o app avisa e abre a página de download | A conferir |
| Flatpak | Não: o Flathub atualiza, e a verificação do app fica desligada | Dedução minha |
| winget e Homebrew | Sim, porque o gerenciador instala o mesmo instalador e o mesmo DMG | O `auto_updates` do cask fica a conferir (ver “Gerenciadores de pacotes”) |
| Portátil (ZIP) | Só avisa que há versão nova | Dedução minha |

### Atualização dos módulos

Os módulos se atualizam sem novo instalador do app (seção 6). A cada verificação, o app baixa o `registry.json` do Pages, compara com as versões instaladas e mostra “Atualização disponível” no Gerenciador de módulos.

- **Filtro de compatibilidade.** O app só oferece versões cujo `engines.plotfast` cobre a versão instalada; se não cobre, sugere atualizar o app primeiro, e um módulo só atualiza dentro da mesma major do SDK (seção 6).
- **Por escolha, não sozinho.** A atualização de módulo pergunta antes, mesmo no canal estável (dedução minha): uma correção pode mudar um número, e o usuário precisa saber disso antes de refazer uma análise. A nota “O que mudou” do módulo diz quando uma versão pode alterar resultados numéricos.
- **Instalação em etapas.** O app baixa o `.plotfast-module`, confere o SHA-256 e a assinatura com a chave de módulos, desempacota numa pasta temporária e só então troca a versão ativa; se qualquer etapa falhar, a versão anterior continua valendo. A versão anterior fica guardada, e “Voltar à versão anterior” a reativa sem baixar nada (dedução minha).
- **Módulo em uso.** O módulo só troca de versão com as abas dele fechadas; o app pede para fechá-las (dedução minha).
- **Versão ou chave revogada.** Se o registro marca uma versão, ou uma chave, como revogada (seção 6), o app desativa o módulo e oferece a versão corrigida; os dados dos projetos continuam intactos.

### Versão portátil e offline

A versão portátil e o modo offline atendem laboratórios em que nada se instala ou nada chega à internet.

- **Windows.** O ZIP traz o executável, o motor nativo e um arquivo `portable.flag`; com ele, o app guarda módulos, configurações e log numa pasta `data` ao lado do executável, e não em `%APPDATA%` (dedução minha). Não há instalador, registro do Windows nem atualizador: o app só avisa que há versão nova. O ZIP exige o WebView2 já instalado, que o Windows 11 traz e o Windows 10 pode não ter (a conferir). Uma variante com o runtime fixo dentro do ZIP (cerca de 180 MB, o tamanho que a página do Tauri dá para o modo `fixedRuntime`) fica como opção de laboratório, a ensaiar no spike 5.
- **Linux e macOS.** O AppImage já é portátil, e o `.app` roda de qualquer pasta; com `portable.flag` ao lado, os dados ficam numa pasta vizinha, nunca dentro do `.app`, para não quebrar a assinatura (dedução minha).
- **Computadores de instrumento.** Muitos são antigos, isolados e travados pelo fabricante. O plano não promete rodar neles (os mínimos saem do spike 1): o caminho recomendado é copiar os dados brutos para outro computador e analisar lá, e a importação por arquivo da seção 7 já serve a isso.
- **Modo offline.** Em Configurações, “Modo offline” desliga a verificação de atualizações, a consulta ao registro de módulos e o Drive; a análise e os módulos já instalados não dependem de internet, a instalação de módulos passa a ser só “de uma pasta” e a barra de estado mostra “offline”. Com o modo desligado, a falta de rede não trava nada: as verificações falham em silêncio (ver “Falhas”).

### Gerenciadores de pacotes

Os gerenciadores de pacotes servem a quem instala pela linha de comando e a quem implanta por script. Nenhum é necessário para a primeira versão pública, e cada um depende de uma revisão de terceiros, com prazo que o projeto não controla.

**Recomendo o winget e um tap próprio do Homebrew, os dois só depois da primeira versão pública assinada, e o Flathub só se o usuário aceitar a política de IA dele, com o manifest e a PR escritos e abertos por uma pessoa. Snap, AUR, Chocolatey, Scoop, Microsoft Store e Mac App Store não entram no plano.**

- **winget (Windows).** A submissão é uma PR em `microsoft/winget-pkgs`, com os manifests organizados por letra, editor, aplicativo e versão. As regras que li: o instalador tem de estar num endereço HTTPS direto do editor; o SHA-256 do manifest tem de ser igual ao do arquivo; a instalação tem de ser silenciosa e funcionar com e sem administrador; e o instalador não pode conter malware (a validação o executa com o Defender). O erro `Validation-VCRuntime-Dependency` aparece quando o instalador depende de um runtime do C++ que a máquina de teste não resolve. Por isso o motor leva o runtime ligado de forma estática (ver “Instalação, pastas e desinstalação”), e o mesmo cuidado vale para o executável do app, que o Rust liga ao runtime dinâmico por padrão no alvo MSVC (dedução minha; a ligação estática e o teste com o validador ficam para o spike 5). Um moderador revisa à mão, e uma PR marcada `Needs-Author-Feedback` fecha em 10 dias sem resposta. A página não menciona assinatura de código, e se ela pesa na moderação eu não sei (a conferir). O manifest aponta o instalador NSIS comum, com a opção silenciosa `/S`, no endereço fixo do asset da release, que é imutável (seção 20). A ferramenta que gera o manifest e abre a PR, e a regra do winget para PR feita com ajuda de IA, eu não li (a conferir); até lá o mantenedor abre a PR à mão a cada versão do app, depois de aprovar a release (dedução minha).
- **Homebrew (macOS).** O caminho é um tap próprio (um repositório `homebrew-plotfast` na organização, a conferir a convenção de nomes), com um cask `plotfast` que aponta o DMG da release e o SHA-256 dele. A nota de lançamento do Homebrew 5.0.0 (12/11/2025) diz que casks sem assinatura passam a ser obsoletos, que os casks do repositório oficial que falharem no Gatekeeper seriam desativados em setembro de 2026 (não li se isso já foi aplicado: a conferir) e que a opção `--no-quarantine` está obsoleta. Por isso o tap só abre com o app assinado e notarizado. O repositório oficial de casks fica para depois, quando o app tiver histórico de uso, e as regras de aceitação dele eu não li (a conferir). Falta saber como o cask declara que o app se atualiza sozinho (existe uma chave `auto_updates`, que não li) e o que o `brew upgrade` faz nesse caso: as duas vias de atualização do mesmo arquivo podem divergir, e a escolha sai do spike 5.
- **Flathub (Linux).** A página do Tauri sobre Flatpak (lida em 13/11/2026) mostra o caminho: um manifest com runtime GNOME (a página cita as versões 46 e 47 em trechos diferentes: a conferir), os geradores de fontes para Node e Rust (`flatpak-node-generator` e `flatpak-cargo-generator`) e as permissões `--socket=wayland`, `--socket=fallback-x11`, `--device=dri` e `--share=ipc`; a submissão é uma PR de um fork de `flathub/flathub`, na branch `new-pr`. Os requisitos do Flathub que li: redistribuição legal; compilação só a partir do código-fonte e sem rede; ID no formato `io.github.<organização>.<App>`; aplicativo estável; histórico de desenvolvimento e manutenção. Três pontos pedem ensaio (dedução minha): o motor nativo, com Ceres e Eigen, precisa compilar nesse build sem rede; o app usa a rede para módulos e Drive, o que pede a permissão de rede no manifest; e o sandbox muda o acesso aos arquivos do usuário, que o diálogo de arquivos do Tauri precisa atravessar.
- **Fora do plano.** Snap, AUR, Chocolatey e Scoop: não li as regras de nenhum, e o projeto não os mantém; terceiros podem empacotar o PlotFast se a licença permitir (seção 24). Microsoft Store: o Tauri só gera EXE e MSI e, para esses, a listagem apenas aponta o instalador, que tem de estar assinado por uma autoridade confiável (página lida em 13/11/2026); ela não substitui a assinatura de código. Mac App Store: não li as regras e não planejo.

A política de IA do Flathub pesa nesta decisão. A política (lida em 13/11/2026) manda divulgar código, documentação e empacotamento gerados por IA; proíbe conteúdo gerado ou assistido por IA nos manifests; proíbe que agentes de IA abram PRs de submissão ou peçam revisão por IA; e avisa que os revisores podem rejeitar sem revisar e que a reincidência leva ao banimento. Usar IA só para pesquisa, discussão e depuração não exige divulgação. O plano prevê desenvolver com o Claude Code (seção 20); então a divulgação teria de dizer que o código do PlotFast é escrito com ajuda de IA, e como os revisores tratam isso na prática eu não sei (a conferir). A decisão é do usuário (“Decisões do usuário (seção 21)”). Se ele aceitar, o manifest e a PR são escritos e abertos por uma pessoa, e o `CLAUDE.md` (seção 25) proíbe o Claude de escrever o manifest ou de abrir essa PR; se não aceitar, o Linux continua com AppImage, `.deb` e `.rpm`.

### Instituições e laboratórios (TI)

Em laboratórios e universidades quem instala é a TI, e os computadores costumam ter proxy, firewall e contas sem administrador. O plano atende isso com cinco peças.

**Recomendo o MSI por máquina na Fase 2, uma página “Para a TI” no site, uma lista de endereços medida no spike 5 e um arquivo de política que se sobrepõe às configurações do usuário.**

- **Instalação em massa.** O MSI (WiX) instala por máquina e entra na Fase 2 (“Sistemas e formatos”). As opções silenciosas são `/quiet` no MSI e `/S` no NSIS (página lida em 13/11/2026). No NSIS, `perMachine` e `both` pedem administrador; o padrão, por usuário, não pede. Sem internet, o instalador do laboratório traz o WebView2 (cerca de 127 MB a mais) e o pacote offline traz os módulos (“Escolher os módulos na hora do download”). Como a TI distribui o MSI (Intune, SCCM, scripts) eu não li; o plano entrega o arquivo e as opções silenciosas.
- **Firewall e proxy.** A lista de endereços que o app contata sai da medição do spike 5, com um proxy de inspeção, e não de memória: o endereço do Pages é conhecido, e o dos downloads dos assets das releases (suponho que o GitHub redirecione para outro domínio: dedução minha) só se confirma medindo. O atualizador do Tauri aceita um proxy (`updater_builder().proxy`, API lida em 12/11/2026); para o resto, o plano parte de que o app usa o proxy do sistema, com “Configurações > Rede > Proxy” como alternativa (dedução minha; como o webview e o cliente HTTP do Rust leem o proxy do sistema fica a conferir no spike 5).
- **Política da instituição.** Um arquivo `policy.json`, num local que usuários comuns não alteram (o caminho de cada sistema se decide na Fase 2, com o MSI), é lido ao abrir o app, e seus campos se sobrepõem às configurações do usuário, que passam a aparecer bloqueadas com “Definido pela sua instituição”. Campos previstos: `updates.mode` (`off`, `manual`, `stable` ou `beta`), `updates.pinVersion`, `network.offline`, `network.proxy`, `drive.enabled`, `modules.source` (`registry` ou `folder`) e `modules.allow` (lista de identificadores). A política só restringe, e não há servidor de gerenciamento (dedução minha). Um exemplo completo vai nos apêndices (seção 25).
- **Transparência.** Cada release publica `SHA256SUMS.txt`; os atestados de procedência do build (seção 20, a conferir) e uma lista de dependências (SBOM) em formato aberto, CycloneDX ou SPDX, a escolher no spike 5, completam o que a TI pode conferir.
- **Página “Para a TI”.** Reúne o nome do editor e do certificado, as opções silenciosas, a lista de endereços, os campos da política, a instalação sem internet, o que o app grava em disco e onde, como desinstalar e o contato de segurança. Com a SignPath Foundation, o certificado sai em nome dela (termos lidos em 13/11/2026), e liberar “por editor” liberaria também os outros projetos que ela assina; por isso a página explica a liberação por SHA-256 ou por caminho (dedução minha). O apêndice da seção 25 traz um texto curto, em português, para pedir à TI a liberação do PlotFast.

### Site e documentação

O site é a porta de entrada e a documentação de referência: é onde o usuário baixa o app, escolhe os módulos e encontra a ajuda e as notas de versão.

**Recomendo o Astro com o tema Starlight, publicado no Pages, com português como idioma padrão, inglês e espanhol por tradução gradual, busca pelo Pagefind e nenhuma análise de acesso.** Não comparei com Docusaurus, VitePress ou MkDocs. O Starlight ganha pelo que li (13/11/2026): a internacionalização se configura com `locales`, `defaultLocale` e a chave `root`; uma página sem tradução aparece no idioma padrão, com um aviso; a busca é o Pagefind; e a interface já vem em português. O site é estático, o que combina com o Pages (dedução minha).

- **Fonte.** O site mora em `apps/site/` do monorepo (a árvore da seção 20 passa a listá-lo) e é publicado no último job do fluxo de release, junto com o `registry.json` e os `latest.json`, e também por um fluxo próprio quando só a documentação muda (dedução minha). A ajuda de cada módulo, que já viaja no pacote dele (seção 6), é escrita numa pasta `help/` do módulo (a árvore passa a listá-la) e entra no site pela mesma fonte, para que o app e o site não divirjam (dedução minha). Dentro do app, “Ajuda” abre esses textos empacotados, e por isso funciona sem internet.
- **Idiomas.** O português é o padrão, e inglês e espanhol entram por tradução gradual, com o aviso do Starlight nas páginas ainda sem tradução. As notas de versão saem nos três idiomas desde a primeira release (seção 20).
- **Sem análise de acesso.** O site não usa scripts de análise nem cookies de terceiros. Quem quiser acompanhar o número de downloads usa a contagem dos assets das releases, que suponho que o GitHub exponha (a conferir).
- **Endereço.** Sem domínio próprio, o site fica em `<organização>.github.io/<repositório>`. Um domínio próprio, se existir, vai primeiro na lista de endereços do atualizador (“Atualização do app”) e se decide antes da primeira versão pública (seção 24). Se o projeto se tornar comercial, o Pages deixa de servir (seção 20), e com o domínio na frente o site e os índices mudam de hospedagem sem reinstalar o app (dedução minha).

O mapa de páginas do site:

| Página | O que traz |
| --- | --- |
| Baixar | O instalador do sistema detectado, com o SHA-256; as caixas de módulos e o botão “Instalar os módulos escolhidos” (“Escolher os módulos na hora do download”); os outros formatos, o instalador do laboratório e o ZIP portátil |
| Módulos | O catálogo, com descrição, instrumentos e formatos aceitos, estado (estável, beta ou planejado), compatibilidade e a nota “O que mudou” de cada módulo |
| Documentação | Guias por módulo (a ajuda dos módulos), formatos de arquivo por instrumento, fórmulas e métodos (seção 9), arquivos de exemplo e perguntas frequentes |
| Notas de versão | As notas de `docs/releases/<componente>/`, nos três idiomas (seção 20) |
| Versões anteriores | Os instaladores antigos, com o SHA-256 de cada um; as releases são imutáveis (seção 20) |
| Segurança | Como relatar uma vulnerabilidade, as chaves públicas do atualizador e dos módulos com a identificação de cada uma, e como conferir SHA-256 e assinaturas |
| Privacidade | O texto de “Privacidade e telemetria”, em linguagem simples |
| Política de assinatura de código | Equipe, papéis e política de privacidade; a SignPath Foundation pede essa página (termos lidos em 13/11/2026) |
| Para a TI | O conteúdo de “Instituições e laboratórios (TI)” |
| Citar | O `CITATION.cff` e como citar a versão do app e dos módulos (seção 20) |
| Contribuir | O `CONTRIBUTING.md`, como enviar arquivos de exemplo de instrumentos e como gerar o relato de problema |

### Privacidade e telemetria

**Recomendo nenhuma telemetria, nem de uso nem de erros, e um relato de problema que o usuário gera, lê e envia por conta própria.** O app é local: projetos, arquivos brutos, resultados e configurações ficam no computador, e a rede só entra pelos contatos da tabela, que se desligam pelo modo offline ou pela política da instituição (“Instituições e laboratórios (TI)”).

| Contato | Quando | O que sai | Como desligar |
| --- | --- | --- | --- |
| Verificação de atualização | Ao abrir o app e a cada 24 horas | Um pedido HTTPS ao Pages; o que o atualizador do Tauri acrescenta ao pedido (a versão e o sistema, por exemplo) eu não li, e o spike 5 confere com um proxy de inspeção | “Não verificar atualizações”, modo offline ou política de TI |
| Registro de módulos | Ao abrir o Gerenciador de módulos e a cada verificação | Um pedido HTTPS do `registry.json` ao Pages | Modo offline ou política de TI |
| Download do app ou de um módulo | Só quando o usuário aceita | Um pedido HTTPS ao asset da release | Instalar “de uma pasta” |
| Google Drive | Só depois de o usuário conectar a conta (seção 18) | Os pedidos à API do Google (seção 18) | Desconectar, modo offline ou política de TI |
| Links externos | Só quando o usuário clica | O navegador do sistema abre a página do site ou do GitHub | Não clicar |
| Relato de problema | Só quando o usuário gera o arquivo | Nada: o ZIP é gravado no computador, e o envio é do usuário | Não se aplica |

- **O que os servidores veem.** O Pages e as releases são servidos pelo GitHub, que vê o endereço IP e os pedidos de quem os acessa; a política de privacidade do GitHub para esse uso eu não li (a conferir). O projeto não opera servidor próprio (dedução minha: o Pages e as releases bastam) e não recebe dado de uso.
- **Credenciais.** Os tokens do Google ficam no chaveiro do sistema (seção 4), e não no projeto, nas configurações nem no log.
- **Relato de problema.** “Ajuda > Gerar relato de problema” grava um ZIP com as versões do app e dos módulos, o sistema operacional, o log do app e as configurações, sem credenciais. O projeto só entra se o usuário marcar, e o app mostra o conteúdo antes de gravar. O log troca o caminho da pasta pessoal por `~` (dedução minha). O usuário anexa o ZIP à issue por conta própria.
- **Dados de pesquisa e de terceiros.** Arquivos brutos e resultados podem ser confidenciais, e o app não os envia a ninguém sem a ação do usuário. Arquivos de exemplo cedidos por usuários ou fabricantes entram no repositório público só com permissão por escrito de quem os cedeu e depois de retirar o que identifique pessoas, amostras ou projetos (dedução minha).
- **LGPD.** A Lei Geral de Proteção de Dados pode se aplicar se o projeto tratar dados pessoais, por exemplo de quem relata problemas ou contribui. A página oficial da lei não abriu para mim, e por isso o plano não cita artigos nem afirma obrigações; a política de privacidade e os termos precisam da revisão de quem conheça a lei (seção 24). O texto-base da política vai nos apêndices (seção 25).

### Orçamento de tamanho

O tamanho pesa para quem tem conexão lenta, para o atualizador, que baixa o pacote inteiro (atualização incremental eu não li), e para a TI. As metas são minhas (dedução minha), e o spike 5, que gera os primeiros instaladores, as troca por números medidos; a coluna “Base” diz o que a página do Tauri informa.

| Artefato | Meta | Base |
| --- | --- | --- |
| Instalador NSIS comum | Até cerca de 40 MB | Meta minha; o WebView2 por `downloadBootstrapper` acrescenta 0 MB |
| Instalador do laboratório (WebView2 embutido) | Até cerca de 170 MB | O `offlineInstaller` acrescenta cerca de 127 MB (página do Tauri) |
| ZIP portátil do Windows | Até cerca de 45 MB | Meta minha; a variante com `fixedRuntime` acrescenta cerca de 180 MB (página do Tauri) |
| DMG | Até cerca de 50 MB | Meta minha |
| AppImage | Até cerca de 110 MB | A página diz que o AppImage passa de 2–6 MB para mais de 70 MB, e a meta parte daí |
| Módulo típico | Até cerca de 5 MB | Meta minha; sem binário nativo |
| Módulo grande | Até cerca de 20 MB | Meta minha; com binário nativo, perfis e arquivos de exemplo |

A CI registra o tamanho de cada artefato no resumo do job de release e o compara com a tabela; passar da meta é um aviso, e quem aprova a release decide (dedução minha). Como o atualizador baixa o pacote inteiro, cada atualização do app custa cerca do tamanho do instalador comum.

### Quando cada coisa entra

A tabela distribui o trabalho da seção pelos marcos de qualidade (seção 19) e pelas fases; as datas ficam na seção 22.

| Marco | Fase | O que entra |
| --- | --- | --- |
| Q0 | F0 Base | Spikes F0-1 a F0-6, com o F0-5 ensaiando assinatura, atualizador, módulos e fluxo de release num repositório de teste; chaves de assinatura geradas e guardadas offline; inscrição no Apple Developer Program; pedido do certificado OV, se a SignPath não servir; decisões de licença, organização e domínio |
| Q1 | F1 Núcleo e Plot genérico | Instaladores NSIS e AppImage sem assinatura, e DMG com assinatura ad hoc, para testadores; atualizador com chave própria e canal `beta`; página “Baixar” mínima; pedido à SignPath Foundation depois da primeira versão de testadores |
| Q2 | F2 IV, TG-DTA e DRX | Primeira versão pública, com os critérios de lançamento da seção 19: instaladores assinados e notarizados, SHA-256 e `SHA256SUMS.txt`; MSI, `.rpm` e macOS Intel em melhor esforço; winget e tap do Homebrew; site completo; pacote offline e ZIP portátil; SBOM |
| Q3 | F3 Magnetismo e nuvem | Simulacro de restauração das chaves (assinar um pacote de teste com a chave restaurada da segunda cópia offline); módulo Drive, com a página “Privacidade” e a política de TI cobrindo o Drive (`drive.enabled`) |
| Q4 | F4 a F7 | Módulos novos (RMN, EPR, Luminescência) só pelo registro, sem novo instalador do app; ARM64 e Flathub por demanda, na Fase 7 |

A primeira versão pública é a da Fase 2 (marco Q2), quando os critérios de lançamento da seção 19 rodam inteiros; a seção 22 confirma esse ponto e as datas. As versões anteriores saem só para testadores, sem assinatura no Windows e com assinatura ad hoc no macOS, com o aviso e as instruções de abertura na documentação (“Assinatura de código”).

### Decisões do usuário (seção 21)

São 16 decisões, todas com um padrão recomendado. O usuário confirma por aqui, como combinado, e a seção 24 reúne as de todo o plano.

| # | Decisão | Opções | Recomendação | Quando |
| --- | --- | --- | --- | --- |
| 1 | Assinatura no Windows | SignPath Foundation; certificado OV com assinatura na nuvem; sem assinatura | SignPath Foundation, se a licença for aberta e sem dupla licença comercial; OV como segunda opção | Depois da decisão de licença (seção 20); pedido depois da primeira versão de testadores |
| 2 | Apple Developer Program | Inscrever-se; ficar só com a assinatura ad hoc | Inscrever-se (US$ 99 por ano; a aceitação no Brasil fica a conferir) | Q0 |
| 3 | Quando começar a assinar | Já nas versões de testadores; só na primeira versão pública | Só na primeira versão pública; testadores sem assinatura no Windows e com assinatura ad hoc no macOS | Q1 |
| 4 | Onde mora o `latest.json` | No Pages; nos assets da release | No Pages, gerado por `tools/make-latest-json`, com `uploadUpdaterJson` desligado | F0-5 |
| 5 | Canal `beta` | Com canal `beta`; só `stable` | Os dois canais, com `stable` como padrão | Q1 |
| 6 | Verificação de atualizações | Ao abrir e a cada 24 horas; só ao abrir; só manual | Ao abrir e a cada 24 horas, e nunca instalar sem o aceite do usuário | Q1 |
| 7 | Versão portátil e modo offline | Com os dois; sem eles | Com os dois: ZIP portátil no Windows, `portable.flag` nos outros sistemas e modo offline | Q2 |
| 8 | Gerenciadores de pacotes | winget e tap do Homebrew; também Flathub; nenhum | winget e tap do Homebrew, depois da primeira versão pública | Q2 |
| 9 | Flathub e a política de IA | Aceitar a divulgação, com manifest e PR feitos por uma pessoa; não publicar | Não publicar por ora; reavaliar na Fase 7, por demanda | Q4 |
| 10 | Gerador do site | Astro Starlight; outro | Starlight, no Pages | Q1 |
| 11 | Nome definitivo da organização, do repositório e do domínio | Congelar antes da primeira versão pública; poder mudar depois | Congelar antes da primeira versão pública, porque os apps instalados guardam os endereços de atualização; adiantar o domínio, se for ter um | Q0 |
| 12 | Mínimos de sistema | Só o que a seção 19 testa; uma faixa mais ampla | Só o que a seção 19 testa; o resto “deve funcionar, sem teste” | Spike 1 |
| 13 | Padrão de instalação no Windows | Por usuário; por máquina | Por usuário no NSIS e por máquina só no MSI | Q1 |
| 14 | Chave reserva do atualizador | Com reserva embutida; sem reserva | Com reserva embutida desde a primeira versão pública e duas cópias offline, em lugares e com pessoas diferentes; o usuário diz quem guarda a segunda | Q0 |
| 15 | Telemetria | Nenhuma; só de erros, com consentimento | Nenhuma | Q0 |
| 16 | Revisão da privacidade e da LGPD | Por quem conheça a lei; sem revisão | Por quem conheça a lei, antes da primeira versão pública | Antes do Q2 |

### Pendências de conferência (seção 21)

O que a seção deixou como “a conferir”, por tema. Os itens do spike 5 saem do ensaio; os outros, da leitura da documentação ou da pergunta a quem entende.

- **Atualizador.** O ponto exato em que a conferência de assinatura falha e o que a API devolve, para a troca entre a chave ativa e a reserva; o que o atualizador exige no Linux e se ele atualiza o `.deb` e o `.rpm`; como o NSIS e o DMG se comportam ao instalar por cima uma versão mais antiga; o que o atualizador envia ao servidor além do pedido; se existe atualização incremental; o que o GitHub faz com o endereço antigo do Pages quando a organização ou o repositório muda de nome.
- **Assinatura no Windows.** Se a SignPath Foundation aceita o projeto e a licença escolhida, e como o fluxo de assinatura em etapas dela se encaixa no do Tauri; os prazos das aprovações; se o certificado OV com assinatura na nuvem funciona nos executores hospedados do GitHub; a ligação estática do runtime do C++ no motor e no executável do app; o que o validador do winget faz com um instalador sem assinatura.
- **Assinatura no macOS.** Se a Apple aceita a inscrição de pessoa física no Brasil; as permissões (entitlements) e o runtime reforçado para executar o motor nativo; se o motor externo precisa de assinatura e notarização à parte; como a chave da API do App Store Connect entra no fluxo.
- **Gerenciadores de pacotes.** A regra do winget para PR feita com ajuda de IA e a ferramenta que gera o manifest; se a regra do Homebrew sobre casks sem assinatura já vale e as regras do repositório oficial de casks; a chave `auto_updates`; a convenção de nomes do tap; a versão do runtime GNOME no Flatpak; como os revisores do Flathub aplicam a política de IA.
- **Link `plotfast://` e instalação.** O comportamento do link com o AppImage movido de pasta; o registro do esquema pelo MSI; a substituição do motor pelo NSIS com o app aberto (issue 15134 do Tauri); a leitura do proxy do sistema pelo webview e pelo cliente HTTP do Rust.
- **Site, privacidade e lei.** A política de privacidade do GitHub para o Pages e as releases; a contagem de downloads dos assets; a regra de uso do Pages se o projeto se tornar comercial (seção 20); a chave `root` do Starlight; a LGPD, que precisa da revisão de quem conheça a lei.
- **Tamanhos.** As metas da tabela, que saem das medições do spike 5, e o tamanho do AppImage com o motor nativo.

## 22. Roadmap

Esta seção ordena o trabalho em oito fases, de F0 a F7, liga cada uma ao marco de qualidade da seção 19 (Q0 a Q4) e aos marcos internos de cada módulo (seções 12 a 18), diz o que entra e o que fica de fora, estima o esforço e detalha os primeiros 30, 60 e 90 dias. Ela não cria critério novo: os de aceite estão na seção de cada módulo e os de lançamento na seção 19. O que ela acrescenta é a ordem, as dependências, os cortes e os prazos. As siglas são as das seções anteriores: F é a fase, Q é o marco de qualidade, “Marco 3.2” é um marco interno de módulo, E é um extra (seção 17) e D é uma etapa do Drive (seção 18).

**Recomendo executar as fases na ordem F0 a F7, com a primeira versão pública no fim da Fase 2 (marco Q2), cada fase fechada só quando os critérios do seu marco passam e este roadmap recalibrado, no fim da Fase 1, com o tempo real medido.** As estimativas são minhas, sem medição, em semanas de trabalho focado; o calendário depende da disponibilidade semanal, que é decisão do usuário (decisão 1 desta seção). Parar depois de qualquer fase deixa um produto utilizável: os módulos das Fases 3 a 7 entram pelo registro, sem novo instalador (seção 21).

### Por que esta ordem

- **Risco primeiro.** A Fase 0 gasta de 7 a 11 semanas para descobrir cedo o que pode não funcionar: o motor gráfico próprio e a exportação nos três sistemas (seção 26), motor nativo, projeto grande, fluxo de módulos e atualização, NMRium. Trocar de pilha na Fase 4 custaria muito mais do que trocar agora.
- **O que todos usam vem antes.** Projeto, importação, tabela, gráficos, exportação e ajuste vivem no núcleo e no Plot genérico (Fase 1). Nenhum módulo começa antes de o marco Q1 passar, porque cada correção do núcleo depois disso mexeria em módulos já escritos.
- **Reaproveitar antes de escrever do zero.** IV, TG-DTA e DRX já existem no HTML, com baterias de teste. Vêm antes dos módulos que partem do zero e provam o fluxo inteiro (leitor, análise, figura, módulo instalável, atualização) com o menor risco científico.
- **A primeira versão pública fecha um ciclo completo.** No fim da Fase 2 há instalador assinado, atualização, três módulos validados e página de download. É a primeira vez que gente de fora usa o app, e o que ela relatar orienta as Fases 3 a 7.
- **Um módulo por vez.** Com uma pessoa só, dois módulos em paralelo dividem a atenção e dobram a troca de contexto (dedução minha). A exceção são as esperas externas (assinatura, amostras, revisão), que andam em paralelo com o código.
- **Sem critério verificável, a fase não fecha.** Cada fase termina num marco da seção 19, com um “Pronto quando” que um teste ou uma pessoa confere.

### Mapa das fases

A tabela resume as oito fases; os detalhes de cada uma vêm adiante. O esforço está em semanas de trabalho focado, estimativa minha, sem medição.

| Fase | Marco | O que entrega | Seções | Semanas focadas |
| --- | --- | --- | --- | --- |
| F0, base mínima | Q0 | Implantação do repositório, CI nos três sistemas e os seis spikes de viabilidade, o primeiro com o protótipo do motor gráfico (seção 26) | 4, 19, 20 e 26 | 7 a 11 |
| F1, núcleo e Plot genérico | Q1 | Projeto `.plotfast`, importação, tabela, motor gráfico e ferramentas do gráfico, exportação, ajuste e gerenciador de módulos, mais as calculadoras (E0) e a pasta sincronizada com segurança (D0); primeira versão para testadores, sem assinatura | 5 a 11, 17, 18 e 26 | 23 a 40 |
| F2, IV, TG-DTA e DRX | Q2 | Leitores de fabricante, os três módulos, ficha de caracterização (E1), instaladores assinados, atualizador e site; primeira versão pública | 12, 17 e 21 | 17 a 28 |
| F3, Magnetismo e nuvem | Q3 | Marcos 3.1 a 3.3 do Magnetismo e tabela de resultados com Métodos (E2); Drive (D1 e D2), a confirmar | 13, 17 e 18 | 17 a 28, mais 5 a 7 com o Drive |
| F4, RMN | Q4 | Marcos 4.1 a 4.3 | 14 | 18 a 30 |
| F5, EPR | Q4 | Marcos 5.1 a 5.4 e o ajuste simultâneo com o Magnetismo | 15 | 10 a 17 |
| F6, Luminescência | Q4 | Marcos 6.1 a 6.3 | 16 | 8 a 13 |
| F7, extras | Q4 | Pacote FAIR e Python (E3) e os marcos 7.1 a 7.5 | 17 | 16 a 29 |

O marco Q4 é o mesmo ciclo repetido em cada módulo das Fases 4 a 7 (seção 19); por isso cada uma dessas fases fecha por conta própria.

### Como ler as estimativas

- **Unidade.** Uma semana de trabalho focado são 40 horas de uma pessoa trabalhando no plano, com o Claude Code escrevendo parte do código e dos testes. Essa ajuda já está dentro das faixas (dedução minha) e é o que a Fase 1 vai medir.
- **Faixa.** O número menor supõe que nada dá errado; o maior inclui o retrabalho de um spike que falha e a correção dos achados da rodada com testadores. Antes da Fase 1 considero a incerteza de pelo menos 50 % para cima (dedução minha).
- **O que entra.** Código, testes do marco (seção 19), documentação em português e o registro no GitHub (seção 20). Ficam de fora as esperas de terceiros (tabela “Caminho crítico e esperas externas”), a tradução para inglês e espanhol, que depende da decisão sobre idiomas (seção 24), e a pesquisa científica do próprio usuário.
- **Fora das somas.** O Marco 2.3 (5 a 9 semanas), o Drive (D1 e D2, 5 a 7 semanas; o D3 só a pedido) e o Marco 7.6 (ESI-MS, Mössbauer e XPS, só por demanda).
- **Recalibração.** No fim de cada fase comparo o tempo real de cada parte com a faixa, ajusto o fator para as fases seguintes e registro o resultado no diário (seção 20).

A tabela converte as faixas em meses de calendário. Calculei cada valor como semanas focadas × 40 ÷ horas por semana ÷ 4,33 e arredondei ao mês inteiro mais próximo.

| Horas por semana | Primeira versão pública (F0 a F2, 47 a 79 semanas) | Até o Magnetismo (F0 a F3, 64 a 107 semanas) | Todas as fases (F0 a F7, 116 a 196 semanas) |
| --- | --- | --- | --- |
| 40 | 11 a 18 meses | 15 a 25 meses | 27 a 45 meses |
| 30 | 14 a 24 meses | 20 a 33 meses | 36 a 60 meses |
| 20 | 22 a 36 meses | 30 a 49 meses | 54 a 91 meses |
| 10 | 43 a 73 meses | 59 a 99 meses | 107 a 181 meses |

Os números mostram o que o plano custa: no ritmo de referência de 20 horas por semana (decisão 1), a primeira versão pública fica entre quase dois anos e três anos de distância. Há três alavancas para encurtar, da que menos tira do produto para a que mais tira: ter uma segunda pessoa para revisão e testes (a seção 20 trata do caso do mantenedor único); lançar o IV antes e entregar TG-DTA e DRX por atualização do registro, o que corta 5 a 9 semanas (decisão 2); e adiar o que está fora dos critérios de aceite, como as calculadoras e a ficha de caracterização, e, no motor gráfico, a personalização da barra e as famílias de gráfico menos usadas (seção 26). Afrouxar os marcos de qualidade não é uma alavanca do plano. As faixas desta seção já incluem as 9 a 14 semanas do motor gráfico próprio e da barra de ferramentas (estimativa minha, sem medição; decisão 26.7), que levam a primeira versão pública, a 20 horas por semana, de 18 a 30 para 22 a 36 meses.

### Fase 0: base mínima (marco Q0)

**Objetivo.** Deixar o repositório, a CI e as decisões de arquitetura prontos para escrever o núcleo sem retrabalho. É a única fase em que o resultado esperado são relatórios e ADRs, e não funcionalidade.

| Parte | O que entra | Pronto quando | Semanas |
| --- | --- | --- | --- |
| Implantação inicial | Os 12 passos da seção 20: organização com 2FA, três repositórios, pacote de arranque, ruleset de `main` e das tags, rótulos e marcos, chaves de assinatura, abertura do repositório e a primeira entrada do diário | Os sete itens da lista de abertura (seção 20) conferidos e a PR de arranque mesclada com o job `static` verde | 1 a 2 |
| CI de PR | Os jobs `static`, `core` e `ui` nos três sistemas; cargo-deny, licenças do JS, pacotes proibidos e varredura de segredos; o repositório privado de dados de teste, com token só de leitura | Uma PR de exemplo passa nos três sistemas em até 15 minutos (ou o tempo medido fica registrado) e uma PR de fork roda sem segredos e mostra “não executado” onde cabe | 1 a 2 |
| Spikes 1 a 6 | Os seis da seção 4, cada um com relatório em `docs/spikes/` e decisão registrada em ADR; o spike 1 é o protótipo do motor gráfico (seção 26) | O relatório do spike 1 confirma ou reprova o motor gráfico próprio (decisão 26.1) e fixa o rasterizador, o valor de `maxDiffPixels` e a regra de fonte, e o spike 5 mostra o fluxo de módulo e de atualização funcionando num repositório de teste | 5 a 7 |

- **O que cada spike libera.** O spike 1 (protótipo do motor gráfico com a quebra de eixo, exportação, rasterizador e fonte; seção 26) libera os gráficos, a barra de ferramentas e a exportação; o 2 (Linux com GPU NVIDIA e com Intel ou AMD, com o Canvas do protótipo), a alternativa automática para o que usar WebGL; o 3 (motor nativo com 1 milhão de pontos), o ajuste e os motores das Fases 1 e 3; o 4 (projeto de 200 MB), o formato `.plotfast`; o 5 (módulo e atualização), o gerenciador de módulos da Fase 1 e o lançamento da Fase 2; o 6 (NMRium), a decisão de reaproveitar ou não o NMRium na Fase 4. Se os spikes derrubarem a pilha, a escolha entre Tauri e Electron (seção 24) sai daqui.
- **Depende de.** Das decisões 1 e 2 desta seção; dos nomes definitivos de organização, repositório e domínio (seção 21, decisão 11) e da licença (seção 20, decisão 2); das contas e dos segredos do usuário (passos 1 a 3 e 9 da implantação); da máquina A da seção 19, a de referência para as metas de desempenho, escolhida antes do spike 1.
- **Esperas externas.** A inscrição no Apple Developer Program e, se o SignPath Foundation não servir, o pedido do certificado OV (seção 21). O tempo de aprovação é desconhecido (a conferir quando o usuário iniciar os pedidos).
- **Se o tempo apertar.** O spike 6 pode esperar até o começo da Fase 4, porque só afeta o RMN (dedução minha). Os spikes 1 a 5 não saem: cada um protege uma decisão que custa caro depois, e o Linux é um dos três sistemas do plano.
- **Distribuição.** Nenhum instalador. A CI gera artefatos só para desenvolvimento; as chaves do atualizador e dos módulos são geradas e guardadas (passo 9), e o ensaio de restauração delas fica para o marco Q3 (seção 21).

### Fase 1: núcleo e Plot genérico (marco Q1)

**Objetivo.** Entregar o app inteiro, menos os módulos de técnica: o usuário importa um arquivo, edita a tabela, calcula colunas, ajusta, desenha e exporta a figura de artigo, tudo dentro do projeto `.plotfast`. No fim, cinco pessoas de fora fazem a primeira rodada de testes.

| Parte | O que entra | Pronto quando | Semanas |
| --- | --- | --- | --- |
| Casca do app e design | Janela, painéis, temas claro e escuro, paleta Okabe–Ito e navegação por teclado, conforme a seção 10 e o mockup | Teclado completo e leitor de tela na tabela, o critério “Acessibilidade” da seção 11 (WCAG 2.2 AA) | 2 a 4 |
| Projeto `.plotfast` | SQLite com salvamento automático, passos gravados, desfazer, recuperação e migração entre versões do formato (seção 5) | Critério “Toda ação é desfazível” (conteúdo idêntico, por hash, depois de aplicar e desfazer) e recuperação depois de fechar à força, com o projeto de 200 MB do spike 4 | 2 a 3 |
| Importação | Importação por arquivo e por colagem, escolha do instrumento, leitura e gravação de Excel (SheetJS CE, conforme o spike F1-3) e leitores de texto (seção 7) | Critério “Do arquivo ao primeiro gráfico em menos de 10 s” (CSV de 1 milhão de linhas) e fuzzing dos leitores de texto sem falha | 1 a 2 |
| Tabela e colunas calculadas | Tabela (Glide Data Grid, se o spike F1-1 aprovar), fórmulas (analisador próprio ou math.js em Worker, conforme o F1-2), estatística e regressão | Critérios “Fórmulas iguais ao oráculo” e “Estatística e regressão conferidas com o NIST StRD”, e a tabela anunciada pelos leitores de tela (F1-1) | 2 a 4 |
| Motor gráfico e exportação | Motor gráfico próprio (seção 26) com oito famílias de gráfico, quatro predefinições, painel de figura, PNG, SVG, PDF e TIFF, decimação visual (spike F1-4) e preflight de figura de artigo (seção 8) | Critério “Figura de artigo” (preflight em todos os tipos da Fase 1) e regressão visual das oito famílias e das quatro predefinições | 7 a 11 |
| Ferramentas do gráfico | Barra de ferramentas na moldura do gráfico, com fixar, ocultar, ordenar, posição e atalhos; objetos de anotação (texto, seta, linha e formas, faixa e colchete), quebra de eixo, inset, medir e rótulo de pico, cada um com desfazer e equivalente por teclado (seções 10 e 26) | Teste de aceite da quebra de eixo no DRX sintético: dez picos legíveis, máximo cortado escrito na figura e hash da análise igual com e sem a quebra; cada gesto é um passo de desfazer e o comando “Adicionar objeto…” cria o mesmo objeto sem mouse (seção 26) | 3 a 5 |
| Ajuste | Biblioteca de modelos, os três motores, ajuste em lote e modelo do usuário (seção 9) | Critérios “Ajuste conforme a seção 9”, “Modelo do usuário” e “Lote” | 2 a 4 |
| Gerenciador de módulos | Instalar, atualizar e remover módulos assinados, com o `plotfast.plot` como primeiro módulo, e atualização do app no canal beta (seção 6) | Um módulo de exemplo instala, atualiza e sai pelo gerenciador, com hash e assinatura conferidos (dedução minha; a seção 11 não fixa este critério) | 1 a 2 |
| Calculadoras e pasta segura | Menu Ferramentas com as sete calculadoras (marco E0) e a pasta sincronizada com segurança (marco D0) | Os testes de aceite das calculadoras passam e nenhuma escreve em amostra, medição ou análise; o D0 cumpre a seção 18 | 1 a 2 |
| Testes, validação e rodada | Níveis 1 a 5 e 9 da pirâmide de testes, casos dourados do NIST StRD, afirmações em `claims/`, `docs/validation/plotfast.plot.md` e a primeira rodada com cinco pessoas (seção 19) | Os dez critérios de aceite da Fase 1 (seção 11) passam, inclusive o do novato em menos de 5 minutos; as metas F1-1, F1-2 e F1-4 valem na máquina A; a rodada termina sem problema alto aberto | 2 a 3 |

- **Depende de.** A Fase 0 fechada (marco Q0), com os spikes 1, 3, 4 e 5 aprovados. O spike 6 não é necessário aqui.
- **Esperas externas.** Os cinco participantes da rodada (decisão 7) e os pedidos de amostras a fabricantes, que convém enviar no começo desta fase para que os arquivos existam quando a Fase 2 começar (decisão 6; nada sai sem instrução do usuário).
- **Se o tempo apertar.** Quase nada sai: os dez critérios da seção 11 são o piso, e o D0 é obrigatório a partir desta fase (seção 18). Só as calculadoras (E0) podem passar para o fim da Fase 2 (dedução minha). No motor gráfico, a personalização da barra (decisão 26.6) e as famílias de gráfico que nenhum módulo da primeira versão pública pede, como mapa de calor, contorno, caixa e violino, também podem esperar, o que contradiz as “oito famílias” da seção 11 e depende da decisão 26.5 (seção 26).
- **Distribuição.** Versões para testadores, como na seção 21: NSIS e AppImage sem assinatura e DMG ad hoc, canal beta e página “Baixar” mínima. O pedido ao SignPath Foundation sai depois da primeira versão para testadores.

### Fase 2: IV, TG-DTA e DRX (marco Q2)

**Objetivo.** Transformar em módulos instaláveis o que o HTML já faz, com leitores dos arquivos dos fabricantes, e publicar a primeira versão para qualquer pessoa. Se os critérios de lançamento passarem, o app e os módulos `plotfast.ir`, `plotfast.tga` e `plotfast.xrd` saem na versão 1.0.0 (seção 20); o `plotfast.plot` sai junto, também na 1.0.0 (dedução minha: o marco dele é o Q1, mas o primeiro lançamento público é este).

| Parte | O que entra | Pronto quando | Semanas |
| --- | --- | --- | --- |
| Marco 2.1, leitores e núcleo de espectros | `.sp` estruturado, `.asc`, JCAMP-DX completo, texto de DRX e `.hkl`, `.tad` e `.txt` da Shimadzu, relatório de leitura e fuzzing, estrutura de dados da calibração; spikes F2-1 a F2-4 | O `.sp` bate com o `.asc` em todos os pares disponíveis, o JCAMP lê o corpus e se escreve de volta idêntico, e os arquivos do laboratório viram figura em menos de 10 s | 4 a 6 |
| Marco 2.2, IV completo | Tipo de sinal, linha de base, normalização, Savitzky–Golay, subtração, ATR simples, picos e tabela, régua de grupos funcionais e figura; spike F2-6 | A bateria de espectros sintéticos recupera posição, largura e área nas tolerâncias e um novato vai do arquivo à tabela de picos em menos de 3 minutos | 2 a 3 |
| Marco 2.2, TG-DTA com etapas | DTG, massa de referência, programa de temperatura, etapas (definições ISO e ASTM), estequiometria e eventos de DTA; spike F2-8 | O caso x = 0, 1 e 3 dá 2, o oxalato de cálcio devolve as perdas esperadas, e onset e Δm batem com o software da Shimadzu na tolerância do F2-8 | 2 a 4 |
| Marco 2.2, DRX de perfil e CIF | Eixos d e Q, Kα2, fundo, perfil, largura instrumental, Scherrer, Williamson–Hall, parâmetros de rede, padrão calculado de CIF e comparação com padrões, comparação de modelos e perda robusta; spike F2-5 | Scherrer e Williamson–Hall sintéticos devolvem D e ε, o dubleto sintético é resolvido e o F2-5 passa | 3 a 5 |
| Marco E1, ficha de caracterização | Contrato de resultados-chave no manifesto, ficha A4 com IV, TG-DTA e DRX em PDF, SVG, PNG, CSV e JSON, lote e dados-fonte por painel (seção 17) | Spike FE-1 fechado e a figura “Ficha de caracterização (A4)” aprovada, com os demais itens do marco E1 | 1 a 2 |
| Lançamento | Instaladores, assinatura e notarização, atualizador em produção, site e documentação, pacote offline, versão portátil e SBOM; MSI, `.rpm`, macOS Intel em melhor esforço, winget e tap (seção 21, “Quando cada coisa entra”) | A matriz de instalação limpa e a migração passam nos três sistemas, e os instaladores têm assinatura válida no Windows e no macOS (o aviso do SmartScreen, a conferir) | 3 a 5 |
| Testes de lançamento | Ponta a ponta (nível 6), PDF e fontes à noite nos três sistemas, os 24 cenários do HTML como referências visuais, `docs/validation` de IV, TG-DTA e DRX, tela “Sobre a validação” e a sessão de 3 minutos (seção 19) | Os critérios de lançamento rodam inteiros para a primeira versão pública dos módulos da Fase 2 | 2 a 3 |

- **Depende de.** A Fase 1 fechada (marco Q1); da assinatura de código, com o programa da Apple e o caminho do Windows decididos na Fase 0 (seção 21, decisões 1 a 3); de arquivos de exemplo do laboratório e, para os leitores F2-1 e F2-2, de arquivos dos fabricantes.
- **Esperas externas.** Amostras da Bruker, da Rigaku, da Panalytical, da NETZSCH e da Shimadzu, pedidas por quem o usuário indicar; aprovação do SignPath Foundation ou emissão do certificado OV; aprovação da PR no winget (seção 21). Sem amostra, o spike fecha como “sem amostra” e o leitor não é anunciado (F2-2).
- **Marco 2.3, depois do lançamento.** Leitores restantes (na ordem em que as amostras chegarem), fluxo completo de calibração, cinética, séries in situ, pacote de referências do COD (F2-7) e biblioteca do usuário: 5 a 9 semanas, fora da soma da fase. Recomendo que saia como atualização MINOR dos módulos, sem bloquear o lançamento (decisão 4).
- **Se o tempo apertar.** Saem do lançamento e entram na versão seguinte: MSI, `.rpm`, macOS Intel, winget, tap e a ficha E1. Não saem: o instalador assinado e notarizado, o atualizador, os critérios de lançamento e a tela “Sobre a validação”.
- **Distribuição.** A primeira versão pública da seção 21: Developer ID com notarização no macOS; SignPath Foundation ou OV no Windows; `SHA256SUMS.txt`; site completo; pacote offline.

### Fase 3: Magnetismo e nuvem (marco Q3)

**Objetivo.** Levar o Magnetismo do HTML para um módulo, com os modelos de Kahn para metais, dímeros e trímeros e a ampliação para clusters, lantanídeos e outros casos; fechar a tabela de resultados e o gerador de Métodos (E2); e decidir o Drive, que segue “a confirmar”.

| Parte | O que entra | Pronto quando | Semanas |
| --- | --- | --- | --- |
| Marco 3.1, paridade e base | O que o HTML faz hoje no AC e no DC, com os mesmos números nas baterias do HTML, e a base dos motores; spikes F3-1 e F3-2 | Os itens “Pronto quando” do marco 3.1 (seção 13) | 3 a 5 |
| Marco 3.2, modelos de Kahn | Monômero com ZFS, dímeros, trímeros, tetrâmeros pequenos, zJ′, ρ, TIP e χ0, Brillouin, construtor com níveis de energia, motor de Van Vleck geral, média em pó, ajuste global de χMT(T) e M(H), identificabilidade, perfil de verossimilhança, lote, conversor de convenções e rascunho de Métodos | Os itens “Pronto quando” do marco 3.2 (seção 13) | 5 a 8 |
| Marco 3.3, ampliação | Clusters até o limite do motor, cadeias, lantanídeos com campo cristalino, transição de spin, troca anisotrópica, monocristal, FC e ZFC, Arrott, magnetocalórico, histerese, waveform, etapa Raman, bootstrap dos mecanismos térmicos e relatório de equivalência com o ccfit2 | Cada item com o seu oráculo: o limite de Curie dos lantanídeos, o F3-9 na waveform, o F3-10 na etapa Raman, a diagonalização densa nos clusters pequenos e o relatório do F3-7 publicado | 5 a 8 |
| Marco E2, resultados e Métodos | Tabela de resultados, gerador de Métodos para IV, TG-DTA, DRX e Magnetismo, `references.bib`, `CITATION.cff` e a ficha com o Magnetismo (seção 17) | FE-2 e FE-3 fechados, teste de extração de números dos três projetos de exemplo passando e a ficha com as quatro técnicas aprovada | 3 a 5 |
| Testes do módulo e lançamento | Casos de campo no repositório privado (se o usuário decidir levá-los), roteiro de leitores de tela, tendência de desempenho e revisão dos casos dourados por uma pessoa do domínio (seção 19) | Os `reviewedBy` vazios estão explicados e, se o Drive entrar, o teste real passou nas noites da última semana antes do lançamento (dedução minha, seção 19) | 1 a 2 |
| Drive, marcos D1 e D2 (a confirmar) | “Salvar no Drive” e “Abrir do Drive”, envio de figuras, projeto na nuvem com conflitos e versões (spikes FD-1 a FD-4; o FD-5 é do marco D3, a pedido) | Os critérios dos marcos D1 e D2 (seção 18), entre eles o FD-2 fechado por inteiro, a matriz dos oito casos passando no provedor falso e no Drive real, o teste de corrida entre duas instâncias e o teste de “Reverter” | 5 a 7, fora da soma |

- **Depende de.** O núcleo (marco Q1) e o fluxo de módulos já usado no lançamento da Fase 2; os módulos IV, TG-DTA e DRX não são pré-requisito (dedução minha). O ajuste simultâneo de χMT(T), M(H) e EPR, meta funcional do módulo, depende da Fase 5 (seção 13).
- **Esperas externas.** Os casos de campo do usuário; a pessoa do domínio que revisa os casos dourados (decisão 10); e, se o Drive entrar, a conta e o projeto do Google (seção 18).
- **Se o tempo apertar.** Sai primeiro o Drive (D1 e D2); depois, nesta ordem, a propagação da etapa Raman (F3-10), a waveform (F3-9), o bootstrap e os perfis dos mecanismos térmicos e “Sólidos e metais”, se confirmado. A ficha E2 pode passar para depois da Fase 4. Não saem os marcos 3.1 e 3.2, que são o que o usuário pediu: paridade com o HTML e os modelos de Kahn.
- **Distribuição.** O `plotfast.magnetism` sai na 1.0.0 se os critérios de lançamento passarem; o ensaio de restauração das chaves acontece neste marco; se o Drive entrar, o módulo `plotfast.drive` sai com a página de privacidade e a política `drive.enabled` (seção 21).

### Fase 4: RMN (marco Q4)

**Objetivo.** Entregar o caminho do FID até a figura de artigo e, depois, o que distingue o módulo: multipletos e J, atribuição, 2D e simulação. Os seis pedidos do usuário chegam assim: no marco 4.1, a referência por TMS ou solvente, a régua de J, a figura simples, as etapas gravadas e o FID com a transformada de Fourier; no 4.2, a referência por Ξ para outros núcleos, a análise de multipleto, a atribuição em dois níveis e os insets; no 4.3, a predição de deslocamentos, se o spike F4-6 liberar as licenças.

| Parte | O que entra | Pronto quando | Semanas |
| --- | --- | --- | --- |
| Marco 4.1, o 1D até a figura | Leitura dos formatos de FID, janela e transformada de Fourier, fase, linha de base, referência, picos, integrais, régua de J, figura para artigo, etapas gravadas e receitas; spikes F4-1 a F4-3 | Os itens “Pronto quando” do marco 4.1 (seção 14), com o pipeline em paridade com o TopSpin (F4-1) | 7 a 11 |
| Marco 4.2, multipletos, J e atribuição | Referência por Ξ e outros núcleos, análise de multipleto, pares de J, atribuição nos níveis 1 e 2, espectro teórico montado da tabela do usuário, insets e régua na figura; spike F4-4 | Os itens “Pronto quando” do marco 4.2 (seção 14), com os limiares de multipleto e de J do F4-4 | 5 a 8 |
| Marco 4.3, 2D, simulação, Evans e qNMR | Espectros 2D nativos, simulação de spins, método de Evans, qNMR e, se liberada, a predição de deslocamentos; spikes F4-6 a F4-9 | Os itens “Pronto quando” do marco 4.3 (seção 14) | 6 a 11 |

- **Depende de.** O núcleo (marco Q1) e o resultado do spike 6 (NMRium): se o NMRium embutido servir, o marco 4.1 encolhe; se não, o módulo segue com processamento próprio (seção 14). O núcleo de espectros do marco 2.1 pode ser reaproveitado (dedução minha; ver a tabela de módulos da seção 6). Os dez spikes F4-1 a F4-10 fecham antes do marco que usa cada um.
- **Esperas externas.** Arquivos de FID dos espectrômetros do usuário e dos testadores, e a resposta sobre as licenças da predição de deslocamentos (F4-6).
- **Se o tempo apertar.** Sai primeiro o marco 4.3 (2D, simulação, Evans, qNMR e predição); depois, o nível 2 da atribuição. O marco 4.1 não sai: reúne os pedidos 1, 2, 4, 5 e 6 do usuário, ao menos na forma simples.
- **Distribuição.** O `plotfast.nmr` entra só pelo registro, com notas de versão próprias (seção 21).

### Fase 5: EPR (marco Q4)

**Objetivo.** Levar o espectro de EPR do arquivo à figura, depois quantificar e só então simular e ajustar. No fim, o Magnetismo ganha a meta funcional de ajustar χMT(T), M(H) e EPR ao mesmo tempo (seção 13).

| Parte | O que entra | Pronto quando | Semanas |
| --- | --- | --- | --- |
| Marco 5.1, o espectro até a figura | Leitura de arquivos de EPR (Xepr `.DSC` e `.DTA`, F5-1), eixos, constantes e padrões (F5-2), fator g e figura | Os itens “Pronto quando” do marco 5.1 (seção 15) | 2 a 3 |
| Marco 5.2, quantificação e séries | Dupla integral e contagem de spins (F5-4), saturação e séries (F5-5) | Os itens “Pronto quando” do marco 5.2 (seção 15) | 2 a 3 |
| Marco 5.3, simulação e ajuste de S = 1/2 | Motor de S = 1/2 (F5-3) e robustez do ajuste (F5-6) | Os itens “Pronto quando” do marco 5.3 (seção 15) | 3 a 5 |
| Marco 5.4, S > 1/2, pares e várias bandas | Spins maiores que 1/2 (F5-7), pares e várias bandas | Os itens “Pronto quando” do marco 5.4 (seção 15) | 2 a 4 |
| Ajuste simultâneo com o Magnetismo (parte do marco 5.4, estimada à parte) | χMT(T), M(H) e EPR no mesmo ajuste, a meta funcional da seção 13, que a seção 15 inclui no marco 5.4 | O ajuste simultâneo recupera, dentro de 3σ, os parâmetros de um conjunto sintético de χT, M(H) e espectro gerado com os mesmos J, g e D (F5-7, seção 15) | 1 a 2 |

- **Depende de.** O núcleo (marco Q1); para o ajuste simultâneo, o Magnetismo (Fase 3) e o marco 5.3 desta fase.
- **Esperas externas.** Arquivos de EPR do laboratório e, se o usuário quiser, de outros fabricantes (F5-8).
- **Se o tempo apertar.** Sai primeiro o marco 5.4; depois, o F5-5 (saturação e séries). Não saem os marcos 5.1 a 5.3. O ajuste simultâneo pode virar uma atualização MINOR do Magnetismo (dedução minha).
- **Distribuição.** O `plotfast.epr` entra só pelo registro (seção 21).

### Fase 6: Luminescência (marco Q4)

**Objetivo.** Levar espectros de emissão e de excitação até a figura, depois decaimentos e rendimento quântico e, por fim, a emissão por temperatura com termometria.

| Parte | O que entra | Pronto quando | Semanas |
| --- | --- | --- | --- |
| Marco 6.1, do espectro à figura | Leitores (F6-1, inclusive os de TCSPC da PicoQuant, `.ptu` e `.phu`), eixos, constantes e cor CIE (F6-2), correções (F6-3) e ajuste de bandas (F6-4) | Os itens “Pronto quando” do marco 6.1 (seção 16) | 3 a 4 |
| Marco 6.2, decaimentos e rendimento quântico | Decaimentos (F6-5) e rendimento quântico (F6-6) | Os itens “Pronto quando” do marco 6.2 (seção 16) | 3 a 5 |
| Marco 6.3, temperatura, termometria e níveis de Stark | Emissão por temperatura, termometria e extinção (F6-7) e níveis de Stark (F6-8) | Os itens “Pronto quando” do marco 6.3 (seção 16) | 2 a 4 |

- **Depende de.** O núcleo (marco Q1); o núcleo de espectros do marco 2.1 pode ser reaproveitado (dedução minha; ver a seção 16).
- **Esperas externas.** Arquivos dos espectrofluorímetros do usuário e, para os decaimentos, de equipamentos de TCSPC.
- **Se o tempo apertar.** Saem primeiro os níveis de Stark (F6-8) e os leitores de TCSPC; depois, o rendimento quântico. O marco 6.1 não sai.
- **Distribuição.** O `plotfast.lum` entra só pelo registro (seção 21).

### Fase 7: extras (marco Q4)

**Objetivo.** Entregar, na ordem em que houver demanda, o que a seção 17 reúne além das calculadoras e da ficha: o pacote FAIR e o Python opcional (E3), UV-Vis com a ponte para a Luminescência, eletroquímica, sorção de gases, calor específico com a ponte para o Magnetismo, e as extensões de Raman e de cinética. O marco 7.6 (ESI-MS, Mössbauer e XPS) só sai por demanda e não tem estimativa aqui.

| Parte | O que entra | Pronto quando | Semanas |
| --- | --- | --- | --- |
| Marco E3, FAIR e Python opcional | Exportação FAIR (pasta ou ZIP com `ro-crate-metadata.json`, revisão de nomes, caminhos e autorização de terceiros) e Python opcional pela rota da decisão 9 da seção 17 | FE-4 fechado com os validadores sem erro, teste de que nada roda ao abrir um projeto (FE-5) e ADR da rota de Python | 4 a 8 |
| Marco 7.1, UV-Vis | Leitores (texto, JCAMP-DX, `.sp` e `.jws`), correções, bandas e ε, calibração, titulação 1:1, cinética, Tauc e Kubelka–Munk com o aviso de sensibilidade e a ponte com a Luminescência | F7-1 fechado, tabela de Tauc e ida e volta de Kubelka–Munk reproduzidas, figura “Tauc com os quatro expoentes e a janela” aprovada e a Luminescência lendo a absorbância do projeto | 2 a 3 |
| Marco 7.2, eletroquímica | CV (picos, E½, ΔEp, série de velocidades, referência, convenção de sinal e iR) e, depois, EIS (circuitos e Kramers–Kronig) | F7-3 fechado para a CV e F7-4 para a EIS; figuras “Voltamograma com E½ e série de velocidades” e “Nyquist com circuito ajustado” aprovadas | 4 a 7 |
| Marco 7.3, sorção de gases | Isotermas, BET com os critérios, Langmuir, Freundlich e t-plot; calor isostérico em seguida | F7-5 fechado, tabela de BET reproduzida e figura “Isoterma com a faixa BET e os critérios” aprovada | 2 a 4 |
| Marco 7.4, calor específico | Gráficos, Debye, Schottky, entropia magnética e a ponte com o Magnetismo | F7-6 fechado, oráculos reproduzidos e a entropia de um composto de S conhecido compatível com R ln(2S + 1) dentro da incerteza | 2 a 3 |
| Marco 7.5, Raman e TG-DTA ampliado | As duas extensões baratas, dentro dos módulos IV e TG-DTA | F7-2 e F7-7 fechados, tabela de cinética reproduzida e taxa de falsos positivos na marcação de raios cósmicos medida e relatada | 2 a 4 |

- **Depende de.** O núcleo (marco Q1). Os marcos são independentes entre si, com duas pontes: o 7.1 se liga à Luminescência (Fase 6) e o 7.4, ao Magnetismo (Fase 3).
- **Esperas externas.** Arquivos de exemplo de cada técnica (potenciostato, analisador de sorção, calorímetro) e a demanda real dos usuários, que decide a ordem.
- **Se o tempo apertar.** Tudo aqui é opcional e entra por demanda; recomendo começar pelo que mais usuários pedirem (decisão 3). Sem demanda, nada desta fase é obrigatório (dedução minha).
- **Distribuição.** Módulos novos pelo registro; ARM64 e Flathub, por demanda, nesta fase (seção 21).

### Caminho crítico e esperas externas

O caminho crítico até a primeira versão pública é a sequência das Fases 0, 1 e 2 e, dentro da Fase 2, leitores, módulos e lançamento. O que mais pode atrasá-lo, na minha leitura, não é código, e sim o que depende de terceiros (dedução minha). A tabela diz quando cada pedido deve sair, para que a espera corra em paralelo com o trabalho; a coluna “Quando pedir” é recomendação minha. Nada é enviado a fabricantes sem instrução do usuário: o plano só deixa o modelo de e-mail pronto (seção 25).

| Espera | Quando pedir | Quem | O que bloqueia | Prazo |
| --- | --- | --- | --- | --- |
| Inscrição no Apple Developer Program | Fase 0 | Usuário | Notarização no macOS (marco Q2) | Desconhecido (a conferir quando o usuário iniciar o pedido) |
| Assinatura de código no Windows | SignPath Foundation: depois da primeira versão para testadores, no fim da Fase 1; certificado OV: Fase 0, se o SignPath não servir | Usuário | Instalador assinado (marco Q2) | Desconhecido |
| Amostras de fabricantes (Bruker, Rigaku, Panalytical, NETZSCH e Shimadzu) | Começo da Fase 1 | Quem o usuário indicar | Leitores F2-1 e F2-2 | Desconhecido; sem amostra, o spike fecha como “sem amostra” |
| Arquivos de exemplo e de campo do laboratório | Fase 1 | Usuário | Spikes F2-6 e F2-8 (espectros e corridas reais) e, na Fase 3, os casos de campo do Magnetismo | Depende da agenda do usuário |
| Cinco participantes da rodada de testes | Fim da Fase 0 | Usuário | Marco Q1 | Depende da agenda dos participantes |
| Revisão dos casos dourados por pessoa do domínio | Começo da Fase 3 e de cada fase de módulo seguinte | Pessoa indicada pelo usuário | Marco Q3 e os do ciclo Q4 | Desconhecido |
| Revisão da PR no winget | Logo depois do primeiro lançamento assinado | Quem abrir a PR, por indicação do usuário | Pacote no winget | Desconhecido |
| Conta e projeto do Google Cloud, com a tela de consentimento em produção | Começo da Fase 3, se o Drive entrar | Usuário | Marcos D1 e D2 | Desconhecido; se o Google exige verificação para o escopo `drive.file` é a conferir no FD-3 (seção 18) |
| Resposta sobre as licenças da predição de deslocamentos | Começo da Fase 4 | Usuário, se algum autor precisar ser contatado | Predição do marco 4.3 (spike F4-6); o marco 4.2 não depende dela | Desconhecido |
| Arquivos de FID, de EPR, de luminescência, de TCSPC e dos extras | Começo da fase de cada módulo | Usuário e testadores | Leitores e casos reais de RMN (Fase 4), EPR (F5-8), Luminescência (Fase 6) e extras (Fase 7) | Depende da agenda do usuário |

### Como abrir e fechar uma fase

Cada fase repete o mesmo rito de abertura e de fechamento. Ele liga este roadmap ao registro das alterações da seção 20: marcos do GitHub, PRs, notas de versão e diário.

**Para abrir uma fase:**

1. Ler a seção do módulo e a tabela de decisões dela, e confirmar com o usuário as que vencem na fase (coluna “Quando”).
2. Conferir se o marco do GitHub da fase existe (o script do passo 7 da implantação cria os oito) e abrir uma issue por linha da tabela da fase, com o “Pronto quando” copiado na issue.
3. Conferir se os oráculos e os arquivos de exemplo existem (seção 19). O que faltar vira espera externa, anotada no diário.
4. Combinar com o usuário a ordem de corte da fase (decisão 8).
5. Se for um módulo novo, criar `modules/<id>/` com o manifesto e o arquivo `docs/validation/<id>.md` vazio (seções 6, 19 e 20).

**Para fechar uma fase:**

1. Rodar o job do marco (seção 19) e anexar o relatório à release.
2. Atualizar `docs/validation/<id>.md` e a tela “Sobre a validação” do módulo.
3. Publicar a versão (tag `app-vX.Y.Z` ou `<id>-vX.Y.Z`), com notas de versão em português e, conforme a decisão sobre idiomas da seção 24, em inglês e espanhol (seção 20).
4. Fechar o marco do GitHub e mover o que sobrou para o da fase seguinte, com o motivo.
5. Escrever a entrada do diário: o que mudou, o que foi medido, o que ficou de fora e por quê.
6. Comparar o tempo real de cada parte com a faixa e atualizar as faixas das fases que faltam.
7. Revisar o registro de riscos (seção 23): rever as chances e os impactos com o que a fase mediu e anotar no diário o que mudou.
8. Atualizar o resumo no Projeto PlotFast do Claude e o espelho do plano, como no passo 12 da implantação (seção 20).

Na Fase 0 não há módulo nem versão: o fechamento é o relatório do marco Q0 e a entrada do diário. Na Fase 1 o módulo é o `plotfast.plot`.

### Como registrar o andamento

O andamento de cada fase fica em quatro lugares, todos descritos na seção 20. As issues e os marcos do GitHub mostram o que falta; os commits no padrão Conventional Commits, com uma PR por entrega, mostram o que mudou; as notas de versão em `docs/releases/<componente>/` dizem ao usuário final o que mudou para ele; e o diário guarda o que foi medido e decidido. O resumo no Projeto PlotFast do Claude e o espelho do plano são atualizados no fechamento de cada fase.

Os oito marcos do GitHub têm os nomes que a seção 20 deixou provisórios até aqui; esta seção os confirma, e o script do passo 7 da implantação os cria assim. Cada marco fecha quando o marco de qualidade correspondente passa. Os números exatos das versões nascem dos commits (release-please, seção 20); a tabela só diz quais componentes saem em cada fase. A primeira versão pública de cada módulo é a 1.0.0, quando o ciclo do seu marco de qualidade passa (dedução minha, a partir da regra da seção 20); antes disso, as versões 0.y.z dos marcos internos circulam no canal beta, e na major zero uma quebra sobe a minor (`bump-minor-pre-major`).

| Fase | Marco do GitHub | Componentes que saem |
| --- | --- | --- |
| F0 | `F0 Base (Q0)` | Nenhum; só os artefatos de CI |
| F1 | `F1 Núcleo e Plot genérico (Q1)` | `app-v0.y.z` e `plotfast.plot-v0.y.z`, para testadores no canal beta |
| F2 | `F2 IV, TG-DTA e DRX (Q2)` | `app-v0.y.z` até o lançamento e, no lançamento, `app-v1.0.0`, `plotfast.plot-v1.0.0`, `plotfast.ir-v1.0.0`, `plotfast.tga-v1.0.0` e `plotfast.xrd-v1.0.0`, se os critérios de lançamento passarem |
| F3 | `F3 Magnetismo e nuvem (Q3)` | `plotfast.magnetism-v1.0.0` e, se o Drive entrar, `plotfast.drive-v1.0.0` |
| F4 | `F4 RMN (Q4)` | `plotfast.nmr-v1.0.0` |
| F5 | `F5 EPR (Q4)` | `plotfast.epr-v1.0.0` e, com o ajuste simultâneo do marco 5.4, uma versão MINOR do `plotfast.magnetism` (dedução minha: a seção 13 o declara meta do Magnetismo) |
| F6 | `F6 Luminescência (Q4)` | `plotfast.lum-v1.0.0` |
| F7 | `F7 Extras (Q4)` | Módulos novos na 1.0.0 e versões MINOR de `plotfast.ir` e `plotfast.tga` (marco 7.5) |

### Primeiros 30, 60 e 90 dias

O plano abaixo vale para o ritmo de referência de 20 horas por semana (decisão 1). Nesse ritmo, 30 dias dão cerca de 2,1 semanas focadas e 90 dias dão cerca de 6,4 (calculei: dias ÷ 7 × 20 ÷ 40). A Fase 0 tem de 7 a 11 semanas focadas e fecha, por isso, entre o dia 98 e o dia 154; a tabela supõe 8 semanas, que fecham no dia 112, a metade baixa da faixa (dedução minha), e por isso passa dos 90 dias do título e ganha a linha dos dias 91 a 112. Se a fase consumir 11, o que está nessa linha passa para os dias 113 a 154. Com 40 horas por semana a Fase 0 fecha entre o dia 49 e o dia 77, pela mesma conta.

| Dias | O que fazer | Quem | Saída verificável |
| --- | --- | --- | --- |
| 1 a 7 | Confirmar as decisões 1 a 4 desta seção e os nomes definitivos de organização, repositório e domínio (decisão 11 da seção 21); conversar com a instituição (passo 1 da implantação); criar a organização com 2FA e segundo proprietário e os três repositórios (passos 2 e 3); preparar o pacote de arranque (passo 5) | Usuário decide e cria as contas; Claude prepara o pacote | Organização com dois proprietários e 2FA, repositórios criados e pacote de arranque pronto para a PR |
| 8 a 30 | Ajustar a segurança dos repositórios (passo 4); abrir a PR de arranque e criar o ruleset depois da primeira execução do job `static` (passo 6); gerar as chaves de assinatura, com duas cópias offline (passo 9, seção 21); enviar a inscrição na Apple e, se o SignPath não servir, o pedido do certificado OV; fazer os spikes 4 e 3 (projeto de 200 MB e motor nativo), que na primeira rodada cabem numa máquina só (dedução minha) | Usuário nas contas, nas chaves e nos pedidos; Claude nos spikes | PR de arranque mesclada com `static` verde; relatórios dos spikes 3 e 4 em `docs/spikes/`, cada um com ADR; pedidos enviados, com a data anotada |
| 31 a 60 | Criar o script de rótulos e marcos em `tools/` (passo 7) e fazer o spike 5 no repositório descartável (passo 8); montar a CI de PR (jobs `core` e `ui` nos três sistemas, cargo-deny, licenças do JS, pacotes proibidos, varredura de segredos e o repositório privado de dados de teste), com a meta de 15 minutos; fazer o spike 1, o protótipo do motor gráfico (seção 26), até a figura do DRX com a quebra de eixo e o texto científico sair na tela e em SVG nos três sistemas (o resto do spike, que inclui o rasterizador, o valor de `maxDiffPixels` e a regra de fonte, fica para os dias 61 a 90) | Claude | ADR do spike 5; protótipo do spike 1 com a figura do DRX e a quebra de eixo na tela e em SVG nos três sistemas; uma PR de exemplo passa nos três sistemas, com o tempo medido |
| 61 a 90 | Terminar o spike 1: objetos e desfazer, PDF e PNG, rasterizador, tolerância de pixels do PNG, regra de fonte e desempenho do Canvas nos três webviews, com teto de 3 semanas para o protótipo (seção 26); fazer o spike 2 (Linux com NVIDIA e com Intel ou AMD), que usa o protótipo, e o spike 6 (NMRium), cada um com ADR | Claude; o usuário fornece ou indica as máquinas do spike 2 | Relatório do spike 1, com a decisão sobre o motor gráfico em ADR e com o rasterizador, a tolerância de pixels e a regra de fonte fixados; relatórios dos spikes 2 e 6 |
| 91 a 112 | Fechar o marco Q0 e, se os spikes mudarem a pilha ou o motor gráfico, decidir Tauri × Electron (seção 24) e a decisão 26.1 (seção 26); cumprir os passos 10 a 12 da implantação (releases imutáveis, abertura do repositório `plotfast` só se a decisão de licença permitir, primeira entrada do diário, resumo no Projeto e primeiro espelho); abrir as issues da Fase 1 a partir dos critérios da seção 11 | Claude; o usuário decide licença e abertura | Marco Q0 passou, com o relatório de CI e os seis relatórios de spike; issues da Fase 1 abertas; primeira entrada do diário e primeiro espelho feitos |

A Fase 1 começa quando o Q0 passa, pela casca do app e pelo projeto `.plotfast`, as duas primeiras partes da tabela da Fase 1. A tabela termina no dia 112, quando o Q0 passa na suposição de 8 semanas, e por isso a Fase 1 não aparece nela (dedução minha).

### Decisões do usuário (seção 22)

São 10 decisões, todas com um padrão recomendado. O usuário confirma por aqui, como combinado, e a seção 24 reúne as de todo o plano.

| # | Decisão | Opções | Recomendação | Quando |
| --- | --- | --- | --- | --- |
| 1 | Horas por semana que o usuário dedica ao PlotFast | 10; 20; 30 ou 40 horas | 20 horas como ritmo de referência (a primeira versão pública fica entre 22 e 36 meses); recalibrar no fim da Fase 1 | Antes do dia 1 |
| 2 | Primeira versão pública | No fim da Fase 2, com IV, TG-DTA e DRX; IV primeiro, com TG-DTA e DRX por atualização do registro; só depois da Fase 3, com o Magnetismo | No fim da Fase 2; o IV primeiro só se o calendário apertar, porque corta 5 a 9 semanas | Ao abrir a Fase 2 |
| 3 | Ordem dos módulos das Fases 3 a 7 | A do plano (Magnetismo, RMN, EPR, Luminescência, extras); pela demanda dos usuários; outra, escolhida pelo usuário | A do plano até a primeira versão pública e, depois dela, a demanda dos testadores; o ajuste simultâneo só fica pronto quando o Magnetismo e o EPR existirem, seja qual for a ordem | Ao fechar a Fase 2 |
| 4 | Marco 2.3 (leitores restantes, calibração, cinética, séries in situ, referências do COD e biblioteca do usuário; 5 a 9 semanas) | Bloqueia o lançamento; sai depois dele como atualização MINOR; fica fora do plano e entra só por demanda | Depois do lançamento, como atualização MINOR, sem bloquear | Ao abrir a Fase 2 |
| 5 | Drive na Fase 3 (marcos D1 e D2, 5 a 7 semanas fora da soma) | Entram na Fase 3; ficam para depois da Fase 4; só o D0, que já está na Fase 1 | Manter D1 e D2 na Fase 3 e confirmar ao abrir a fase, depois do FD-3 (seção 18) | Ao abrir a Fase 3 |
| 6 | Pedidos de amostras a fabricantes | O usuário envia com o modelo da seção 25; outra pessoa indicada por ele envia; nenhum pedido (só arquivos do laboratório e públicos) | O usuário, ou quem ele indicar, envia no começo da Fase 1; eu só deixo o modelo pronto e não contato ninguém | Começo da Fase 1 |
| 7 | Participantes da primeira rodada de testes (marco Q1) | Cinco estudantes do laboratório; quatro do laboratório e uma pessoa de outra instituição; menos de cinco | Cinco estudantes que nunca usaram o PlotFast, como pede o critério do novato da seção 11, com ao menos um de outro laboratório, para ver outros formatos de arquivo (dedução minha) | Fim da Fase 0 |
| 8 | Ordem de corte quando o tempo apertar | A escrita em cada fase (“Se o tempo apertar”); adiar uma fase inteira; estender o prazo sem cortar | A escrita em cada fase; os critérios dos marcos de qualidade nunca se afrouxam | Na abertura de cada fase |
| 9 | Recalibração das estimativas | No fim de cada fase; só no fim da Fase 1; por calendário, a cada três meses | No fim de cada fase, com o tempo real no diário | Fim da Fase 1 |
| 10 | Pessoa do domínio que revisa os casos dourados | Uma por módulo, indicada pelo usuário; a mesma para todos os módulos; nenhuma | Uma pessoa por módulo, a partir do Q3; sem revisor, o campo `reviewedBy` fica vazio e a tela “Sobre a validação” explica | Começo da Fase 3 |

### Pendências de conferência (seção 22)

Estes são os pontos da seção 22 que ainda dependem de medição, de resposta de terceiros ou de conferência.

- **Estimativas.** Todas as faixas são minhas, sem medição. A Fase 1 mede quanto o Claude Code realmente encurta o trabalho, e a recalibração está prevista para o fim dela.
- **Esperas externas.** Os prazos da Apple, do SignPath ou do certificado OV, do winget, do Google e dos fabricantes são desconhecidos até o usuário iniciar cada pedido.
- **Amostras de fabricantes.** Se alguma não chegar, o leitor correspondente fica “sem amostra” e não é anunciado (F2-2).
- **Máquinas do spike 2.** O spike 2 pede um Linux com GPU NVIDIA e outro com Intel ou AMD; não sei se o usuário dispõe dos dois (a conferir).
- **Minutos de CI.** O consumo de minutos da CI nos três sistemas, em repositório privado, até o `plotfast` ser aberto (a conferir).
- **Revisão científica.** Depende de uma pessoa do domínio, ainda não indicada (decisão 10).
- **Versão do `plotfast.plot`.** Que ele saia como 1.0.0 no lançamento da Fase 2, e não no Q1, é dedução minha.
- **Marco 2.3.** Que saia como atualização MINOR, sem bloquear o lançamento, é dedução minha e depende da decisão 4.
- **Drive.** O D1 e o D2 continuam “a confirmar” até a decisão 5 e o FD-3.
- **Tradução.** O esforço de traduzir interface, ajuda e notas de versão para inglês e espanhol não está nas faixas; depende da decisão sobre idiomas (seção 24).

## 23. Riscos e mitigação

Esta seção reúne os riscos do projeto como um todo, em cinco grupos: técnicos, científicos, legais, de escopo e de manutenção. Os riscos de cada módulo e de cada assunto ficam na seção que os trata (a seção 12 para IV, TG-DTA e DRX, a 18 para o Drive, a 19 para os testes e assim por diante); aqui entram os que atravessam o plano e os que as outras seções deixaram para esta, como a consulta jurídica sobre licenças e formatos. Cada linha diz onde mora o detalhe. Nada desta seção é parecer jurídico: ela aponta onde o plano precisa de quem conheça a lei, e essa consulta é decisão e responsabilidade do usuário.

**Recomendo olhar primeiro os oito riscos da tabela “Os oito riscos que mais pesam”, tratar na Fase 0 os que se resolvem cedo (pessoas, chaves, assinatura, pilha e consulta jurídica) e rever o registro no fechamento de cada fase, junto com a recalibração das estimativas (seção 22).** As chances e os impactos são avaliação minha, sem medição; o que muda a avaliação é o que as fases medem, como os spikes, a CI e a rodada de testes.

### Como ler o registro

- **Chance e impacto.** A chance é baixa, média ou alta; o impacto é baixo, médio ou alto. Ambos são avaliação minha, feita antes da mitigação e sem medição. Quando uma fase mede algo, a avaliação muda e a mudança vai para o diário (seção 20).
- **Mitigação.** É o que o plano já prevê, com a seção onde mora. Onde a mitigação depende do usuário, a linha remete à seção 24.
- **Sinal de alerta.** Só os oito riscos que mais pesam têm um, porque é ele que transforma a revisão do registro em ação. Os limiares marcados “limiar meu” são deduções minhas.
- **Saída do registro.** Um risco só sai quando o critério verificável da mitigação passa (por exemplo, o relatório de um spike) ou quando a causa deixa de existir. Estar escrito aqui não resolve nada.

### Os oito riscos que mais pesam

| # | Risco | Chance e impacto | Sinal de alerta | Primeira resposta |
| --- | --- | --- | --- | --- |
| 1 | Dependência de uma só pessoa: o projeto para se o mantenedor ficar indisponível | Alta, alto | Uma PR sai “sem segunda pessoa” (seção 20) em dois marcos seguidos (limiar meu) | Segundo proprietário da organização desde o passo 2 da implantação; segundo mantenedor antes do lançamento e documento de continuidade (decisões 2 e 3 desta seção) |
| 2 | Perda ou roubo da chave de atualização | Baixa, alto | Qualquer cópia da chave fora dos dois lugares offline; falha no simulacro de restauração do marco Q3 | Duas cópias offline e duas chaves públicas no app, a ativa e a reserva; rotação com a reserva e aviso aos usuários (seção 21) |
| 3 | A estimativa estoura e o escopo cresce | Alta, alto | Uma parte da fase passa do limite superior da faixa; um pedido novo chega sem tirar nada (limiar meu) | Cortar na ordem escrita em cada fase (decisão 8 da seção 22); recalibrar no fim da Fase 1; os marcos de qualidade nunca se afrouxam |
| 4 | Assinatura de código não obtida ou atrasada (SignPath, certificado OV, Apple) | Média, alto | Pedido sem resposta quando o marco Q2 se aproxima; recusa do SignPath | Pedir cedo (tabela de esperas da seção 22); certificado OV como segunda opção; sem nenhuma via, o usuário decide entre esperar e lançar sem assinatura, com aviso (dedução minha) |
| 5 | Licenças dos oráculos e dos formatos, com a consulta jurídica ainda por fazer | Média, alto | Um pacote GPL, LGPL ou de uso não comercial entra no que se distribui; saídas de oráculo guardadas como casos dourados antes da resposta | Analisadores próprios a partir das normas; oráculos só locais; verificação de licenças na CI (seção 19); perguntas da subseção “Perguntas para a consulta jurídica” |
| 6 | Resultado errado que passa nos testes | Média, alto | Discordância entre os três motores, com o oráculo ou com o software do fabricante (F2-8); relato de usuário | Os três desfechos de discordância (seção 19); revisão por pessoa do domínio; “não verificado” como estado válido; nenhuma alegação de certificação |
| 7 | A pilha falha em um sistema (webview, GPU no Linux, motor nativo) | Média, alto | Um spike da Fase 0 reprova | Canvas 2D como caminho comum, sem depender de GPU (seção 26); mesmo código C++ em duas formas e motor TypeScript; Electron como plano B (seção 4), decidido na seção 24 depois dos spikes |
| 8 | Dados de terceiros ou de pesquisa vazam, ou são usados sem autorização | Média, alto | Arquivo de terceiros no repositório aberto; dado de pesquisa enviado a uma conta pessoal do Drive | Repositório de dados de teste privado por padrão; permissão por escrito de quem cedeu; domínio da conta no diálogo do Drive; nenhuma telemetria (seções 18, 19 e 21) |

### Riscos técnicos

| Risco | Chance | Impacto | Mitigação | Onde |
| --- | --- | --- | --- | --- |
| O motor gráfico próprio engasga na tela, ou a exportação difere entre os três webviews | Média | Alto | Spikes 1 e 2; o Canvas 2D com decimação é o caminho comum, sem WebGL, e o que usar WebGL tem alternativa automática, com chave nas configurações; nível 6 de testes nos três sistemas | Seções 4, 19 e 26 |
| O motor C++ nativo é difícil de compilar ou de empacotar, ou o sidecar é instável | Média | Alto | Spike 3; o mesmo código em duas formas, nativa e WebAssembly, mais o motor TypeScript, todos no mesmo contrato; o app diz qual motor rodou, sem troca silenciosa | Seções 4 e 9 |
| Projeto grande lento ou corrompido; perda de dados | Média | Alto | Spike 4 (projeto de 200 MB e recuperação depois de fechar à força); salvamento incremental; cópia de recuperação | Seções 5 e 19 |
| O fluxo de módulo e de atualização quebra (hash, assinatura, `latest.json`) | Média | Alto | Spike 5 (baixar módulo, conferir hash e assinatura, instalar e atualizar o app); canal beta antes do estável | Seções 6 e 21 |
| O formato `.plotfast` muda e projetos antigos deixam de abrir | Média | Alto | Versão do formato gravada no projeto; migração e recuperação testadas; “versão anterior para a atual” na matriz de instalação limpa | Seções 5 e 19 |
| Dependências quebram, somem ou ficam sob um único mantenedor | Média | Médio | Versões fixadas; cargo-deny, licenças do JS e pacotes proibidos na CI; evitar plugin de um mantenedor em caminho crítico (o `tauri-plugin-keyring-store`, versão 0.3.1, mostra segredos em texto simples pelo IPC em alguns comandos); bifurcação se preciso | Seções 4, 18 e 19 |
| Cadeia de suprimentos ou segredos da CI expostos | Baixa | Alto | Segredos por finalidade; ambiente `release` com aprovadores; forks sem segredos; chaves fora do repositório | Seções 6 e 19 |
| Desempenho abaixo das metas (CSV de 1 milhão de linhas em menos de 10 s; séries grandes) | Média | Médio | Metas medidas na máquina A; decimação só visual; cálculo em Worker ou no motor nativo; o relatório diz “não medido” onde faltar | Seções 8, 11 e 19 |
| Os webviews diferentes escondem um erro que só aparece no app real | Média | Médio | Nível 6 nos três sistemas; olhada manual por versão; spikes 1 e 2 | Seção 19 |
| Acessibilidade só automática deixa barreiras (WCAG 2.2 AA) | Média | Médio | Roteiro manual com leitores de tela, spike F1-1 e sessões com pessoas; o que fica “a confirmar” é declarado | Seções 10 e 19 |
| A instalação só funciona onde se desenvolve | Média | Médio | Máquinas virtuais limpas, caminhos difíceis, versão anterior para a atual e execução sem administrador | Seções 19 e 21 |
| O Google muda regras, escopos ou cotas, ou exige verificação do aplicativo | Média | Médio | Módulo do Drive instalável à parte e atrás de interface; data de consulta em cada fato; teste noturno real; a rota sem API continua valendo (FD-3 decide a verificação) | Seção 18 |
| O NMRium embutido não serve ao RMN | Média | Médio | Spike 6; se não servir, o módulo segue com processamento próprio | Seções 4 e 14 |

Os riscos do motor gráfico próprio (custo, diferença entre a figura da tela e a do arquivo, quebra de eixo que induz leitura errada, texto científico, edição só com mouse, barra personalizável, cenários do HTML e desempenho dos webviews) estão na tabela “Riscos novos” da seção 26, com chance, impacto e mitigação, e valem a partir da decisão 26.1.

### Riscos científicos

São os riscos de o PlotFast dar um número errado, ou um número certo com o significado errado. Os testes que os cobrem estão na seção 19; aqui ficam o risco, a defesa e onde ela mora.

| Risco | Chance | Impacto | Mitigação | Onde |
| --- | --- | --- | --- | --- |
| Um resultado numericamente errado passa nos testes | Média | Alto | Oráculos independentes, com fórmulas de fonte citada; os três motores de ajuste concordando; casos de campo e de fabricante; revisão por pessoa do domínio; “não verificado” como estado válido | Seções 9 e 19 |
| Tolerância afrouxada para um teste passar | Baixa | Alto | Tolerância escrita antes, com a base; mudança só por ADR; o relatório mostra a base; revisão por pessoa do domínio | Seção 19 |
| Oráculo errado ou com convenção diferente | Média | Médio | Independência do oráculo; fórmulas de fonte citada; os três desfechos de discordância; um segundo oráculo onde houver | Seção 19 |
| Leitura errada do significado de um resultado (Scherrer tomado como tamanho de partícula, onset sem definição, joules sem calibração, sentido exo e endo) | Alta | Alto | Rótulos, avisos e bloqueios nas telas; o método vai sempre na tabela de resultados | Seção 12 |
| Convenções que divergem entre normas e softwares (onset, Δm, K de Scherrer) | Alta | Médio | Oferecer as definições nomeadas, registrar a usada e comparar com o software do fabricante (F2-8) | Seção 12 |
| Linha de base e suavização distorcem a quantificação | Média | Alto | Mostrar sempre a linha de base; gravar os parâmetros; bateria sintética; spike F2-6; realce separado do processado | Seção 12 |
| Ajuste mal identificado (parâmetros correlacionados ou mínimo local) apresentado como certo | Alta | Alto | Avisos de identificabilidade; incerteza ausente aparece como “desconhecida”, nunca como zero; bootstrap e perfis; concordância entre motores | Seção 9 |
| Calibração antiga aplicada em silêncio | Média | Médio | Data no perfil do equipamento; aviso de validade; passo de correção sempre explícito | Seção 12 |
| Ninguém do domínio para revisar os casos dourados | Média | Alto | Decisão do usuário (decisão 10 da seção 22); casos sem `reviewedBy` listados nas notas; sem revisão, a afirmação fica “não verificado” e o marco fecha “com ressalva” | Seções 19 e 22 |
| Modelos usados fora do domínio em que valem (clusters além do limite do motor no Magnetismo, S maior que 1/2 no EPR, primeira ordem em RMN) | Média | Médio | Limites declarados e avisos na tela; “fora do escopo declarado” para o que não tem oráculo | Seções 13 a 15 |
| Poucos dados reais, porque as amostras dos fabricantes não chegam | Alta | Médio | Situação “sem amostra” e nada anunciado como suportado; plano B da seção 7: arquivos do laboratório, de colegas e conjuntos públicos, com a licença conferida | Seções 7 e 12 |
| Alegar mais validação do que foi testada | Baixa | Alto | Teste de texto das afirmações (`claims/`); “não verificado” é um estado válido; nenhuma alegação de certificação; tela “Sobre a validação” | Seção 19 |

### Riscos legais e de conformidade

Esta tabela lista o que a lei, as licenças e os termos das plataformas podem impor ao plano. Não cita artigos nem afirma obrigações: onde a resposta depende de quem conheça a lei, a linha remete às perguntas da subseção seguinte.

| Risco | Chance | Impacto | Mitigação | Onde |
| --- | --- | --- | --- | --- |
| Licenças incompatíveis com a distribuição: jcampconverter (CC BY-NC-SA 4.0), xylib e brukeropusreader (LGPL), xrayutilities, ccfit2 e PHI (GPL) | Média | Alto | Analisadores próprios a partir das normas; referências só como oráculo local, sem copiar código; verificação de licenças na CI; pergunta 1 abaixo | Seções 12, 13 e 19 |
| Saídas de oráculos GPL, LGPL ou de uso não comercial guardadas como casos dourados | Média | Médio | Não guardar saídas antes da resposta (pergunta 2); os casos sintéticos e os de fórmula de fonte citada não dependem dela (dedução minha) | Seção 19 |
| Engenharia reversa de formato fechado de fabricante | Baixa | Alto | Último recurso; só com arquivos do próprio usuário; sem quebrar proteção; consulta sobre o contrato do software antes (pergunta 3); plano B de arquivos do laboratório, de colegas e públicos | Seções 7 e 12 |
| Dados de terceiros no repositório aberto (NIST StRD, amostras de fabricantes e de usuários) | Média | Médio | Repositório de dados de teste privado por padrão; permissão por escrito de quem cedeu; retirar o que identifique pessoas, amostras ou projetos (dedução minha); condições de redistribuição do NIST StRD conferidas antes de publicar (perguntas 4 e 5) | Seções 19 e 21 |
| LGPD: dados pessoais de quem relata problemas ou contribui; política de privacidade e termos | Baixa | Médio | Nenhuma telemetria; texto-base da política nos apêndices; revisão de quem conheça a lei (pergunta 7); o plano não cita artigos nem afirma obrigações | Seção 21 |
| Titularidade do código e licença do projeto, com código escrito dentro de uma instituição | Média | Alto | Conversa com a instituição antes de abrir o repositório (passo 1 da implantação); licença decidida (decisão 2 da seção 20); `LICENSE` e `THIRD_PARTY.md` no lugar (pergunta 6) | Seção 20 |
| Nome e marca do PlotFast, e uso de nomes de fabricantes nos rótulos | Média | Médio | Decisão sobre nome e marca na seção 24; nomes de fabricantes só para dizer qual formato o leitor lê, sem logotipos e sem sugerir apoio (dedução minha); pergunta 8 | Seção 24 |
| Termos das plataformas (Google, Apple, GitHub, SignPath) mudam ou não são cumpridos | Média | Médio | Data de consulta em cada fato; escopo mínimo no Google; política de privacidade publicada; regra de uso do GitHub Pages se o projeto se tornar comercial | Seções 18, 20 e 21 |
| Política de IA do Flathub e do JOSS diante de código escrito com ajuda do Claude | Média | Médio | Flathub: manifest e PR escritos e abertos por uma pessoa, e o `CLAUDE.md` proíbe o Claude de fazê-los; JOSS: declaração do uso de IA, com o histórico de `Co-Authored-By` como base; a decisão é do usuário (decisão 9 da seção 21) | Seções 20 e 21 |
| Responsabilidade por um resultado errado usado num artigo | Baixa | Alto | Método, versão e SHA-256 do motor gravados em todo resultado; tela “Sobre a validação”; nenhuma alegação de certificação; ler a isenção de garantia da licença escolhida, sem tê-la como parecer jurídico | Seções 9, 19 e 20 |
| Dado de pesquisa confidencial enviado a uma conta pessoal do Drive, contra a política da instituição | Média | Alto | Domínio da conta no diálogo; lista de domínios permitidos; confirmação extra; texto de privacidade claro; `drive.enabled` na política da TI | Seções 18 e 21 |

### Perguntas para a consulta jurídica

São as perguntas que as outras seções deixaram para esta. Elas existem para que a conversa com quem conheça a lei seja curta e objetiva; as respostas vão para o diário (seção 20) e, se mudarem o plano, para um ADR.

| # | Pergunta | Por que importa | De onde vem | Quando |
| --- | --- | --- | --- | --- |
| 1 | Posso usar, só na minha máquina e sem distribuir, pacotes GPL, LGPL ou de uso não comercial (ccfit2, PHI, xrayutilities, xylib, brukeropusreader, jcampconverter) como oráculo de desenvolvimento? | Os oráculos sustentam os testes dos módulos de IV, TG-DTA, DRX e Magnetismo | Seções 12 e 19 | Antes da Fase 2; o ccfit2, antes da Fase 3 |
| 2 | As saídas numéricas desses oráculos podem ser guardadas como casos dourados, num repositório aberto ou privado? | Sem isso, os casos dourados vêm só de fórmulas de fonte citada, de dados sintéticos e de valores certificados | Seção 19 | Antes de guardar o primeiro caso, na Fase 2 |
| 3 | A engenharia reversa de um formato de fabricante, só com arquivos do próprio usuário e sem quebrar proteção, é compatível com o contrato do software dele? | É o último recurso quando o fabricante não responde | Seções 7 e 12 | Só se um fabricante não responder, antes de qualquer trabalho |
| 4 | Quais são as condições de redistribuição dos dados do NIST StRD num repositório aberto? | Os casos dourados do marco Q1 usam esses conjuntos | Seção 19 | Antes de começar a Fase 1 |
| 5 | Que permissão escrita precisa ter um arquivo cedido por um usuário ou por um fabricante para entrar como exemplo no repositório aberto? | Os arquivos de exemplo são a base dos leitores | Seção 21 | Antes do primeiro pedido de amostra, no começo da Fase 1 |
| 6 | A titularidade do código e a licença escolhida estão em ordem com a instituição? | Sem isso o repositório não abre (primeiro item da lista de abertura) | Seção 20 | Passo 1 da implantação, na Fase 0 |
| 7 | A política de privacidade e os termos do site e do app estão em ordem com a LGPD? | O plano não cita artigos nem afirma obrigações | Seção 21 | Antes do lançamento, na Fase 2 |
| 8 | O nome PlotFast e o uso de nomes de fabricantes nos rótulos dos leitores têm algum impedimento? | Evita retrabalho depois do lançamento | Seção 24 | Junto com os nomes definitivos, na Fase 0 |
| 9 | As bibliotecas LGPL do sistema que o app usa no Linux (WebKitGTK, GTK e glibc, de memória) criam alguma obrigação para o PlotFast quando os pacotes deb e rpm dependem delas e o AppImage, que não depende do sistema, as empacota (dedução minha)? E que termos valem para redistribuir o WebView2 Runtime no instalador do laboratório e no modo de runtime fixo? | O plano não admite LGPL no que se distribui, e no Linux isso não se cumpre sem uma exceção para essas bibliotecas (dedução minha); sem os termos do WebView2, não sei se o instalador do laboratório e o runtime fixo podem ser oferecidos | Seção 21; apêndice H (H.4 e H.9) | Antes da primeira versão para testadores (marco Q1), no começo da Fase 1 |

Até as respostas chegarem, o plano segue o lado mais restritivo: nada GPL, LGPL ou de uso não comercial entra no que se distribui, com uma exceção que não se evita, o webview (no Linux, as bibliotecas LGPL do sistema, como WebKitGTK, GTK e glibc, de memória; no Windows, o WebView2 Runtime, de termos próprios da Microsoft), que o plano usa sem modificar até a pergunta 9 ser respondida (dedução minha); as comparações com esses oráculos rodam só localmente e o repositório guarda apenas o veredito e a tolerância, não as saídas (dedução minha); não há engenharia reversa; e nenhum arquivo de terceiros entra no repositório aberto.

### Riscos de escopo e de calendário

São os riscos de o plano não caber no tempo ou de crescer além do que foi pedido. O calendário e a ordem de corte moram na seção 22.

| Risco | Chance | Impacto | Mitigação | Onde |
| --- | --- | --- | --- | --- |
| A estimativa estoura: as faixas somam de 116 a 196 semanas focadas, e a incerteza antes da Fase 1 é de pelo menos metade a mais (dedução minha) | Alta | Alto | Recalibrar no fim de cada fase; ordem de corte escrita em cada fase; os marcos de qualidade nunca se afrouxam; primeira versão pública no fim da Fase 2 | Seção 22 |
| O escopo cresce (Rietveld, ATR avançado, cinética por modelo e outros itens declarados fora do escopo) | Alta | Médio | Fora do escopo declarado; cada item entra como versão ou módulo próprio, com oráculo; a Fase 7 entra por demanda | Seções 12 e 22 |
| Dispersão entre módulos | Média | Médio | Um módulo por vez; só as esperas externas andam em paralelo com o código | Seção 22 |
| O HTML e o desktop divergem, e o HTML congelado vira dívida | Média | Médio | O HTML fica parado como versão leve; é referência e fonte de oráculos e de cenários (as baterias e os 24 cenários visuais); nada do desktop volta a ele | Seções 2, 4 e 19 |
| Perfeccionismo no desenho antes do lançamento | Média | Médio | Os critérios de lançamento da seção 19 como régua; lançamento por marco, não por polimento (dedução minha) | Seções 19 e 22 |
| Decisões do usuário que não chegam a tempo | Média | Alto | Cada decisão tem um padrão recomendado e uma coluna “Quando”; o rito de abertura de fase confirma as que vencem; a seção 24 reúne todas | Seções 22 e 24 |
| As amostras dos fabricantes não chegam e os leitores atrasam | Alta | Médio | Pedidos no começo da Fase 1; “sem amostra” não bloqueia a fase; Marco 2.3 como atualização MINOR depois do lançamento | Seções 12 e 22 |
| A tradução para inglês e espanhol estoura o prazo | Média | Baixo | Português primeiro; o esforço de tradução fica fora das faixas e depende da decisão sobre idiomas | Seções 22 e 24 |
| O Drive atrasa a Fase 3 | Média | Médio | D1 e D2 fora da soma da fase; “a confirmar” até a decisão 5 da seção 22; é o primeiro a sair quando o tempo aperta | Seções 18 e 22 |
| A ajuda do Claude Code encurta o trabalho menos do que o previsto | Média | Médio | A Fase 1 mede; as faixas são recalibradas no fim dela | Seção 22 |
| O uso real pede o que o plano não prevê | Média | Médio | Uma rodada de testes por marco; Fase 7 por demanda; a ordem das Fases 3 a 7 pode mudar (decisão 3 da seção 22) | Seção 22 |

### Riscos de manutenção e de sustentabilidade

São os riscos de o PlotFast parar de funcionar, de ser atualizado ou de ser mantido depois do lançamento.

| Risco | Chance | Impacto | Mitigação | Onde |
| --- | --- | --- | --- | --- |
| Dependência de uma só pessoa (doença, falta de tempo, saída) | Alta | Alto | Segundo proprietário da organização desde o passo 2; segundo mantenedor e documento de continuidade (decisões 2 e 3 desta seção); com um só mantenedor, a lista de verificação da PR faz o papel da revisão e o registro marca “sem segunda pessoa” | Seção 20 |
| Perda ou roubo da chave de atualização | Baixa | Alto | Duas cópias offline; duas chaves públicas no app, a ativa e a reserva; simulacro de restauração no marco Q3 | Seção 21 |
| Certificado ou assinatura de código expira, é revogado ou deixa de ser concedido | Média | Alto | Prazos anotados no diário (dedução minha); SignPath e certificado OV como duas vias; Apple renovada a cada ano | Seção 21 |
| Dependência da plataforma GitHub (Pages, Releases, Actions): regras, limites ou suspensão da conta | Baixa | Alto | `SHA256SUMS.txt` em cada release; espelho do plano (passo 12 da implantação); plano B de hospedagem do registro e do `latest.json` (dedução minha) | Seções 20 e 21 |
| Os formatos dos fabricantes mudam e quebram leitores | Média | Médio | Leitores com testes por amostra; mensagem clara quando o formato não é reconhecido; correção como versão MINOR do módulo (dedução minha) | Seção 7 |
| A atualização de dependências (Tauri, React, D3, Rust, Node) quebra o que funcionava | Média | Médio | Versões fixadas; PR própria de atualização, que mostra todas as diferenças; testes dos níveis 1 a 6; ambiente de regressão visual fixado | Seções 19 e 20 |
| Suporte aos usuários sem capacidade (issues, e-mails, dúvidas) | Alta | Médio | Modelos de issue; guia e perguntas frequentes no site; nenhuma promessa de prazo de resposta (dedução minha); decisão sobre Discussions na seção 24 | Seções 20, 21 e 24 |
| Perda da memória das decisões | Média | Médio | ADRs, diário e espelho do plano; este documento mantido vivo | Seção 20 |
| Perda dos dados de teste privados | Baixa | Médio | `datasets.json` com hashes; cópia em mais de um lugar (dedução minha) | Seção 19 |
| Custos recorrentes sem fonte definida (programa da Apple, domínio, CI de repositório privado) | Média | Baixo | Repositório público, com CI hospedada gratuita e sem limite; o SignPath Foundation exige licença aberta; custo do privado a medir; orçamento a decidir na seção 24 | Seções 19, 21 e 24 |
| Contribuições externas com licença ou qualidade inadequadas | Média | Médio | Modelo de PR com lista de verificação; donos do código nos caminhos protegidos; verificação de licenças na CI | Seções 19 e 20 |

### Planos de contingência

A tabela diz o que fazer se um dos riscos acontecer. Os planos são deduções minhas e nenhum foi exercitado; o único ensaio previsto é o simulacro de restauração da chave, no marco Q3.

| Se isto acontecer | Faça isto | Quem decide |
| --- | --- | --- |
| O spike 1 ou o spike 2 reprova (protótipo do motor gráfico, exportação ou Canvas sem GPU) | Consertar o protótipo uma vez, em até 1 semana; se ainda reprovar, levar o ECharts 6 ao mesmo teste e devolver a decisão 26.1 ao usuário (seção 26); trocar o rasterizador se a falha for do PNG; se a falha estiver no webview de um sistema e não tiver conserto razoável, reavaliar a pilha: o Electron é o plano B, ao custo de um instalador bem maior (seção 4) | Usuário, com a minha recomendação no relatório do spike (seção 24) |
| O spike 3 reprova (motor nativo) | Usar o motor WebAssembly e o TypeScript como padrão, sem o sidecar; o código C++ é o mesmo nas duas formas; registrar em ADR | Usuário |
| O spike 5 reprova (módulos e atualização) | Entregar os módulos embutidos no instalador e a atualização manual até o conserto; o pacote offline (seção 21) serve de rota | Usuário |
| Nenhuma via de assinatura de código funciona até o marco Q2 | Esperar ou lançar sem assinatura, com o aviso do sistema explicado no guia de instalação; o canal beta já circula sem assinatura (seção 21) | Usuário (decisão 4 desta seção) |
| O fabricante não envia a amostra | O leitor fica “sem amostra” e não é anunciado; plano B de arquivos do laboratório, de colegas e públicos; engenharia reversa só depois da consulta jurídica | Usuário |
| O mantenedor fica indisponível por um período longo | O segundo proprietário aplica o documento de continuidade (decisão 3): manter o último lançamento disponível, avisar no site e no repositório e decidir entre arquivar, transferir ou passar a manutenção (dedução minha) | Segundo proprietário e usuário |
| A chave de atualização é perdida ou comprometida | Passar a assinar com a chave reserva e avisar os usuários (seção 21); se a ativa foi comprometida, a versão que fixa a chave nova também chega pelo site, e não só pelo atualizador (dedução minha) | Usuário |
| A estimativa estoura na Fase 1 | Aplicar a ordem de corte da fase, recalibrar as fases seguintes e, se a primeira versão pública passar do limite aceito, usar a alavanca “IV primeiro” (decisão 2 da seção 22) | Usuário |
| Um resultado errado é encontrado depois do lançamento | Parar de anunciar o que foi afetado, publicar o aviso e a correção como versão do módulo, acrescentar o caso dourado que o teria pegado e registrar no diário e nas notas de versão (dedução minha) | Usuário, com quem encontrou o erro |
| O Google passa a exigir verificação ou muda as regras do Drive | O módulo do Drive sai do registro até a correção; a rota da pasta sincronizada (marco D0) continua valendo (seção 18) | Usuário |

### Como manter o registro

O registro é revisado em três momentos: na abertura de cada fase, para incluir riscos novos e rever as chances; no fechamento, junto com a recalibração das estimativas; e sempre que um ADR ou um spike muda uma premissa. A revisão vira uma entrada do diário (seção 20). Por isso o rito de fechamento de fase da seção 22 ganha um passo, o de revisar este registro.

### Decisões do usuário (seção 23)

São 4 decisões, todas com um padrão recomendado. O usuário confirma por aqui, como combinado, e a seção 24 reúne as de todo o plano.

| # | Decisão | Opções | Recomendação | Quando |
| --- | --- | --- | --- | --- |
| 1 | Consulta jurídica: quem responde às nove perguntas | Núcleo de inovação ou procuradoria da instituição, se houver; advogado particular; nenhuma consulta | A instituição, na mesma conversa do passo 1 da implantação; sem consulta, vale o lado restritivo descrito na subseção das perguntas (dedução minha) | Passo 1 da implantação, na Fase 0 |
| 2 | Segundo mantenedor | Buscar uma pessoa antes do lançamento; aceitar o mantenedor único com a regra “sem segunda pessoa”; convidar só depois do lançamento | Buscar uma pessoa de confiança antes do lançamento da Fase 2, ao menos para revisar PRs e assumir a continuidade; sem ela, vale a regra do mantenedor único (seção 20) | Antes da Fase 2 |
| 3 | Documento de continuidade | Uma página no repositório, escrita na Fase 0; só depois do lançamento; nenhum | Uma página no repositório, escrita na Fase 0, com quem são os dois proprietários da organização e o que fazer se o mantenedor sumir; a localização das cópias da chave fica num documento privado dos dois proprietários (dedução minha) | Fase 0 |
| 4 | Se nenhuma assinatura de código sair até o marco Q2 | Esperar; lançar sem assinatura, com o aviso explicado no guia de instalação; lançar só no canal beta | Esperar enquanto houver pedido em andamento; lançar sem assinatura só por decisão explícita do usuário (dedução minha) | Quando o marco Q2 estiver perto |

### Pendências de conferência (seção 23)

Estes são os pontos da seção 23 que ainda dependem de medição, de resposta de terceiros ou de conferência.

- **Chances e impactos.** São avaliação minha, sem medição, e mudam com o que as fases medem.
- **Consulta jurídica.** As nove perguntas estão sem resposta, e nada nesta seção é parecer jurídico.
- **LGPD.** A página oficial da lei não abriu para mim (seção 21); por isso o plano não cita artigos nem afirma obrigações.
- **NIST StRD.** As condições de redistribuição dos dados no repositório aberto estão por conferir (seção 19).
- **Prazos externos.** Os da Apple, do SignPath, do certificado OV, do winget, do Google e dos fabricantes são desconhecidos (seção 22).
- **Rotação da chave de atualização.** O procedimento de passar para a chave reserva (seção 21) não foi exercitado; o simulacro do marco Q3 é o primeiro teste.
- **Política de IA.** Como o Flathub e o JOSS tratam, na prática, código escrito com ajuda de IA fica por conferir (seção 21).
- **Contingências.** Os planos da tabela são deduções minhas, sem nenhum exercício feito.

## 24. Decisões do usuário

Esta seção reúne em um só lugar o que o plano deixou para o usuário decidir: as decisões das seções 13 a 23, copiadas das próprias seções, a do apêndice F.1 e as decisões gerais que nenhuma seção resolve sozinha, numeradas de 24.1 a 24.12. São 114 decisões ao todo, cada uma com um padrão recomendado e uma coluna “Quando”. Elas aparecem na ordem em que vencem, e não na ordem das seções, para que se possa responder por etapas. A origem (a seção ou o apêndice) é a fonte: se uma linha daqui divergir dela, vale a origem, e eu corrijo esta.

**Situação em 08/12/2026.** O usuário aceitou os padrões recomendados das 114 decisões desta seção (tabela “Registro das confirmações”, no fim dela), e cada uma vira um ADR no repositório, na ordem em que vence (seção 20). Aceitar o padrão não substitui a ação que algumas decisões pedem, como conversar com a instituição (24.1) e consultar quem entenda da lei (23.1), e não autoriza pedido nenhum a fabricantes (22.6); o prazo de cada uma continua valendo. As decisões 26.1 a 26.7 vieram depois, estão na seção 26 e seguem sem resposta.

**Recomendo agir primeiro nas 12 decisões da tabela “Para começar (dias 1 a 7)” e nas 5 do escopo, que vencem antes das demais; os padrões de todas já foram aceitos, e o que falta é cumprir as que mandam agir; as demais vencem uma a uma, e eu as reconfirmo na abertura de cada fase, pelo rito da seção 22.** Aceitar os padrões é uma resposta válida, e as mudanças entram por referência, como em “22.1: 10 horas por semana”.

### Como confirmar

- **Referência.** `20.2` é a decisão 2 da seção 20, e `24.n` são as decisões gerais desta seção. Uma decisão que ainda não venceu pode ser respondida antes do prazo.
- **Resposta curta.** “Aceito os padrões do bloco Para começar, exceto 24.5: só Windows e Linux” é uma resposta completa. Se faltar informação, eu digo o que falta e a decisão fica “a confirmar”.
- **Registro.** Cada decisão confirmada vira um ADR em `docs/adr/` (seção 20), uma linha na tabela “Registro das confirmações” e uma entrada no diário; decisões do mesmo tema confirmadas juntas podem dividir um ADR (dedução minha).
- **Sem resposta.** O padrão recomendado só vale depois de confirmado. Uma decisão sem resposta não trava o que não depende dela, e o rito de abertura de fase (seção 22) repete a pergunta quando ela vence.
- **Mudar de ideia.** Uma decisão pode ser reaberta; um ADR aceito não se altera, e o novo o substitui (seção 20).

### Decisões que condicionam outras

Algumas decisões mudam as respostas de outras. A tabela mostra o que depende do quê, para responder na ordem certa.

| Decisão | Condiciona | Por quê |
| --- | --- | --- |
| `24.1` e `23.1` | `20.1`, `20.2` e `24.3` | A instituição pode ter regras sobre código, licença e nome; sem a conversa, a organização e a licença ficam provisórias (seção 20, passo 1) |
| `24.2` | `20.2`, `21.1`, `19.7`, `20.9` e `20.10` | A SignPath exige licença aberta e sem dupla licença comercial (seção 21); o Pages não serve a negócio e o CLA só importa à versão comercial (seção 20); o repositório público tem CI hospedada gratuita (seção 19) |
| `20.2` | `21.1`, `19.7` e a lista de licenças permitidas na CI | A assinatura pela SignPath, a visibilidade do repositório e a verificação de licenças (seção 19) partem da licença escolhida |
| `20.1`, `24.3` e `21.11` | `18.4` e `18.5` | Os apps instalados guardam os endereços de atualização (seção 21); o projeto do Google Cloud e a página de privacidade usam o titular e o domínio definidos aqui (seção 18) |
| `22.1` | Todas as datas da seção 22 | O ritmo de referência de 20 horas por semana converte semanas focadas em meses; outro ritmo muda todas as datas |
| `24.5` | `19.4`, `21.12` e a matriz da CI | A seção 19 deixa a lista final de sistemas para esta decisão |
| `24.6` | `24.7`, `21.4` e toda a Fase 1 | A interface, a ponte Host e o motor assumem a pilha escolhida; trocá-la depois do Q0 refaz a casca do aplicativo (dedução minha) |
| `24.8` | `20.7` e o esforço de tradução da seção 22 | O esforço de traduzir interface, ajuda e notas não está nas faixas da seção 22 |
| `22.3` | `22.5`, `14.7`, `15.6` e `16.7` | As prioridades entre RMN, EPR, Luminescência, extras e Drive pressupõem a ordem dos módulos |
| `19.3` e `22.10` | Marcos Q3 e Q4 | Sem revisor por módulo, o marco fecha “com ressalva” e as afirmações ficam “não verificado” (seções 19 e 22) |

### Decisões por data

As tabelas seguem a ordem em que as decisões vencem. A coluna “Ref” aponta para a tabela de origem, e as linhas `24.n` são as gerais, e a linha F.1 vem do apêndice F.

#### Para começar (dias 1 a 7)

São 12 decisões. A seção 22 pede que as quatro primeiras sejam confirmadas já na primeira semana, mesmo que algumas só valham mais adiante; as de titularidade, modelo, nome e organização precedem a criação da organização e dos repositórios (passos 2 e 3 da implantação).

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `22.1` | Horas por semana que o usuário dedica ao PlotFast. Opções: 10; 20; 30 ou 40 horas | 20 horas como ritmo de referência (a primeira versão pública fica entre 22 e 36 meses); recalibrar no fim da Fase 1 | Antes do dia 1 |
| `22.2` | Primeira versão pública. Opções: no fim da Fase 2, com IV, TG-DTA e DRX; IV primeiro, com TG-DTA e DRX por atualização do registro; só depois da Fase 3, com o Magnetismo | No fim da Fase 2; o IV primeiro só se o calendário apertar, porque corta 5 a 9 semanas | Ao abrir a Fase 2 |
| `22.3` | Ordem dos módulos das Fases 3 a 7. Opções: a do plano (Magnetismo, RMN, EPR, Luminescência, extras); pela demanda dos usuários; outra, escolhida pelo usuário | A do plano até a primeira versão pública e, depois dela, a demanda dos testadores; o ajuste simultâneo só fica pronto quando o Magnetismo e o EPR existirem, seja qual for a ordem | Ao fechar a Fase 2 |
| `22.4` | Marco 2.3 (leitores restantes, calibração, cinética, séries in situ, referências do COD e biblioteca do usuário; 5 a 9 semanas). Opções: bloqueia o lançamento; sai depois dele como atualização MINOR; fica fora do plano e entra só por demanda | Depois do lançamento, como atualização MINOR, sem bloquear | Ao abrir a Fase 2 |
| `24.1` | Titularidade do código e vínculo com a instituição: se o usuário tem vínculo com uma instituição de pesquisa, ela pode ter direitos ou regras sobre o código. Opções: projeto pessoal; projeto da instituição; projeto conjunto, com acordo | Conversar com a instituição antes de abrir o repositório (passo 1 da implantação), levando a pergunta 6 da seção 23, e só então decidir; nada aqui é parecer jurídico | Passo 1 da implantação (dias 1 a 7) |
| `23.1` | Consulta jurídica: quem responde às nove perguntas. Opções: núcleo de inovação ou procuradoria da instituição, se houver; advogado particular; nenhuma consulta | A instituição, na mesma conversa do passo 1 da implantação; sem consulta, vale o lado restritivo descrito na subseção das perguntas (dedução minha) | Passo 1 da implantação, na Fase 0 |
| `24.2` | Modelo do PlotFast. Opções: gratuito e aberto; aberto com módulos ou serviços pagos; comercial e fechado. A escolha condiciona a licença (20.2), a assinatura pela SignPath (21.1), o uso do Pages e o CLA (20.9) | Gratuito e aberto, sem versão comercial por ora (dedução minha: o pedido fala em disponibilizar versões e arquivos no GitHub); qualquer plano comercial volta aqui antes de mudar a licença | Dias 1 a 7, junto com 20.2 |
| `20.1` | Organização e proprietários. Opções: organização nova própria; organização da instituição; conta pessoal | Organização nova, com dois proprietários, a menos que a instituição exija a dela | Passo 2 |
| `24.3` | Nome PlotFast e nomes de fabricantes nos rótulos dos leitores. Opções: manter o nome; trocá-lo antes de criar a organização | Manter PlotFast se a consulta (pergunta 8 da seção 23) não achar impedimento; nomes de fabricantes só para dizer qual formato o leitor lê, sem logotipos e sem sugerir apoio; o nome vem antes de 21.11, porque define a organização e o repositório | Dias 1 a 7, antes de criar a organização (passo 2) |
| `21.11` | Nome definitivo da organização, do repositório e do domínio. Opções: congelar antes da primeira versão pública; poder mudar depois | Congelar antes da primeira versão pública, porque os apps instalados guardam os endereços de atualização; adiantar o domínio, se for ter um | Q0 |
| `24.4` | Orçamento recorrente do projeto e quem paga: inscrição na Apple, domínio próprio, se houver, certificado OV, se a SignPath não servir, e minutos de CI, se o repositório for privado | O usuário define o teto; o plano assume só a inscrição na Apple (US$ 99 por ano, a conferir no pedido) e, se quiser, um domínio; SignPath Foundation e repositório público evitam os demais custos, mas a página da SignPath que li não traz preço nem limites (a conferir); item pago além disso volta aqui (dedução minha) | Dias 1 a 7; a Apple vence no Q0 |
| `24.5` | Sistemas suportados e testados na CI e na máquina virtual (hipótese da seção 19: Windows 11, macOS em Apple Silicon e Ubuntu 22.04 mais uma distribuição mais nova) | Começar pela hipótese da seção 19, ajustada ao que o laboratório e os colaboradores usam; MSI, `.rpm` e macOS Intel em melhor esforço e ARM64 por demanda (seção 21); o usuário informa os sistemas, e o resultado vira o ADR dos mínimos (21.12) | Dias 1 a 7, antes de montar a matriz da CI |

#### Escopo e ordem dos extras (na aprovação do plano)

São 5 decisões que a aprovação do plano fecha: o que fica fora e em que ordem entram os recursos transversais e o Drive. Cada exclusão vai para o backlog da seção 22, com a razão, e não significa “nunca”.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `15.8` | EPR pulsado, ENDOR, imagem, movimento lento, dosimetria e mais de três spins eletrônicos fora do plano | Confirmar a exclusão; vão para o backlog da seção 22, com a razão, e voltam a ser avaliados depois da Fase 6, conforme o uso no laboratório | Na aprovação do plano |
| `16.8` | Fora do plano: ajuste global e espectros associados ao decaimento (DAS), espectros resolvidos no tempo (TRES), PARAFAC de matrizes de excitação e emissão, anisotropia, Judd–Ofelt, CRI, TM-30 e observador de 10° | Confirmar a exclusão; vão para o backlog da seção 22 com a razão e voltam a ser avaliados depois da Fase 6, conforme o uso | Na aprovação do plano |
| `17.8` | Fora do plano: imagens (MEV, MET e AFM), XAS e EXAFS, estrutura de monocristal, SAXS e GIWAXS em 2D, simulação digital de voltametria, IAST e NLDFT, titulações e cinéticas em vários comprimentos de onda | Confirmar a exclusão; vão para o backlog da seção 22 com a razão | Na aprovação do plano |
| `17.2` | Ordem dos recursos transversais | Calculadoras na Fase 1; ficha e dados-fonte no fim da Fase 2; tabela e Métodos depois da Fase 3; FAIR depois | Na aprovação do plano |
| `18.2` | Quando o Drive entra no roteiro | Rota A (D0) na Fase 1; módulo `plotfast.drive` (D1) e projeto na nuvem (D2) na Fase 3, nessa ordem e só depois dos spikes; o D2 só se o D1 for usado | Na aprovação do plano |

#### Fase 0: repositório, equipe e dados de teste

São 10 decisões, quase todas de processo, que vencem durante a Fase 0.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `20.2` | Visibilidade e licença. Opções: público com Apache-2.0, MIT ou GPL-3.0; código fechado | Público com Apache-2.0, depois da conversa com a instituição, se houver vínculo | Antes do passo 11 |
| `20.3` | Monorepo ou um repositório por módulo. Opções: monorepo; um repositório por módulo oficial | Monorepo, reavaliado na Fase 7 | Q0, em ADR |
| `20.4` | Idioma do repositório. Opções: tudo em português; tudo em inglês; documentos em português e código em inglês | A terceira: documentos em português; código, identificadores, resumos de commit e changelog técnico em inglês | Q0 |
| `20.5` | Commits assinados e aprovações. Opções: assinatura obrigatória ou opcional; 0 ou 1 aprovação | Assinatura opcional e 0 aprovações com um só mantenedor; 1 aprovação quando houver dois | Q0; rever com a segunda pessoa |
| `20.6` | Automação das versões. Opções: release-please; Changesets; git-cliff com scripts | release-please, confirmado no spike 5 | F0-5 |
| `20.11` | O plano e os documentos da fase do HTML no repositório. Opções: só índice e resumos; documentos completos depois de revisão; nada | `docs/plan/` com o plano e, em `docs/legacy-html/`, índice e resumos; os documentos completos só depois de o usuário revisar o que há de dado de terceiros | Q0 |
| `20.12` | Quem aprova o ambiente `release`. Opções: o próprio mantenedor; uma segunda pessoa; impedir a auto-aprovação, a conferir | O próprio mantenedor, com a lista da PR, enquanto for um só; segunda pessoa e regra contra a auto-aprovação quando houver | Passo 4 |
| `19.7` | Visibilidade do repositório do código: público ou privado | Público para o código, se a licença escolhida (20.2) for aberta, porque a CI hospedada é gratuita e sem limite; dados e segredos ficam no repositório privado separado; em repositório privado, os minutos incluídos e o preço eu não li | Marco Q0 |
| `19.1` | Repositório privado de dados de teste: onde fica, quem acessa e quem autoriza cada arquivo | Repositório privado separado no GitHub, com token somente de leitura para a CI e um titular por arquivo no `datasets.json` | Antes dos marcos Q1 e Q3 |
| `23.3` | Documento de continuidade. Opções: uma página no repositório, escrita na Fase 0; só depois do lançamento; nenhum | Uma página no repositório, escrita na Fase 0, com quem são os dois proprietários da organização e o que fazer se o mantenedor sumir; a localização das cópias da chave fica num documento privado dos dois proprietários (dedução minha) | Fase 0 |

#### Fase 0: pilha, assinatura e testes

São 15 decisões com data em spike ou em marco: a pilha, as assinaturas, a fonte e o rasterizador das figuras, as máquinas de referência e a primeira rodada de testes.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `24.6` | Pilha do aplicativo. Opções: Tauri 2, com interface em TypeScript e React e núcleo fino em Rust; Electron, o plano B | Tauri 2 como ponto de partida, aprovado agora; a decisão final sai no fim da Fase 0, com os relatórios dos spikes, em especial o 1 e o 2; Electron só se um spike falhar sem conserto razoável, ao custo de um instalador bem maior (seção 4) | Marco Q0 (fim da Fase 0) |
| `24.7` | Quem rasteriza o PNG e o TIFF das figuras. Opções: rasterizador nativo fixado, com o resvg como candidato; canvas do webview | O que o spike 1 mostrar mais igual entre os três sistemas, dentro do `maxDiffPixels` fixado; decisão técnica minha, que o usuário confirma pelo ADR do spike | Spike 1 |
| `19.9` | Fonte padrão das figuras: Arimo empacotada, que é reprodutível, ou Arial instalada, o nome que as revistas pedem | Arimo por padrão, com a opção Arial e o relatório de conformidade registrando a fonte usada; conferir nas instruções de cada revista se aceitam fonte de métrica compatível (a conferir) | Spike 1 |
| `21.12` | Mínimos de sistema. Opções: só o que a seção 19 testa; uma faixa mais ampla | Só o que a seção 19 testa; o resto “deve funcionar, sem teste” | Spike 1 |
| `21.4` | Onde mora o `latest.json`. Opções: no Pages; nos assets da release | No Pages, gerado por `tools/make-latest-json`, com `uploadUpdaterJson` desligado | F0-5 |
| `21.2` | Apple Developer Program. Opções: inscrever-se; ficar só com a assinatura ad hoc | Inscrever-se (US$ 99 por ano; a aceitação no Brasil fica a conferir) | Q0 |
| `21.14` | Chave reserva do atualizador. Opções: com reserva embutida; sem reserva | Com reserva embutida desde a primeira versão pública e duas cópias offline, em lugares e com pessoas diferentes; o usuário diz quem guarda a segunda | Q0 |
| `21.15` | Telemetria. Opções: nenhuma; só de erros, com consentimento | Nenhuma | Q0 |
| `24.8` | Idiomas da interface, da ajuda e das notas de versão. Opções: português, inglês e espanhol desde a primeira versão pública; português e inglês; só português, com os catálogos prontos para traduzir | Português, inglês e espanhol na interface e nas notas, como as seções 2, 10 e 20 propõem; no site e na ajuda o português é o padrão, e o inglês e o espanhol entram por tradução gradual (seção 21); o esforço de tradução não está nas faixas da seção 22, e, se pesar, a decisão volta aqui antes de qualquer corte; a 20.7 herda esta | Marco Q0 |
| `24.9` | Direção visual: paleta Okabe–Ito, temas claro e escuro, tipografia e o protótipo da seção 10, e o logotipo, que o protótipo deixa em aberto. Opções: aprovar; pedir mudanças | Aprovar o protótipo como direção e refiná-lo na rodada de testes do Q1; manter o traço do `PlotFast.html` como logotipo provisório e só decidir o definitivo depois da resposta sobre o nome (24.3) (dedução minha) | Fim da Fase 0, antes da interface da Fase 1 |
| `19.4` | Máquinas de referência: quem fornece a A, obrigatória, e a B, opcional | A: o computador do laboratório mais parecido com o de um usuário típico; B: uma máquina modesta, se existir | Antes do marco Q1 |
| `19.8` | Dados grandes de teste. Opções: Git LFS, arquivos pequenos no Git comum ou armazenamento de objetos | Arquivos pequenos no Git comum e os de 50 MB a 1 GB gerados por script; Git LFS só se o conjunto real couber nos 10 GiB de armazenamento e de banda mensal do plano gratuito (detalhes e página lida em 10/11/2026 na seção 19) | Antes do marco Q1 |
| `22.7` | Participantes da primeira rodada de testes (marco Q1). Opções: cinco estudantes do laboratório; quatro do laboratório e uma pessoa de outra instituição; menos de cinco | Cinco estudantes que nunca usaram o PlotFast, como pede o critério do novato da seção 11, com ao menos um de outro laboratório, para ver outros formatos de arquivo (dedução minha) | Fim da Fase 0 |
| `19.6` | Quem recruta as pessoas das sessões: alunos do próprio grupo, que já conhecem o programa, ou de outro grupo da instituição | De outro grupo, que nunca viu o programa; cinco por rodada | Antes da primeira rodada (Q1) |
| `19.10` | Sessões de usabilidade e ética: consultar ou não o comitê de ética da instituição | Consultar, se houver intenção de publicar os resultados (a conferir com a instituição) | Antes da primeira rodada |

#### Fase 1: núcleo, Plot genérico e instaladores de teste

São 11 decisões que vencem enquanto o núcleo, o Plot genérico e os instaladores de teste ficam prontos, incluindo o pedido de amostras, a edição das constantes e os padrões do atualizador.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `22.6` | Pedidos de amostras a fabricantes. Opções: o usuário envia com o modelo da seção 25; outra pessoa indicada por ele envia; nenhum pedido (só arquivos do laboratório e públicos) | O usuário, ou quem ele indicar, envia no começo da Fase 1; eu só deixo o modelo pronto e não contato ninguém | Começo da Fase 1 |
| `F.1` | Edição padrão das constantes físicas (CODATA) nos projetos novos. Opções: as duas edições, com a de 2022 como padrão; as duas, com a de 2018 como padrão; só a de 2022 | As duas edições, com a de 2022 como padrão e a de 2018 para reproduzir contas antigas; a escolha não muda nenhum número do plano nos algarismos mostrados (apêndice F.4), e a edição fica gravada em cada projeto e em cada resultado | Começo da Fase 1, antes de fixar a tabela de constantes |
| `21.3` | Quando começar a assinar. Opções: já nas versões de testadores; só na primeira versão pública | Só na primeira versão pública; testadores sem assinatura no Windows e com assinatura ad hoc no macOS | Q1 |
| `21.5` | Canal `beta`. Opções: com canal `beta`; só `stable` | Os dois canais, com `stable` como padrão | Q1 |
| `21.6` | Verificação de atualizações. Opções: ao abrir e a cada 24 horas; só ao abrir; só manual | Ao abrir e a cada 24 horas, e nunca instalar sem o aceite do usuário | Q1 |
| `21.10` | Gerador do site. Opções: Astro Starlight; outro | Starlight, no Pages | Q1 |
| `21.13` | Padrão de instalação no Windows. Opções: por usuário; por máquina | Por usuário no NSIS e por máquina só no MSI | Q1 |
| `24.10` | Como o usuário escolhe os módulos ao baixar. Opções: assistente do primeiro uso, o padrão da seção 6; página “Baixar” com caixas de seleção e link `plotfast://`; instalador do Windows com página de componentes | O assistente do primeiro uso mais a página “Baixar” com caixas de seleção, que entrega o mesmo instalador a todos e abre o app com os módulos marcados; o instalador com página de componentes não entra (seção 21) | Marco Q1 (página mínima) e Q2 (site completo) |
| `17.3` | Conteúdo e layout da ficha | Retrato por padrão; 3 a 6 resultados-chave por técnica; português e inglês; o usuário revisa a lista de resultados-chave de cada técnica | Antes do FE-1 |
| `17.10` | Dados de teste dos extras | Privados por padrão; públicos só com autorização escrita, como nos outros módulos | Antes dos spikes |
| `21.1` | Assinatura no Windows. Opções: SignPath Foundation; certificado OV com assinatura na nuvem; sem assinatura | SignPath Foundation, se a licença for aberta e sem dupla licença comercial; OV como segunda opção | Depois da decisão de licença (seção 20); pedido depois da primeira versão de testadores |

#### Fase 2: primeira versão pública

São 8 decisões que vencem até o lançamento do marco Q2.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `19.5` | Ponta a ponta no macOS. Opções: (a) plugin embutido do WebdriverIO, que a página lista para os três sistemas; (b) provedor pago da CrabNebula, cuja página se contradiz sobre a chave; (c) só roteiro manual por versão | Experimentar o (a) num spike da Fase 0 e manter o (c) como reserva | Marco Q2 |
| `21.7` | Versão portátil e modo offline. Opções: com os dois; sem eles | Com os dois: ZIP portátil no Windows, `portable.flag` nos outros sistemas e modo offline | Q2 |
| `21.8` | Gerenciadores de pacotes. Opções: winget e tap do Homebrew; também Flathub; nenhum | winget e tap do Homebrew, depois da primeira versão pública | Q2 |
| `21.16` | Revisão da privacidade e da LGPD. Opções: por quem conheça a lei; sem revisão | Por quem conheça a lei, antes da primeira versão pública | Antes do Q2 |
| `20.7` | Idiomas das notas de versão. Opções: três idiomas sempre; português e inglês nas versões sem erro científico | Três idiomas sempre, até o trabalho pesar | Primeira release |
| `20.8` | Zenodo e JOSS. Opções: só `CITATION.cff`; também Zenodo; também JOSS | `CITATION.cff` desde a primeira versão pública; Zenodo depois do spike 5; JOSS só depois de seis meses de repositório aberto e do primeiro módulo em Q2 | Spike 5 e depois |
| `23.2` | Segundo mantenedor. Opções: buscar uma pessoa antes do lançamento; aceitar o mantenedor único com a regra “sem segunda pessoa”; convidar só depois do lançamento | Buscar uma pessoa de confiança antes do lançamento da Fase 2, ao menos para revisar PRs e assumir a continuidade; sem ela, vale a regra do mantenedor único (seção 20) | Antes da Fase 2 |
| `23.4` | Se nenhuma assinatura de código sair até o marco Q2. Opções: esperar; lançar sem assinatura, com o aviso explicado no guia de instalação; lançar só no canal beta | Esperar enquanto houver pedido em andamento; lançar sem assinatura só por decisão explícita do usuário (dedução minha) | Quando o marco Q2 estiver perto |

#### Em toda fase

São 2 decisões de rito, que valem para cada fase.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `22.8` | Ordem de corte quando o tempo apertar. Opções: a escrita em cada fase (“Se o tempo apertar”); adiar uma fase inteira; estender o prazo sem cortar | A escrita em cada fase; os critérios dos marcos de qualidade nunca se afrouxam | Na abertura de cada fase |
| `22.9` | Recalibração das estimativas. Opções: no fim de cada fase; só no fim da Fase 1; por calendário, a cada três meses | No fim de cada fase, com o tempo real no diário | Fim da Fase 1 |

#### Fase 3: Magnetismo e revisão científica

São 9 decisões do Magnetismo (marcos 3.1 a 3.3) e da revisão científica dos casos dourados. A seção 13 lista as seis do Magnetismo sem padrão; os padrões daqui são deduções minhas a partir do texto dela.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `13.4` | Integrar ao produto os mecanismos da cópia de 22/10/2026 (Raman-I por par de fônons, três variantes de bottleneck e fatores Brons–Van Vleck) no marco 3.1 | Integrar no marco 3.1, só depois de passarem pela regressão sintética da auditoria e pela comparação experimental disponível (seção 13) | Antes do marco 3.1 |
| `13.1` | “Metais como cobre e cobalto”: íons metálicos em complexos, que é o assunto do livro de Kahn, com ou sem a linha opcional “Sólidos e metais” (Pauli e Landau no cobre; Langevin e Brillouin; magnetização de Bloch no cobalto) | Íons metálicos em complexos, sem a linha “Sólidos e metais” por ora; ela só entra se o usuário confirmar (seção 13) | Antes do marco 3.2 |
| `13.2` | Convenção padrão do Hamiltoniano de troca. Opções: H = −J S1·S2, proposta; H = −2J S1·S2; H = +J S1·S2 | H = −J S1·S2, com J positivo ferromagnético; o app converte entre as convenções e grava a usada em cada resultado; a convenção do livro de Kahn fica a conferir no spike F3-3 | Antes do marco 3.2 |
| `13.3` | Compostos reais de validação, de três a cinco, e quem os fornece | Compostos com J publicado, de preferência medidos no laboratório do usuário; o marco 3.2 pede ao menos três que reproduzam o J publicado dentro das incertezas declaradas, ou com a diferença explicada; o usuário indica os compostos, os dados e quem autoriza o uso (dedução minha) | Antes do marco 3.2 |
| `13.5` | Ordem dentro do marco 3.2: monômero com ZFS e Co(II) primeiro, ou dímeros e trímeros primeiro | Dímeros e trímeros primeiro, que têm fórmula fechada e oráculo próprio; depois o monômero com ZFS; o Co(II) por último, porque a forma do Hamiltoniano está a conferir no F3-3 (dedução minha) | Antes do marco 3.2 |
| `13.6` | Quem pede os arquivos de outros magnetômetros e de waveform aos fabricantes | O usuário, ou quem ele indicar, envia, com o modelo da seção 25; eu só deixo o modelo pronto e não contato ninguém (decisão 22.6) | Começo da Fase 3; o waveform é do marco 3.3 |
| `22.10` | Pessoa do domínio que revisa os casos dourados. Opções: uma por módulo, indicada pelo usuário; a mesma para todos os módulos; nenhuma | Uma pessoa por módulo, a partir do Q3; sem revisor, o campo `reviewedBy` fica vazio e a tela “Sobre a validação” explica | Começo da Fase 3 |
| `19.3` | Revisor científico por módulo: quem confere os casos dourados e assina `reviewedBy` em IV, TG-DTA, DRX, Magnetismo, RMN, EPR e Luminescência | Uma pessoa por módulo, diferente de quem escreveu o caso e com tempo reservado; sem ela, o marco fecha com a lista dos vazios explicada e as afirmações ficam “não verificado” | Antes de cada marco de módulo |
| `19.2` | Dados do HTML (`data/AC` e as pastas do campo ótimo): levá-los ao repositório privado ou mantê-los só com o usuário | Levar, depois de revisar os metadados e de obter a autorização dos titulares; sem isso, os testes de campo ficam “não executado” na CI | Antes do marco Q3 |

#### Fase 3: Google Drive

São 8 decisões do Drive, que a 22.5 confirma ao abrir a Fase 3, depois do FD-3; os marcos D1 e D2 ficam fora da soma da fase.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `22.5` | Drive na Fase 3 (marcos D1 e D2, 5 a 7 semanas fora da soma). Opções: entram na Fase 3; ficam para depois da Fase 4; só o D0, que já está na Fase 1 | Manter D1 e D2 na Fase 3 e confirmar ao abrir a fase, depois do FD-3 (seção 18) | Ao abrir a Fase 3 |
| `18.1` | Provedores de nuvem: só o Google Drive ou outro antes (OneDrive, Dropbox, WebDAV) | Drive primeiro, porque foi o pedido; antes, confirmar qual nuvem a instituição e os colaboradores usam (quem tem Microsoft 365 pode preferir o OneDrive); a rota A atende a qualquer provedor que tenha cliente de pasta | Antes do D1 |
| `18.4` | Titular do projeto no Google Cloud | Projeto dedicado ao PlotFast, com pelo menos dois proprietários e alerta de orçamento, em nome de quem será o titular do app (licença e titularidade, seção 24) | Antes do FD-1 (teste) e do D1 (produção) |
| `18.9` | Contas e dados de teste do Drive | Contas dedicadas a teste (tabela de contas), sem dados reais; arquivos sintéticos; o token do teste noturno como segredo da integração contínua; o plano nunca pede senha | Antes do FD-1 |
| `18.3` | Escopo amplo (rota C): usar ou não | Não usar; reconsiderar só se o FD-1 mostrar que o seletor não alcança o que o grupo precisa, e então com o custo da verificação à vista | Depois do FD-1 |
| `18.8` | Pasta do grupo como destino e importação de pasta inteira | Só se o FD-1 mostrar que o app lista e cria arquivos numa pasta escolhida; senão, o app usa a própria pasta `PlotFast/` e o usuário move os arquivos pelo Drive | Depois do FD-1 |
| `18.5` | Domínio e página de privacidade | Começar pelo site do projeto no GitHub Pages, se o Google aceitar (FD-3); domínio próprio só se ele exigir; o usuário revisa e publica o texto do apêndice | Depois do FD-3 |
| `18.6` | Linux sem chaveiro | Não guardar o token e pedir o login a cada sessão; arquivo de credenciais cifrado com senha só a pedido (D3) | Antes do D1 |

#### Fase 4: RMN

São 7 decisões do RMN.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `14.6` | Dados de teste: privados ou públicos, e quem gera os pares `fid` e `1r` (acesso a um TopSpin) | Privados por padrão; públicos só com autorização escrita; o usuário ou um colega com TopSpin gera os pares | Antes do F4-1 |
| `14.2` | Formatos de outros fabricantes: quais espectrômetros o laboratório e os colaboradores usam, e quem fornece uma amostra de cada | JEOL e Varian ou Agilent só com amostra; começar pela Bruker e pelo JCAMP-DX | Antes do marco 4.2 |
| `14.4` | Periódicos-alvo para a linha de literatura e para a figura | Começar por um estilo genérico com campos editáveis e acrescentar predefinições para dois ou três periódicos que o usuário indicar | Antes do marco 4.2 |
| `14.1` | Interface própria sobre a trilha ou embutir o NMRium (MIT) | Interface própria, pela consistência com os outros módulos; o nmr-processing só entra se o F4-2 aprovar | Depois do F4-2 |
| `14.5` | Marcação de impurezas: ligada ou desligada, e tolerância | Desligada por padrão, com tolerância de 0,03 ppm (a calibrar) | No F4-4 |
| `14.3` | Predição de deslocamentos: base local licenciada ou serviço de rede | Fora do marco 4.3 até o F4-6; se entrar, base local com licença conferida e nenhum envio de estrutura sem consentimento por uso | No F4-6 |
| `14.7` | Prioridade do marco 4.3 diante do EPR (Fase 5) | Fazer o 4.1 e o 4.2 antes do EPR e da Luminescência; o 4.3 fica por último na Fase 4 e pode ser adiado sem bloquear a Fase 5 | No fim do 4.2 |

#### Fase 5: EPR

São 7 decisões do EPR.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `15.1` | Espectrômetros e bandas do laboratório e dos colaboradores, e quem fornece os pares `.DSC` e `.DTA` e as amostras | Começar pela Bruker (BES3T) em banda X e pelo texto de duas colunas; outras bandas entram com amostra | Antes do F5-1 |
| `15.7` | Dados de teste: privados ou públicos, e quem fornece os pares | Privados por padrão; públicos só com autorização escrita; o repositório aberto só com dados sintéticos | Antes do F5-1 |
| `15.2` | Formatos de outros fabricantes (Magnettech, JEOL, Adani, Active Spectrum, SpecMan): quais valem o esforço | Só com amostra e a pedido do usuário; o texto de duas colunas é o caminho aberto | Antes do marco 5.2 |
| `15.3` | Contagem de spins: só relativa ou também absoluta | Só relativa, com uma referência pesada; a absoluta depende de calibrar o ressonador e fica fora do plano | Antes do marco 5.2 |
| `15.4` | Padrão de referência da contagem | O que o laboratório já usa, preparado por pesagem pelo usuário, com pureza ou certificado anotados; o app não traz valores de fábrica (quais padrões a literatura recomenda fica a conferir no F5-4) | Antes do F5-4 |
| `15.5` | Sistemas-alvo da simulação | Cu(II) e radicais primeiro (marco 5.3); Mn(II), Fe(III) e tripletos no 5.4, na ordem de uso do laboratório | Antes do marco 5.3 |
| `15.6` | Prioridade do 5.4 diante da Luminescência (Fase 6) | Fazer o 5.1, o 5.2 e o 5.3 antes da Luminescência; o 5.4 fica por último na Fase 5 e pode ser adiado sem bloquear a Fase 6, e o ajuste simultâneo do Magnetismo (seção 13) é adiado junto | No fim do 5.3 |

#### Fase 6: Luminescência

São 8 decisões da Luminescência.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `16.1` | Espectrofluorímetros e sistemas de decaimento do laboratório e dos colaboradores, e quem fornece os arquivos | Começar pelo texto exportado de duas colunas e pelo que o laboratório já usa; os formatos de equipamento entram com amostra | Antes do F6-1 |
| `16.9` | Dados de teste: privados ou públicos, e quem fornece os arquivos | Privados por padrão; públicos só com autorização escrita; o repositório aberto só com dados sintéticos | Antes do F6-1 |
| `16.2` | Formatos de decaimento de equipamento (PicoQuant `.phu` e `.ptu`, Becker e Hickl `.sdt`, Edinburgh `.fs`): quais valem o esforço | Só com amostra e a pedido do usuário; histogramas antes das marcas de tempo (`.ptu`); o texto de duas e de três colunas é o caminho aberto | Antes do marco 6.2 |
| `16.3` | Aplicações e íons prioritários | Emissão, cor e decaimentos servem a qualquer emissor; a régua e os níveis de Stark são de lantanídeos, começando por Eu³⁺ e Tb³⁺ e seguindo (Dy³⁺, Er³⁺, Yb³⁺, Nd³⁺) na ordem de uso do laboratório | Antes do F6-4 |
| `16.4` | Rendimento quântico: absoluto (esfera integradora), relativo ou ambos, e quais padrões | Absoluto se o laboratório tem a esfera; relativo com os padrões que o laboratório já usa, com valor, solvente e fonte anotados pelo usuário (o app não traz valores de fábrica) | Antes do F6-6 |
| `16.5` | Termometria: sistema-alvo, par de bandas, faixa de temperatura, criostato e figuras de mérito | Definir sistema e faixa com o usuário; calibração com termômetro independente; Sa, Sr, δT e repetibilidade como figuras de mérito (nomenclatura a conferir no F6-7) | Antes do F6-7 |
| `16.6` | Níveis de Stark: só visualização e ponte com o Magnetismo, ou também ajuste de campo cristalino | Só visualização e ponte; o ajuste de campo cristalino fica no backlog, com PHI, SIMPRE e CONDON como referência (a conferir no F6-8) | Antes do F6-8 |
| `16.7` | Prioridade do marco 6.3 diante dos extras (seção 17) e do Google Drive (seção 18) | Fazer o 6.1 e o 6.2 antes; o 6.3 vem logo depois, mas pode ser adiado se o uso do laboratório pedir os extras ou o Drive primeiro, com a ponte de Stark adiada junto | No fim do 6.2 |

#### Fase 7: extras e módulos opcionais

São 6 decisões dos extras, que só valem se o grupo usar a técnica.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `17.1` | Técnicas e equipamentos do grupo (quais extras valem) e quem fornece os arquivos | Listar as técnicas usadas toda semana e os aparelhos; os módulos entram na ordem da tabela de candidatos, e só os que o grupo usa | Antes de qualquer módulo da camada 2 |
| `17.4` | UV-Vis: escopo e aparelhos | Absorção em solução, calibração, titulação 1:1 e Tauc; reflectância difusa só se o grupo mede sólidos | Antes do F7-1 |
| `17.5` | Eletroquímica: só CV ou CV e EIS | CV primeiro; EIS só se o grupo usa impedância; potenciostatos do grupo | Antes do F7-3 |
| `17.6` | Sorção de gases: gases e aparelhos | Só entra se o grupo mede isotermas; N₂ a 77 K e CO₂ a 273 K primeiro | Antes do F7-5 |
| `17.7` | Calor específico | Só com PPMS ou equivalente no grupo; antes, conferir se o Magnetismo já cobre a necessidade | Antes do F7-6 |
| `17.9` | Python opcional: se entra e por qual rota | Só depois da Fase 6; rota 2 (Python do usuário), se for pedido | No fim da Fase 6 |

#### Quando o assunto surgir

São 6 decisões ligadas a um fato, e não a uma data: a primeira contribuição externa, a abertura do `plotfast-html`, o primeiro módulo de terceiros, o Discussions, o Flathub e a cifra opcional do Drive.

| Ref | Decisão | Recomendação | Quando |
| --- | --- | --- | --- |
| `20.9` | DCO ou CLA. Opções: nada; DCO; CLA | Nada até a primeira contribuição de fora, depois DCO; CLA só com versão comercial | Primeira contribuição |
| `20.10` | Como o HTML é publicado. Opções: arquivo nas releases do `plotfast-html`; página no Pages; os dois | Os dois, enquanto o HTML for gratuito (o Pages não é para negócio) | Abertura do `plotfast-html` |
| `24.11` | Publicar o SDK de módulos no registro npm. Opções: só o `.tgz` e a documentação da API nas releases; também no npm | Só nas releases; o npm só quando houver módulos de terceiros (seção 20; dedução minha) | Depois da primeira versão pública |
| `24.12` | GitHub Discussions para dúvidas de uso. Opções: ativar; só documentação e issues | Começar só com documentação e issues e avaliar o Discussions depois da primeira versão pública; ainda não li a documentação dele (a conferir, seção 20) | Depois da primeira versão pública |
| `21.9` | Flathub e a política de IA. Opções: aceitar a divulgação, com manifest e PR feitos por uma pessoa; não publicar | Não publicar por ora; reavaliar na Fase 7, por demanda | Q4 |
| `18.7` | Cifra opcional antes do envio | Deixar para o D3 e só fazer se o grupo tiver dados sob sigilo; senha perdida significa dados perdidos | A pedido, antes do FD-5 |

### Registro das confirmações

A tabela guarda cada resposta do usuário, com a data e o ADR que a registra (seção 20). Em 08/12/2026 o usuário aceitou os padrões das 114 decisões desta seção, e em 14/12/2026 aceitou os padrões recomendados das 7 decisões da seção 26 (`26.1` a `26.7`). Os ADRs ainda não existem, porque nascem com o repositório (seção 20).

| Ref | Decisão | Resposta do usuário | Data | ADR |
| --- | --- | --- | --- | --- |
| Todas as 114 | As 114 decisões desta seção, nos padrões recomendados | “Para a seção 24 eu aceito os padrões” (mensagem do usuário) | 08/12/2026 | Nenhum ainda; os ADRs nascem com o repositório (seção 20) |
| `26.1` a `26.7` | As 7 decisões da seção 26 (motor gráfico, barras, propriedades, quebra de eixo, famílias, personalização e novo prazo), nos padrões recomendados | “Quanto às decisões 26.1 a 26.7 pode manter o padrão recomendado no plano” (mensagem do usuário; `26.1` e `26.7` permanecem condicionadas ao spike 1) | 14/12/2026 | Nenhum ainda; os ADRs nascem com o repositório (seção 20) |

### Pendências de conferência (seção 24)

Estes são os pontos da seção 24 que ainda dependem de medição, de resposta de terceiros ou de conferência.

- **Padrões do Magnetismo.** A seção 13 lista as decisões 13.1 a 13.6 sem recomendação; os padrões desta seção são deduções minhas e, se o usuário os confirmar, passam à seção 13.
- **Decisões gerais.** Os padrões de 24.1 a 24.12 são deduções minhas, sem medição, e dependem do que as seções de origem dizem.
- **Decisões da seção 26.** Os padrões recomendados de `26.1` a `26.7` foram aceitos pelo usuário em 14/12/2026; a confirmação definitiva de `26.1` (motor gráfico próprio vs. ECharts 6) e `26.7` (prazo de 22–36 meses) depende do relatório do spike 1 na Fase 0.
- **Aceite dos padrões.** O aceite de 08/12/2026 não substitui as ações que algumas decisões pedem ao usuário, como conversar com a instituição (24.1) e consultar quem entenda da lei (23.1), e não autoriza nenhum pedido a fabricantes (22.6): esses só saem por instrução expressa dele.
- **Pilha.** A confirmação final do Tauri 2 depende dos spikes da Fase 0 (seção 4).
- **Sistemas.** A lista de sistemas suportados parte de uma hipótese da seção 19; os mínimos de cada sistema saem do spike 1 (seção 21).
- **Custos.** Os valores externos (Apple, certificado OV, domínio, minutos de CI) são desconhecidos ou foram lidos em páginas que podem ter mudado; o usuário os confere ao iniciar cada pedido (seção 21).
- **Nome e marca.** Não pesquisei registros de marca; isso fica para a consulta jurídica (pergunta 8 da seção 23).
- **Idiomas.** O esforço de tradução não foi medido e não está nas faixas da seção 22.
- **ADRs.** A regra de um ADR por decisão confirmada vem da seção 20, e ainda não existe nenhum.

## 25. Apêndices

Esta seção reúne os modelos, os exemplos e as referências que as outras seções chamam de “apêndice”. Nada aqui é enviado, publicado ou executado por mim: os modelos de e-mail e de texto ficam prontos para o usuário usar, e os exemplos de arquivos mostram a forma que o plano espera. Os exemplos de arquivos são desenhos (dedução minha): o formato definitivo sai dos spikes e dos ADRs da Fase 0, e o exemplo muda junto com ele. Nos modelos de texto, o que o usuário preenche vem entre colchetes, como \[NOME\]; nos exemplos de arquivo, vem entre `<` e `>`, como `<org>`. O apêndice J lista todos os campos a preencher, e o apêndice K reúne o que o plano deixou por conferir.

**Recomendo usar esta seção como ponto de partida, e não como texto final: cada modelo é um rascunho que o usuário revisa antes de enviar ou publicar, e os textos que tocam a lei, a privacidade ou terceiros passam antes pela consulta da seção 23.**

### Índice dos apêndices

| Apêndice | Conteúdo | Quem usa | Onde o plano o chama |
| --- | --- | --- | --- |
| A | Modelos de e-mail para pedir arquivos de exemplo a fabricantes e a colegas | O usuário | Seções 7, 12 a 17, 19, 20, 22 e 24 |
| B | Exemplos de `manifest.json`, `registry.json`, `latest.json` e `policy.json` | Quem escreve módulos e o atualizador; a TI | Seções 6, 19, 20 e 21 |
| C | Arquivos do repositório: `CODEOWNERS`, formulário de issue, modelo de PR, `dependabot.yml`, `CITATION.cff` e `CLAUDE.md` | O mantenedor e o Claude Code | Seções 19, 20 e 21 |
| D | Textos para a TI e para a administração do Google, e texto-base da política de privacidade | O usuário | Seções 18 e 21 |
| E | Linguagem de fórmulas, comparação de modelos e fórmulas clássicas citadas de memória | Quem implementa os módulos | Seções 9, 11 e 12 |
| F | Constantes físicas (CODATA 2018 e 2022), conversões e testes de aceite | Quem implementa as calculadoras e o Magnetismo | Seções 11, 13, 15, 16 e 17 |
| G | Glossário | Todos | Todo o plano |
| H | Inventário de licenças de terceiros | O mantenedor | Seções 3, 4, 8, 11, 13, 20 e 26 |
| I | Fontes consultadas, com data, e o que o plano diz não ter lido | Quem for conferir o plano | Seções 13, 18 a 21 e 26 |
| J | Campos a preencher nos modelos e nos arquivos de exemplo dos apêndices A a D, com o que vai em cada um e quando o dado existe | O usuário | Seção 25 (introdução) e apêndice D |
| K | Pendências de conferência das seções 3 a 24, da seção 26 e dos apêndices A a J, com o lugar de cada lista, o que pesa mais e a rota que a resolve | Quem for conferir o plano e o usuário | Apêndices E, F, G, H e I |

### A. Pedidos de arquivos de exemplo

A seção 7 define o que pedir (a tabela “O que pedir”) e a regra de quem pede: **quem contata os fabricantes é o usuário, ou quem ele indicar (decisão 22.6), e eu só deixo o texto pronto, sem enviar nada a ninguém.** Os modelos seguem essa tabela. O que acrescentar para cada técnica está nas subseções indicadas na última tabela deste apêndice.

#### Regras de uso

- **Um pedido por fabricante e por técnica**, para o endereço de suporte técnico ou de aplicações que o próprio fabricante indica no site dele. O plano não traz endereços de contato: não conferi nenhum.
- **Só o que o plano precisa.** O arquivo serve para escrever e testar o leitor. O texto não pede o código do software do fabricante nem detalhes do formato além do que ele queira compartilhar.
- **Nenhuma promessa.** O texto não promete parceria, apoio, divulgação nem uso de logotipo, e o nome do fabricante aparece só para dizer qual formato o leitor lê (decisão 24.3).
- **Condições primeiro.** Se o fabricante pedir termo de uso, acordo de confidencialidade ou outro papel, o usuário para e decide (seção 23). O plano não assina nem negocia nada.
- **Engenharia reversa fica fora do pedido.** A seção 7 a deixa como último recurso, só com arquivos do próprio usuário, sem quebrar proteção e depois da consulta jurídica.
- **Registro.** Cada pedido e cada resposta entram na tabela de controle deste apêndice, no repositório privado `plotfast-test-data` (seção 20). Quando o arquivo chega, ele ganha uma linha no catálogo `datasets.json` (seção 19) e a situação do leitor muda na tabela da seção 7.
- **Sem prazo prometido.** Nenhum prazo de resposta do fabricante é conhecido, e o plano não conta com um: sem resposta, o usuário decide se insiste, e o leitor continua “sem amostra”.

#### Modelo para o fabricante, em português

O texto vai num e-mail comum. Preencha o que está entre colchetes e apague o que não valer.

> **Assunto:** Pedido de arquivo de exemplo do formato \[EXTENSÃO\] (\[EQUIPAMENTO\]) para um programa gratuito de análise de dados
>
> Prezados,
>
> Meu nome é \[NOME\], \[FUNÇÃO\] no \[LABORATÓRIO\], \[INSTITUIÇÃO\]. Estou desenvolvendo, com \[COLABORADORES\], o PlotFast, um programa \[gratuito e de código aberto / a definir\] de plotagem e análise de dados de pesquisa, que lê direto os arquivos dos equipamentos, sem conversão manual. Nosso laboratório usa o \[EQUIPAMENTO\], com o software \[SOFTWARE E VERSÃO\], em \[TÉCNICA\].
>
> Para que o PlotFast leia esses arquivos corretamente, peço, se possível: (1) um arquivo nativo pequeno, com valores conhecidos; (2) o mesmo ensaio exportado em texto, CSV ou JCAMP-DX pelo software de vocês, para conferirmos a leitura ponto a ponto; (3) a documentação do formato ou um kit de desenvolvimento, se existir e puder ser compartilhado; (4) variações, se houver: com e sem metadados, \[MODOS DA TÉCNICA\] e versões antiga e nova do software; (5) a permissão, por escrito, para usarmos o arquivo como dado de teste, \[em repositório privado do projeto / em repositório público\], ou, se preferirem, só para testes internos; (6) um contato técnico para dúvidas e para avisos de mudança de formato.
>
> O arquivo será usado apenas para escrever e testar o leitor e não será redistribuído sem a permissão do item 5. O leitor só será anunciado como compatível depois de conferido com um arquivo real. O nome de vocês e o do equipamento aparecem só para dizer qual formato o programa lê, sem logotipo e sem sugerir apoio ou parceria.
>
> Se houver alguma condição para o envio (termo de uso, confidencialidade ou formulário), peço que me avisem antes de qualquer envio.
>
> Agradeço desde já.
>
> &#91;NOME\]; \[FUNÇÃO\]; \[LABORATÓRIO\]; \[INSTITUIÇÃO\]; \[E-MAIL INSTITUCIONAL\]

#### Modelo para o fabricante, em inglês

Os fabricantes costumam atender em inglês. O conteúdo é o mesmo do modelo em português. Se o fabricante preferir outro idioma, o usuário traduz ou me pede a tradução.

> **Subject:** Request for a sample \[EXTENSION\] file (\[INSTRUMENT\]) for a free data-analysis program
>
> Dear \[SUPPORT TEAM\],
>
> My name is \[NAME\], \[ROLE\] at \[LABORATORY\], \[INSTITUTION\]. With \[COLLABORATORS\], I am developing PlotFast, \[a free and open-source / a free / a\] program for plotting and analysing research data that reads instrument files directly, without manual conversion. Our laboratory uses the \[INSTRUMENT\] with \[SOFTWARE AND VERSION\] for \[TECHNIQUE\].
>
> So that PlotFast reads these files correctly, I would be grateful for the following, if possible: (1) a small native file with known values; (2) the same measurement exported as text, CSV or JCAMP-DX by your software, so that we can check the reader point by point; (3) the format documentation or a software development kit, if one exists and can be shared; (4) variations, if available: with and without metadata, \[MODES OF THE TECHNIQUE\], and old and new software versions; (5) written permission to use the file as test data, \[in a private project repository / in a public repository\], or, if you prefer, for internal testing only; (6) a technical contact for questions and for notices of format changes.
>
> The file will be used only to write and test the reader, and it will not be redistributed without the permission in item 5. The reader will be announced as compatible only after it has been checked against a real file. Your company and instrument names will appear only to say which format the program reads, without logos and without suggesting endorsement or partnership.
>
> If any conditions apply to sending the file (terms of use, a confidentiality agreement or a form), please let me know before sending anything.
>
> Thank you very much.
>
> &#91;NAME\]; \[ROLE\]; \[LABORATORY\]; \[INSTITUTION\]; \[INSTITUTIONAL E-MAIL\]

#### Modelo para colegas e laboratórios parceiros

Serve a quem cede arquivos do próprio laboratório (pastas do TopSpin, pares do EPR, arquivos de luminescência, dados do Magnetismo). A resposta traz o que a seção 19 pede para o catálogo `datasets.json`: quem autoriza, o escopo (privado ou aberto) e a data. É um modelo de pedido, e não um acordo: o que a instituição exigir para ceder dados vale mais do que este texto (seção 23).

> **Assunto:** Pedido de arquivos para testar o PlotFast (\[TÉCNICA\])
>
> Olá, \[NOME DO COLEGA\]. Estou montando os testes dos leitores do PlotFast, um programa \[gratuito e de código aberto / a definir\] de análise de dados de pesquisa. Você aceitaria ceder \[QUANTIDADE\] arquivos de \[TÉCNICA\] do \[EQUIPAMENTO\], de preferência com o resultado que você já obteve em outro programa (\[PROGRAMA\]), para eu poder comparar?
>
> O que eu faria: usar os arquivos só para testar o leitor e os cálculos; guardá-los em repositório privado, com acesso \[só do projeto / também de PESSOAS\]; remover antes qualquer nome de operador, caminho de computador, nome de amostra ou número de série que você não queira expor; e, só se você autorizar por escrito, usá-los em repositório público, como exemplo.
>
> Para registrar, peço que você responda com: (1) os arquivos que cede; (2) se o uso é só privado ou também aberto; (3) o que deve ser removido ou trocado; (4) se quer ser citado(a) nos agradecimentos; (5) a data e o seu nome completo. Se os dados forem de um projeto, de um orientador ou de uma instituição que precise autorizar, avise-me quem é.
>
> Obrigado, \[NOME\]

#### Tabela de controle dos pedidos

Cada pedido ocupa uma linha de uma planilha ou de um arquivo Markdown no repositório privado, com estes campos:

| Campo | O que anotar |
| --- | --- |
| Data e canal | Quando e por onde o pedido saiu (e-mail do suporte, formulário do site) |
| Destinatário | Fabricante ou colega, equipamento e versão do software |
| Quem enviou | O usuário ou a pessoa que ele indicou (decisão 22.6) |
| Resposta | Data, quem respondeu, o que enviou e as condições impostas |
| Autorização | Escopo (privado ou aberto), quem autorizou, a data e onde a autorização ficou guardada |
| Arquivo | Id no `datasets.json`, SHA-256 e o que foi removido na anonimização |
| Situação | A do catálogo da seção 7 (“sem amostra”, “experimental” ou “verificado”) |
| Próximo passo | O lembrete de nova tentativa, com o prazo que o usuário escolher |

#### O que acrescentar por técnica

O item 4 do modelo e os pedidos específicos de cada técnica estão nas subseções abaixo, que valem mais do que este apêndice se divergirem.

| Técnica | Onde estão os acréscimos |
| --- | --- |
| IV, TG-DTA e DRX | Seção 12, “Pedido de amostras por técnica” |
| Magnetismo DC e AC | Seção 13, “Pedido de amostras e dados de teste” |
| RMN | Seção 14, “Amostras a pedir” |
| EPR | Seção 15, “Amostras a pedir” |
| Luminescência | Seção 16, “Amostras a pedir” |
| Extras (camada 2) | Seção 17, “Amostras a pedir” |
| Plot genérico e Google Drive | Não pedem arquivos de fabricante; o Drive usa contas e arquivos de teste (seção 18, “Contas e dados de teste”) |

### B. Exemplos de arquivos de módulos e de atualização

Os arquivos abaixo são os que o app, a CI e a TI leem. Os campos seguem as seções 6, 19, 20 e 21. **Todos os valores são fictícios, inclusive versões, datas, endereços e hashes**, e o esquema definitivo sai do spike 5 e do SDK (`api` 1). Onde o plano ainda não decidiu um detalhe, o texto diz.

#### `manifest.json` de um módulo

O exemplo é o módulo de IV, no pacote `.plotfast-module` (seção 6). A tabela de campos da seção 6 diz o que cada um faz; aqui vai a forma. Os nomes dos eventos de ativação e das chaves de `contributes` seguem o estilo do VS Code, que a seção 6 toma como modelo, e são dedução minha.

```json
{
  "id": "plotfast.ir",
  "name": "IV, infravermelho",
  "version": "1.0.0",
  "engines": { "plotfast": ">=1.0.0 <2.0.0" },
  "api": 1,
  "activationEvents": [
    "onImport:ir",
    "onOpenMeasurement:ir",
    "onCommand:plotfast.ir.baseline"
  ],
  "contributes": {
    "techniques": [
      { "id": "ir", "label": { "pt-BR": "IV", "en": "IR", "es": "IR" } }
    ],
    "instrumentProfiles": [
      "profiles/jcamp-dx.json",
      "profiles/perkinelmer-spectrum.json"
    ],
    "readers": [
      { "id": "ir.jcamp", "extensions": [".jdx", ".dx"], "status": "experimental" }
    ],
    "panels": ["panels/peaks"],
    "commands": ["plotfast.ir.baseline", "plotfast.ir.peaks"],
    "steps": ["steps/baseline-als", "steps/savitzky-golay"],
    "fitModels": ["models/pseudo-voigt"],
    "figurePresets": ["presets/ir-article.json"],
    "methods": ["methods/ir.md"],
    "translations": {
      "pt-BR": "i18n/pt-BR.json",
      "en": "i18n/en.json",
      "es": "i18n/es.json"
    }
  },
  "dependencies": { "lib.curves": "^1.0.0", "lib.fit": "^1.0.0" },
  "permissions": { "readChosenFiles": true, "network": [], "nativeEngine": false },
  "files": [
    { "path": "dist/index.js", "sha256": "<64 hexadecimais>" },
    { "path": "dist/worker.js", "sha256": "<64 hexadecimais>" },
    { "path": "profiles/jcamp-dx.json", "sha256": "<64 hexadecimais>" }
  ],
  "signature": "<assinatura da lista de arquivos, feita com a chave de módulos>"
}
```

A CI confere o manifesto antes de gerar o pacote:

- **Versão igual à tag.** `version` é igual à da tag `plotfast.ir-v1.0.0` e à do `package.json` do módulo (seções 6 e 20).
- **Integridade.** O SHA-256 de cada arquivo de `files` é recalculado, e nenhum arquivo do pacote fica fora da lista (dedução minha).
- **Contrato.** `api` repete a major do SDK com a qual o módulo foi compilado (seção 20), e `engines.plotfast` é uma faixa de versões válida.
- **Dependências.** `dependencies` só nomeia módulos ocultos e módulos oficiais do registro (dedução minha).
- **Permissões.** `network` vazio é o padrão; um host listado aparece na tela de instalação e na página do módulo (dedução minha).

#### Pacote de módulos e binário próprio

Os dois campos que o exemplo acima não usa:

| Campo | Forma | Observação |
| --- | --- | --- |
| `pack` | Lista de ids de módulos | Só em pacotes de módulos, sem código próprio, como os atalhos da seção 6 (“Química inorgânica”, “RMN” e “Só gráficos”) |
| `bin` | Objeto: tripla de plataforma para o caminho do binário dentro do pacote | Só para um módulo que traga binário próprio. O motor nativo do app (Ceres e Eigen) vai no instalador como `externalBin` (seção 21) e não passa por aqui; nenhum módulo oficial do plano precisa de `bin` por ora (dedução minha) |

```json
{
  "id": "plotfast.pack.inorganic",
  "name": "Química inorgânica",
  "version": "1.0.0",
  "engines": { "plotfast": ">=1.0.0 <2.0.0" },
  "api": 1,
  "pack": [
    "plotfast.ir",
    "plotfast.tga",
    "plotfast.xrd",
    "plotfast.magnetism",
    "plotfast.epr",
    "plotfast.lum"
  ]
}
```

#### `registry.json`

O índice dos módulos, regenerado a cada release e publicado no Pages (seções 6 e 21). A assinatura fica num arquivo ao lado, `registry.json.sig`, que cobre os bytes exatos do índice; o formato desse arquivo (identificador da chave e assinatura) é dedução minha e se decide no spike 5. O site usa uma cópia do índice para calcular o tamanho total na página “Baixar” (seção 21), e por isso cada versão traz `size`, em bytes.

```json
{
  "schemaVersion": 1,
  "generatedAt": "2027-01-15T12:00:00Z",
  "modules": [
    {
      "id": "plotfast.ir",
      "name": "IV, infravermelho",
      "description": {
        "pt-BR": "Espectros de IV: linha de base, picos e atribuição de bandas.",
        "en": "IR spectra: baseline, peaks and band assignment.",
        "es": "Espectros de IR: línea base, picos y asignación de bandas."
      },
      "versions": [
        {
          "version": "1.0.0",
          "engines": { "plotfast": ">=1.0.0 <2.0.0" },
          "api": 1,
          "url": "https://github.com/<org>/<repo>/releases/download/plotfast.ir-v1.0.0/plotfast.ir-1.0.0.plotfast-module",
          "sha256": "<64 hexadecimais>",
          "size": 4200000,
          "dependencies": { "lib.curves": "^1.0.0", "lib.fit": "^1.0.0" },
          "resultChanged": false,
          "changelog": {
            "pt-BR": "Primeira versão pública do módulo de IV.",
            "en": "First public version of the IR module.",
            "es": "Primera versión pública del módulo de IR."
          }
        }
      ]
    }
  ],
  "packs": [
    {
      "id": "plotfast.pack.inorganic",
      "modules": ["plotfast.ir", "plotfast.tga", "plotfast.xrd", "plotfast.magnetism", "plotfast.epr", "plotfast.lum"]
    }
  ],
  "advisories": [
    {
      "id": "PF-ADV-0001",
      "module": "plotfast.ir",
      "affected": ">=1.0.0 <1.0.2",
      "severity": "S2",
      "fixedIn": "1.0.2",
      "text": {
        "pt-BR": "A área de picos sobrepostos saía subestimada. Refaça a análise com a versão 1.0.2.",
        "en": "The area of overlapping peaks was underestimated. Redo the analysis with version 1.0.2.",
        "es": "El área de picos solapados salía subestimada. Rehaga el análisis con la versión 1.0.2."
      }
    }
  ],
  "revoked": {
    "versions": [{ "module": "plotfast.ir", "version": "1.0.1", "reason": "advisory PF-ADV-0001" }],
    "keys": []
  }
}
```

Três observações sobre o índice:

- **Avisos.** `advisories` é a lista de avisos de correção da seção 19: módulo, versões afetadas, gravidade (S1 a S4, só S1 e S2 geram aviso), versão corrigida e texto nos três idiomas, copiado do bloco “Resultado alterado” das notas (seção 20). O exemplo é fictício e não descreve erro real.
- **Revogação.** `revoked` marca versões e chaves de módulos que o app deve recusar. A lista de chaves revogadas também viaja com as versões do app, assinada pela chave do atualizador, porque quem vazasse a chave de módulos poderia assinar um índice sem a própria revogação (seção 21).
- **Idiomas.** O índice carrega os textos nos três idiomas, e o app mostra o do idioma da interface; um idioma sem texto cai no português (dedução minha).

#### `latest.json` do atualizador do app

O arquivo que o atualizador do Tauri lê, no formato descrito na seção 21: `version` e, por plataforma, `url` e `signature`; `notes` e `pub_date` são opcionais. Há um arquivo por canal e por idioma, em endereços como `updates/stable/pt-BR/latest.json` no Pages, gerados por `tools/make-latest-json` (seção 21). O app valida o arquivo inteiro antes de comparar versões, e uma plataforma incompleta invalida todas.

```json
{
  "version": "1.0.0",
  "notes": "Primeira versão pública. Módulos incluídos: Plot genérico, IV, TG-DTA e DRX.",
  "pub_date": "2027-01-15T12:00:00Z",
  "platforms": {
    "windows-x86_64": {
      "signature": "<conteúdo do arquivo .sig>",
      "url": "https://github.com/<org>/<repo>/releases/download/app-v1.0.0/PlotFast_1.0.0_x64-setup.exe"
    },
    "darwin-aarch64": {
      "signature": "<conteúdo do arquivo .sig>",
      "url": "https://github.com/<org>/<repo>/releases/download/app-v1.0.0/PlotFast_aarch64.app.tar.gz"
    },
    "linux-x86_64": {
      "signature": "<conteúdo do arquivo .sig>",
      "url": "https://github.com/<org>/<repo>/releases/download/app-v1.0.0/PlotFast_1.0.0_amd64.AppImage"
    }
  }
}
```

Os nomes dos arquivos de atualização que o Tauri gera em cada sistema, e as chaves de plataforma que ele aceita para NSIS, AppImage e `.app`, são a conferir no spike 5: o exemplo mostra a forma, não os nomes finais.

#### `policy.json` da instituição

O arquivo de política que a TI coloca num local que usuários comuns não alteram (seção 21; o caminho de cada sistema se decide na Fase 2, com o MSI). **A política só restringe**: `drive.enabled` em `false` desliga o Drive mesmo que o usuário o conecte, mas `true` não liga o que o usuário desligou (dedução minha). Os campos que ela define aparecem bloqueados na tela de Configurações, com “Definido pela sua instituição”.

```json
{
  "schemaVersion": 1,
  "updates": { "mode": "manual", "pinVersion": "1.0.0" },
  "network": { "offline": false, "proxy": "http://proxy.exemplo.edu.br:3128" },
  "drive": { "enabled": false },
  "modules": {
    "source": "folder",
    "allow": ["plotfast.ir", "plotfast.tga", "plotfast.xrd"]
  }
}
```

| Campo | Valores | Efeito |
| --- | --- | --- |
| `updates.mode` | `off`, `manual`, `stable` ou `beta` | `off` não verifica nunca; `manual` só verifica em Ajuda > Verificar atualizações; `stable` e `beta` fixam o canal (dedução minha sobre o sentido de cada valor) |
| `updates.pinVersion` | Versão exata | O app só aceita essa versão e avisa se a instalada for outra (dedução minha) |
| `network.offline` | `true` ou `false` | Liga o modo offline: sem verificação, sem registro de módulos e sem Drive (seção 21) |
| `network.proxy` | Endereço do proxy | Usado pelo atualizador e pelo registro; como o webview lê o proxy do sistema fica a conferir no spike 5 |
| `drive.enabled` | `true` ou `false` | Mostra ou esconde a conexão com o Google Drive (seção 18) |
| `modules.source` | `registry` ou `folder` | `folder` só instala módulos de uma pasta, como no pacote offline (seção 21) |
| `modules.allow` | Lista de ids | Só esses módulos podem ser instalados ou ativados (dedução minha) |

### C. Arquivos do repositório

Os arquivos abaixo são o rascunho do que o pacote de arranque do marco Q0 leva para o repositório (seção 20, passo 5): eu os escrevo e entrego, o usuário os envia por PR, e nada é publicado por mim. Os fatos sobre o GitHub, o formato de citação e o Claude Code vêm de páginas que li de novo em 18/11/2026: sintaxe dos formulários de issue e esquema dos formulários, configuração dos modelos de issue, donos do código, opções do Dependabot, guia do esquema 1.2.0 do Citation File Format e página de memória do Claude Code (endereços no apêndice I). Onde a página não diz, o texto diz “a conferir”. **Validei só a sintaxe dos exemplos, com um analisador de YAML e conferências simples escritas a partir dessas páginas; os esquemas oficiais não puderam ser baixados deste ambiente, e nenhum arquivo foi testado num repositório do GitHub.**

**Recomendo copiar estes arquivos para o pacote de arranque e trocar só o que está entre `<` e `>`; o repositório de ensaio do spike 5 confere se o GitHub os aceita antes de o repositório abrir.**

| Arquivo | Para quê | Onde o plano o descreve |
| --- | --- | --- |
| `.github/CODEOWNERS` | Pede a revisão dos donos nos caminhos protegidos | Seção 20, “Segurança do repositório e dos fluxos” |
| `.github/ISSUE_TEMPLATE/config.yml` | Fecha a issue em branco e aponta o relato privado e a documentação | Seção 20, “Issues, modelos e rótulos” |
| `.github/ISSUE_TEMPLATE/1-scientific-error.yml` | Formulário do erro científico; os outros quatro seguem a mesma forma | Seção 20, “Issues, modelos e rótulos” |
| `.github/pull_request_template.md` | Os dez itens de “Pronto para fundir” e três perguntas | Seção 19, “Critérios de aceite e de lançamento”, e seção 20, “Issues, modelos e rótulos” |
| `.github/dependabot.yml` | Atualizações semanais de Rust, JavaScript e Actions | Seção 20, “Segurança do repositório e dos fluxos” |
| `CITATION.cff` | Como citar o app | Seção 20, “Citação e DOI” |
| `CLAUDE.md` e `.claude/rules/` | O que o Claude Code lê no começo de cada sessão e por pasta | Seção 20, “CLAUDE.md” |

#### `.github/CODEOWNERS`

A página lida diz que o arquivo pode ficar em `.github/`, na raiz ou em `docs/`, e que o GitHub usa o primeiro que achar nessa ordem; ele vale por ramo e, para os pedidos de revisão, tem de estar no ramo-base da PR. Cada linha traz um padrão e os donos. O padrão segue as regras do `.gitignore`, com três exceções (não valem o escape de `#` no começo, a negação com `!` e os intervalos com `[ ]`), e **vale o último padrão que casar**. Todos os donos de um padrão ficam na mesma linha, porque, em linhas separadas, só o último vale. Os donos precisam de permissão de escrita, e um time só conta se estiver visível e tiver escrita. A página sugere dar dono ao próprio `CODEOWNERS` ou à pasta `.github/`, o que a primeira linha abaixo faz. Os caminhos são os da seção 20, e `<org>/maintainers` é um time de uma pessoa enquanto houver um só mantenedor (dedução minha).

```text
# Donos do código do PlotFast (seção 20 do plano).
# Vale o último padrão que casar. Todos os donos de um padrão ficam na mesma linha.
# Com um só mantenedor, o dono é uma pessoa ou um time de uma pessoa.
# Cada dono precisa de permissão de escrita no repositório.

/.github/    @<org>/maintainers
/golden/     @<org>/maintainers
/deny.toml   @<org>/maintainers
/tools/      @<org>/maintainers
/native/     @<org>/maintainers
/CLAUDE.md   @<org>/maintainers
/.claude/    @<org>/maintainers

# Com revisores de domínio (decisão 10 da seção 22), um padrão mais específico, escrito
# depois dos de cima, acrescenta quem revisa. Como vale o último, repita os donos gerais:
# /golden/nmr/   @<org>/maintainers @<org>/nmr-reviewers
```

#### `.github/ISSUE_TEMPLATE/config.yml`

O arquivo só vale depois de fundido no ramo padrão. Com `blank_issues_enabled: false`, a página lida diz que quem tem permissão de escrita, de manutenção ou de administração ainda vê a issue em branco, marcada “Maintainers only”, e que os demais veem só os formulários e os links de `contact_links` (`name`, `url` e `about`). O primeiro link leva ao relato privado de vulnerabilidade: o endereço `/security/advisories/new` é de memória, e o recurso precisa estar ligado nas configurações do repositório, dois pontos a conferir no repositório de ensaio (seção 20). O segundo leva à documentação, que é por onde o plano começa para dúvidas de uso.

```yaml
blank_issues_enabled: false
contact_links:
  - name: Relatar uma vulnerabilidade (canal privado)
    url: https://github.com/<org>/plotfast/security/advisories/new
    about: Falha de segurança não vai em issue pública. Use este canal.
  - name: Documentação do PlotFast
    url: https://<org>.github.io/plotfast/
    about: Dúvida de uso? Veja primeiro o guia do módulo.
```

#### `.github/ISSUE_TEMPLATE/1-scientific-error.yml`

Este é o formulário do erro científico, o mais importante dos cinco (seção 20). Na página lida, `name`, `description` e `body` são obrigatórios, e `labels`, `title` e `assignees`, entre outros, são opcionais; o `name` tem de ser único entre todos os modelos e, para o formulário aparecer, ter mais de três caracteres; um rótulo que ainda não existe no repositório não é criado sozinho (por isso a seção 20 cria os rótulos antes, com um script). Cada elemento do `body` tem `type`, `attributes` e, quando cabe, `id` (letras, números, hífen e sublinhado, e nunca em `markdown`) e `validations`. **A página diz que `required` só vale em repositório público e que o recurso está em pré-visualização pública**, e por isso a seção 20 guarda o plano B dos modelos em Markdown. O formulário abre com um elemento `markdown` que proíbe dados de terceiros, e nenhum formulário do plano usa `upload` para dados. O texto visível segue a decisão 4 (português); as chaves, os `id` e os rótulos ficam em inglês porque scripts os leem. A opção `render: text` formata a resposta como bloco de código; que `text` esteja entre as linguagens aceitas é a conferir no repositório de ensaio.

```yaml
name: Erro científico
description: Número, unidade ou convenção errados, ou um aviso que deveria existir e não existe
title: "[Erro científico] "
labels:
  - "type:scientific-error"
  - "status:triage"
body:
  - type: markdown
    attributes:
      value: |
        **Não envie dados de terceiros nem de pessoas.** Use uma entrada mínima e anonimizada,
        ou valores sintéticos. Se for preciso um arquivo de verdade, o pedido sai depois, por um
        canal privado combinado na triagem, e só com a autorização de quem é dono do dado.
  - type: dropdown
    id: module
    attributes:
      label: Módulo
      options:
        - plot
        - ir
        - tga
        - xrd
        - magnetism
        - nmr
        - epr
        - lum
        - drive
        - native
    validations:
      required: true
  - type: textarea
    id: versions
    attributes:
      label: Informações da versão
      description: Cole o texto do comando Copiar informações da versão, do menu Ajuda (app, módulo e motor nativo).
      render: text
    validations:
      required: true
  - type: textarea
    id: minimal-input
    attributes:
      label: Entrada mínima (anonimizada)
      description: Os menores dados que mostram o problema, ou os passos para gerá-los com valores sintéticos.
    validations:
      required: true
  - type: textarea
    id: expected
    attributes:
      label: Resultado esperado e a fonte dele
      description: Outro programa, livro ou conta à mão. Diga qual e, se for livro, a página.
    validations:
      required: true
  - type: textarea
    id: actual
    attributes:
      label: Resultado obtido
    validations:
      required: true
  - type: checkboxes
    id: confirmations
    attributes:
      label: Confirmação
      options:
        - label: Nesta issue não há dado de terceiros, de pessoas, nem caminho ou nome do meu computador.
          required: true
```

Os outros quatro formulários são `2-format-reader.yml`, `3-bug.yml`, `4-enhancement.yml` e `5-module-proposal.yml`, com os campos e os rótulos da tabela da seção 20. O prefixo numérico fixa a ordem, porque a página diz que os modelos saem em ordem alfanumérica. Os nomes que aparecem na tela (“Leitor de formato”, “Defeito”, “Ideia de recurso” e “Proposta de módulo”) são dedução minha.

#### `.github/pull_request_template.md`

A seção 20 pede um modelo em Markdown, porque a página lida diz que os formulários de issue não valem para PR, e ele só vale no ramo padrão. O modelo traz os dez itens de “Pronto para fundir” (seção 19), na mesma ordem e com os mesmos títulos, e as três perguntas da seção 20: se o resultado numérico muda, quais `Claim` e `Spike` a mudança toca e se houve revisão de quem conhece o domínio ou se a PR sai “sem segunda pessoa” (regra do mantenedor único). Duas frases diferem do texto da seção 19, porque o modelo vive no repositório e não pode apontar para subseções do plano: em “Acessibilidade” sai “da subseção própria” e em “Registro” sai “(seção 20)”. Os campos de preencher usam colchetes, e não `<` e `>`, porque o GitHub pode esconder na PR renderizada o que estiver entre os dois (dedução minha).

```markdown
<!--
O título da PR vira a mensagem do commit (fusão por squash):
tipo(escopo): resumo em inglês, no imperativo, até 72 caracteres.
Exemplo: fix(ir): keep the baseline when the file has a single point
-->

## O que muda e por quê

<!-- Duas ou três frases. O que a pessoa que usa o app vai notar? -->

## Pronto para fundir

- [ ] **Teste junto da mudança.** Antes dela, se for erro científico.
- [ ] **Tolerância com base.** Todo número comparado com um oráculo traz a tolerância e a base (derivada, medida ou hipótese).
- [ ] **Afirmação com chave.** Texto que afirma algo tem chave `claim.*` e entrada no registro.
- [ ] **Três idiomas.** Textos novos em português, inglês e espanhol.
- [ ] **Acessibilidade.** Teclado, foco e contraste dos componentes novos passam nos testes.
- [ ] **Mensagem de erro em três partes.** O que aconteceu, por quê e o que fazer.
- [ ] **Desfazer.** Todo comando que altera dados ou figura tem inverso testado.
- [ ] **Dados.** Nenhum dado de terceiros no repositório aberto; metadados pessoais removidos dos dados de teste.
- [ ] **Registro.** Mensagem de commit no padrão e, se um número muda, a linha do registro de validação.
- [ ] **Revisão.** Outra pessoa revisa, e alguém do domínio quando a mudança toca a ciência.

## O resultado numérico muda?

- [ ] Não.
- [ ] Sim. Então:
  - [ ] caso dourado novo ou alterado;
  - [ ] `Numerical-Impact: changed` no commit;
  - [ ] linha no registro de validação;
  - [ ] ADR, se a tolerância mudou.

## Evidência

- `Claim`: [ids em `claims/`, ou "nenhum"]
- `Spike`: [ids, como F1-1, ou "nenhum"]

## Quem revisou

- [ ] Revisão de quem conhece o domínio: [nome e módulo].
- [ ] Sai "sem segunda pessoa" (mantenedor único): a lista acima foi conferida e o registro marca isso.
```

#### `.github/dependabot.yml`

Na página lida, o arquivo começa por `version: 2`, e cada entrada de `updates` traz `package-ecosystem`, `directory` (ou `directories`) e `schedule.interval`, que aceita `daily`, `weekly`, `monthly`, `quarterly`, `semiannually`, `yearly` ou `cron`. O pnpm entra pelo ecossistema `npm` (a tabela da página lista o pnpm como linha própria, com o valor `npm`), o Rust por `cargo` e as Actions por `github-actions`. O `commit-message.prefix` aceita até 50 caracteres, e o Dependabot acrescenta os dois pontos depois de letra, número ou fecha-parênteses, o que dá títulos como `chore(deps): bump …`, no padrão da seção 20. O `cooldown` só vale para atualizações de versão, e não para as de segurança. A página diz também que, sem `cooldown`, o Dependabot já aplica 3 dias de espera às atualizações de versão (trecho que li; a conferir no repositório de ensaio, porque é uma regra que pode mudar). O arquivo declara os 3 dias mesmo assim, para o prazo ficar escrito e poder ser mudado; que a espera dê tempo de uma publicação maliciosa ser notada é dedução minha.

```yaml
version: 2
updates:
  - package-ecosystem: "cargo"
    directory: "/"
    schedule:
      interval: "weekly"
    cooldown:
      default-days: 3
    commit-message:
      prefix: "chore(deps)"
  - package-ecosystem: "npm" # o pnpm entra por este ecossistema
    directory: "/"
    schedule:
      interval: "weekly"
    cooldown:
      default-days: 3
    commit-message:
      prefix: "chore(deps)"
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
    cooldown:
      default-days: 3
    commit-message:
      prefix: "chore(deps)"
```

Três pontos ficam a conferir neste arquivo:

- **Workspaces.** A página que li não diz como o Dependabot trata o workspace do pnpm nem o do Cargo. Com `directory: "/"` ele olha a raiz; se os pacotes de `apps/`, `packages/` e `modules/` não forem atualizados, a alternativa é `directories` com padrões (`/apps/*`, `/packages/*`, `/modules/*`), que a página diz aceitar (a conferir no spike 5).
- **Actions fixadas por SHA.** A seção 20 fixa cada Action pelo SHA completo e conta com o Dependabot para atualizá-las; o trecho da página que li não trata disso (a conferir no spike 5).
- **C++.** Ceres e Eigen ficam fora do Dependabot, porque o trecho que li não traz ecossistema para CMake. A versão é fixa (seção 4) e só muda por PR com ADR (dedução minha).

#### `CITATION.cff`

O guia do esquema 1.2.0 (lido em 18/11/2026) diz que `authors`, `cff-version`, `message` e `title` são obrigatórios; que `date-released` é `AAAA-MM-DD`; que `orcid` é o endereço completo `https://orcid.org/` seguido de quatro grupos de quatro dígitos, e o último caractere pode ser `X`; que `license` é um identificador SPDX; que `type` é `software` quando omitido; e que, em `identifiers`, um DOI entra só com o número, sem o endereço do resolvedor. Como `authors` é obrigatório, o arquivo do pacote de arranque leva um autor de modelo, e **o plano não inventa autor, afiliação nem ORCID: o usuário os preenche antes da abertura do repositório**, junto com a licença da decisão 2. O `message` é o texto padrão do esquema, e o `abstract` fica em inglês, que é o idioma da citação (dedução minha).

```yaml
cff-version: 1.2.0
message: If you use this software, please cite it using the metadata from this file.
type: software
title: PlotFast Desktop
abstract: >-
  Desktop application for plotting and analysing research data
  (IR, TGA-DTA, XRD, magnetism, NMR, EPR and luminescence),
  with reproducible analysis steps and instrument-file readers.
authors:
  - family-names: "<sobrenome>"
    given-names: "<nome>"
    affiliation: "<instituição>"
    orcid: "https://orcid.org/<0000-0000-0000-0000>"
version: "<versão do app, igual à do manifesto>"
date-released: "<AAAA-MM-DD, data da release>"
license: "<identificador SPDX da licença escolhida>"
repository-code: "https://github.com/<org>/plotfast"
url: "https://<org>.github.io/plotfast/"
keywords:
  - research software
  - data analysis
  - plotting
```

`version` e `date-released` mudam a cada release do app, e a CI os confere contra os do app (seção 20); como o release-please os atualiza é a conferir no spike 5. Se o grupo preferir que citem um artigo do método, o campo `preferred-citation` o aponta (seção 20). Se o Zenodo entrar, o DOI vai em `identifiers`, e um arquivo `.zenodo.json` faria o Zenodo ignorar este arquivo (seção 20).

#### `CLAUDE.md` e `.claude/rules/` (adaptados em 14/12/2026 para `AGENTS.md` e `.kiro/steering/`)

> **Nota:** No workspace atual, este rascunho já foi materializado e adaptado para o fluxo **Kiro.dev + OpenAI Codex** em `AGENTS.md` (raiz) e `.kiro/steering/`. Mantém-se abaixo o rascunho histórico do apêndice.

A página de memória do Claude Code (lida de novo em 18/11/2026) diz que o `CLAUDE.md` do projeto fica na raiz ou em `.claude/`, que o ideal é ter menos de 200 linhas e que ele chega ao modelo como mensagem do usuário depois do prompt do sistema, sem garantia de cumprimento; para o que tem de acontecer sempre, ela manda usar hooks. Por isso o exemplo abaixo diz o que o projeto é e o que vale em qualquer tarefa, e a CI continua sendo quem garante (seção 20). Ele tem 72 linhas (contei) e segue os sete pontos de conteúdo da seção 20: o que é o app, como montar e testar, as invariantes, os commits e as PRs, a redação, o que não se faz sem pedido e o diário. **Os comandos de montar e testar são previstos, com os nomes dos scripts a sair do marco Q0; a regra “vale o ADR” e os nomes dos pacotes e dos scripts são dedução minha.**

```markdown
# PlotFast Desktop

Aplicativo de computador para plotar e analisar dados de pesquisa, em módulos instaláveis: Plot genérico, IV, TG-DTA, DRX, Magnetismo (DC e AC), RMN, EPR e Luminescência. O `PlotFast.html` é a versão leve e está congelada.
Pilha: Tauri 2 (núcleo em Rust), interface em TypeScript, React e Vite, ajustes em TypeScript e WASM, e um motor nativo em C++ (Ceres e Eigen) como sidecar. A escolha final entre Tauri e Electron só vale depois dos spikes da Fase 0.
O plano está em `docs/plan/` e as decisões, em `docs/adr/`. Quando um ADR contradiz o plano, vale o ADR. O usuário é pesquisador e fala português do Brasil: converse em português e escreva em inglês só o código, os identificadores, o resumo do commit e o changelog técnico.

## Pastas

`apps/desktop/` (Tauri), `packages/` (`core`, `ui`, `figures`, `fit`, `sdk`), `modules/` (um pacote por módulo, com `manifest.json`), `native/` (C++), `golden/` (casos dourados), `claims/` (afirmações), `oracle/` (scripts que geram as saídas dos oráculos, nunca empacotados), `docs/`, `tools/` e `third_party/`.

## Como montar e testar

Comandos previstos: os nomes dos scripts saem do marco Q0 (ADR de ferramentas). Se um comando daqui falhar, vale o que o repositório disser, e este arquivo se corrige na mesma PR.

- Dependências: `pnpm install --frozen-lockfile` e `cargo fetch --locked`. Os lockfiles ficam no Git, e a instalação não os altera.
- Job `static`: `pnpm run lint`, `pnpm run typecheck`, `cargo fmt --check` e `cargo clippy --workspace --locked`.
- Jobs `core`, `ui` e `figures`: `pnpm test`.
- Rust: `cargo test --workspace --locked`.
- Job `native`: `cmake -S native -B native/build`, `cmake --build native/build` e `ctest --test-dir native/build`.
- Licenças: `cargo deny check` e o script de licenças do JS, em `tools/`.
- App em desenvolvimento: `pnpm --filter @plotfast/desktop tauri dev`.
- Tudo como na PR: `tools/ci-local`, a escrever no Q0.

## Invariantes do produto

Valem em qualquer tarefa. A CI verifica o que dá para verificar; o resto depende de você.

- Massa e massa molar são digitadas pelo usuário. Nunca as deduza do nome do arquivo nem do cabeçalho.
- Nenhum filtro de qualidade age sozinho: só há aviso, e quem decide é o usuário.
- Erro ausente é “desconhecido”, nunca zero.
- ccfit2, PHI, MAGPACK e EasySpin são referências de estudo e oráculos de teste. Nenhum código deles é copiado.
- Nenhum dado de terceiros nem de pessoas no repositório aberto: arquivos de instrumento, planilhas, nomes, caminhos de computador. Dados de teste ficam em `plotfast-test-data`, que é privado.
- Dependência nova só entra depois da checagem de licença (`cargo deny`, script de licenças do JS e `THIRD_PARTY.md`).
- Todo comando que altera dados ou figura tem inverso (desfazer e refazer).
- Todo texto que afirma algo ao usuário tem chave `claim.*` e entrada em `claims/<módulo>.json`. Sem evidência, a afirmação sai como “não verificado”.
- Segredos, chaves de assinatura e tokens nunca entram no repositório nem nos logs.

## Commits e PRs

- Padrão Conventional Commits: `tipo(escopo): resumo em inglês, no imperativo, até 72 caracteres`.
- Tipos: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, `revert`.
- Escopos: um módulo (`plot`, `ir`, `tga`, `xrd`, `magnetism`, `nmr`, `epr`, `lum`, `drive`), um pacote (`core`, `ui`, `figures`, `fit`, `sdk`) ou `native`, `desktop`, `registry`, `ci`, `deps`, `docs`, `plan`, `golden`.
- Corpo em português ou inglês. Rodapés quando valem: `Numerical-Impact: none` ou `changed`, `Severity: S1` a `S4` (só em correção), `Claim:`, `Spike:`, `Refs: #123` e `BREAKING CHANGE:`.
- Se a mesma entrada passa a dar outro número, o commit traz `Numerical-Impact: changed`, a gravidade e a linha do registro de validação.
- Commit feito com ajuda do Claude traz o rodapé `Co-Authored-By`.
- Sem dado de terceiros, nome de pessoa de fora nem caminho pessoal na mensagem.
- Uma PR por mudança lógica e pequena (hipótese: até 400 linhas alteradas, sem contar arquivos gerados e casos dourados). Mudança que toca a ciência não vem misturada com refatoração.
- Ramos curtos a partir de `main`: `feat/nmr-fft`, `fix/ir-baseline`, `spike/f1-1`, `docs/s20`, `adr/0007-rasterizador`. Fusão por squash, com o título da PR como mensagem.
- A lista de dez itens de “Pronto para fundir” está em `.github/pull_request_template.md`. Marque só o que você verificou.
- Erro científico: primeiro o teste que falha (caso dourado novo; se `reviewedBy` ficar vazio, a PR explica por quê), depois a correção.

## Como escrever documentos e mensagens

- “a conferir” marca o que não foi verificado, “dedução minha” marca dedução e “estimativa minha, sem medição” marca esforço sem medida.
- “calculei”, “simulei”, “medi” e “verifiquei” só valem para número ou teste de verdade. Ler uma página é “li” ou “lida em dd/mm/aaaa”.
- Não afirme certificação nem aprovação de terceiros sem evidência: “não verificado” é um estado válido.

## Só com pedido explícito do usuário

- Contatar fabricantes ou qualquer pessoa de fora. Os modelos de pedido estão no plano (apêndice A), e quem envia é o usuário.
- Editar o `PlotFast.html` ou o repositório `plotfast-html`.
- Publicar uma release, o que inclui criar ou mover tags.
- Mexer em segredos, em chaves de assinatura ou em regras do repositório.

## Ao fim da sessão

Escreva a entrada do dia em `docs/devlog/AAAA-MM-DD.md`, com os títulos Feito, Decidido, Em aberto e Próximo. Cada linha que mexe no código aponta para a PR, e nenhuma traz dado de terceiros. Se não houve decisão nem pendência, não crie a entrada. A entrada vai na última PR do dia, e o usuário lê o texto antes da fusão.

## Regras por pasta e este arquivo

As regras de `golden/` e `claims/`, de `native/` e de `modules/*/profiles/` ficam em `.claude/rules/`, com `paths` no cabeçalho, e só entram no contexto quando você lê arquivos dessas pastas.
Este arquivo tem menos de 200 linhas e só traz o que vale sempre. `CLAUDE.md` e `.claude/` têm dono em `.github/CODEOWNERS`, porque mudar a instrução muda o seu comportamento. Preferências pessoais vão em `CLAUDE.local.md`, que está no `.gitignore`.
```

As regras por pasta ficam em `.claude/rules/`. A página diz que são arquivos Markdown, um por assunto, descobertos de forma recursiva; que um arquivo sem `paths` carrega no começo, com a mesma prioridade do `.claude/CLAUDE.md`; e que um arquivo com `paths` no cabeçalho YAML, uma lista de padrões como `"src/**/*"`, só carrega quando o Claude lê arquivos que casam com um deles, e não a cada uso de ferramenta. Os dois exemplos abaixo seguem a seção 20: `golden.md` cobre `golden/` e `claims/`, e `profiles.md` cobre `modules/*/profiles/`. O terceiro, `native.md`, tem a mesma forma, com o padrão do C++ (versão da linguagem, opções de compilação e versões fixas de Ceres e Eigen), que sai do spike F0-3 e do ADR do motor nativo; por isso o plano não o escreve agora. A regra de não regravar valores esperados em lote, em `golden.md`, é dedução minha.

Arquivo `.claude/rules/golden.md`:

```markdown
---
paths:
  - "golden/**/*"
  - "claims/**/*"
---

# Casos dourados e afirmações

- O valor esperado e a tolerância de um caso só mudam em PR que traga a base: derivada, medida ou hipótese.
- Caso dourado novo nasce com `reviewedBy` vazio até a revisão de quem conhece o domínio. Se a PR sair sem essa revisão, ela diz por quê.
- Nenhum comando que “atualize tudo” sobrescreve valores esperados: a diferença é gerada por um script e lida por uma pessoa.
- Nenhum dado de terceiros: só arquivos sintéticos ou com autorização escrita registrada em `datasets.json`.
- Afirmação sem evidência fica “não verificada” no registro e no app.
```

Arquivo `.claude/rules/profiles.md`:

```markdown
---
paths:
  - "modules/*/profiles/**/*"
---

# Perfis de instrumento

- Nenhuma amostra de fabricante no repositório aberto: o perfil descreve o formato, e os arquivos de teste ficam em `plotfast-test-data`.
- Um leitor só passa a “verificado” depois de conferido com arquivo real; antes disso, a situação é “sem amostra” ou “experimental”.
- O nome do fabricante e do equipamento aparece só para dizer qual formato o leitor lê, sem logotipo e sem sugerir apoio ou parceria.
- Massa e massa molar nunca saem do nome do arquivo nem do cabeçalho: o perfil não as lê, e o usuário as digita.
```

O que ficou a conferir na parte C, no repositório de ensaio do spike 5 ou nas páginas, antes de os arquivos irem para o repositório de verdade:

- **GitHub.** O endereço do relato privado e a existência do recurso num repositório novo; se `render: text` é aceito; o comportamento do Dependabot com os workspaces e com as Actions fixadas por SHA; e se a espera padrão de 3 dias, lida de novo em 01/12/2026, continua valendo.
- **Citação.** Se existe versão do esquema do CFF mais nova que a 1.2.0 (a busca que fiz não mostrou, mas não abri a lista de releases do repositório do formato) e como o release-please atualiza o `CITATION.cff`.
- **Claude Code.** Os hooks que garantiriam as regras do `CLAUDE.md`, cuja documentação ainda não li (seção 20).
- **Tudo junto.** Nenhum dos arquivos foi aceito por um repositório real; o ensaio confere formulário, modelo de PR, donos do código, Dependabot e citação, e o resultado vai para o relatório do spike 5.

### D. Textos para a TI, para o Google e política de privacidade

Este apêndice traz três textos que o usuário envia ou publica: o pedido de liberação do instalador, para a TI da instituição (seção 21, “Instituições e laboratórios (TI)”); o pedido de liberação do login do Google, para a administração do Workspace (seção 18, “Projeto no Google Cloud e tela de consentimento”); e o texto-base da página de privacidade do site (seções 18 e 21). Eu os deixo prontos, e nada sai por mim: quem envia e quem publica é o usuário. Os campos a preencher vêm entre colchetes, em maiúsculas, e o apêndice J os lista. Os fatos sobre o console de administração do Google, sobre a política de dados do Google e sobre o registro de endereços IP no Pages vêm de três páginas que li em 19/11/2026 (endereços no apêndice I); o resto vem das seções 6, 18 e 21 e vale o que elas dizem, inclusive onde dizem “dedução minha” ou “a conferir”.

**Recomendo enviar o texto 1 antes do primeiro teste num computador gerenciado, guardar o texto 2 para o dia em que o `admin_policy_enforced` aparecer e publicar o texto 3 só depois de preencher os campos e de passar pela revisão de quem conheça a lei (decisão 16 da seção 21).** Os três descrevem o app planejado, e não o app pronto: antes de enviar ou publicar, o usuário confere cada frase contra a versão que vai sair, e o fim deste apêndice lista o que depende de medição ou de leitura.

| Texto | Vai para | Quando usar | Antes de usar |
| --- | --- | --- | --- |
| 1. Liberação do instalador | A TI da instituição | Antes de instalar num computador gerenciado, ou quando o SmartScreen ou o antivírus bloquear o instalador | Trocar a lista de endereços pela medida no spike 5 e copiar o SHA-256 do arquivo `SHA256SUMS.txt` da versão |
| 2. Liberação do login do Google | A administração do Google Workspace da instituição | Quando o login do Drive falhar com `admin_policy_enforced` numa conta institucional | Ter o ID de cliente do projeto do Google Cloud e o endereço da página de privacidade |
| 3. Política de privacidade | O site do projeto e a tela de consentimento do Google | Antes da primeira versão pública e antes de publicar a tela de consentimento do Drive | Preencher os campos, conferir cada frase contra o app e passar pela revisão jurídica |

#### Texto 1: liberação do instalador pela TI

O texto pede a liberação por SHA-256 ou por caminho, e não por editor, quando o certificado puder valer para mais de um projeto: com a SignPath Foundation o certificado sai em nome dela (termos lidos em 13/11/2026), e liberar por editor liberaria também os outros projetos que ela assina (dedução minha, seção 21). Até a primeira versão pública os instaladores de testes saem sem assinatura no Windows (seção 21), e por isso o texto traz as três situações, e o usuário apaga as que não valem. As opções silenciosas são as da página lida em 13/11/2026: `/quiet` no MSI, que entra na Fase 2, e `/S` no NSIS. **A lista de endereços do texto é provisória (seção 18 e tabela de contatos da seção 21): a final sai da medição do spike 5, e a frase sobre o proxy só fica depois que o spike confirmar que o app lê o proxy do sistema.**

> **Assunto:** Pedido de liberação do PlotFast Desktop (\[VERSÃO\]) em \[COMPUTADORES OU GRUPO\]
>
> Prezada equipe de TI,
>
> Sou \[NOME\], \[FUNÇÃO\] no \[LABORATÓRIO\]. Peço a liberação do PlotFast Desktop, versão \[VERSÃO\], em \[COMPUTADORES OU GRUPO\]. É um programa de plotagem e análise de dados de pesquisa que roda no próprio computador. Não tem servidor, conta nem telemetria: o projeto não recebe dado de uso, de erro nem dos arquivos dos usuários. Há mais informações para a TI em \[ENDEREÇO DA PÁGINA PARA A TI\].
>
> Instalador. Arquivo: \[NOME DO ARQUIVO\]. SHA-256: \[SHA-256 DO ARQUIVO DE SOMAS DA VERSÃO\]. Peço a liberação por esse SHA-256 ou pelo caminho \[CAMINHO DO INSTALADOR\], e não por editor. \[APAGUE O QUE NÃO VALER:\] Esta versão é de testes e não tem assinatura de código. / Esta versão tem assinatura de código em nome de \[TITULAR DO CERTIFICADO\], que pode assinar outros projetos, e por isso a liberação por editor liberaria também esses. / Esta versão tem assinatura de código em nome de \[ORGANIZAÇÃO DO PROJETO\], só do PlotFast, e a liberação por editor serve.
>
> Instalação. O instalador por usuário não pede administrador e aceita /S para instalar sem janelas. O instalador por máquina (MSI) aceita /quiet \[APAGUE SE A VERSÃO AINDA NÃO TIVER MSI\]. Sem internet, o instalador do laboratório já traz o componente WebView2 (cerca de 127 MB a mais); o instalador comum o baixa. Para macOS e Linux, peço que me avisem se precisarem de outro formato.
>
> Rede. Por padrão o app só contata \[ORGANIZAÇÃO\].github.io (verificação de atualização e lista de módulos) e os arquivos das versões no GitHub (só quando o usuário aceita baixar). Se o usuário conectar o Google Drive, fala também com accounts.google.com, oauth2.googleapis.com e www.googleapis.com. \[LISTA FINAL DE ENDEREÇOS, DA MEDIÇÃO DO PROJETO, SE JÁ EXISTIR.\] \[APAGUE SE O SPIKE NÃO CONFIRMOU:\] O app usa o proxy do sistema e aceita um proxy próprio em Configurações > Rede.
>
> Política da instituição. Um arquivo policy.json, num local que usuários comuns não alteram \[CAMINHO NO SISTEMA\], é lido ao abrir o app e prevalece sobre as configurações do usuário. Ele define o modo de atualização (off, manual, stable ou beta), a versão fixada, o modo offline, o proxy, se o Drive fica ligado, a origem dos módulos (registro ou pasta) e a lista de módulos permitidos. O arquivo só restringe.
>
> O que o app grava. Os projetos, onde o usuário os salvar; os módulos e as configurações, na pasta de dados do usuário \[CAMINHO DA PASTA DE DADOS\]; e um log do app. O desinstalador não apaga os projetos e pergunta antes de apagar módulos e configurações. A versão portátil (ZIP) guarda tudo numa pasta ao lado do executável e não usa o registro do Windows.
>
> Verificação. Cada versão publica um arquivo de somas SHA-256 \[E, SE EXISTIREM, OS ATESTADOS DE PROCEDÊNCIA E A LISTA DE DEPENDÊNCIAS (SBOM)\].
>
> Contato de segurança do projeto: \[E-MAIL OU ENDEREÇO DO RELATO PRIVADO\]. Peço que me respondam com a decisão e com as condições, se houver.
>
> Agradeço.
>
> &#91;NOME\]; \[FUNÇÃO\]; \[LABORATÓRIO\]; \[E-MAIL INSTITUCIONAL\]

#### Texto 2: liberação do login do Google pela administração

A página de ajuda da administração do Google (lida em 19/11/2026; ela mesma diz “Last updated 2026-11-10 UTC”) dá o caminho, no console em inglês: Menu > Security > Access and data control > API controls > Manage Third-Party App Access. Ali, “Add app” em “Configured apps”, depois “OAuth App Name or Client ID”, a busca pelo ID e a escolha entre “Trusted” e “Blocked”. Segundo a página, “Trusted” dá acesso a todos os serviços do Workspace, inclusive os restritos; “Limited”, só aos serviços sem restrição; e “Blocked”, a nenhum. Para o caso de o Drive estar marcado como serviço restrito, a página traz a caixa “For apps that are not trusted, allow users to give access to OAuth scopes that aren’t classified as high-risk”, que deixa um app não confiável obter escopos de risco não alto, como o acesso a arquivos do Drive escolhidos pelo usuário. Que o `drive.file`, não sensível segundo o Google (seção 18), caia nessa caixa é dedução minha, a conferir no FD-3 com a conta de Workspace de teste. A página não cita o erro `admin_policy_enforced` (ele vem da página de OAuth do Google, seção 18) nem os rótulos em português do console; por isso o texto dá os rótulos em inglês, como li, e deixa a escolha com a administração.

> **Assunto:** Pedido de liberação do aplicativo PlotFast no Google Drive para contas da \[INSTITUIÇÃO\]
>
> Prezada administração do Google Workspace,
>
> Sou \[NOME\], \[FUNÇÃO\] no \[LABORATÓRIO\]. Uso o PlotFast Desktop, um programa de análise de dados de pesquisa que roda no computador. Ao conectar o Google Drive com a minha conta \[E-MAIL INSTITUCIONAL\], o login falha com o erro admin\_policy\_enforced, que indica restrição da administração a aplicativos de terceiros. Peço que avaliem a liberação do aplicativo abaixo para \[A MINHA CONTA / O GRUPO / A UNIDADE ORGANIZACIONAL\].
>
> Aplicativo. Nome: PlotFast. Tipo do cliente OAuth: aplicativo para computador. ID do cliente: \[ID DO CLIENTE OAUTH\]. Projeto no Google Cloud: \[NOME OU NÚMERO DO PROJETO\]. Responsável: \[TITULAR E E-MAIL DE SUPORTE DA TELA DE CONSENTIMENTO\]. Situação da tela de consentimento: \[A SITUAÇÃO NO CONSOLE DO GOOGLE CLOUD, POR EXEMPLO EM PRODUÇÃO, VERIFICADO OU NÃO\].
>
> Acesso pedido. Somente o escopo https://www.googleapis.com/auth/drive.file, que o Google classifica como não sensível. Com ele o app só enxerga os arquivos que ele mesmo cria e os que o usuário escolhe no seletor do Google. Não lê o resto do Drive, não altera permissões de compartilhamento e não exclui arquivos de forma definitiva.
>
> O que o app faz. Guarda cópias de projetos, figuras e dados-fonte numa pasta PlotFast que ele cria no Drive do usuário e baixa os arquivos que o usuário escolhe. No primeiro envio de cada projeto para cada destino, mostra a lista de arquivos, a conta e a pasta antes de enviar. Não há servidor do PlotFast: o app fala direto com o Google (accounts.google.com, oauth2.googleapis.com e www.googleapis.com), e o token de atualização fica no chaveiro do sistema do usuário, quando ele existe. Desconectar revoga o acesso.
>
> Privacidade e documentação: \[ENDEREÇO DA PÁGINA DE PRIVACIDADE\] e \[ENDEREÇO DA PÁGINA PARA A TI\].
>
> Como configurar. Pelos rótulos em inglês da página de ajuda do Google lida em 19/11/2026, que no console em português podem ser outros: Menu > Security > Access and data control > API controls > Manage Third-Party App Access > Add app > OAuth App Name or Client ID; pesquisar o ID do cliente, selecionar o aplicativo e escolher o nível de acesso. A página descreve “Trusted” (todos os serviços do Workspace, inclusive os restritos), “Limited” (só os serviços sem restrição) e “Blocked” (nenhum). Se o Drive estiver como serviço restrito, descreve também a caixa que permite que aplicativos não confiáveis obtenham escopos não classificados como de alto risco, como arquivos do Drive escolhidos pelo usuário. A escolha entre essas opções é da administração.
>
> Se a instituição preferir manter o aplicativo sob um projeto próprio do Google Cloud, o PlotFast aceita um ID de cliente próprio (e o segredo do cliente, se o Google o exigir) em Configurações > Nuvem, e eu posso receber esses dados \[PELO CANAL QUE A INSTITUIÇÃO INDICAR\]. Se a resposta for negativa, continuo com uma pasta sincronizada, que não depende de API.
>
> Agradeço, e fico à disposição para ajudar nos testes.
>
> &#91;NOME\]; \[FUNÇÃO\]; \[LABORATÓRIO\]; \[E-MAIL INSTITUCIONAL\]

Se a administração disser não, o caminho A da seção 18 (uma pasta sincronizada pelo cliente do Drive que a instituição já usa) continua valendo, sem API nem verificação. Quem decide se dados de pesquisa podem ir para a nuvem é a instituição, e não o app (seção 18).

#### Texto 3: política de privacidade (texto-base)

O texto abaixo é a página “Privacidade” do site (seção 21), em linguagem simples e em Markdown, com o cabeçalho `title` e `description` do Starlight (a conferir no spike do site). Ele segue a tabela de contatos de rede da seção 21 e as regras do módulo `plotfast.drive` da seção 18, e acrescenta três coisas que li em 19/11/2026. A política de dados de usuário dos serviços de API do Google (a página diz “Last updated February 15, 2024”) pede uma política de privacidade publicada que descreva como o app acessa, usa, guarda ou compartilha dados de usuário do Google, e o uso dos dados tem de ficar dentro do que ela diz; por isso a parte do Drive diz o que o app faz e o que não faz. Os requisitos de “Limited Use” dessa política, segundo o resumo que li, valem para os escopos sensíveis e restritos, e o `drive.file` não é nenhum dos dois (seção 18); por isso o texto não traz a frase de “Limited Use”, e o FD-3 confere isso junto com a tela de consentimento. E a página do GitHub sobre o Pages diz que o endereço IP do visitante é registrado e guardado por segurança, esteja ou não a pessoa conectada ao GitHub, e o texto diz isso ao visitante. **O texto não é parecer jurídico, não cita artigos de lei nem afirma obrigações, e a revisão de quem conheça a LGPD é decisão do usuário (decisão 16 da seção 21 e pergunta 7 da seção 23).**

```markdown
---
title: Privacidade
description: O que o PlotFast faz e o que não faz com os seus dados.
---

Versão de [AAAA-MM-DD]. [APAGUE ESTA LINHA DEPOIS DA REVISÃO: texto-base do plano, ainda sem revisão de quem conheça a lei.]

## Em resumo

- O PlotFast roda no seu computador. Os seus projetos, arquivos brutos, resultados e configurações ficam nele.
- O PlotFast não tem servidor, conta nem telemetria. O projeto não recebe dado de uso, de erro nem dos seus arquivos.
- A rede só é usada nos casos da tabela abaixo, e você pode desligá-los.
- Nada dos seus dados sai do computador sem uma ação sua. As exceções são a verificação de atualização e a consulta à lista de módulos, que fazem um pedido ao site do projeto e que o “Modo offline” desliga.

## Quem responde por este texto

[NOME DO TITULAR DO PROJETO]. Contato: [E-MAIL DE PRIVACIDADE].

## O que fica no seu computador

- **Projetos.** Onde você os salvar.
- **Módulos e configurações.** Na pasta de dados do seu usuário no sistema.
- **Registro do app (log).** Versões e eventos do app, sem credenciais. O caminho da sua pasta pessoal é trocado por `~`. [CONFIRA NO APP ANTES DE PUBLICAR.]
- **Credenciais do Google, se você conectar a conta.** No chaveiro do sistema (Credential Manager, no Windows; chaveiro, no macOS; Secret Service, no Linux), e nunca no projeto, nas configurações nem no registro. No Linux sem chaveiro, o app, por padrão, não guarda nada e pede o login a cada sessão.

## Quando o PlotFast usa a rede

| Contato | Quando | O que sai | Como desligar |
| --- | --- | --- | --- |
| Verificação de atualização | Ao abrir o app e a cada 24 horas | Um pedido HTTPS ao site do projeto. [CONFIRA NO SPIKE 5: o que o atualizador acrescenta ao pedido, como a versão e o sistema.] | “Não verificar atualizações”, “Modo offline” ou a política da sua instituição |
| Lista de módulos | Ao abrir o Gerenciador de módulos e a cada verificação | Um pedido HTTPS ao arquivo `registry.json` do site | “Modo offline” ou a política da instituição |
| Baixar o app ou um módulo | Só quando você aceita | Um pedido HTTPS ao arquivo da versão no GitHub | Instalar “de uma pasta” |
| Google Drive | Só depois de você conectar a conta | Os pedidos à API do Google descritos abaixo | “Desconectar”, “Modo offline” ou a política da instituição |
| Links externos | Só quando você clica | O navegador do sistema abre a página do site ou do GitHub | Não clicar |
| Relato de problema | Só quando você gera o arquivo | Nada: o ZIP é gravado no seu computador, e o envio é seu | Não se aplica |

## O que o site e as versões mostram ao GitHub

O site e os arquivos das versões ficam no GitHub, que vê o endereço IP e os pedidos de quem os acessa. A página do GitHub sobre o GitHub Pages diz que o endereço IP de quem visita o site é registrado e guardado por segurança, esteja a pessoa conectada ao GitHub ou não, e aponta para a declaração geral de privacidade do GitHub: [ENDEREÇO DA DECLARAÇÃO DE PRIVACIDADE DO GITHUB]. O projeto não opera servidor próprio e não recebe dado de uso, e o site não usa análise de acesso nem cookies de terceiros.

## Google Drive (opcional)

O Drive só funciona se você conectar a sua conta. O PlotFast pede um único acesso, `drive.file`, que o Google classifica como não sensível. Com ele, o app só vê os arquivos que ele mesmo criou e os que você escolher no seletor do Google, e não vê o resto do seu Drive.

- **O que o PlotFast faz.** Guarda cópias dos seus projetos, figuras, dados-fonte e pacotes numa pasta `PlotFast` que ele cria no seu Drive, e baixa os arquivos que você escolhe. No primeiro envio de cada projeto para cada destino, o app mostra a lista de arquivos, o tamanho, a conta e a pasta.
- **Sem intermediário.** O app fala direto com o Google (`accounts.google.com`, `oauth2.googleapis.com` e `www.googleapis.com`; [LISTA PROVISÓRIA, A CONFERIR NO FD-3 E NO FD-4]). Nada passa por servidor do projeto.
- **O que ele não faz.** Não muda permissões de compartilhamento e não exclui arquivos de forma definitiva (mover para a lixeira pede a sua confirmação). Não transfere nem vende dados do Google a terceiros, não os usa para publicidade e ninguém do projeto os lê, porque eles não chegam ao projeto. Os dados que o app recebe do Google servem só para as funções descritas aqui.
- **Desconectar.** “Desconectar” revoga o acesso no Google e apaga o token do seu computador, sem apagar nada do seu Drive. “Esquecer o Drive neste computador” faz o mesmo e apaga também os vínculos, os caches e a pasta de recuperação do app. Você também pode revogar o acesso em [ENDEREÇO DA PÁGINA DE PERMISSÕES DA CONTA GOOGLE].
- **Sua instituição.** Se a administração da sua instituição bloquear o app, o login falha, e a página “Para a TI” ([ENDEREÇO DA PÁGINA PARA A TI]) traz um texto para pedir a liberação. Se ela proíbe guardar dados de pesquisa em nuvem de terceiros, a decisão é dela e sua, e não do app; vale falar com o encarregado de dados da instituição (isto não é aconselhamento jurídico).
- **O que o Google faz.** O Google guarda o que você enviar, segundo os termos dele, e o PlotFast não controla isso.

## Relato de problema

“Ajuda > Gerar relato de problema” grava no seu computador um ZIP com as versões do app e dos módulos, o sistema operacional, o registro do app e as configurações, sem credenciais. O projeto só entra se você marcar, e o app mostra o conteúdo antes de gravar. O envio é seu: o que você anexar a uma issue pública fica público.

## Dados de pesquisa e de terceiros

Arquivos brutos e resultados podem ser confidenciais, e o app não os envia a ninguém sem uma ação sua. Arquivos de exemplo cedidos por usuários ou fabricantes só entram no repositório público com permissão por escrito de quem os cedeu e depois de retirar o que identifique pessoas, amostras ou projetos. Não envie dados de terceiros nem de pessoas em issues.

## Issues, contribuições e contato

Se você abre uma issue, envia uma contribuição ou escreve ao projeto, o seu nome de usuário e o que você escrever ficam visíveis no GitHub, que é público. [REVISÃO JURÍDICA: por quanto tempo o projeto guarda as mensagens recebidas por e-mail, quais são os direitos das pessoas e como exercê-los.] Contato: [E-MAIL DE CONTATO].

## Mudanças neste texto

Este texto muda junto com o app. A data no topo é a da versão em vigor, e o histórico fica no repositório: [ENDEREÇO DO ARQUIVO NO REPOSITÓRIO].
```

O que ficou a conferir no apêndice D, antes de enviar ou publicar qualquer um dos três textos (o apêndice não traz termos de uso, que dependem da licença da decisão 2 da seção 20 e da mesma revisão):

- **Leitura.** Os fatos de 19/11/2026 vêm de resumos que a ferramenta de leitura me devolveu (o console do Google, a política de dados do Google e a página do Pages). Valem como indício até a conferência no texto integral, nas páginas do apêndice I.
- **Console do Google.** Os rótulos em português, se a caixa dos escopos de risco não alto cobre o `drive.file` e se o nível “Limited” basta (dedução minha; FD-3, na conta de Workspace de teste).
- **Tela de consentimento.** Se o Google mostra “app não verificado” para um app que só pede `drive.file`, e se aceita o site do Pages como domínio da página de privacidade (seção 18; FD-3; decisão 5).
- **Rede e instalação.** A lista final de endereços, o que o atualizador acrescenta ao pedido, o proxy do sistema, os caminhos do `policy.json` e da pasta de dados e o MSI, que vêm do spike 5 e da Fase 2.
- **GitHub.** A declaração de privacidade do GitHub, que não li (só a página do Pages), e o que ele registra de quem baixa os arquivos das versões.
- **Política de assinatura de código.** A SignPath Foundation pede uma página com equipe, papéis e política de privacidade (seção 21; termos lidos em 13/11/2026). O texto exato da declaração que ela pede não está nas minhas anotações, e uma frase como “nenhuma informação sai do programa sem pedido do usuário” teria de ser conferida contra a verificação automática de atualização antes de entrar.
- **A lei.** A revisão de quem conheça a LGPD, que o plano não faz e que é decisão do usuário (decisão 16 da seção 21; pergunta 7 da seção 23).

### E. Linguagem de fórmulas, comparação de modelos e fórmulas clássicas

O apêndice E reúne o que as seções 9, 11 e 12 deixam para cá e que precisa ficar exato para virar teste: a gramática e as regras da linguagem de fórmulas `formula-v1` (E.1), o exemplo numérico da comparação de modelos por AIC, AICc e BIC (E.2) e as fórmulas clássicas que o plano cita de memória (E.3). Tudo o que traz resultado numérico, **calculei** em Python 3.13.17 com NumPy 2.5.3 e SciPy 1.18.1, em 20 e 21/11/2026. Para a gramática, escrevi um avaliador mínimo em Python, de cerca de 700 linhas, que não é o motor do app: serve só para conferir que a tabela de testes decorre das regras escritas, e comparei os resultados dele com os de NumPy e SciPy em 1.000 casos aleatórios por função (E.1). As fontes dos artigos clássicos seguem “a conferir”: não li nenhum deles, e o que escrevo sobre eles vem da minha memória.

#### E.1 Gramática e regras do formula-v1

**Recomendo congelar a gramática abaixo no spike F1-2 (seção 11) e tratá-la como contrato: o texto da fórmula, o resultado e o tipo do erro ficam gravados em testes, acrescentar uma função não muda a versão, e mudar o resultado de algo que já existe cria `formula-v2`.** Ela serve a duas entradas: a expressão de uma coluna calculada (só o lado direito, como na seção 11) e a equação de um modelo de ajuste (`nome = expressão`, com o observável à esquerda). Os nomes das regras estão em inglês, como os identificadores do código (decisão 4).

```text
(* entradas: expression (coluna calculada) e equation (modelo de ajuste) *)
equation    = name "=" expression ;
expression  = or ;
or          = and { "||" and } ;
and         = comparison { "&&" comparison } ;
comparison  = sum [ ( "<" | "<=" | ">" | ">=" | "==" | "!=" ) sum ] ;
sum         = product { ( "+" | "-" ) product } ;
product     = unary { ( "*" | "/" ) unary } ;
unary       = ( "-" | "+" | "!" ) unary | power ;
power       = primary [ "^" unary ] ;
primary     = number | string | name | call | "(" expression ")" ;
call        = name "(" [ expression { "," expression } ] ")" ;
number      = ( digit { digit } [ "." digit { digit } ] | "." digit { digit } )
              [ ( "e" | "E" ) [ "+" | "-" ] digit { digit } ] ;
string      = "'" { any character except "'" and line break } "'" ;
name        = ( letter | "_" ) { letter | digit | "_" } ;
comment     = "#" { any character except line break } ;
letter      = "A" .. "Z" | "a" .. "z" ;
digit       = "0" .. "9" ;
```

**Regras de leitura do texto:**

- **Espaços e comentários.** Espaços, tabulações e quebras de linha separam e não contam. O `#` começa um comentário que vai até o fim da linha, exceto dentro de aspas simples.
- **Números.** Ponto decimal: `.5` vale e `5.` não, e `1e-3` e `2.5E+4` valem. A vírgula decimal (`0,5`) é erro de sintaxe, com a sugestão `0.5`, como na seção 11. O número não leva sinal (o sinal é do operador unário), e não existem hexadecimal, separador de milhar nem infinito escrito.
- **Nomes.** Só ASCII (letras, dígitos e `_`, sem começar por dígito), com diferença entre maiúscula e minúscula: `T` e `t` são nomes diferentes. Os rótulos de eixo com χ ou τ são outra coisa (seção 5). `i`, `n`, `pi`, `nan` e os nomes de função são reservados (seção 11). O `e` não é reservado, e o número de Euler escreve-se `exp(1)`.
- **Textos.** Entre aspas simples, sem aspas nem quebra de linha dentro. Só servem de argumento fixo de função (`'mean'`, `'sg'`, `'eV'`); usar um texto como valor (`x + 'a'`) é erro de fórmula.
- **Sem multiplicação implícita.** `2x` é erro de sintaxe, e a mensagem sugere `2*x`.

**Precedência, do operador mais fraco ao mais forte:**

```text
nível  operadores             associatividade
1      ||                     à esquerda
2      &&                     à esquerda
3      < <= > >= == !=        não associativa: a < b < c é erro
4      + -                    à esquerda
5      * /                    à esquerda
6      - + !  (prefixos)      prefixo
7      ^                      à direita; o expoente aceita sinal
```

Quatro consequências ficam fixadas em teste. `-2^2` vale −4, porque a potência vem antes do sinal. `2^3^2` vale 512, porque a potência agrupa à direita, e `2^-1` vale 0,5. `!0 == 3` lê-se `(!0) == 3` e vale 0, o que difere do `not` do Python, que pega a comparação inteira. A comparação encadeada (`1 < 2 < 3`) é erro de fórmula, com a sugestão de escrever `&&` entre duas comparações, porque o resultado de uma comparação é 1 ou 0 e a leitura “2 está entre 1 e 3” não é o que `(1 < 2) < 3` calcula.

**Regras de significado:**

- **Valores e colunas.** Todo valor é um número de 64 bits (IEEE 754, binary64) ou uma coluna deles. Um número sozinho vale para todas as linhas, e duas colunas de tamanhos diferentes dão erro de fórmula (“tamanhos diferentes: 120 e 118”).
- **Três estados por célula.** Cada célula é um valor, um vazio ou um erro marcado. Uma conta com um vazio dá vazio; um erro marcado prevalece sobre o vazio (o erro não se esconde atrás de uma lacuna; dedução minha), e entre dois erros vale o da esquerda. Infinito e NaN do IEEE não existem como valores: só há números finitos. O armazenamento é um `Float64Array` de valores mais um `Uint8Array` de estado (valor, vazio ou código de erro), em vez de bits de um NaN, porque a especificação do ECMAScript não garante preservar os bits de um NaN (a conferir no spike F1-2).
- **Tipos de erro marcado.** Divisão por zero (`1/0`, `0/0` e `0^b` com b negativo), domínio (`ln(0)`, `sqrt(-4)`, `(-8)^(1/3)`) e estouro (resultado não finito de números finitos, como `exp(710)`). Um resultado pequeno demais vira 0, ou um número subnormal, sem erro, como no IEEE 754: `exp(-800)` dá 0.
- **Erro da fórmula e erro marcado.** Sintaxe, nome ou função inexistente, número errado de argumentos, tamanhos diferentes, texto onde se espera número e argumento que a função exige inteiro ou ímpar impedem a fórmula inteira: o cálculo não roda, e a mensagem aponta a posição e sugere a correção (seção 11). O erro marcado vale por célula: a coluna sai com os outros valores, e a contagem de erros fica à vista.
- **Lógica.** Verdadeiro é 1 e falso é 0; nas entradas de `&&`, `||`, `!` e `if`, qualquer valor diferente de zero conta como verdadeiro. Não há curto-circuito: `&&` e `||` calculam os dois lados, e um vazio em qualquer lado dá vazio (`1 || nan` é vazio). Em `if(c, a, b)` as duas ramas são calculadas, mas só vale a escolhida: o erro de uma rama não escolhida é descartado (`if(x > 0, ln(x), nan)` dá vazio onde x ≤ 0, e não erro), e uma condição vazia dá vazio.
- **Comparação exata.** `==` e `!=` comparam os números como estão, sem tolerância: `0.1 + 0.2 == 0.3` vale 0, porque `0.1 + 0.2 - 0.3` vale 5,551115×10⁻¹⁷. Para comparar com tolerância, escreve-se `abs(a - b) < tol`.
- **Arredondamento.** `round(x)` leva ao inteiro mais próximo e manda a metade para longe do zero: `round(2.5)` vale 3 e `round(-2.5)` vale −3. Isso difere do `Math.round` do JavaScript (`Math.round(-2.5)` dá −2, porque a metade vai para +∞), do `round` do Python e do `numpy.round`, que mandam a metade para o par (2 e −2); verifiquei os três em 20/11/2026. A definição exata é tomar o módulo, somar 1 ao `floor` do módulo quando a parte fracionária é maior ou igual a 0,5 e devolver o sinal original, porque o atalho `floor(x + 0.5)` erra em 0,49999999999999994 (dá 1, e o certo é 0). Arredondar para casas decimais é formatação (seção 2) e não existe como função na v1. O resultado nunca é −0: o menos zero é gravado como 0.
- **Potência e divisão.** `a^b` com a negativo pede b inteiro; senão é erro de domínio, e `(-8)^(1/3)` é erro, não NaN como no NumPy. `0^0` vale 1, e `0^b` com b negativo é divisão por zero. A divisão por zero, inclusive `0/0`, é erro marcado, nunca infinito.
- **Resumos da coluna.** `sum`, `mean`, `median`, `sd`, `min(x)`, `max(x)`, `count` e `quantile(x, p)` usam só as células com valor, e as contagens de vazios e de erros ignorados acompanham o resultado. Sem nenhuma célula com valor, devolvem vazio (e `count`, 0). `sd` é o desvio amostral (n − 1) e pede dois valores ou mais. `quantile` interpola linearmente (a definição 7 de Hyndman e Fan, a mesma do NumPy; a conferir), com p entre 0 e 1.
- **Vizinhança e acumulados.** `shift(x, k)` põe em cada linha o valor de k linhas antes (com k negativo, de depois), e k é inteiro. `diff(x)` é `x[i] − x[i−1]`. `rolling(x, w, 'mean')` é a média centrada de janela ímpar w. Nessas três, a linha sem vizinhança completa fica vazia, e a que toca uma célula vazia também fica vazia (ou com o erro, se a célula for erro). `cumsum(x)` acumula de cima para baixo e, a partir da primeira célula vazia ou com erro, o resto da coluna herda o vazio ou o erro: a soma não preenche lacunas.
- **Curvas.** `deriv(y, x)` usa, em cada linha, a parábola que passa por três pontos vizinhos (nas bordas, pelas três primeiras ou três últimas linhas), exata para polinômios até o grau 2 em malha irregular; x precisa ser estritamente monotônico, crescente ou decrescente, e a coluna ter três linhas ou mais. `integ(y, x)` é a regra dos trapézios acumulada, começa em 0 e aceita x em qualquer ordem (a integral de um laço de histérese sai com sinal). `interp(x0, xs, ys)` é linear, com xs estritamente crescente depois de ignorar os pares com vazio ou erro, e dá vazio fora da faixa de xs: não extrapola. `smooth(y, 'sg', w, p)` é o Savitzky–Golay de janela ímpar w (3 ou mais) e grau p menor que w, com as bordas ajustadas por um polinômio de grau p nos w primeiros e nos w últimos pontos (o modo `interp` do SciPy), aplicado a cada trecho contínuo de valores; um trecho menor que a janela fica vazio. Ele age por índice de linha, o que só vale para x de passo uniforme, e o app avisa quando o x do conjunto não é uniforme. `normalize(y, 'max')` divide pelo máximo e dá erro de domínio se o máximo não é positivo; `normalize(y, 'minmax')` leva a faixa a 0–1 e dá erro de divisão por zero se máximo e mínimo são iguais.
- **Fora da v1.** Até haver teste de paridade com o HTML ficam de fora a média móvel por `smooth(y, 'ma', w)` (não conferi o tratamento das bordas do `movingAverage` do HTML), outros métodos de `rolling` e de `normalize` e a derivada de Savitzky–Golay, que segue como passo do módulo (seção 11). Funções novas entram na v1 por pedido e com teste.
- **Equação de modelo.** Só entram funções ponto a ponto: nada de resumos, vizinhança nem curvas, e também não `i`, `n`, `isnan` nem `nan`. O lado esquerdo é o observável e não pode aparecer do lado direito; as colunas do conjunto de dados dão a variável independente; os demais nomes que não são função nem reservados são parâmetros, listados na ordem em que aparecem (`y = c + a*exp(-x/tau)` com as colunas `x` e `y` dá `c`, `a` e `tau`; verifiquei). Um nome de coluna nunca vira parâmetro. `const` e `conv` valem e entram como número ou fator constante. As derivadas em relação aos parâmetros saem por números duais (seção 11), pelas regras da tabela adiante; `abs`, `min`, `max` e `if` geram o aviso de não diferenciabilidade da seção 11, e acrescento `floor`, `ceil` e `round`, que têm derivada nula e saltos.
- **Mesmo resultado nos dois motores.** O texto de uma fórmula tem de dar o mesmo resultado no motor TypeScript e no C++: comparações, arredondamento e os estados vazio e erro são idênticos. As funções transcendentes (`exp`, `sin`, `erf` e outras) podem diferir nos últimos bits entre bibliotecas matemáticas, porque o ECMAScript deixa essas funções a cargo da implementação (a conferir); por isso o teste compara com tolerância relativa, a definir no spike F1-2, e nunca por igualdade exata (dedução minha).
- **Tetos.** Comprimento do texto, profundidade da árvore e tamanho dos vetores têm teto, a definir no spike F1-2 (seção 11).

**Funções ponto a ponto e derivadas.** A tabela dá, para cada função que vale em modelos, os argumentos, o domínio com o tipo de erro marcado e a regra de derivada que o motor “ts” usa (números duais, seção 11). Um valor de derivada não finito faz o motor recusar o ponto, como na seção 9. As funções que só existem em colunas (resumos, vizinhança e curvas) não têm derivada e estão nas regras acima.

| Função | Argumentos | Domínio e erros | Derivada nos modelos |
| --- | --- | --- | --- |
| `abs(x)` | 1 | Todo x | O sinal de x; sem derivada em 0, com aviso |
| `sqrt(x)` | 1 | x ≥ 0; senão, erro de domínio | `1/(2·sqrt(x))` |
| `exp(x)` | 1 | Erro de estouro acima de cerca de 709,78 | `exp(x)` |
| `ln(x)` | 1 | x > 0; senão, erro de domínio | `1/x` |
| `log10(x)` | 1 | x > 0; senão, erro de domínio | `1/(x·ln 10)` |
| `sin(x)`, `cos(x)` | 1 | Todo x, em radianos | `cos(x)` e `−sin(x)` |
| `tan(x)` | 1 | Todo x; valores enormes perto de π/2 | `1/cos(x)²` |
| `asin(x)`, `acos(x)` | 1 | −1 ≤ x ≤ 1; senão, erro de domínio | `1/sqrt(1−x²)` e o oposto |
| `atan(x)` | 1 | Todo x | `1/(1+x²)` |
| `atan2(y, x)` | 2 | Ângulo em (−π, π\]; `atan2(0, 0)` vale 0 | `x/(x²+y²)` em y e `−y/(x²+y²)` em x |
| `sinh(x)`, `cosh(x)` | 1 | Erro de estouro para x grande em módulo | `cosh(x)` e `sinh(x)` |
| `tanh(x)` | 1 | Todo x | `1−tanh(x)²` |
| `floor(x)`, `ceil(x)`, `round(x)` | 1 | Todo x; `round` manda a metade para longe do zero | Zero, com aviso nos saltos |
| `hypot(a, b)` | 2 | `sqrt(a²+b²)` sem estouro intermediário | `a/h` e `b/h`, com h = `hypot(a, b)` |
| `erf(x)`, `erfc(x)` | 1 | Todo x | `2/sqrt(π)·exp(−x²)` e o oposto |
| `gamma(x)` | 1 | Inteiro menor ou igual a 0: erro de domínio; erro de estouro acima de cerca de 171,62 | `gamma(x)·ψ(x)`, com ψ a função digama; só quando a digama estiver implementada e testada |
| `a^b` | operador | Ver “Potência e divisão” | `b·a^(b−1)` em a e `a^b·ln(a)` em b, com a > 0 |
| `if(c, a, b)`, `min(a, b)`, `max(a, b)` | 3, 2 e 2 | Ver “Lógica” e “Resumos da coluna” | A do argumento escolhido, com aviso nos saltos |
| `const(nome)`, `conv(x, de, para)` | 1 e 3 | Nomes e unidades registrados (apêndice F) | `const` é constante; `conv` é um fator constante |

Verifiquei as regras da última coluna por diferenças centrais com passo 10⁻⁶, em três ou quatro pontos de cada função de um argumento e em um ponto de `a^b`, `atan2` e `hypot`: a maior diferença relativa foi 1,7×10⁻¹⁰ (em `gamma`), que é o limite do que uma diferença central com esse passo permite. Isso confere as fórmulas, não o motor: a Jacobiana por números duais se compara com a de diferenças finitas no spike F1-2 (dedução minha). Os limites de estouro (709,78 para `exp` e 171,62 para `gamma`) vêm do logaritmo natural do maior número de 64 bits finito (cerca de 1,7977×10³⁰⁸) e da busca, no SciPy, do maior x com `gamma` finito; calculei os dois.

**Tabela de testes.** Cada linha vira um caso dourado (seção 19), com a entrada, o resultado, o oráculo e a tolerância; a pasta exata é a definir no spike F1-2. O avaliador de verificação devolveu todos os resultados abaixo, com até dez algarismos significativos; nos casos dourados entram os valores completos, com tolerância relativa de 10⁻¹² para as funções transcendentes (a definir, como na regra dos dois motores). Onde a coluna “Dados” traz um traço, a expressão não usa colunas. O vazio aparece como “vazio”, e o erro marcado traz o tipo entre parênteses.

| Expressão | Dados | Resultado | O que fixa |
| --- | --- | --- | --- |
| `-2^2` | — | −4 | Potência antes do sinal |
| `2^3^2` | — | 512 | Potência agrupa à direita |
| `2^-1` | — | 0,5 | Expoente com sinal |
| `!0 == 3` | — | 0 | `!` antes da comparação |
| `1 < 2 < 3` | — | erro de fórmula | Comparação encadeada recusada |
| `(3 > 2) + (2 > 3)` | — | 1 | Comparação vale 1 ou 0 |
| `0.1 + 0.2 == 0.3` | — | 0 | Comparação exata, sem tolerância |
| `0.1 + 0.2 - 0.3` | — | 5,5511151×10⁻¹⁷ | O motivo da linha anterior |
| `2x` | — | erro de fórmula | Sem multiplicação implícita |
| `0,5` | — | erro de fórmula | Vírgula decimal, com a sugestão `0.5` |
| `x + 'a'` | x = \[1; 2\] | erro de fórmula | Texto não é valor |
| `1/0` | — | erro (divisão por zero) | Divisão por zero é erro marcado, não infinito |
| `ln(0)` e `sqrt(-4)` | — | erro (domínio) nos dois | Erro de domínio |
| `exp(710)` e `exp(-800)` | — | erro (estouro) e 0 | Estouro é erro; resultado pequeno demais vira 0 |
| `(-8)^(1/3)` | — | erro (domínio) | Erro de domínio; o NumPy dá NaN |
| `0^0` e `0^-1` | — | 1 e erro (divisão por zero) | `0^0` vale 1; expoente negativo em zero é divisão por zero |
| `nan + 1` e `nan + 1/0` | — | vazio e erro (divisão por zero) | O erro prevalece sobre o vazio |
| `0 && nan` | — | vazio | Sem curto-circuito: um curto-circuito daria 0 |
| `if(x > 0, ln(x), nan)` | x = \[−1; 0; 1; 2,718281828\] | \[vazio; vazio; 0; 1\] | O erro da rama não escolhida é descartado |
| `ln(x)` | os mesmos x | \[erro (domínio); erro (domínio); 0; 1\] | O erro vale por célula |
| `round(2.5)`, `round(-2.5)`, `round(0.5)` e `round(-0.5)` | — | 3, −3, 1 e −1 | A metade vai para longe do zero |
| `round(0.49999999999999994)` | — | 0 | O atalho `floor(x + 0.5)` daria 1 |
| `floor(-1.5)` e `ceil(-1.5)` | — | −2 e −1 | Sem surpresa nos negativos |
| `atan2(1, -1)` | — | 2,35619449 | Quadrante certo (3π/4) |
| `gamma(0.5)` e `gamma(5)` | — | 1,772453851 e 24 | √π e 4! |
| `gamma(0)` e `gamma(172)` | — | erro (domínio) e erro (estouro) | Pólo (domínio) e estouro |
| `erf(1)` e `erfc(1)` | — | 0,8427007929 e 0,1572992071 | Funções especiais |
| `asin(2)` | — | erro (domínio) | Fora de −1 a 1 |
| `sum(y)`, `mean(y)`, `median(y)` e `count(y)` | y = \[3; 1; 4; vazio; 1; 5\] | 14, 2,8, 3 e 5 | O vazio é ignorado e contado |
| `sd(y)` e `quantile(y, 0.3)` | os mesmos y | 1,788854382 e 1,4 | Desvio amostral; interpolação linear |
| `y / max(y)` | os mesmos y | \[0,6; 0,2; 0,8; vazio; 0,2; 1\] | `max` de um argumento vale para a coluna inteira |
| `max(a, b)` | a = \[1; 5; 3\]; b = \[4; 2; 6\] | \[4; 5; 6\] | Dois argumentos: termo a termo |
| `sd(c)` e `mean(d)` | c = \[5\]; d = \[vazio; vazio\] | vazio e vazio | Pouco dado dá vazio, não zero |
| `x + y` | x com 3 linhas e y com 2 | erro de fórmula | Tamanhos diferentes |
| `shift(x, 1)` e `shift(x, -1)` | x = \[10; 20; 30; 45\] | \[vazio; 10; 20; 30\] e \[20; 30; 45; vazio\] | Bordas vazias, não repetidas |
| `diff(x)` | os mesmos x | \[vazio; 10; 10; 15\] | A primeira linha fica vazia |
| `cumsum(z)` | z = \[1; 2; vazio; 4\] | \[1; 3; vazio; vazio\] | A soma não preenche lacunas |
| `rolling(r, 3, 'mean')` | r = \[1; 2; 3; 4; 5; 6\] | \[vazio; 2; 3; 4; 5; vazio\] | Média centrada; bordas vazias |
| `rolling(r, 4, 'mean')` | os mesmos r | erro de fórmula | Janela par é erro |
| `deriv(y, x)` | x = \[0; 0,5; 1,5; 2; 4\]; y = x² + 3x + 1 | \[3; 4; 6; 7; 11\] (diferença para 2x + 3 de até 1,8×10⁻¹⁵) | Exata para parábola em malha irregular |
| `deriv(y, x)` | x = \[0; 1; 3\]; y = x² | \[0; 2; 6\] | Caso da auditoria da TG (seção 12): 2 no ponto central, e a secante dava 3 |
| `deriv(y, x)` | x = \[0; 1; 1; 2\] | erro de fórmula | x repetido não é monotônico |
| `integ(y, x)` | x = \[0; 1; 3\]; y = x | \[0; 0,5; 4,5\] | Trapézios acumulados, a partir de 0 |
| `interp(2.5, xs, ys)` e `interp(0.5, xs, ys)` | xs = \[1; 2; 3\]; ys = \[10; 20; 40\] | 30 e vazio | Linear; fora da faixa não extrapola |
| `smooth(y, 'sg', 5, 2)` | y = k² + 1, com k de 0 a 9 | \[1; 2; 5; 10; 17; 26; 37; 50; 65; 82\], igual a y (diferença máxima de 5,7×10⁻¹⁴) | Grau 2 reproduz parábolas, bordas incluídas |
| `smooth(y, 'sg', 5, 2)` | y = 0 a 11, com a linha 4 vazia | \[vazio; vazio; vazio; vazio; 4; 5; 6; 7; 8; 9; 10; 11\] | Trechos separados; o de 3 pontos fica vazio |
| `normalize(y, 'max')` | y = \[2; 4; 8\] | \[0,25; 0,5; 1\] | Divide pelo máximo |
| `normalize(y, 'max')` | y = \[−3; −1\] | \[erro (domínio); erro (domínio)\] | Máximo não positivo é erro de domínio |
| `y = c + a*exp(-x/tau)` | colunas `x` e `y` | parâmetros `c`, `a` e `tau`, nessa ordem | Reconhecimento dos parâmetros |

**Como conferi.** Comparei `deriv` com `numpy.gradient(y, x, edge_order=2)` e `integ` com `scipy.integrate.cumulative_trapezoid`, em 1.000 casos aleatórios cada (malhas irregulares, crescentes e decrescentes, de 3 a 40 linhas), e `rolling` com uma convolução, também em 1.000 casos (janelas de 1 a 9 pontos): as maiores diferenças relativas foram 4,8×10⁻¹⁵, 0 e 4,4×10⁻¹⁶. O `smooth` e o `interp` do avaliador chamam as rotinas do SciPy e do NumPy, e por isso a tabela prende neles as regras de trecho, de borda e de faixa, e não os números. Os valores das funções especiais e transcendentes vêm do NumPy e do SciPy, que são os oráculos dos casos dourados; o math.js entra como segundo oráculo da gramática (seção 11), e a comparação com ele ainda não foi feita.

#### E.2 Comparação de modelos: exemplo numérico de AIC, AICc e BIC

**Recomendo que este exemplo seja o primeiro caso dourado da comparação de modelos (Fase 2), com os valores completos mais abaixo e as recusas da última lista.** Os números são inventados para o teste e não vêm de instrumento nenhum. Três modelos, A, B e C, ajustam os mesmos N = 25 pontos com os mesmos pesos; têm p = 2, 3 e 4 parâmetros livres e deixam RSS (soma dos quadrados dos resíduos, ponderada quando há pesos) de 12,40, 4,10 e 4,02. Como na seção 9, k é p mais 1, porque a variância também é estimada, e as fórmulas são as de lá:

```text
AIC  = N·ln(RSS/N) + 2k
AICc = AIC + 2k(k + 1) / (N − k − 1)
BIC  = N·ln(RSS/N) + k·ln(N)
```

**Critérios.** Calculei em precisão dupla e arredondei a quatro casas:

| Modelo | p | k | RSS | AIC | AICc | BIC |
| --- | --- | --- | --- | --- | --- | --- |
| A | 2 | 3 | 12,40 | −11,5295 | −10,3866 | −7,8729 |
| B | 3 | 4 | 4,10 | −37,1972 | −35,1972 | −32,3217 |
| C | 4 | 5 | 4,02 | −35,6898 | −32,5320 | −29,5955 |

**Diferenças e pesos.** O Δ de um modelo é o critério dele menos o menor valor entre os modelos, e o peso de Akaike é exp(−Δ/2) dividido pela soma desses termos nos três modelos. Os pesos saem dos Δ, e não dos critérios brutos, o que evita estouro com valores grandes. O app mostra pesos para o AIC e para o AICc e só o Δ para o BIC (a seção 9 cita os pesos de Akaike; estendê-los ao AICc é dedução minha).

| Modelo | ΔAIC | Peso (AIC) | ΔAICc | Peso (AICc) | ΔBIC |
| --- | --- | --- | --- | --- | --- |
| A | 25,6677 | 1,8×10⁻⁶ | 24,8106 | 3,2×10⁻⁶ | 24,4489 |
| B | 0 | 0,6800 | 0 | 0,7913 | 0 |
| C | 1,5074 | 0,3200 | 2,6653 | 0,2087 | 2,7262 |

**O que o exemplo mostra:**

- **B ganha nos três critérios, mas C não fica longe.** O RSS de C é 1,95% menor que o de B (4,02 contra 4,10), e o parâmetro a mais custa 2 no AIC contra um ganho de N·ln(4,10/4,02) = 0,49; o saldo, 1,51, é o ΔAIC de C. Com peso de Akaike 0,68 para B e 0,32 para C, a escolha entre os dois não é nítida com 25 pontos, e o app mostra isso em vez de escolher (seção 9).
- **O AICc pune mais quem tem mais parâmetros.** A correção soma 1,14, 2,00 e 3,16 ao AIC de A, B e C (N/k vale 8,33, 6,25 e 5,00), e o peso de C cai de 0,32 para 0,21. Pelo que lembro, Burnham e Anderson recomendam o AICc quando N/k fica abaixo de cerca de 40 (de memória; a conferir), e os três modelos estão bem abaixo disso. O app mostra N/k junto dos critérios e, abaixo de 40, um aviso, nunca um bloqueio.
- **O BIC pune mais que o AIC a partir de N = 8.** Cada parâmetro custa ln N no BIC e 2 no AIC, e ln N passa de 2 quando N passa de e², cerca de 7,39. Com N = 25 o custo é 3,22 por parâmetro, e o ΔBIC de C sobe para 2,73.
- **Só as diferenças valem entre programas.** As fórmulas omitem a constante N(1 + ln 2π), que vem da verossimilhança normal completa e é a mesma para todos os modelos. Com `scipy.stats.norm.logpdf` e variância RSS/N, o AIC da verossimilhança completa ficou 70,9469 acima do das fórmulas nos três modelos (N = 25). Um programa que inclua a constante dá valores absolutos diferentes e os mesmos Δ; por isso o app mostra os Δ ao lado dos valores e avisa que os valores absolutos não se comparam com os de outro programa.
- **A convenção de k muda o AICc.** Contar só os p parâmetros, sem a variância, desloca todos os AIC e todos os BIC pela mesma constante e não muda nenhum Δ, mas muda o ΔAICc de A de 24,81 para 25,07 e o de C de 2,67 para 2,36, porque a correção não é linear em k. Por isso o plano fixa k = p + 1, e o programa de referência do teste tem de seguir a mesma convenção, anotada junto do caso dourado.

**Valores de referência.** São os valores completos em precisão dupla, que o caso dourado grava. Repeti a conta com 60 dígitos (módulo `decimal` do Python), e a maior diferença relativa entre os nove critérios nas duas contas foi 2,9×10⁻¹⁶. Proponho tolerância relativa de 10⁻¹² nos critérios e nos pesos, a confirmar quando a comparação de modelos entrar na Fase 2 (dedução minha: são poucas operações, e o logaritmo pode diferir nos últimos bits entre os motores TypeScript e C++, como em E.1).

```json
{
  "n": 25,
  "k_convention": "p+1",
  "models": [
    { "id": "A", "p": 2, "rss": 12.4, "aic": -11.529483806430239, "aicc": -10.386626663573097, "bic": -7.872856331825638 },
    { "id": "B", "p": 3, "rss": 4.1, "aic": -37.19722127894847, "aicc": -35.19722127894847, "bic": -32.321717979475665 },
    { "id": "C", "p": 4, "rss": 4.02, "aic": -35.68984805593178, "aicc": -32.53195331908968, "bic": -29.59546893159078 }
  ],
  "akaike_weights_aic": [1.8147546223314725e-06, 0.6799802281833592, 0.3200179570620185],
  "akaike_weights_aicc": [3.2417118920693756e-06, 0.7912734270970447, 0.2087233311910631],
  "rel_tol": 1e-12
}
```

**Recusas e limites**, cada um com seu teste:

- **Pontos ou pesos diferentes.** Se C fosse ajustado com 24 pontos (um excluído) ou com outros pesos, o app recusa a comparação e explica que os modelos precisam dos mesmos pontos e pesos (seção 9). O teste é o mesmo exemplo com C em 24 pontos: o resultado esperado é a recusa, e não números.
- **RSS igual a zero.** O logaritmo não existe: os três critérios ficam vazios, com o motivo “ajuste exato (RSS = 0)”, e nunca −∞.
- **N − k − 1 menor ou igual a zero.** O AICc não existe (com N = 6 e k = 5 o denominador é 0): fica vazio, com o motivo, e o AIC e o BIC seguem.
- **σ conhecido.** Com pesos `sigma` (o σ de cada ponto é conhecido), a variância não é parâmetro livre e a forma muda: o AIC passa a ser o χ² mais 2p, a conferir. Fica fora da v1: o app não calcula os três critérios nesse caso e diz por quê (dedução minha).

**Fontes, todas de memória e a conferir:** Akaike (IEEE Trans. Automat. Control 19, 1974, p. 716), Schwarz (Ann. Statist. 6, 1978, p. 461), Hurvich e Tsai (Biometrika 76, 1989, p. 297) e Burnham e Anderson (Model Selection and Multimodel Inference, 2ª ed., Springer, 2002). Não li nenhum deles; o que conferi foi a conta e a independência dos Δ em relação à constante.

#### E.3 Fórmulas clássicas que o plano cita de memória

**Recomendo tratar cada fórmula abaixo como contrato de implementação e cada citação como “a conferir” até alguém abrir o artigo.** Para cada uma, escrevo a fórmula do jeito que o app a usará, o que **calculei** para ver que ela se comporta como o texto diz e o que continua sem conferência. Calculei em Python 3.13.17 com NumPy 2.5.3 e SciPy 1.18.1, em 20, 21 e 22/11/2026. O que verifiquei é a consistência matemática (um polinômio reproduzido, uma transformada, uma simetria); a fidelidade ao artigo não, porque não li nenhum deles. Os comprimentos de onda, as razões e os parâmetros de instrumento dos exemplos são de teste, não valores de referência.

**Savitzky–Golay (`smooth` e a derivada, seção 11; IV e DRX).** Para janela ímpar w = 2m + 1 e grau p menor que w, o valor suavizado de uma linha é o valor, no centro da janela, do polinômio de grau p ajustado por mínimos quadrados aos w pontos. Com x de passo uniforme h, isso é uma convolução, y′(i) = Σ c(j)·y(i + j) com j de −m a m, e os coeficientes c(j) só dependem de w, de p e da ordem d da derivada; para d maior que 0, divide-se o resultado por h elevado a d. Calculei os coeficientes em aritmética exata (frações) e comparei com `scipy.signal.savgol_coeffs` em todas as linhas das tabelas: a maior diferença foi 7,2×10⁻¹⁶. As tabelas servem de caso dourado. O ganho de ruído é a raiz da soma dos quadrados dos coeficientes: o desvio padrão de um ruído branco de desvio 1 depois da suavização.

**Suavização (d = 0).**

| Janela w | Graus p | Numeradores, de −m a m | Denominador | Ganho de ruído |
| --- | --- | --- | --- | --- |
| 5 | 0 e 1 | 1, 1, 1, 1, 1 | 5 | 0,447 |
| 5 | 2 e 3 | −3, 12, 17, 12, −3 | 35 | 0,697 |
| 7 | 2 e 3 | −2, 3, 6, 7, 6, 3, −2 | 21 | 0,577 |
| 9 | 2 e 3 | −21, 14, 39, 54, 59, 54, 39, 14, −21 | 231 | 0,505 |
| 11 | 2 e 3 | −36, 9, 44, 69, 84, 89, 84, 69, 44, 9, −36 | 429 | 0,455 |
| 7 | 4 e 5 | 5, −30, 75, 131, 75, −30, 5 | 231 | 0,753 |

**Derivadas (d = 1 e 2, com h = 1).**

| Ordem d | Janela w | Graus p | Numeradores, de −m a m | Denominador |
| --- | --- | --- | --- | --- |
| 1 | 5 | 1 e 2 | −2, −1, 0, 1, 2 | 10 |
| 1 | 5 | 3 e 4 | 1, −8, 0, 8, −1 | 12 |
| 1 | 7 | 1 e 2 | −3, −2, −1, 0, 1, 2, 3 | 28 |
| 1 | 7 | 3 e 4 | 22, −67, −58, 0, 58, 67, −22 | 252 |
| 1 | 9 | 1 e 2 | −4, −3, −2, −1, 0, 1, 2, 3, 4 | 60 |
| 1 | 9 | 3 e 4 | 86, −142, −193, −126, 0, 126, 193, 142, −86 | 1188 |
| 2 | 5 | 2 e 3 | 2, −1, −2, −1, 2 | 7 |
| 2 | 7 | 2 e 3 | 5, 0, −3, −4, −3, 0, 5 | 42 |
| 2 | 9 | 2 e 3 | 28, 7, −8, −17, −20, −17, −8, 7, 28 | 462 |

Três propriedades ficam em teste. Primeira, nas linhas agrupadas, os graus p e p + 1 dão os mesmos coeficientes, o que acontece quando p tem a mesma paridade de d (dedução minha, a partir da tabela). Segunda, com p igual a 0 ou 1 todos os coeficientes de suavização valem 1/w: a média móvel é um caso do Savitzky–Golay no interior da curva, e só as bordas podem diferir do `movingAverage` do HTML (a conferir; é o que mantém `smooth(y, 'ma', w)` fora da v1, em E.1). Terceira, em frações exatas e para (w, p) igual a (11, 3), (21, 3) e (15, 4), os coeficientes de suavização somam 1, os da primeira derivada somam 0 e o primeiro momento destes vale 1.

**Bordas, lacunas e grau.** Nas m primeiras e nas m últimas linhas de um trecho contínuo, o app usa o modo `interp` do SciPy: o valor vem do polinômio de grau p ajustado aos w primeiros ou aos w últimos pontos do trecho (E.1). Um trecho menor que a janela fica vazio, e o app avisa quando o passo de x não é uniforme, porque a conta é por índice de linha. Com p igual a w − 1 o polinômio passa por todos os pontos da janela e o resultado é o próprio dado (para w = 5 e p = 4 os coeficientes são 0, 0, 1, 0, 0): o app avisa “não suaviza”, e p maior ou igual a w é erro de fórmula. Um polinômio de grau até p é reproduzido sem erro, bordas incluídas (teste de E.1, com diferença máxima de 5,7×10⁻¹⁴).

**Fonte.** Savitzky e Golay, Anal. Chem. 36 (1964) 1627 (de memória; a conferir). Pelo que lembro, as tabelas desse artigo tiveram erros apontados depois (Steinier, Termonia e Deltour, Anal. Chem. 44, 1972; a conferir), outra razão para calcular os coeficientes em vez de copiar tabelas.

**Rachinger (remoção de Kα2, DRX).** A intensidade observada em 2θ é a do Kα1 em 2θ mais R vezes a do Kα1 em 2θ′, o ângulo cuja imagem Kα2 cai em 2θ pela lei de Bragg. Resolvendo de baixo para cima, 2θ′ é sempre menor que 2θ, e o termo I1(2θ′) já é conhecido:

```text
I1(2θ) = I(2θ) − R · I1(2θ′),   sen θ′ = (λ1/λ2) · sen θ
```

O valor de I1 em 2θ′ sai por interpolação linear entre os pontos vizinhos, e onde 2θ′ cai antes do primeiro ponto o termo vale 0 (dedução minha). Com λ1 = 1,5406 Å, λ2 = 1,5444 Å (valores do Cu, de memória) e R = 0,5, a linha Kα2 de uma reflexão em 2θ = 40° cai em 40,1029°, e a componente Kα2 sai 0,28% mais larga em 2θ que a Kα1, porque a lei de Bragg a alarga (calculei).

**Teste do Rachinger.** O teste usa uma gaussiana de largura a meia altura 0,12° em 2θ = 40°, com o dubleto na razão 0,5 e passo h. Com o Kα2 gerado pela própria lei de Bragg (o modelo do método), a maior diferença para o Kα1 puro, em fração da altura do pico, cai com o passo: 5,3×10⁻³ com h = 0,02°, 7,1×10⁻⁴ com 0,005° e 9,0×10⁻⁵ com 0,0025°. Com o Kα2 como cópia deslocada do Kα1, de mesma largura, o resíduo para em cerca de 1×10⁻³ (1,0×10⁻³ com h = 0,00125°), porque a cópia não tem o alargamento de 0,28%. O primeiro caso testa a implementação, e o segundo mostra o erro com um dubleto mais parecido com o real. Ruído branco sai cerca de 10% maior (ganho de 1,10 ± 0,02 em 20 sorteios, com h = 0,01°), abaixo dos 1,155 de 1/√(1 − R²) que valeriam sem a interpolação linear (a causa da diferença é dedução minha). O app usa o Rachinger para ver e comparar e ajusta o dubleto para medir largura (seção 12).

**Fonte.** Rachinger, J. Sci. Instrum. 25 (1948) 254 (de memória; a conferir). O app pede λ1, λ2 e R ao usuário e não os supõe (seção 12); os do Cu acima são só de teste.

**Caglioti (largura instrumental, DRX).** FWHM² = U·tan²θ + V·tanθ + W, com θ a metade de 2θ, FWHM em graus de 2θ e U, V e W em graus ao quadrado. A fórmula é linear em U, V e W quando a variável é FWHM², e o ajuste a um padrão é, portanto, de mínimos quadrados lineares de (tan²θ, tanθ, 1) contra FWHM². Teste sintético: sete ângulos de 28,44° a 94,95° em 2θ (ângulos de exemplo, não medidas) com U = 0,0120, V = −0,0080 e W = 0,0045 devolveram os três parâmetros com erro relativo máximo de 1,1×10⁻¹⁵. O mínimo da função fica em tan θ = −V/(2U): aqui 2θ = 36,87° e FWHM = 0,0563°. O erro mais provável de implementação é usar tan(2θ) no lugar de tan θ, e nos mesmos dados isso deixa um resíduo de 1,0×10⁻³ (raiz do erro quadrático médio, em graus ao quadrado) que o ajuste certo não tem. Onde FWHM² fica negativo, a largura instrumental não existe: com U = −0,002, V = 0 e W = 0,003, isso acontece acima de 2θ = 101,5°. O app avisa e deixa a largura vazia nesses ângulos, sem cortar em zero em silêncio (dedução minha), e grava a fórmula e a unidade junto dos parâmetros, porque outros programas usam outras unidades, como centigraus ao quadrado (a conferir).

**Fonte.** Caglioti, Paoletti e Ricci, Nucl. Instrum. 3 (1958) 223 (de memória; a conferir).

**Thompson–Cox–Hastings (pseudo-Voigt, DRX).** A pseudo-Voigt é a mistura η·L + (1 − η)·G de uma lorentziana e uma gaussiana de área 1 e de mesma largura a meia altura Γ. A relação TCH dá Γ e η a partir das larguras Γ\_G e Γ\_L das duas componentes, como na seção 12. No bloco, o separador decimal é o ponto, como no código:

```text
Γ⁵ = Γ_G⁵ + 2.69269·Γ_G⁴·Γ_L + 2.42843·Γ_G³·Γ_L² + 4.47163·Γ_G²·Γ_L³ + 0.07842·Γ_G·Γ_L⁴ + Γ_L⁵
η  = 1.36603·(Γ_L/Γ) − 0.47719·(Γ_L/Γ)² + 0.11116·(Γ_L/Γ)³
L(x)  = (2/(π·Γ)) / (1 + 4·(x/Γ)²)
G(x)  = (2/Γ)·√(ln 2/π)·exp(−4·ln 2·(x/Γ)²)
pV(x) = η·L(x) + (1 − η)·G(x)
```

O app só usa o sentido de Γ\_G e Γ\_L para Γ e η, o único com fórmula direta; o inverso pede solução numérica (dedução minha). Comparei com a Voigt exata, calculada pela função de Faddeeva (`scipy.special.wofz`), com as duas de área 1. A largura Γ difere da largura a meia altura da Voigt em até 0,43% (25 razões Γ\_L/(Γ\_G + Γ\_L) de 0,02 a 0,98, com o pior caso perto de 0,3). A forma, com Γ e η do TCH, difere em até 1,25% da altura do pico (11 razões, de 0 a 1, com o pior caso em 0,5). Mesmo com a largura exata da Voigt e o melhor η possível para cada razão (9 razões), a diferença máxima é 0,62%; o que passa disso vem da aproximação do TCH (dedução minha).

Os limites conferem. Com Γ\_L = 0, o resultado é Γ = Γ\_G e η = 0. Com Γ\_G = 0, é Γ = Γ\_L e η = 1,36603 − 0,47719 + 0,11116 = 1,00000, o que checa os três coeficientes de η, porque um dígito trocado quebraria a soma. Os quatro coeficientes internos de Γ⁵ não têm checagem por limite: o erro de 0,43% contra a Voigt exata exclui um erro grosseiro, mas não um dígito final trocado. Por isso o app escreve “pseudo-Voigt (TCH)” e nunca “Voigt”, e a tolerância dos testes de forma contra a Voigt exata parte dos números acima (dedução minha), a fixar quando o ajuste de perfil entrar na Fase 2.

**Fonte.** Thompson, Cox e Hastings, J. Appl. Cryst. 20 (1987) 79 (de memória; a conferir). Os quatro coeficientes de Γ⁵ diferentes de 1 e os três de η também são de memória.

**Autodeconvolução de Fourier (Kauppinen, IV).** A transformada de Fourier de uma banda lorentziana de meia largura a meia altura γ (em cm⁻¹) decai como exp(−2π·γ·|x|), com x a diferença de caminho óptico em cm. A autodeconvolução multiplica a transformada do espectro por exp(+2π·γ′·|x|), com γ′ escolhido pelo usuário perto da meia largura das bandas, e por uma função de apodização que corta o ruído amplificado por esse fator; a transformada inversa devolve bandas mais estreitas. Calculei a integral numérica da transformada de uma lorentziana de γ = 7 cm⁻¹ e comparei com exp(−2π·γ·x): coincidem em oito casas em x = 0,01, 0,05 e 0,2 cm (0,64415044, 0,11090128 e 0,00015127). O fator cresce depressa: com x máximo de 0,25 cm (resolução de 4 cm⁻¹) e γ′ = 7 cm⁻¹, chega a cerca de 6×10⁴ (calculei), e por isso a apodização não é opcional. Como na seção 12, o app usa o resultado só para sugerir posições e larguras iniciais do ajuste de bandas, mostra a curva como auxiliar e nunca a grava como dado, porque ela tem lóbulos laterais e depende de γ′ e da apodização (dedução minha). A forma da apodização e os valores padrão de γ′ ficam a decidir quando o módulo de IV chegar à deconvolução de bandas, na Fase 2 (a conferir).

**Fonte.** Kauppinen, Moffatt, Mantsch e Cameron, Appl. Spectrosc. 35 (1981) 271 (de memória; a conferir).

**Deacon e Phillips (carboxilatos, IV).** Não há fórmula além de Δν = ν\_as(COO⁻) − ν\_s(COO⁻), calculada para o complexo e para o sal iônico do mesmo ligante que o usuário informa. O app mostra os dois Δν e a diferença entre eles; não classifica o modo de coordenação (monodentado, quelato ou ponte) e não usa limites numéricos. Pelo que lembro, o critério é qualitativo e compara o Δν do complexo com o do sal iônico (de memória; a conferir). Teste, com números de exemplo: ν\_as = 1580 cm⁻¹ e ν\_s = 1415 cm⁻¹ dão Δν = 165 cm⁻¹, e a diferença para um sal iônico de Δν = 160 cm⁻¹ é 5 cm⁻¹.

**Fonte.** Deacon e Phillips, Coord. Chem. Rev. 33 (1980) 227 (de memória; a conferir).

**Quantil de Hyndman e Fan, tipo 7 (`quantile`, E.1).** Com os valores da coluna em ordem crescente, x(1) ≤ … ≤ x(n), e p entre 0 e 1, h = (n − 1)·p + 1, e o quantil é x(⌊h⌋) + (h − ⌊h⌋)·(x(⌊h⌋ + 1) − x(⌊h⌋)), com x(n) quando h = n. Para `quantile([1; 1; 3; 4; 5], 0.3)`, h = 2,2 e o resultado é 1 + 0,2·(3 − 1) = 1,4. Comparei com `numpy.quantile(…, method='linear')` em 5.000 casos aleatórios (n de 1 a 59, com p também igual a 0, 0,5 e 1): a maior diferença relativa (com o denominador no mínimo 1) foi 5,3×10⁻¹⁵. O documento do bootstrap de Hopt (lido em 22/11/2026) também usa “interpolação linear tipo 7” nos quantis do intervalo; se o código do HTML seguir isso, os dois coincidem (a conferir no código).

**Fonte.** Hyndman e Fan, Am. Statistician 50 (1996) 361 (de memória; a conferir).

**Regressão de York (reta com incerteza em x e em y, Fase 2).** Com wx = 1/sx² e wy = 1/sy² por ponto, a correlação r entre os erros de x e de y (0 quando não há) e al = √(wx·wy), a forma iterativa que o app implementará, a de York e colegas na versão que lembro, é:

```text
W  = wx·wy / (wx + b²·wy − 2·b·r·al)
X̄ = ΣW·X / ΣW,   Ȳ = ΣW·Y / ΣW,   U = X − X̄,   V = Y − Ȳ
β  = W·[U/wy + b·V/wx − (b·U + V)·r/al]
b  = Σ(W·β·V) / Σ(W·β·U)        repete até b convergir; início: a inclinação de mínimos quadrados
a  = Ȳ − b·X̄
x  = X̄ + β,   x̄ = ΣW·x / ΣW,   u = x − x̄
sb² = 1 / Σ(W·u²),   sa² = 1/ΣW + x̄²·sb²
S  = Σ(W·(Y − a − b·X)²)         soma ponderada dos resíduos; reduzida: S/(n − 2)
```

**Caso publicado.** Os dez pontos de Pearson com os pesos de York, como os lembro (a conferir no artigo):

| i | x | y | wx | wy |
| --- | --- | --- | --- | --- |
| 1 | 0 | 5,9 | 1000 | 1 |
| 2 | 0,9 | 5,4 | 1000 | 1,8 |
| 3 | 1,8 | 4,4 | 500 | 4 |
| 4 | 2,6 | 4,6 | 800 | 8 |
| 5 | 3,3 | 3,5 | 200 | 20 |
| 6 | 4,4 | 3,7 | 80 | 20 |
| 7 | 5,2 | 2,8 | 60 | 70 |
| 8 | 6,1 | 2,8 | 20 | 70 |
| 9 | 6,5 | 2,4 | 1,8 | 100 |
| 10 | 7,4 | 1,5 | 1 | 500 |

Com r = 0, o algoritmo convergiu em 10 iterações para inclinação −0,48053 e intercepto 5,47991 (calculei). Os quatro algarismos que lembro da literatura, −0,4805 e 5,4799, coincidem, e o S/(n − 2) = 1,483 que calculei (com S = 11,866) coincide com o 1,48 que lembro. Os erros padrão que calculei foram 0,0580 para a inclinação e 0,2950 para o intercepto, ou 0,0706 e 0,359 depois de multiplicados por √(S/(n − 2)) = 1,218. Não consegui conferir nenhum dos dois pares com a publicação, e qual deles vale também fica a conferir.

Como a lembrança dos dados e dos resultados pode estar errada, conferi o algoritmo por três identidades que não dependem dela, nos mesmos dados. Primeira, com x exato (wx = 10¹⁴), inclinação e intercepto coincidem com os de mínimos quadrados ponderados do `numpy.polyfit` (diferenças de 2,9×10⁻¹⁴ e 1,2×10⁻¹³). Segunda, trocar x por y e wx por wy dá a inclinação 1/b (diferença 0) e o intercepto −a/b (diferença 1,8×10⁻¹⁵). Terceira, com pesos iguais e r = 0, a reta é a da regressão ortogonal calculada por SVD (diferenças de 2,2×10⁻¹⁶ e 8,9×10⁻¹⁶). Com r = 0,5 em todos os pontos o algoritmo também converge (inclinação −0,4929), mas esse caso só mostra que o termo de correlação roda; não o verifiquei contra uma fonte.

O app mostra a, b, os dois erros padrão, S/(n − 2) e o número de iterações, e não reescala os erros em silêncio: se a fonte recomenda multiplicá-los por √(S/(n − 2)) quando os pesos são incertos, isso fica a decidir (a conferir). Pede pelo menos três pontos (n − 2 maior que 0) e recusa x todos iguais (dedução minha).

**Fonte.** York, Can. J. Phys. 44 (1966) 1079, e York, Evensen, Martínez e Delgado, Am. J. Phys. 72 (2004) 367 (de memória; a conferir). Os dados são de Pearson (1901).

**Scherrer e Williamson–Hall (DRX).** As fórmulas estão na seção 12; aqui ficam dois casos de teste. Scherrer: com λ = 0,15406 nm, 2θ = 40°, β = 0,20° (0,0034907 rad) e K = 0,94, D = K·λ/(β·cos θ) = 44,15 nm, ou 441,5 Å (calculei). Williamson–Hall sintético: com D = 50 nm, ε = 0,001, K = 0,94 e λ = 0,15406 nm, gerei β = K·λ/(D·cos θ) + 4·ε·tan θ em seis reflexões (2θ de 28,44° a 88,03°, ângulos de exemplo), e a regressão de β·cos θ contra 4·sen θ devolveu inclinação 0,0010000000000000007 e intercepto 0,002896328, de onde D = 50,00000000000004 nm: a identidade algébrica se reproduz até o último algarismo. Aplicar Scherrer só ao primeiro pico desses mesmos dados, ignorando a deformação, daria 37,3 nm, 25% abaixo dos 50 nm, e é um dos motivos de a tabela de resultados registrar o método e a largura usada (seção 12).

**Fonte.** Langford e Wilson, J. Appl. Cryst. 11 (1978) 102 (páginas a conferir, como na seção 12). Os valores de K estão na seção 12.

**Gerador `rng-v1` (seção 9).** O documento do bootstrap de Hopt, de 15/10/2026 (lido em 22/11/2026), define o gerador do HTML como xorshift32 com semente inteira não nula de 32 bits e Box–Muller com dois uniformes por normal, e diz que o algoritmo e a versão constam da saída. Ele não diz o trio de deslocamentos, a conversão do inteiro em uniforme, o tratamento de um uniforme igual a 0 no logaritmo nem o destino do segundo valor de cada par de Box–Muller. Esses quatro detalhes estão no código congelado do HTML (o documento lista `src/field-bootstrap.js` entre as fontes novas do bootstrap, e onde fica o gerador é a conferir), que não consultei para este plano. Por isso o caso dourado do `rng-v1` não pode ser escrito aqui. Antes da reimplementação, alguém roda o HTML com uma semente fixa e grava os primeiros 20 inteiros, os 20 uniformes e as 20 normais; o teste dos dois motores compara os inteiros bit a bit (é aritmética de inteiros), os uniformes também bit a bit se a conversão for uma divisão por potência de 2 (então exata em dupla precisão) e as normais com tolerância relativa, porque o logaritmo e o cosseno podem diferir nos últimos bits (dedução minha; a tolerância fica a definir).

**Resumo do apêndice E (E.2 e E.3).** Cada linha diz onde a fórmula entra, o que eu calculei e o que continua sem conferência na fonte.

| Fórmula | Onde entra | O que calculei | O que fica a conferir |
| --- | --- | --- | --- |
| Savitzky–Golay | `smooth` e derivada; IV e DRX | Coeficientes exatos contra o SciPy (7,2×10⁻¹⁶); polinômio reproduzido nas bordas (5,7×10⁻¹⁴) | Artigo de 1964 e a correção de 1972; bordas do `movingAverage` do HTML |
| Rachinger | DRX, remoção de Kα2 | Resíduo de 9,0×10⁻⁵ da altura com h = 0,0025° (Kα2 pela lei de Bragg); ganho de ruído 1,10 | Artigo de 1948; λ1, λ2 e R do equipamento |
| Caglioti | DRX, largura instrumental | U, V e W recuperados com erro de 1,1×10⁻¹⁵; mínimo em tan θ = −V/(2U) | Artigo de 1958; unidades de outros programas |
| Thompson–Cox–Hastings | DRX, pseudo-Voigt | Largura a 0,43% e forma a 1,25% da Voigt exata; η = 1 no limite lorentziano | Artigo de 1987 e os quatro coeficientes internos de Γ⁵ |
| Kauppinen (FSD) | IV, sugestão de bandas | Transformada da lorentziana igual a exp(−2π·γ·x), para x maior ou igual a 0, em oito casas; fator de 6×10⁴ no fim do interferograma | Artigo de 1981; apodização e γ′ padrão |
| Deacon e Phillips | IV, carboxilatos | Só a conta de Δν (165 e 160 cm⁻¹ dão diferença de 5 cm⁻¹) | Artigo de 1980 e o critério qualitativo |
| Quantil tipo 7 | Linguagem de fórmulas (E.1) | 5.000 casos contra o NumPy: 5,3×10⁻¹⁵ | Artigo de 1996; o código do HTML |
| York | Regressão com erro em x e em y (Fase 2) | Três identidades (até 1,2×10⁻¹³); inclinação e intercepto do caso de Pearson | Artigos de 1966 e 2004; dados, pesos e erros padrão; reescala por √(S/(n − 2)) |
| Scherrer e Williamson–Hall | DRX | D = 44,15 nm no exemplo; regressão recupera D = 50 nm e ε = 0,001 no sintético | Páginas de Langford e Wilson; valores de K (seção 12) |
| AIC, AICc e BIC | Comparação de modelos (Fase 2) | Nove valores contra a conta com 60 dígitos (2,9×10⁻¹⁶); constante N(1 + ln 2π) | Quatro citações; regra N/k < 40; forma com σ conhecido |
| `rng-v1` | Bootstrap (seção 9) | Nada: os detalhes estão no código do HTML | Deslocamentos, conversão em uniforme, uniforme igual a 0 e segundo valor de Box–Muller |

**O que ficou a conferir no apêndice E.** A lista abaixo entra na pendência K, junto com as dos apêndices anteriores:

- **Vazios e erros no ECMAScript.** A especificação não garante preservar os bits de um NaN, e por isso o plano usa `Float64Array` mais `Uint8Array` de estado; confirmo no spike F1-2 (E.1).
- **Funções transcendentes, tolerâncias e tetos.** Quanto `exp`, `sin`, `erf` e outras diferem entre o motor TypeScript e o C++, a tolerância relativa (10⁻¹² é proposta minha) e os tetos de comprimento do texto, profundidade da árvore e tamanho dos vetores: spike F1-2.
- **Pasta dos casos dourados.** O lugar exato dos casos de E.1, E.2 e E.3 (spike F1-2 e Fase 2).
- **Segundo oráculo da gramática.** A comparação com o math.js (seção 11) ainda não foi feita.
- **Média móvel do HTML.** O tratamento das bordas do `movingAverage` define se `smooth(y, 'ma', w)` entra na v1 (E.1 e E.3).
- **Digama.** A derivada de `gamma` só entra quando a função digama estiver implementada e testada (E.1).
- **Citações.** Todas as de E.2 e E.3 são de memória: Akaike (1974), Schwarz (1978), Hurvich e Tsai (1989), Burnham e Anderson (2002), Savitzky e Golay (1964), Steinier e colegas (1972), Rachinger (1948), Caglioti e colegas (1958), Thompson e colegas (1987), Kauppinen e colegas (1981), Deacon e Phillips (1980), Hyndman e Fan (1996), York (1966) e York e colegas (2004), Langford e Wilson (1978) e Pearson (1901).
- **Números de memória.** Os sete coeficientes do TCH (quatro de Γ⁵ e três de η), os comprimentos de onda e a razão do Cu no Rachinger, e os dados e pesos de Pearson e York.
- **Erros padrão do York.** Quais valem (com ou sem a escala √(S/(n − 2))) e os valores publicados.
- **Critérios de informação.** A regra de N/k abaixo de cerca de 40, a forma com σ conhecido (χ² mais 2p), a extensão dos pesos de Akaike ao AICc (dedução minha) e a convenção k = p + 1 no programa de referência.
- **Caglioti.** As unidades usadas por outros programas.
- **Gerador `rng-v1`.** Os quatro detalhes que o documento do bootstrap não traz e onde ficam no código do HTML.

### F. Constantes físicas, conversões e testes de aceite

O apêndice F reúne o que as seções 11, 13, 15, 16 e 17 deixam para cá: a política de edição das constantes e o formato da tabela (F.1), os valores da CODATA 2022 e da 2018 lado a lado (F.2), as conversões de unidades que a função `conv` aceita (F.3), os números do plano que dependem das constantes (F.4) e os testes de aceite (F.5). Os valores vêm das tabelas de constantes do SciPy 1.18.1 (as de 2018 e de 2022, que são internas ao pacote e podem mudar de nome), e eu os comparei com duas páginas do NIST que li por WebFetch em 23/11/2026: o cartaz da edição 2022 (`wall_2022.pdf`), onde li as nove constantes medidas, h, kB, NA, e, R, F e c2, e o cartão de bolso da edição 2018 (`wallet_2018.pdf`), onde li sete das nove medidas, h, kB, NA, e e R (ele não traz μN nem o fator g do elétron). O cartaz de 2018 (`wall_2018.pdf`) não pôde ser lido (erro do servidor). O WebFetch devolve um resumo e não o texto integral, então essa comparação é um indício, a conferir nas páginas. **Calculei** tudo o que tem número em Python 3.13, NumPy 2.5.3 e SciPy 1.18.1, de 22 a 24/11/2026; o que não calculei ou não li está dito.

#### F.1 Política de edição e formato da tabela

**Recomendo congelar uma tabela `const-v1` com as duas edições da CODATA, usar a de 2022 como padrão dos projetos novos e gravar a edição em cada projeto e em cada resultado.** A escolha pesa pouco na ciência e muito na rastreabilidade. Dos 23 números do plano que dependem das constantes medidas (21 grandezas, F.4), a maior diferença entre as edições é 2,7×10⁻⁹ em valor relativo, contra incertezas relativas de g de 8×10⁻⁷ a 1,5×10⁻³ na seção 15 (as incertezas de g, de 1,6×10⁻⁶ a 0,0030, divididas por 2,0023; dedução minha). Mas a diferença entre as duas edições é de 4,25 a 4,56 incertezas padrão de 2022 em todas as nove constantes medidas (F.2), e quem abrir um projeto daqui a três anos precisa saber com que valores o resultado saiu. A edição de 2022 é a mais recente que encontrei nas páginas do NIST que li, e a de 2018 fica para reproduzir contas antigas e as do plano. A edição padrão é uma decisão do usuário: ela está na tabela da Fase 1 da seção 24, com a referência F.1, e “aceito os padrões” vale como resposta.

- **Um esquema, dois conjuntos.** `const-v1` é o formato da tabela e da função `const`; 2018 e 2022 são conjuntos de valores dentro dele. Uma edição nova entra como conjunto novo, sem mudar a versão da linguagem de fórmulas, e corrigir um valor de um conjunto já publicado exige `const-v2`. Pelo que lembro, a CODATA publica a cada quatro anos (2014, 2018, 2022), então uma edição de 2026 deve vir depois (a conferir).
- **A edição é do projeto.** Ela fica nos metadados do arquivo `.plotfast`, e `const('muB')` usa a edição do projeto. A função tem um só argumento (E.1), e escolher a edição dentro da fórmula deixaria duas colunas do mesmo projeto com edições diferentes, sem aviso (dedução minha).
- **Cada resultado grava a edição e o hash da tabela.** Os campos `const_edition` e `const_hash` entram na proveniência do resultado (seção 5). Um projeto aberto com uma tabela de hash diferente da gravada mostra um aviso e não muda nada (TC-11).
- **Trocar de edição é um passo registrado.** “Recalcular com outra edição” cria resultados novos ao lado dos antigos e mostra a maior diferença relativa por grandeza (TC-10). O app não reescreve resultado existente nem troca a edição de um projeto aberto em silêncio, como a seção 13 já exige (“uma mudança de versão registrada, não uma correção silenciosa”).
- **As exatas são iguais nas duas edições.** As dez constantes da primeira tabela de F.2 são definidas pelo SI de 2019 ou decorrem delas sem medida, e têm o mesmo valor nas duas edições (TC-1). Tudo o que o plano calcula só com elas, como as conversões de energia, kT, R ln(2S + 1), as populações de Boltzmann e o volume molar, não muda ao trocar de edição.
- **A incerteza das constantes não entra na conta.** A tabela guarda a incerteza padrão, mas o app não a propaga: a de μB é 3,1×10⁻¹⁰ em valor relativo (2022), cerca de 4,7×10⁵ vezes menor que o erro de 0,05 mT em 339 mT (1,5×10⁻⁴) da seção 15 (calculei). Um módulo que precise propagá-la, por exemplo com padrões de frequência, a pede como opção própria (dedução minha).
- **O fator g do elétron entra pelo módulo.** CODATA, NIST e SciPy publicam esse fator com sinal negativo (−2,00231930436092 em 2022). O registro guarda o módulo, porque a espectroscopia de EPR usa g positivo, e anota o sinal da CODATA no campo informativo `codata_sign` (dedução minha; a conferir num livro-texto de EPR). O TC-14 confere o módulo e o campo.
- **O HTML não tem tabela nem edição.** Por busca de texto em 23/11/2026 no `PlotFast.html` anexado (não o li inteiro), achei três constantes soltas: `5585` para N μB em M/Nβ, `0.6950348` para K em cm⁻¹ e a conta `Math.sqrt(8 * C)` para μef; pode haver outras que a minha busca não pegou (a conferir). Eles divergem da tabela em 1,1×10⁻⁵, 7,0×10⁻¹⁰ e 2,0×10⁻⁴ (F.4), e os testes de paridade com o HTML levam isso em conta (TC-12).

O formato de cada edição é um arquivo JSON. No bloco, o separador decimal é o ponto, como no código:

```json
{
  "schema": "const-v1",
  "edition": "2022",
  "source": "CODATA 2022, tabela de texto do NIST",
  "constants": [
    { "id": "muB", "name": "Bohr magneton", "unit": "J/T",
      "value": "9.2740100657e-24", "u": "2.9e-33", "exact": false },
    { "id": "ge", "name": "electron g factor, magnitude", "unit": "1",
      "value": "2.00231930436092", "u": "3.6e-13", "exact": false,
      "codata_sign": "-" },
    { "id": "kB", "name": "Boltzmann constant", "unit": "J/K",
      "value": "1.380649e-23", "u": null, "exact": true }
  ]
}
```

O valor é uma cadeia decimal com todos os algarismos publicados, lida como o binary64 mais próximo, para que os dois motores partam da mesma entrada (TC-3). As exatas derivadas (ħ, R, F e c2) são calculadas na geração, em precisão estendida, a partir das cinco definidas, e não digitadas. Os arquivos `const-v1.2018.json` e `const-v1.2022.json` ficam em `packages/core/constants/`; um script em `oracle/` os gera a partir da tabela de texto do NIST (endereço a conferir) e ninguém os edita à mão.

#### F.2 Constantes registradas

**Exatas.** São as definidas pelo SI de 2019 e as que decorrem delas. Na tabela do SciPy as dez são idênticas nas duas edições, e R = NA·kB, F = NA·e, c2 = h·c/kB e ħ = h/(2π) deram diferença relativa 0 em binary64 (calculei); o TC-2 repete a conta em precisão estendida. No cartaz de 2022 li h, kB, NA e e com a marca “(exact)”, e R, F e c2 com reticências depois dos algarismos e sem incerteza, em acordo com os valores abaixo (indício).

| Nome em `const()` | Grandeza | Unidade | Valor (igual em 2018 e 2022) | Origem |
| --- | --- | --- | --- | --- |
| `c` | velocidade da luz no vácuo | m/s | 299.792.458 | definição do SI |
| `h` | constante de Planck | J·s | 6,62607015×10⁻³⁴ | definição do SI |
| `hbar` | h/(2π) | J·s | 1,054571817646×10⁻³⁴ | h/(2π) |
| `e` | carga elementar | C | 1,602176634×10⁻¹⁹ | definição do SI |
| `kB` | constante de Boltzmann | J/K | 1,380649×10⁻²³ | definição do SI |
| `NA` | constante de Avogadro | 1/mol | 6,02214076×10²³ | definição do SI |
| `R` | constante molar dos gases | J/(mol·K) | 8,31446261815324 | NA·kB |
| `F` | constante de Faraday | C/mol | 96.485,33212331 | NA·e |
| `c2` | segunda constante de radiação | m·K | 1,438776877504×10⁻² | h·c/kB |
| `atm` | atmosfera padrão | Pa | 101.325 | valor convencional |

**Medidas.** Os números entre parênteses são a incerteza padrão nos últimos algarismos, como na CODATA. A diferença relativa é (2022 − 2018)/2018, e a última coluna divide a diferença pela incerteza padrão de 2022, só para dar a escala: as duas edições não são independentes, então isso não é um teste estatístico (dedução minha).

| Nome em `const()` | Grandeza | CODATA 2022 | CODATA 2018 | Diferença relativa | Diferença em incertezas de 2022 |
| --- | --- | --- | --- | --- | --- |
| `muB` | magneton de Bohr (J/T) | 9,2740100657(29)×10⁻²⁴ | 9,2740100783(28)×10⁻²⁴ | −1,36×10⁻⁹ | −4,34 |
| `muN` | magneton nuclear (J/T) | 5,0507837393(16)×10⁻²⁷ | 5,0507837461(15)×10⁻²⁷ | −1,35×10⁻⁹ | −4,25 |
| `ge` | fator g do elétron, módulo | 2,00231930436092(36) | 2,00231930436256(35) | −8,19×10⁻¹³ | −4,56 |
| `me` | massa do elétron (kg) | 9,1093837139(28)×10⁻³¹ | 9,1093837015(28)×10⁻³¹ | +1,36×10⁻⁹ | +4,43 |
| `mp` | massa do próton (kg) | 1,67262192595(52)×10⁻²⁷ | 1,67262192369(51)×10⁻²⁷ | +1,35×10⁻⁹ | +4,35 |
| `amu` | constante de massa atômica (kg) | 1,66053906892(52)×10⁻²⁷ | 1,66053906660(50)×10⁻²⁷ | +1,40×10⁻⁹ | +4,46 |
| `mu0` | permeabilidade do vácuo (N/A²) | 1,25663706127(20)×10⁻⁶ | 1,25663706212(19)×10⁻⁶ | −6,76×10⁻¹⁰ | −4,25 |
| `eps0` | permitividade do vácuo (F/m) | 8,8541878188(14)×10⁻¹² | 8,8541878128(13)×10⁻¹² | +6,78×10⁻¹⁰ | +4,29 |
| `alpha` | constante de estrutura fina | 7,2973525643(11)×10⁻³ | 7,2973525693(11)×10⁻³ | −6,85×10⁻¹⁰ | −4,55 |

Os valores de 2022 conferem com o cartaz do NIST em todos os algarismos e na incerteza, nas nove constantes, e os de 2018 conferem com o cartão de bolso em sete (μB, me, mp, amu, μ0, ε0 e α); os de μN e g de 2018 vêm só do SciPy (indício, a conferir). Duas observações. Primeira, a diferença de 4,25 a 4,56 incertezas de 2022 aparece nas nove constantes, o que sugere uma causa comum; a hipótese que me ocorre é a constante de estrutura fina, de que as outras dependem, mas não li o relatório da CODATA (hipótese minha). Segunda, em valor relativo a diferença é pequena, no máximo 1,4×10⁻⁹ (calculei), e as incertezas relativas de 2022 vão de 1,8×10⁻¹³ (g) a 3,2×10⁻¹⁰ (μN). O TC-4 repete a comparação com a tabela de texto do NIST (F.5).

#### F.3 Conversões de unidades (`conv`)

**Recomendo que `conv` faça só conversões proporcionais entre unidades de uma mesma família, com um fator constante por par ordenado, e que recuse todo o resto com uma mensagem que traga a conta certa.** É o que a tabela de funções de E.1 pede: nas derivadas dos modelos, `conv` é um fator constante. Os dois nomes de unidade são textos entre aspas simples, em ASCII e com diferença entre maiúscula e minúscula (`'mT'` é mili-tesla). Unidade ou constante que não existe é erro da fórmula inteira (E.1), com a posição e uma sugestão. Fora isso, a célula vazia entra e sai vazia, o erro marcado entra e sai como erro, e uma multiplicação que passa do maior número finito dá erro marcado de estouro (`conv(1e300, 'J', 'eV')` estoura; verifiquei em Python); o TC-9 confere esses três casos. A lista abaixo é o ponto de partida da Fase 1 (dedução minha): são 40 unidades em dez famílias, e cada unidade é uma linha de dados em `units-v1.json`.

| Família | Unidades (nomes em `conv`) | Relação entre elas | Observação |
| --- | --- | --- | --- |
| Energia e equivalentes | `J`, `eV`, `meV`, `cm-1`, `K`, `Hz`, `kHz`, `MHz`, `GHz`, `THz`, `J/mol`, `kJ/mol` | Fatores de h, c, e, kB e NA, todos exatos | 12 unidades e 132 pares ordenados; `K` vale kB (em J) e `cm-1` vale h·c·100 (em J); `nm` fica de fora |
| Campo magnético | `T`, `mT`, `G`, `Oe` | 1 mT = 10⁻³ T; 1 G = 1 Oe = 10⁻⁴ T | `Oe` vale 10⁻⁴ T porque B = μ0·H no vácuo, com μ0 = 4π×10⁻⁷ |
| Momento magnético | `emu`, `Am2` | 1 emu = 10⁻³ A·m² |  |
| Magnetização por massa | `emu/g`, `Am2/kg` | 1 emu/g = 1 A·m²/kg |  |
| Magnetização por volume | `emu/cm3`, `A/m` | 1 emu/cm³ = 10³ A/m | `A/m` vale só para a magnetização; para o campo H, 1 Oe = 1000/(4π) A/m, que se escreve na fórmula |
| Momento molar | `emu/mol`, `Am2/mol` | 1 emu/mol = 10⁻³ A·m²/mol |  |
| Susceptibilidade molar | `cm3/mol`, `m3/mol` | 1 cm³/mol (cgs) = 4π×10⁻⁶ m³/mol (SI) |  |
| Susceptibilidade mássica | `cm3/g`, `m3/kg` | 1 cm³/g (cgs) = 4π×10⁻³ m³/kg (SI) |  |
| Pressão | `Pa`, `kPa`, `bar`, `atm`, `Torr` | 1 atm = 101.325 Pa; 1 bar = 10⁵ Pa; 1 Torr = 101.325/760 Pa | Todas exatas |
| Comprimento | `m`, `cm`, `mm`, `um`, `nm`, `pm`, `Ang` | 1 Å = 10⁻¹⁰ m | Todas exatas |

Unidade nova entra como dado, com teste, sem mudar a versão da linguagem; corrigir um fator já publicado exige `units-v2`, como nas constantes (F.1). O arquivo é escrito à mão, e a expressão `to_base` de cada unidade diz quanto ela vale na unidade-base da família (o joule na energia e o cm³/mol na susceptibilidade molar). O bloco mostra um recorte, com 9 das 40 unidades:

```json
{
  "schema": "units-v1",
  "families": [
    { "id": "energy",
      "units": [
        { "id": "J",      "to_base": "1" },
        { "id": "eV",     "to_base": "const('e')" },
        { "id": "meV",    "to_base": "const('e') * 1e-3" },
        { "id": "cm-1",   "to_base": "const('h') * const('c') * 100",
          "aliases": ["1/cm", "cm^-1"] },
        { "id": "K",      "to_base": "const('kB')" },
        { "id": "Hz",     "to_base": "const('h')" },
        { "id": "kJ/mol", "to_base": "1e3 / const('NA')" }
      ] },
    { "id": "susceptibility_molar",
      "units": [
        { "id": "cm3/mol", "to_base": "1" },
        { "id": "m3/mol",  "to_base": "1e6 / (4 * pi)" }
      ] }
  ],
  "refuse": [
    { "units": ["degC", "degF"], "reason": "temperature_scale" }
  ]
}
```

- **Um fator por par ordenado, gerado uma vez.** Um script em `oracle/` lê `units-v1.json`, calcula cada fator de A para B como a razão dos `to_base` em precisão estendida (a medição abaixo usou 80 dígitos decimais), arredonda ao binary64 mais próximo e grava `units-v1.factors.json`, com 17 algarismos significativos, que os motores TypeScript e C++ leem como o mesmo binary64 (TC-3). `conv` é uma multiplicação por esse fator, e `conv(x, 'eV', 'eV')` devolve x sem multiplicar.
- **O que medi.** Na família da energia (12 unidades, 132 pares), numa amostra aleatória com semente fixa (20261123) de 150 valores por par, com módulo de 10⁻⁶ a 10⁶ e os dois sinais, o maior erro relativo contra o valor exato foi 2,0×10⁻¹⁶, abaixo do limite de dois arredondamentos, 2·2⁻⁵³ = 2,2×10⁻¹⁶. A ida e volta (A→B→A, com os mesmos valores) e o caminho em dois passos (A→B→C, nos 1.320 trios ordenados, com 3 valores positivos cada) ficaram em 3,1×10⁻¹⁶ no máximo, abaixo do limite de quatro arredondamentos, 4,4×10⁻¹⁶. Os limites vêm de contar arredondamentos, cada um com erro relativo de no máximo 2⁻⁵³ (dedução minha). Fazer a conta pelo joule em binary64, com os dois valores em joules arredondados, deu 3,0×10⁻¹⁶ contra o valor exato, 3,1×10⁻¹⁶ na ida e volta e 3,7×10⁻¹⁶ nos dois passos: é a mesma ordem de grandeza, e a vantagem do fator por par é limitar a dois os arredondamentos de uma conversão. A amostra é aleatória e não prova o limite; o TC-5 e o TC-6 refazem a medição, com semente fixa, e exigem que o maior erro fique abaixo desses limites.
- **Recusas com a conta pronta.** Cada recusa é erro da fórmula inteira e traz a fórmula certa, em três partes (o que aconteceu, por quê e o que fazer); o TC-8 confere o texto de cada caso. No bloco, a primeira linha de cada caso é a fórmula digitada, e as linhas recuadas são a mensagem do app:

```text
conv(x, 'nm', 'cm-1')
  'nm' e 'cm-1' não se convertem por um fator: um é o inverso do outro.
  Use: 1e7 / x

conv(x, 'GHz', 'mT')
  'GHz' (frequência) e 'mT' (campo magnético) são de famílias diferentes: a conversão depende do fator g.
  Use: 1e12 * const('h') * x / (2.0023 * const('muB'))   (troque 2.0023 pelo seu g)

conv(x, 'emu/g', 'emu/mol')
  'emu/g' e 'emu/mol' são de famílias diferentes: a conversão depende da massa molar, que o app não deduz.
  Use: x * M   (M é a massa molar em g/mol que você informou)

conv(x, 'K', 'degC')
  'degC' é uma escala de temperatura, não uma unidade proporcional.
  Use: x - 273.15   (de K para °C)

const('MuB')
  A constante 'MuB' não existe. Você quis dizer 'muB'?
```

- **O μ0 medido não entra.** As conversões entre sistemas (Oe e G para T, susceptibilidade de cgs para SI) são convenções e usam 4π, e 4π×10⁻⁷ H/m, como definição (dedução minha; a conferir numa referência de unidades). Se usassem o μ0 da tabela de constantes, o fator de `Oe` para `T` mudaria, em valor relativo, +5,4×10⁻¹⁰ com a edição 2018 e −1,3×10⁻¹⁰ com a de 2022 (calculei), e uma conversão só de unidades passaria a depender da edição. Por isso o gerador recusa um `to_base` que cite constante medida, e nenhuma conversão muda ao trocar de edição (TC-13).

**Energia: fatores e números do plano.** A primeira tabela traz os fatores de energia que o plano usa, com até 10 algarismos significativos, e a última coluna diz como o plano os mostra e em que seção (entre parênteses). A segunda refaz as contas do plano que só usam constantes exatas.

| Conversão | Fator calculado | No plano (seção) |
| --- | --- | --- |
| hc em eV·nm | 1239,841984 | 1239,84198 (16) |
| 1 eV em cm⁻¹ | 8065,543937 | 8065,5439 (16) e 8.065,544 (17) |
| 1 eV em K | 11604,51812 | 11604,518 (16) |
| 1 eV em kJ/mol | 96,48533212 | 96,4853 (17) |
| 1 cm⁻¹ em eV | 1,239841984×10⁻⁴ | 1,239842×10⁻⁴ (16) |
| 1 cm⁻¹ em meV | 0,1239841984 | 0,123984 (13) |
| 1 cm⁻¹ em K | 1,438776878 | 1,438777 (13, 15, 16 e 17) |
| 1 cm⁻¹ em MHz | 29.979,2458 | 29.979,2458 (15); 29,9792458 GHz (17) |
| 1 cm⁻¹ em J/mol | 11,96265656 | 11,9627 (13) |
| 1 K em cm⁻¹ | 0,6950348005 | 0,695035 (16) |
| 1 K em meV | 0,08617333262 | não aparece |

| Seção | Conta | Calculei | No plano |
| --- | --- | --- | --- |
| 17 | 350 nm em cm⁻¹ e em eV | 28.571,43 e 3,542406 | 28.571,4 e 3,5424 |
| 15 | 0,1 cm⁻¹ em MHz e em K | 2.997,925 e 0,1438777 | 2.997,92 e 0,1439 |
| 16 | kT em cm⁻¹ a 10, 77, 150, 300 e 500 K | 6,950348; 53,51768; 104,2552; 208,5104; 347,5174 | 6,95; 53,52; 104,26; 208,51; 347,52 |
| 16 | Ueff de 100, 300 e 600 K em cm⁻¹ | 69,50348; 208,5104; 417,0209 | 69,5; 208,5; 417,0 |
| 17 | R ln 2 e R ln 6 em J/(mol·K) | 5,763146 e 14,89752 | 5,763 e 14,898 |
| 17 | exp(−ΔE/kT) com ΔE = 200 cm⁻¹, a 300 K e a 77 K | 0,383205 e 0,0238235 | 0,3832 e 0,0238 |
| 17 | volume molar a 273,15 K, com 101,325 kPa e com 100 kPa (L/mol) | 22,41397 e 22,71095; diferença 1,325% | 22,414 e 22,711; 1,3% |
| 14 | constante da coalescência, ln(kB·√2/(π·h)) | 22,96182 | 22,96 |

Os 32 valores que o plano mostra nas duas tabelas coincidem com os meus nos algarismos mostrados, e isso vale para as duas edições da CODATA, porque só entram constantes exatas (calculei). A busca foi por texto, em 23 e 24/11/2026, nas seções 1 a 20 e com as formas que as tabelas trazem; uma forma arredondada de outro jeito pode ter escapado (a conferir).

#### F.4 Números do plano que dependem das constantes

**Recomendo manter os números do plano como estão e travar no TC-7 que eles saem iguais, nos algarismos mostrados, com as duas edições da CODATA.** Das nove constantes medidas de F.2, só o magneton de Bohr (μB) e o fator g do elétron entram nos números que achei no plano. A diferença relativa entre as edições é 1,36×10⁻⁹ para μB e 8,2×10⁻¹³ para g, cerca de 1.700 vezes menor, então a de μB domina. São 23 números, de 21 grandezas (N μB²/(3 kB) e o coeficiente de μef aparecem com duas precisões), nas seções 13, 14, 15 e 17. Calculei cada um com as duas edições, 46 contas ao todo, e os algarismos que o plano mostra saíram iguais nas duas. A maior diferença relativa é 2,7×10⁻⁹, nas duas grandezas que levam μB ao quadrado (N μB²/(3 kB) e o C de S = 1/2), e nas outras 19 é 1,4×10⁻⁹, a diferença de μB.

A tabela traz 10 das 21 grandezas, com mais algarismos do que o plano mostra. A diferença relativa é (2022 − 2018)/2018, como em F.2.

| Seção | Grandeza | No plano | CODATA 2018 | CODATA 2022 | Diferença relativa |
| --- | --- | --- | --- | --- | --- |
| 15 | h/μB (mT/GHz) | 71,447735 | 71,44773506 | 71,44773516 | +1,36×10⁻⁹ |
| 13 | N μB (cm³ Oe/mol) | 5584,94 | 5584,939410 | 5584,939403 | −1,36×10⁻⁹ |
| 13 | N μB²/(3 kB) (cm³ K/mol) | 0,12505 | 0,1250493654 | 0,1250493650 | −2,72×10⁻⁹ |
| 13 e 14 | coeficiente de μef | 2,8279 | 2,827868785 | 2,827868789 | +1,36×10⁻⁹ |
| 15 | campo de g = ge, banda X (mT) | 338,98 | 338,9836384 | 338,9836389 | +1,36×10⁻⁹ |
| 15 | 1 mT (g = ge) em MHz | 28,0250 | 28,02495142 | 28,02495139 | −1,36×10⁻⁹ |
| 15 | 0,1 cm⁻¹ em mT (g = ge) | 106,97 | 106,9734086 | 106,9734088 | +1,36×10⁻⁹ |
| 17 | 9,5 GHz e g = 2,0023, campo (mT) | 338,99 | 338,9869066 | 338,9869070 | +1,36×10⁻⁹ |
| 15 | pó axial, B⊥ (mT) | 331,099 | 331,0992600 | 331,0992605 | +1,36×10⁻⁹ |
| 15 | ressonância (hν + D)/(g μB) (mT) | 445,957 | 445,9570470 | 445,9570476 | +1,36×10⁻⁹ |

Os outros 13 números são 11 grandezas que a tabela não traz e duas precisões a mais de grandezas que ela traz. Na seção 13: 0,125049 (N μB²/(3 kB) com seis algarismos) e 0,3751 (o C de S = 1/2 e g = 2). Na seção 14: 2,82787 (o coeficiente de μef com seis algarismos). Na seção 15: os campos de g = ge nas bandas L, S, Q e W (39,25; 124,89; 1.213,20 e 3.354,15 mT), 27,9925 MHz (1 mT com g = 2), 17,84 mT e 178,4 G (500 MHz, o A do exemplo de Cu(II)), 42,04 MHz (1,5 mT, o A do ¹⁴N), 301,668 mT (B∥ do pó axial, com g∥ = 2,250) e 232,010 mT ((hν − D)/(g μB) com S = 1). Por seção, o efeito é este:

| Seção | Números que dependem das constantes medidas | Maior diferença relativa |
| --- | --- | --- |
| 13 | N μB (5584,94), N μB²/(3 kB) (0,12505 e 0,125049), o C de S = 1/2 e g = 2 (0,3751) e o coeficiente de μef (2,8279) | 2,7×10⁻⁹ |
| 14 | O coeficiente de μef (2,8279 e 2,82787) | 1,4×10⁻⁹ |
| 15 | h/μB, os campos de ressonância e as conversões entre campo e frequência (16 números) | 1,4×10⁻⁹ |
| 17 | O campo de 9,5 GHz com g = 2,0023 (338,99 mT) | 1,4×10⁻⁹ |
| 1 a 12, 16 e 18 a 20 | Nenhum número achado | não se aplica |

**Margem em g.** Para g = 2,0023, trocar de edição muda g em 2,7×10⁻⁹ (calculei). A incerteza estatística de g na seção 15, com ΔBpp = 1 mT em 339 mT, vai de 1,6×10⁻⁶ (S/N de 300) a 4,5×10⁻⁵ (S/N de 10), de 590 a 16.500 vezes maior, e o erro de 0,05 mT no eixo de campo, que dá 3×10⁻⁴ em g, é cerca de 110.000 vezes maior. Nessa faixa a escolha da edição não decide nada (dedução minha).

**Diferenças para o HTML.** O `PlotFast.html` não tem tabela de constantes. Por busca de texto, em 23 e 24/11/2026 (não li o arquivo inteiro), achei nele três valores que o app calcula de outro jeito. A tabela traz o valor do HTML, o que sai das constantes (CODATA 2022; a de 2018 dá os mesmos algarismos) e a diferença relativa, (HTML − constantes)/constantes.

| No HTML | Valor no HTML | Com as constantes | Diferença relativa | No plano |
| --- | --- | --- | --- | --- |
| `(M * MM / mass) / 5585` | 5585 | 5584,9394 | +1,1×10⁻⁵ | 5584,94, com “5585 arredondado” (seção 13) |
| `KELVIN_TO_CM1 = 0.6950348` | 0,6950348 | 0,6950348005 | −7,0×10⁻¹⁰ | 0,695035 (seção 16) |
| `Math.sqrt(8 * C)` | 2,828427, que é √8 | 2,827869 | +2,0×10⁻⁴ | 2,8279, com “mostra 2,828 só como atalho” (seção 13) |

O divisor 5585 deixa o M/Nβ do HTML 1,1×10⁻⁵ menor que o do app, e o √8 deixa o μef do HTML 2,0×10⁻⁴ maior (calculei). O app calcula sempre com a tabela, e o TC-12 trata essas três diferenças como esperadas (F.5).

**A CCT e o c₂.** A seção 16 usa c₂ = 1,438776877×10⁻² m·K, que é h·c/kB e, por isso, igual nas duas edições (F.2). A colorimetria costuma usar 1,4388×10⁻² m·K (pelo que lembro, o valor adotado pela CIE, a conferir), 1,6×10⁻⁵ maior em valor relativo. Como T e c₂ entram na lei de Planck só pelo quociente c₂/T, a CCT muda na mesma proporção: sobe 0,10 K em 6.500 K e 0,40 K em 25.000 K (calculei). O passo da grade da seção 16 (9.000 pontos entre 500 K e 25.000 K) é 2,83 K em 6.500 K, cerca de 27 vezes maior que essa mudança. A CCT do app só toma valores da grade, então a troca do c₂ moveria o resultado de um ponto da grade em cerca de 3,7% das entradas, se as CCT caíssem ao acaso entre os pontos (dedução minha). O app usa o valor exato e não oferece o outro; quem comparar com um programa que usa 1,4388×10⁻² vê uma diferença dessa ordem.

**R na seção 14.** A conta de ΔG‡ usa R = 8,31446 J/(mol·K), que é NA·kB e exato (F.2). Com o 8,314 que muitos livros trazem, o resultado fica 5,6×10⁻⁵ menor em valor relativo. No exemplo do plano (Tc = 330 K, Δν = 100 Hz), ΔG‡ dá 66,278 kJ/mol com o valor exato e 66,274 kJ/mol com 8,314, e o plano mostra 66,3 kJ/mol nos dois casos (calculei).

**O que o TC-7 trava.** O arquivo `golden/core/plan-numbers.json` guarda, para cada um dos 23 números, a seção, o texto como o plano o escreve, a conta e o número de casas decimais (a pasta `core` é dedução minha, porque a estrutura do repositório só prevê `golden/<módulo>/`). O teste calcula cada conta com `const-v1.2018.json` e com `const-v1.2022.json`, arredonda e compara o texto com o do plano; uma diferença em qualquer dos 46 casos reprova o teste e diz qual. Uma edição nova da CODATA passa pelo mesmo teste: se ela mudar um algarismo mostrado, a PR que a traz corrige o texto do plano e a linha do registro de validação (dedução minha). Número novo do plano que dependa de μB ou de g entra no arquivo na mesma PR. A lista dos 23 vem de uma busca por texto, em 23 e 24/11/2026, nas seções 1 a 20 e com as formas que o plano usa (como 5584,94 e 0,12505); um número escrito de outro jeito pode ter escapado (a conferir).

#### F.5 Testes de aceite

**Recomendo que a política de constantes e de unidades só conte como implementada quando os 14 testes de aceite abaixo (TC-1 a TC-14) passam, todos automáticos e com as duas edições da CODATA.** Os números TC são identificadores fixos, que F.1 a F.4 já citam, e o registro de validação do núcleo (`docs/validation/core.md`, seção 19) lista cada teste com o resultado da última execução. Os valores esperados ficam em `golden/core/` e as chaves de afirmação em `claims/core.json`; a pasta `core` é dedução minha, porque o plano prevê essas pastas por módulo e o núcleo não é um módulo. Cada valor esperado vem de uma conta em precisão estendida, de um arquivo do NIST ou de uma fórmula fechada, e nunca do código testado (a regra do oráculo da seção 19).

| Teste | O que confere | Passa quando |
| --- | --- | --- |
| TC-1 | As dez constantes exatas de F.2 em `const-v1.2018.json` e `const-v1.2022.json` | As dez cadeias decimais são idênticas nos dois arquivos, e os binary64 também |
| TC-2 | ħ, R, F e c₂ de cada arquivo contra uma conta em precisão estendida (80 dígitos decimais) a partir de c, h, e, kB e NA | O valor do arquivo é o binary64 mais próximo do resultado estendido, nas duas edições |
| TC-3 | A leitura de cada cadeia decimal de `const-v1.*.json` e de `units-v1.factors.json` em TypeScript e em C++ | Os dois motores dão os mesmos 64 bits do arquivo `golden/core/binary64-bits.json`, que traz os bits em hexadecimal |
| TC-4 | Valor e incerteza de cada constante contra a tabela de texto do NIST de cada edição (endereço a conferir) | O script de `oracle/` regenera os dois arquivos a partir da tabela, e o resultado é idêntico ao do repositório; roda sob demanda e antes de cada release, porque precisa de rede |
| TC-5 | O fator de cada um dos 132 pares ordenados da família da energia contra o valor exato | Com a semente 20261123 e 150 valores por par (módulo de 10⁻⁶ a 10⁶, nos dois sinais), o maior erro relativo é menor que 2,2×10⁻¹⁶ (dois arredondamentos); medi 2,0×10⁻¹⁶ |
| TC-6 | Na família da energia, a ida e volta (A→B→A) e o caminho em dois passos (A→B→C, nos 1.320 trios ordenados) | O maior erro relativo é menor que 4,4×10⁻¹⁶ (quatro arredondamentos); medi 3,1×10⁻¹⁶ |
| TC-7 | Os 23 números do plano que dependem das constantes medidas (F.4), com as duas edições | O texto arredondado de cada um dos 46 cálculos é igual ao do plano |
| TC-8 | As cinco recusas de F.3 (`conv` e `const`), em português, inglês e espanhol | O texto existe nos três idiomas e traz o que aconteceu, o porquê e o que fazer (na constante que não existe, o que aconteceu e a sugestão); a fórmula sugerida, executada, dá o valor certo (por exemplo, `1e7 / x` com x = 500 dá 20.000 cm⁻¹, e a de GHz para mT com x = 9,5 e g = 2,0023 dá 338,99 mT) |
| TC-9 | `const` e `conv` com célula vazia, erro marcado e estouro (`conv(1e300, 'J', 'eV')`) | A célula vazia sai vazia, o erro marcado sai como erro com a mesma causa, e o estouro sai como erro marcado de estouro |
| TC-10 | “Recalcular com outra edição” num projeto gravado com a edição de 2018 | Os resultados novos aparecem ao lado dos antigos, e estes ficam com o mesmo hash; o histórico ganha um passo; desfazer remove os novos; a tela mostra a maior diferença relativa por grandeza, igual à que o teste calcula |
| TC-11 | Abrir um projeto gravado com um `const_hash` diferente do da tabela instalada | A tela mostra o aviso, e nenhum resultado nem parâmetro do projeto muda |
| TC-12 | As contas que dependem das constantes, no app e no HTML, com os mesmos arquivos de teste | A diferença relativa do resultado do HTML em relação ao do app é a que F.4 prevê para a edição em uso (−1,085×10⁻⁵ em M/Nβ, −7,0×10⁻¹⁰ em K para cm⁻¹ e +1,974×10⁻⁴ em μef), com erro de até 10⁻¹² (proposta minha) |
| TC-13 | Cada `to_base` de `units-v1.json` e os fatores gerados com cada edição | Só aparecem constantes exatas de F.2, π e números; um `to_base` de teste com `const('mu0')` é recusado pelo gerador, com mensagem; os fatores saem idênticos com as duas edições |
| TC-14 | O fator g do elétron | `const('ge')` devolve o módulo (2,00231930436092 em 2022 e 2,00231930436256 em 2018), `codata_sign` anota o sinal negativo da CODATA nos dois arquivos, e o módulo de EPR usa g positivo |

**Quando rodam.** Todos rodam em cada PR que toque `packages/core/constants/`, `units-v1.json`, `golden/core/` ou `docs/plan/`, menos o TC-4, que precisa de rede e roda sob demanda e antes de cada release. Os testes de TypeScript rodam no job `core`; o TC-3, o TC-5, o TC-6, o TC-7 e o TC-9 rodam também no job `native`, com os mesmos arquivos de `golden/core/`. Na Fase 1 entram o TC-1 a TC-11 e o TC-13; o TC-12 entra com o módulo de Magnetismo (Fase 3), e o uso de g positivo no EPR, parte do TC-14, com o módulo de EPR (Fase 5). A frase da ajuda que diz que as constantes foram conferidas contra o NIST tem chave `claim.*` e entrada em `claims/core.json`, e sem o TC-4 aprovado na última release ela sai como “não verificado” (dedução minha).

**Resumo do apêndice F.** A tabela traz, por assunto, o que recomendo e onde está o detalhe.

| Assunto | O que recomendo | Onde |
| --- | --- | --- |
| Edições | Tabela `const-v1` com a CODATA 2018 e a de 2022; a de 2022 como padrão dos projetos novos; edição e hash gravados em cada projeto e em cada resultado | F.1 |
| Valores | Dez constantes exatas, iguais nas duas edições; nove medidas, que diferem de 4,25 a 4,56 incertezas de 2022 e, no máximo, 1,4×10⁻⁹ em valor relativo | F.2 |
| Conversões | Só proporcionais, dentro de uma família, com um fator por par ordenado; 40 unidades em dez famílias; recusa com a conta pronta; 4π no lugar do μ0 medido | F.3 |
| Números do plano | 23 números de 21 grandezas saem iguais, nos algarismos mostrados, nas duas edições; a maior diferença é 2,7×10⁻⁹ | F.4 |
| HTML | Três diferenças (1,1×10⁻⁵ em M/Nβ, 7,0×10⁻¹⁰ em K para cm⁻¹ e 2,0×10⁻⁴ em μef), tratadas como esperadas no TC-12 | F.4 |
| Testes | 14 testes de aceite automáticos (TC-1 a TC-14), o TC-4 sob demanda | F.5 |
| Decisão do usuário | A edição padrão das constantes (recomendo 2022), que está na tabela da Fase 1 da seção 24 | F.1 |

**O que ficou a conferir no apêndice F.** A lista abaixo entra na pendência K, junto com as dos apêndices anteriores:

- **Páginas do NIST.** O WebFetch devolve um resumo, e não o texto integral: a comparação dos valores de 2022 (cartaz) e de 2018 (cartão de bolso) com o SciPy é um indício, e o cartaz de 2018 (`wall_2018.pdf`) não foi lido (F.2).
- **μN e g de 2018.** Os valores dessas duas constantes na edição de 2018 vêm só do SciPy, porque o cartão de bolso não as traz (F.2).
- **Cadência da CODATA.** Que ela publique a cada quatro anos e que uma edição de 2026 venha depois é de memória (F.1).
- **Sinal do fator g.** Que a CODATA publique o fator do elétron com sinal negativo e que a espectroscopia de EPR use g positivo, a conferir num livro-texto de EPR (F.1 e TC-14).
- **Tabela de texto do NIST.** O endereço de cada edição e as condições de uso dos dados no script de `oracle/` (F.1 e TC-4).
- **4π nas conversões.** Que Oe, G e a susceptibilidade de cgs para SI usem 4π como definição, numa referência de unidades (F.3).
- **Valor de c₂ da CIE.** Que 1,4388×10⁻² m·K seja o valor adotado pela CIE, e a fração de 3,7% de trocas de ponto da grade, que é dedução minha (F.4).
- **Busca dos números do plano.** As listas de 32 números só com constantes exatas (F.3) e de 23 que dependem de μB e de g (F.4) saíram de busca por texto nas seções 1 a 20, e o HTML foi pesquisado por texto, sem leitura integral; um número escrito de outro jeito pode ter escapado.
- **Paridade entre os motores.** O TC-3, o TC-5, o TC-6, o TC-7 e o TC-9 dependem de medir TypeScript e C++ com os mesmos arquivos; proponho fazer isso no spike F1-2, junto com as tolerâncias de E.1 (dedução minha). Até lá, a igualdade dos 64 bits é projeto, e não resultado.
- **Conjunto de unidades.** As 40 unidades, os apelidos (`1/cm` e `cm^-1`) e o texto de cada recusa são o ponto de partida da Fase 1 (F.3).
- **Pasta `core`.** O lugar de `golden/core/`, de `claims/core.json` e de `docs/validation/core.md`, junto com a pendência da pasta dos casos dourados de E (F.4 e F.5).
- **Tolerância do TC-12.** O 10⁻¹² é proposta minha, a calibrar com o módulo de Magnetismo na Fase 3.

### G. Glossário

O apêndice G explica as palavras do plano que não são de uso corrente, em cinco grupos: o vocabulário do próprio documento (G.1), software, repositório e distribuição (G.2), dados, arquivos e figuras (G.3), testes e validação (G.4) e técnicas, programas e símbolos científicos (G.5). Cada verbete diz o que a palavra significa neste plano e, quando o plano trata do assunto, em que seção ou apêndice. O que vem junto de uma citação de seção eu busquei no texto do plano em 26, 27 e 28/11/2026 (e, para a seção 26, em 11/12/2026); a parte geral de cada verbete (o que é um Cargo, o que é uma cadeia de Bonner–Fisher) é escrita de memória e entra na pendência K. O glossário não ensina as técnicas, que o usuário conhece: ele fixa o sentido em que o plano usa cada sigla e cada símbolo.

**Recomendo guardar este glossário em `docs/plan/`, junto com o plano, e atualizá-lo na mesma PR que usa um termo novo (dedução minha).** Se um verbete contradisser a seção que ele cita, vale a seção, e o verbete é corrigido na mesma PR.

#### G.1 Como o plano fala

As expressões abaixo aparecem em todas as seções. Elas dizem o grau de confiança de cada afirmação e como ler uma decisão, um prazo ou um marco.

| Termo | Significado |
| --- | --- |
| a conferir | Marca o que não verifiquei em fonte primária nem por teste e que pode mudar quando for conferido. As pendências de cada seção e de cada apêndice se reúnem no apêndice K. |
| aceito os padrões | Resposta que o usuário pode dar às tabelas de decisão da seção 24: vale como aceitar o padrão recomendado em cada linha em que ele não pedir mudança. |
| backlog | Lista do que ficou fora de um marco e pode entrar depois. Exemplo: o observador de 10° da CIE, o índice de reprodução de cor (CRI) e o TM-30 da Luminescência ficam fora do marco 6.1 (seções 16 e 22). |
| calculei, simulei, medi, verifiquei | Verbos que o plano só usa quando fiz de fato a conta, a simulação, a medição ou a verificação, com o programa e a versão ditos junto quando importam (apêndice F). O que apenas li em uma página ou em um arquivo vem como “li”, e o que ainda não fiz, como “a conferir”. |
| decisão | Pergunta que o plano deixa para o usuário, reunida na seção 24. Cada linha tem uma referência (`21.6` é a sexta decisão da seção 21), as opções, a recomendação e a coluna “Quando”, que diz o prazo: um marco Q0 a Q4, a abertura de uma fase, um passo da implantação inicial ou os dias 1 a 7. Se uma linha da seção 24 divergir da seção ou do apêndice de origem, vale a origem. |
| dedução minha | Conclusão que tirei de fatos que li ou calculei e que nenhuma fonte afirma. Vale como proposta até um teste ou uma fonte confirmar. |
| desconhecido | O que o app mostra quando uma informação não existe, no lugar de um zero. Exemplo (seção 13): uma barra de erro sem a covariância do ajuste sai como “desconhecido”, nunca zero. |
| estimativa minha, sem medição | Prazo ou esforço que estimei sem medir nada. Todas as estimativas da seção 22 são assim, até a Fase 1 medir o tempo real. |
| faixa | Intervalo de uma estimativa de esforço, em semanas de trabalho focado: por exemplo, de 7 a 11 semanas para a Fase 0 (seção 22). A recalibração compara o tempo real com a faixa. |
| fase | Cada uma das oito etapas do roadmap (seção 22), de F0 a F7: F0 Base, F1 Núcleo e Plot genérico, F2 IV, TG-DTA e DRX, F3 Magnetismo e nuvem, F4 RMN, F5 EPR, F6 Luminescência e F7 extras. Uma fase só fecha quando passam os critérios do seu marco, e parar depois de qualquer uma deixa um produto utilizável. |
| hipótese minha, indício | Hipótese é uma explicação que me ocorre e que não testei. Indício é um resultado que aponta numa direção sem provar, como a comparação dos valores do SciPy com o resumo de uma página do NIST devolvido pelo WebFetch (apêndice F.2). |
| implantação inicial | Primeira parte do marco Q0 (seção 20): os passos, na ordem, que abrem a organização e o repositório. A tabela separa o que eu preparo como arquivos (“Claude”) do que só o usuário faz, porque depende de uma conta ou de um segredo dele (“Usuário”). |
| marco | Ponto de verificação do plano, em dois usos. Os marcos Q0 a Q4 (seção 19) trazem os critérios que fecham uma fase: Q0 é a base mínima (Fase 0); Q1, o núcleo e o Plot genérico; Q2, os leitores de fabricante, o PDF e a instalação, que fecham a primeira versão pública; Q3, campo e nuvem; Q4, cada módulo das Fases 4 a 7. Os marcos numerados da seção 22 (como o 2.3 e o 4.1) são as partes de cada fase, cada uma com a sua faixa de semanas. |
| não verificado | Rótulo que o app põe numa afirmação sem verificação registrada (`status` igual a `unverified` em `claims/<módulo>.json`, seção 19). Exemplo: a frase da ajuda sobre as constantes conferidas contra o NIST, enquanto o TC-4 não passou na última release (apêndice F.5). |
| recalibração | No fim de cada fase, comparo o tempo real de cada parte com a faixa, ajusto o fator das fases seguintes e registro o resultado no diário de desenvolvimento (seções 20 e 22). |
| Recomendo | Palavra que abre o parágrafo em negrito de cada seção ou subparte e diz a proposta que defendo. O resto do texto a justifica, e a seção 24 lista o que cabe ao usuário decidir. |
| ritmo de referência | 20 horas de trabalho por semana, o padrão da decisão `22.1`. Com ele, 30 dias dão cerca de 2,1 semanas focadas (seção 22). |
| semana de trabalho focado | Unidade das estimativas da seção 22: 40 horas de uma pessoa trabalhando no plano, com o Claude Code escrevendo parte do código e dos testes. Essa ajuda já está dentro das faixas (dedução minha), e a Fase 1 vai medi-la. |

#### G.2 Software, repositório e distribuição

Aqui a regra da introdução vale com força: o que descreve a ferramenta em geral é de memória e fica a conferir, e o que cita uma seção vem do plano.

| Termo | Significado |
| --- | --- |
| ADR | Registro de decisão de arquitetura: um arquivo curto em `docs/adr/` (`NNNN-título.md`) que diz o que foi decidido e por quê. O plano prevê, entre outros, o ADR das ferramentas de teste no marco Q0 e o ADR dos mínimos de sistema (decisão `21.12`). |
| API | Conjunto de pedidos que um programa aceita de outro. No plano, a API do Google Drive (seção 18) e a que os módulos usam para falar com o app, pelo `@plotfast/sdk` (seção 6). |
| AppImage | Formato de aplicativo para Linux que roda sem instalação. É um dos instaladores nativos do Tauri que o plano usa, junto com o `.deb` (seção 21). |
| assinatura de código | Prova de quem publicou um programa. O plano separa três assinaturas independentes, cada uma com a sua chave: a do sistema (Authenticode no Windows; Developer ID com notarização no macOS), a do atualizador (arquivo `.sig`) e a dos módulos e do `registry.json` (seção 6). O vazamento de uma chave não entrega as outras (seção 21, dedução minha). |
| atualizador | Parte do Tauri que consulta o `latest.json`, confere a assinatura da atualização com a chave pública (a conferência não se desliga) e instala. No plano, verifica ao abrir e a cada 24 horas e nunca instala sem o aceite do usuário (decisão `21.6`). |
| Azure Artifact Signing | Serviço de assinatura de código da Microsoft. O plano registra que ele não atende o Brasil e por isso recomenda a SignPath Foundation ou um certificado OV (seção 21). |
| biblioteca interna | Código compartilhado entre módulos, que não aparece como módulo para o usuário: `lib.curves`, `lib.fit`, `lib.fft`, `lib.spin` e `engine.native` (seção 6). |
| Cargo, clippy e cargo-deny | Cargo é o gerenciador de pacotes e de compilação do Rust; clippy é o analisador de código do Rust; cargo-deny confere as licenças e os avisos de segurança das dependências, pelo arquivo `deny.toml` (seções 4, 19 e 20). |
| CI | Integração contínua: verificações automáticas que o GitHub roda a cada PR. Os cinco jobs do plano são `static`, `core`, `ui`, `figures` e `native`; rodam sempre e decidem dentro do job se há o que testar (seção 19). A CI usa uma matriz com os três sistemas desde o primeiro dia (seção 4). |
| CLA e DCO | CLA é um contrato em que quem contribui concede ao projeto direitos sobre o código; DCO é uma declaração, em cada commit, de que quem contribui tem o direito de enviá-lo. O plano recomenda não exigir nada até a primeira contribuição de fora e, então, o DCO; o CLA só se houver versão comercial (decisão `20.9`). |
| Claude Code e `CLAUDE.md` | Claude Code é o assistente de programação em linha de comando que escreve parte do código e dos testes (seção 22). O `CLAUDE.md`, na raiz do repositório, reúne as instruções do projeto para ele, e `.claude/` guarda o restante (seção 20). |
| CODEOWNERS | Arquivo `.github/CODEOWNERS` que diz quem precisa aprovar mudanças em cada pasta. No plano, cobre `.github/`, `golden/`, `deny.toml`, `tools/`, `native/`, `CLAUDE.md` e `.claude/`; vale o último padrão que casar, e o dono precisa de permissão de escrita (seção 20). |
| commit | Registro de uma mudança no Git, com uma mensagem. As mensagens seguem o Conventional Commits, e cada PR entra por squash (seção 20). |
| Conventional Commits | Padrão de mensagem de commit: tipo, escopo opcional entre parênteses, descrição, corpo e rodapés. `feat` indica recurso novo, `fix`, correção, e `!` depois do tipo ou o rodapé `BREAKING CHANGE:`, mudança que quebra. Só `feat` e `fix` vêm da página que li; os demais tipos são convenção do projeto (seção 20). |
| Dependabot | Serviço do GitHub que avisa quando uma dependência tem vulnerabilidade conhecida. O plano usa os alertas dele junto com o cargo-deny (seção 19), e a configuração fica em `.github/dependabot.yml` (seção 20). |
| DMG | Imagem de disco do macOS, de onde o usuário arrasta o app para a pasta Aplicativos. É o instalador do macOS no plano (seção 21). |
| Electron | Estrutura de aplicativos de desktop que embute o navegador Chromium. É o plano B: a ponte `Host` já prevê uma implementação para ele, se for preciso (seção 4). |
| Flathub | Loja de aplicativos Flatpak para Linux. O plano só a usa se o usuário aceitar a política de IA dela, com o manifest e a PR escritos e abertos por uma pessoa (seção 21). |
| GitHub Actions | Automação do GitHub. Roda a CI e os fluxos de lançamento, descritos em arquivos de `.github/workflows/` (seções 19 e 20). |
| GitHub Pages | Hospedagem de páginas estáticas do GitHub. O plano a usa para o `registry.json`, os `latest.json` e o site de documentação (seção 21). Segundo o plano, o Pages não serve a um negócio, e por isso a decisão `24.2` (modelo do PlotFast) o condiciona. |
| GitHub Release | Página de uma versão no GitHub, com os instaladores e o `SHA256SUMS.txt` (seção 21). |
| Homebrew e tap | Homebrew é o gerenciador de pacotes do macOS; um tap é um repositório próprio de fórmulas e casks. O plano prevê um tap próprio, só depois da primeira versão pública assinada, e registra que o Homebrew 5.0.0 (12/11/2025) passou a tratar casks sem assinatura como obsoletos (seção 21). |
| instalador MSI e NSIS | NSIS é o instalador de Windows (`-setup.exe`) que o Tauri gera; no plano é o padrão e instala por usuário, sem administrador. O MSI (WiX) instala por máquina, para a TI distribuir em massa, e entra na Fase 2 em melhor esforço. A opção silenciosa é `/quiet` no MSI e `/S` no NSIS (seção 21). |
| `latest.json` | Arquivo que o atualizador consulta: tem `version` e, para cada plataforma (`<sistema>-<arquitetura>`), `url` e `signature`; `notes` e `pub_date` são opcionais. Uma plataforma incompleta invalida o arquivo para todas. O plano publica um por canal e por idioma no Pages (seção 21). |
| `manifest.json` | Arquivo na raiz de cada módulo, com o `id` (por exemplo `plotfast.ir`), a `version` (SemVer, repetida na tag da release), a compatibilidade (`engines`) e as permissões (seção 6; exemplo no apêndice B). |
| módulo | Unidade instalável do app: um arquivo ZIP `.plotfast-module` com o `manifest.json`, o código e os perfis de instrumento. Os módulos oficiais são `plotfast.plot`, `plotfast.ir` (infravermelho), `plotfast.tga`, `plotfast.xrd`, `plotfast.magnetism`, `plotfast.nmr`, `plotfast.epr`, `plotfast.lum` e `plotfast.drive` (seção 6). |
| monorepo | Um único repositório com o app, os módulos e as bibliotecas (`apps/`, `packages/`, `modules/` e `native/`), em vez de um repositório por peça (seção 20). |
| notarização | Verificação que a Apple faz de um app assinado com Developer ID antes de o macOS abri-lo sem alerta. Exige a inscrição na Apple, de US$ 99 por ano (a conferir no pedido), e o motor nativo dentro do `.app` também precisa de assinatura (seção 21). |
| OAuth e `drive.file` | OAuth é o protocolo em que o usuário entra na conta do Google e libera o acesso ao app. `drive.file` é o escopo (a permissão) que o plano recomenda: o app só enxerga o que criou ou o que o usuário escolheu num seletor do Google (seção 18). |
| OV | Certificado de assinatura de código com validação da organização. No Windows, é a alternativa à SignPath, com assinatura na nuvem; o orçamento do projeto o prevê só se a SignPath não servir (decisão `24.4`). |
| pnpm | Gerenciador de pacotes do TypeScript. O arquivo `pnpm-workspace.yaml` liga os pacotes do monorepo (seção 20). |
| PR | Pull request: pedido para juntar uma mudança ao ramo principal, com revisão e testes automáticos. No plano a PR é pequena e entra por squash, com o título dela como mensagem do commit (seção 20). |
| registro | Lista assinada dos módulos disponíveis (`registry.json`), publicada no Pages. É por ela que os módulos das Fases 3 a 7 chegam sem novo instalador (seções 6 e 21). |
| release-please | Ferramenta que monta o número e as notas de cada versão a partir dos commits no padrão Conventional Commits. No plano há um pacote para `apps/desktop` e um por módulo, e a configuração de cada tipo de commit no changelog está a conferir (seção 20). |
| SBOM | Lista das dependências de um programa (software bill of materials). O plano a publica em formato aberto, CycloneDX ou SPDX, a escolher no spike 5 (seção 21). |
| SemVer | Versionamento semântico, MAJOR.MINOR.PATCH. A versão de cada módulo o segue, e a tag da release repete a versão (seção 6). Uma atualização MINOR acrescenta recurso sem quebrar o que existe. |
| sidecar | Programa separado que o app abre e com o qual conversa. O motor nativo do plano é um sidecar em C++ (compilado com CMake), com as bibliotecas Ceres (mínimos quadrados não lineares) e Eigen (álgebra linear). O Tauri o localiza pela lista `bundle.externalBin`, com o sufixo do sistema no nome do binário (seção 21). |
| SignPath Foundation | Serviço de assinatura de código para projetos de código aberto. O plano o prevê para o Windows se a licença for aberta e sem dupla licença comercial; ele só aceita um projeto já lançado, e a página que li não traz preço nem limites (a conferir; seção 21 e decisão `24.4`). |
| SmartScreen | Filtro do Windows que avalia a reputação de um instalador. A reputação se acumula no certificado, e por isso o plano usa sempre o mesmo (seção 21). |
| SQLite | Banco de dados que vive em um único arquivo. O `.plotfast` é um SQLite; como o próprio SQLite avisa que um usuário pode ser induzido a abrir um banco malicioso, os projetos recebidos abrem em modo seguro (seção 4). |
| Starlight | Tema do Astro, um gerador de sites estáticos, para documentação. O plano recomenda o Astro com o Starlight para o site, publicado no Pages, em português, inglês e espanhol, com busca pelo Pagefind e sem análise de acesso (seção 21). |
| tag | Marca num commit que identifica uma versão. As tags do plano são `app-vX.Y.Z`, `<id>-vX.Y.Z` (módulos) e `sdk-vX.Y.Z`; só os mantenedores e o fluxo de lançamento as criam, e ninguém as atualiza nem apaga (seção 20). |
| Tauri | Estrutura para programas de desktop com a interface feita em tecnologias de web e um núcleo fino em Rust, que usa o navegador embutido do sistema (WebView). É a escolha do plano, na versão 2 (seção 4). |
| versão de testadores | Build que circula antes da primeira versão pública: sem assinatura no Windows e com assinatura ad hoc no macOS, com o aviso e as instruções de abertura na documentação (seção 21). |
| Vite | Ferramenta que compila e serve a interface em React e TypeScript (seção 4). |
| WASM | WebAssembly: formato de código compilado que roda dentro do WebView em velocidade próxima da nativa. O plano o prevê em leitores e em motores de ajuste, ao lado do TypeScript (seções 7 e 9). |
| Web Worker | Processo da interface que roda em segundo plano, para que contas longas não travem a tela. O plano roda leitores e ajustes em workers (seção 4). |
| WebView | Navegador embutido no sistema, que o Tauri usa para desenhar a interface: o WebView2 no Windows (que se atualiza sozinho), o WebKit do sistema no macOS e o WebKitGTK no Linux, cuja versão depende da distribuição. O plano propõe declarar como suportado só o que a matriz da seção 19 testa (seção 21, dedução minha). |
| winget | Gerenciador de pacotes do Windows. O plano o prevê só depois da primeira versão pública assinada, e a validação dele acusa erro quando a dependência do runtime do C++ não se resolve (seção 21). |

#### G.3 Dados, arquivos e figuras

Estes termos descrevem o que o app guarda, lê e desenha. Os nomes com sufixo `-v1` são versões congeladas: mudar o comportamento cria um nome novo, e o projeto grava a versão que usou.

| Termo | Significado |
| --- | --- |
| amostra e “Dados avulsos” | Amostra é o nó do explorador que reúne, num só lugar, as medições de várias técnicas (seção 5). Uma medição sem amostra, como uma curva de calibração ou um dado da literatura, fica em “Dados avulsos”, na técnica “Genérica” (seção 11). |
| assistente de formato | Tela em que o usuário ensina o app a ler um arquivo desconhecido: vê as primeiras linhas (ou uma visão hexadecimal), marca onde começam os dados, o delimitador, o decimal e as colunas com unidades, vê a prévia e salva o perfil como “Meu equipamento” (seção 7). |
| barra de ferramentas do gráfico | Barra de ícones na moldura do gráfico, por padrão à esquerda, que o usuário fixa, oculta e reordena; o pedido dele a chama de “hotbar”. Traz as ferramentas de texto, seta, formas, barras, quebra de eixo e inset, mais as dos módulos. O que ela cria vira um objeto da figura e viaja com o projeto; a barra em si fica nas configurações do app (seção 26). |
| célula | Posição de uma tabela. Pode ter um valor, estar vazia ou trazer um erro marcado, com a causa, e a fórmula trata cada caso de um jeito (apêndice E.1; o TC-9, no apêndice F.5, testa `conv` e `const` com célula vazia, erro marcado e estouro). |
| CIF e COD | CIF (Crystallographic Information File) é o arquivo de uma estrutura cristalina; o módulo de DRX calcula um padrão a partir de um CIF (seção 12). COD (Crystallography Open Database) é um banco aberto de estruturas cristalinas, cujas referências entram no marco 2.3 (decisão `22.4`). |
| CODATA | Comitê que publica os valores recomendados das constantes físicas. O plano grava as edições de 2018 e de 2022 na tabela `const-v1`, usa a de 2022 como padrão dos projetos novos e grava a edição em cada projeto (apêndice F.1). |
| coluna calculada | Coluna cujos valores saem de uma fórmula, escrita na linguagem do plano, a partir de outras colunas. Ela pede a unidade de saída, porque a linguagem não faz álgebra de unidades, de propósito (seção 11 e apêndice E). |
| conjunto de dados | O que o leitor extrai de um arquivo bruto, com os metadados. Ele não muda: toda correção é um passo (seção 5). Todo conjunto de dados, de qualquer módulo, abre na tabela do Plot genérico (seção 11). |
| `conv` e `const` | Funções da linguagem de fórmulas. `conv(valor, 'de', 'para')` converte unidades dentro de uma família, e `const('nome')` devolve uma constante da edição do projeto (apêndices E.1 e F). |
| dado bruto | O arquivo importado, guardado com o hash. Nunca muda; tudo o que acontece depois é um passo registrado e reversível (seções 2 e 5). |
| FigureSpec | Especificação de figura: a descrição de uma figura (eixos linear ou logarítmico, com quebras, painéis, inserts, objetos de anotação, estilos), de que o motor gráfico parte para a tela e para o SVG (seções 8 e 26). |
| hash (SHA-256) | Impressão digital de um arquivo, que muda se um único bit mudar. O app guarda o hash do dado bruto, o catálogo de dados de teste guarda o SHA-256 de cada arquivo, e cada release publica o `SHA256SUMS.txt` (seções 5, 19 e 21). |
| inset | Gráfico menor dentro da figura, que amplia uma região, como a de baixo ângulo em DRX ou a de impressão digital em IV. O usuário desenha uma caixa de seleção sobre a região e o app cria o quadro ampliado, que é o pedido do RMN (seção 8). O plano escreve “inset” e “insert” para a mesma coisa (seções 8, 10 e 12). |
| leitor | Código que abre o arquivo de um equipamento ou formato e entrega os dados e os metadados. Roda em TypeScript ou em WebAssembly, passa por fuzzing e nunca executa nada do arquivo (seção 7). |
| motor gráfico | Código próprio que desenha a figura: SVG para os eixos, o texto e os objetos, e Canvas 2D para os traços densos, com módulos pequenos do D3. Um só modelo de cena calcula a posição de tudo, e a tela e a exportação só o pintam. Substitui o Plotly.js na tela, se o spike 1 o confirmar; o ECharts 6 fica de reserva (seção 26). |
| objeto de anotação | Elemento que o usuário cria na figura com a barra de ferramentas: texto, seta, linha, retângulo, elipse, polígono, faixa, barra de escala, colchete de medida, marcas de referência, imagem ou rótulo de pico. Tem identificador, tipo, ancoragem (nos dados, no painel ou na figura) e estilo, fica no FigureSpec, viaja com o projeto e entra na tela, na exportação e no desfazer; um papel opcional, como região de ajuste ou integral, faz as análises o usarem como entrada (seção 26). |
| Okabe–Ito | Paleta de 8 cores atribuída a Masataka Okabe e Kei Ito e pensada para ser distinguível por quem tem daltonismo. É a paleta padrão das séries do plano, numa ordem escolhida por contraste (seção 10). |
| passo | Cada correção ou cálculo aplicado a um conjunto de dados, com os seus parâmetros, em ordem. O app guarda a lista de passos, e não as cópias intermediárias, e trocar um parâmetro recalcula só o que vem depois dele (seção 5). |
| perfil de equipamento | Descrição de como ler o formato de um equipamento: onde começam os dados, o delimitador, o decimal, as colunas e as unidades. O usuário cria o dele no assistente de formato e o salva como “Meu equipamento”; um botão opcional prepara uma amostra anonimizada para enviar ao projeto e virar perfil oficial (seção 7). |
| `.plotfast` | Arquivo do projeto, um banco SQLite. Guarda o dado bruto com o hash, a lista de passos e os metadados do projeto, como a edição das constantes e a versão da linguagem de fórmulas (seções 5 e 11 e apêndice F.1). |
| Plot genérico | O módulo `plotfast.plot`: uma tabela de dados com colunas calculadas e figuras, ao estilo do Origin e do SciDAVis (seção 11). |
| Plotly.js | Biblioteca de gráficos interativos que o PlotFast.html usa para desenhar o gráfico. No PlotFast Desktop o motor gráfico próprio a substitui na tela, se o spike 1 o confirmar; o Plotly.js fica no HTML congelado e só voltaria ao desktop como último recurso (seção 26). |
| preflight | Conferência que a figura passa antes de ser exportada (seção 8). |
| proveniência | Registro de onde cada resultado veio: o dado de origem, os passos e a edição das constantes, com os campos `const_edition` e `const_hash` (seção 5 e apêndice F.1). |
| quebra de eixo | Faixa do eixo que sai do desenho, com marca na quebra, para que um pico muito alto, como o de 18.475 contagens do exemplo de DRX, não achate o resto do gráfico. Só o desenho muda: ajustes, integrais e estatísticas usam todos os pontos, o valor real do máximo cortado vai escrito junto da marca, e nos presets de artigo a quebra sem marca reprova no preflight (seção 26). |
| semente | Número que inicia um gerador de números pseudoaleatórios: a mesma semente dá a mesma sequência. Nas simulações em paralelo, cada réplica deriva a sua semente da semente mestra e do seu número, e o resultado é o mesmo com 1 ou 16 threads (seção 9; decisão do plano, a confirmar na implementação). |
| SVG determinístico | Saída vetorial que é igual nos três sistemas e não depende de WebGL: a mesma especificação dá o mesmo SVG, e por isso a figura vira teste de regressão (seções 8 e 19). |
| versões congeladas (`-v1`) | Nomes de peças que mudam resultados e não mudam depois de publicadas: `const-v1` é a tabela de constantes (apêndice F.1), `units-v1` a de conversões de unidades (F.3), `formula-v1` a linguagem de fórmulas (seção 11 e apêndice E) e `rng-v1` o gerador de números aleatórios do HTML (xorshift32 com Box–Muller), mantido para reproduzir resultados antigos (seção 9). Mudar o comportamento cria um nome novo, como `formula-v2`. |

#### G.4 Testes e validação

Estes termos vêm da seção 19. Nenhum módulo é declarado validado só por esses testes: a coluna de critério de cada módulo diz o que será medido e a meta inicial, que o spike correspondente calibra.

| Termo | Significado |
| --- | --- |
| caso dourado | Entrada e saída esperada de um teste, guardadas em `golden/<módulo>/`. A saída esperada vem de um oráculo, e nunca do código testado (seção 19). |
| claim | Afirmação do app que se pode verificar, como “conferido contra o NIST”. Tem uma chave `claim.*` nos catálogos de idioma e uma entrada em `claims/<módulo>.json`, com `id`, `status`, escopo, spike, relatório, casos dourados, dados de teste, data e quem conferiu. Sem verificação, sai como “não verificado” (seção 19). |
| critério de cobertura | Critério de teste para incertezas, proposto nos módulos científicos: em 1.000 repetições sintéticas com ruído, o valor verdadeiro cai dentro de 3σ declarado em pelo menos 98% dos casos. É uma hipótese, a calibrar no spike do módulo (seções dos módulos). |
| ferramentas de teste candidatas | As que o plano lista para os níveis da pirâmide, na tabela da seção 19: Playwright com `toHaveScreenshot` (regressão visual e interface), `@axe-core/playwright` (acessibilidade), `tauri-driver` e o serviço Tauri do WebdriverIO (ponta a ponta), cargo-deny (licenças), cargo-fuzz e Jazzer.js (fuzzing em Rust e em TypeScript) e fast-check (propriedades em TypeScript). Em 29/11/2026 li as páginas de proptest e criterion e a licença do fast-check (MIT), mas não as páginas de Vitest, GoogleTest e Catch2 (níveis 1, 2 e 8); essas três e o Jazzer.js só vi em páginas de terceiros (“Indicada” no apêndice H.7), e o ADR de ferramentas do marco Q0 decide (a conferir). |
| fuzzing | Teste que alimenta o leitor com arquivos corrompidos, truncados ou aleatórios, para ver se ele trava ou estoura a memória. Cada leitor passa por isso (seções 7 e 19). |
| gitleaks | Ferramenta que procura segredos (senhas e chaves) no histórico do Git. O plano a cita como candidata para o repositório privado de dados de teste, que não tem a varredura de segredos do GitHub sem um produto pago; a licença e os comandos atuais ficam a conferir (seção 19). |
| melhor caso | Número calculado com modelo exato e sem erro sistemático. Serve de piso para os critérios e não prova nada com dados reais (seções dos módulos). |
| NumPy, SciPy e nmrglue | Bibliotecas de Python para cálculo numérico, cálculo científico e processamento de dados de RMN. O plano as usa como oráculo nos testes; Python fica fora do instalador-base (seção 4). |
| oráculo | Fonte independente do resultado esperado de um teste: uma fórmula fechada, uma conta em NumPy, SciPy ou nmrglue, ou um arquivo real com resultado conhecido. Os scripts que geram as saídas ficam em `oracle/` e nunca vão no pacote, e nenhum limiar é afrouxado para um teste passar sem registro de decisão, um ADR (seções 19 e 20). |
| paridade | Teste que roda a mesma conta no app e em outro programa (o HTML, o TopSpin) com os mesmos arquivos e compara os resultados. As diferenças esperadas ficam registradas, como no TC-12 (apêndice F.5). |
| pirâmide de testes | Distribuição dos testes em níveis: muitos testes pequenos e rápidos na base, menos testes de integração no meio e poucos de ponta a ponta no topo. Os níveis do plano estão na seção 19. |
| registro de validação | Arquivo `docs/validation/<módulo>.md`, no repositório aberto, com uma versão para cada versão do módulo e gerado a partir de `golden/` e de `claims/`. Traz o que o módulo calcula; por oráculo, o nome, a versão, a licença, o número de casos e a tolerância com a base; as afirmações verificadas e as não verificadas; o que não foi testado; os ADRs que mudaram um oráculo ou uma tolerância; e o registro de correções. A tela “Sobre a validação”, no menu Ajuda de cada módulo, mostra isso para a versão instalada (seções 19 e 20). |
| repositório privado de dados de teste | Repositório à parte, com arquivos reais de equipamentos e os seus resultados conhecidos, com autorização e anonimização. O catálogo é o `datasets.json`: por arquivo, id, origem, autorização, SHA-256, tamanho, o que foi removido, o resultado conhecido e os testes que o usam (seção 19). |
| spike | Experimento curto, com um objetivo e um critério de resultado, feito antes de construir para responder a uma dúvida técnica. O relatório vai para `docs/spikes/`. O nome é o da fase e um número (F0-3, F1-2) ou, nas seções 19 e 21, só o número (spike 1, spike 5). |
| TC | Teste de aceite da política de constantes e de unidades, numerado de TC-1 a TC-14 (apêndice F.5). |
| teste de regressão | Teste que guarda uma saída aprovada e falha se ela mudar. O SVG determinístico permite isso nas figuras (seção 19). |
| tolerância | Diferença máxima aceita entre o resultado do app e o esperado. Cada caso dourado traz a sua, com a base: derivada de uma conta, medida num spike ou hipótese. Ela não é afrouxada para o teste passar: mudá-la exige um ADR (seções 19 e 20). Na comparação das funções transcendentes entre os dois motores, a tolerância é relativa e fica para o spike F1-2 (apêndice E.1, dedução minha), e o TC-12 aceita erro de até 10⁻¹² em relação ao que F.4 prevê (apêndice F.5, proposta minha). |

#### G.5 Técnicas, programas e símbolos

Estes termos aparecem nos módulos científicos (seções 12 a 16). O que cada verbete diz sobre o termo em si eu escrevo de memória, e isso entra na pendência K; o que cita seção, apêndice ou marco eu busquei no texto do plano em 28/11/2026. Os símbolos gregos vêm por último.

| Termo | Significado |
| --- | --- |
| apodização | Multiplicação do FID por uma janela antes da transformada de Fourier. Com uma exponencial, o parâmetro LB (alargamento de linha, em Hz) troca resolução por relação sinal/ruído. O exemplo de texto de Métodos do plano traz “apodização exponencial (LB = 0,30 Hz)” (seções 5 e 14). |
| banda X | Faixa de micro-ondas de cerca de 9,5 GHz, a mais usada em EPR; para g próximo de 2, a ressonância cai perto de 339 mT. Há outras bandas (como L, S, Q e W), com outras frequências. No campo de 339 mT, um erro de 0,05 mT dá erro de 0,0003 em g, e o TC-8 confere que 9,5 GHz e g = 2,0023 dão 338,99 mT (seção 15 e apêndice F.5). |
| Bleaney–Bowers | Expressão fechada da susceptibilidade de um dímero de dois spins S = 1/2 acoplados, que Bleaney e Bowers propuseram em 1952 para o acetato de cobre(II) monoidratado. O plano a lista entre as fontes primárias do spike F3-3, todas a conferir (seção 13). |
| Bonner–Fisher | Resultado numérico de Bonner e Fisher (1964) para a susceptibilidade de uma cadeia uniforme de spins S = 1/2 antiferromagnéticos. O plano usa a expressão empírica de Estes e colaboradores (1978), ajustada a esse resultado, com seis coeficientes que escrevi de memória: ela fica entre −1,1% e +1,8% do anel de 12 spins para kT/abs(J) de 0,64 a 100, e o modelo só entra na biblioteca depois da fonte primária (seção 13, a conferir). |
| bottleneck | Gargalo de fônons: os fônons emitidos pelos spins não escoam depressa para a rede, e a relaxação do processo direto desacelera. No plano, o bottleneck direto com m = 1 é o exemplo de degenerescência conhecida: os coeficientes A e β não se separam, e o app dá aviso (seção 9). A cópia de desenvolvimento do HTML, de 22/10/2026, acrescenta três variantes de bottleneck (seção 13). |
| ccfit2, PHI, MAGPACK e EasySpin | Programas de referência. O ccfit2 ajusta dados de AC (GPL-3.0); o PHI, de Chilton e colaboradores (2013), ajusta dados magnéticos e espectroscópicos de sistemas de spin grandes e com degenerescência orbital; o MAGPACK é um pacote de simulação de clusters magnéticos, com que os autores do PHI se comparam; o EasySpin é um toolbox MATLAB de código aberto para EPR. O executor é o PlotFast: esses programas servem de fonte das equações e de oráculo nos testes, sem cópia de código. A página do PHI diz GPL versão 3 ou posterior (lida em 29/11/2026), então ele entra na regra do ccfit2; do MAGPACK não achei a página de distribuição nem a licença (apêndice H.5). A página do EasySpin no GitHub indica licença MIT (conferida em 04/11/2026), e o plano manda ler o texto da licença antes de qualquer reaproveitamento (seções 3, 13 e 15). |
| CIE 1931, CCT e Duv | O CIE 1931 é o sistema de cor da Comissão Internacional de Iluminação. O plano usa o observador de 2° e calcula x, y, u′, v′, a CCT (temperatura de cor correlata) e o Duv (distância da cor ao locus de Planck) e, com branco de referência explícito, o comprimento de onda dominante e a pureza. O observador de 10° (CIE 1964), o CRI e o TM-30 ficam fora do marco 6.1, no backlog (seções 16 e 22). |
| Curie e Curie–Weiss | Lei de Curie: χ = C/T, para spins independentes. Lei de Curie–Weiss: χ = C/(T − θ), em que θ resume as interações. O plano estima g e S pela constante de Curie do patamar de alta temperatura (seção 13), e o módulo de EPR lista Curie e Curie–Weiss entre as suas análises (seção 15). |
| D e E | Parâmetros axial (D) e rômbico (E) da separação em campo zero (ZFS) de um íon com S > 1/2. O plano avisa que o sinal de D não se determina só com χMT em pó e pede o ajuste de M(H) em vários campos (seção 13). |
| d e Q | Eixos do difratograma que não dependem do comprimento de onda: d é o espaçamento entre planos, e Q = 4π sen θ / λ, que vale 2π/d. O módulo de DRX os oferece além do 2θ (seção 12). |
| DRX | Difração de raios X (XRD, em inglês). O módulo `plotfast.xrd` trata difratogramas de pó: eixos d e Q, Kα2, perfil de pico, Scherrer e padrão calculado a partir de um CIF (seção 12). O refinamento Rietveld completo fica fora do escopo (seção 2). |
| emu, Oe e G | Unidades CGS do magnetismo, que a função `conv` converte: 1 emu = 10⁻³ A·m²; 1 G = 1 Oe = 10⁻⁴ T; 1 cm³/mol (CGS) = 4π×10⁻⁶ m³/mol (SI). O Oe vale 10⁻⁴ T porque B = μ0·H no vácuo, com μ0 = 4π×10⁻⁷, e A/m vale só para a magnetização: para o campo H, 1 Oe = 1000/(4π) A/m, que se escreve na fórmula (apêndice F.3). |
| EPR | Ressonância paramagnética eletrônica, de espécies com elétrons desemparelhados. O módulo `plotfast.epr` trata g e ΔBpp, integral simples e dupla, contagem relativa de spins, saturação por potência, Curie e Curie–Weiss e tensor g² por rotação, e prevê hiperfina, S > 1/2, pó e radicais (seção 15). |
| Evans | Método de Evans: mede a susceptibilidade de uma espécie em solução pelo deslocamento do sinal de RMN de uma referência. No plano, ele alimenta o módulo de Magnetismo com a susceptibilidade em solução (seção 14). |
| extinção térmica | Queda da luminescência quando a temperatura sobe. O plano a descreve por `I(T) = I0 / (1 + A · exp(−Ea / kT))` para a intensidade (Arrhenius), por `1 / τ(T) = 1 / τ0 + knr · exp(−Ea / kT)` para o tempo de vida (Mott–Seitz) e por `T50 = Ea / (k · ln A)` para a temperatura em que a intensidade cai à metade, com k = 0,695035 cm⁻¹ por K (seção 16). |
| FID e transformada de Fourier | O FID (free induction decay) é o sinal no tempo que o espectrômetro de RMN grava, e a transformada de Fourier o converte no espectro em frequência. O módulo de RMN parte do FID por uma trilha de oito etapas, com a lib.fft e os seus testes, e traz a vista “Entender a transformada”, do marco 4.1 (seção 14). |
| filtro digital e atraso de grupo | Em espectrômetros digitais, como os da Bruker, o sinal passa por um filtro digital que desloca o início do FID; o deslocamento é o atraso de grupo, em pontos, gravado no cabeçalho do arquivo. O exemplo de texto de Métodos do plano traz “remoção do filtro digital (atraso de grupo de 67,98 pontos, do cabeçalho)” (seção 14). |
| FIR | FIR (fluorescence intensity ratio, razão de intensidades de fluorescência) é a razão entre as intensidades de duas bandas de emissão, usada como termômetro. O plano a modela por `FIR(T) = I2 / I1 = B · exp(−ΔE / kT)`, com sensibilidade absoluta `Sa = FIR · ΔE / (kT²)` e relativa `Sr = ΔE / (kT²)`, e propaga a incerteza de T por `δT = (δFIR / FIR) / Sr`. FIR e cor dependem muito da correção do espectro, e razões entre bandas próximas dependem pouco (seção 16). |
| g | Em EPR, g = hν / (μB B): a energia do fóton dividida pelo produto do magnetão de Bohr pelo campo na ressonância. O plano usa o módulo do g do elétron, `const('ge')`, que vale 2,00231930436092 na edição de 2022; a CODATA dá o sinal negativo, anotado em `codata_sign`, e o módulo de EPR usa g positivo (apêndice F.5, TC-14). A incerteza de g vem sobretudo do campo: a 339 mT, 0,05 mT dão erro de 0,0003 em g (seção 15). |
| hiperfina | Interação entre o spin eletrônico e o spin I de um núcleo, que divide a linha de EPR em 2I + 1 linhas. O plano usa de exemplo um nitróxido, com três linhas 1:1:1 separadas por 1,5 mT em banda X, e compara, para S = 1/2 e um núcleo de I = 3/2, a diagonalização exata com a perturbação de 1ª e de 2ª ordem (seção 15). |
| IV | Infravermelho. O módulo `plotfast.ir` trata espectros de transmitância ou absorbância, com o eixo de número de onda invertido (4000 a 400 cm⁻¹ por padrão), espectros empilhados, picos rotulados com atribuição e um inset da região de impressão digital (seção 12). |
| J (RMN) | Constante de acoplamento escalar entre núcleos, medida em Hz pela distância entre as linhas de um multipleto. O fator de conversão é a frequência do espectrômetro: J (Hz) = Δδ (ppm) × SF (MHz). O plano oferece a régua de J entre duas linhas e, depois, a análise de multipleto, que ajusta as linhas (seção 14). |
| J (troca) | Constante de acoplamento de troca entre centros de spin. A convenção do Hamiltoniano é a fonte mais comum de erro de fator 2: estão em uso `H = −J S1·S2` (a do plano), `H = −2J S1·S2` (frequente em química de coordenação) e `H = +J S1·S2` (comum em física). O app mostra o Hamiltoniano completo, converte entre as convenções, grava a convenção no resultado e avisa quando uma tabela mistura convenções (seção 13). |
| Kahn | Olivier Kahn, autor do livro Molecular Magnetism, em que o pedido original baseia o ajuste do Magnetismo DC. O plano segue o espírito do livro, com um construtor de Hamiltonianos para χMT(T) e M(H), e deixa as equações a conferir com o exemplar (seção 13). |
| Kambe | Método de Kambe (1950): os níveis de energia de um agregado de spins saem do acoplamento vetorial dos spins. Dá a forma fechada do dímero quando g é igual nos dois sítios; com ZFS, anisotropia ou g diferentes, o plano diagonaliza o Hamiltoniano. Um dos casos de teste é o dímero de S = 5/2 pela energia de Kambe (seção 13). |
| Kα1 e Kα2 | A radiação Kα do tubo de raios X tem duas linhas próximas. Cada reflexão vira dois picos com a mesma forma, de posições ligadas pela lei de Bragg e razão de intensidades fixa ou livre (típica 0,5, a conferir no equipamento). Os vínculos entram por reparametrização exata (seções 9 e 12). |
| linha de base | Curva subtraída do sinal para isolar picos ou eventos. No plano é um passo: um polinômio de ordem 5 no exemplo de Métodos do RMN e, na DTA, uma reta ou spline entre pontos antes e depois de cada evento. A auditoria de 08/10/2026 registra que a linha de base do HTML, em IV e DRX, não foi certificada como pré-processamento quantitativo (seções 12 e 14). |
| luminescência | Emissão de luz por uma amostra depois de excitada. O módulo `plotfast.lum` (seção 16) se divide em três marcos: 6.1, espectros de emissão e de excitação com correções explícitas e cor CIE 1931; 6.2, decaimentos e rendimento quântico; 6.3, emissão por temperatura, termometria e níveis de Stark, com ponte para o Magnetismo. |
| M/Nβ | Magnetização molar em unidades de Nβ, o produto do número de Avogadro pelo magnetão de Bohr. O app calcula com o valor da tabela de constantes (5584,94); o HTML divide por 5585, arredondado, e a diferença relativa, de cerca de 1,1×10⁻⁵, é esperada e tratada pelo TC-12 (apêndices F.4 e F.5). |
| níveis de Stark | Subníveis em que o campo cristalino desdobra um termo de um íon, como os lantanídeos; as transições entre eles dão a estrutura fina de uma banda de emissão. No plano, a emissão por temperatura, a termometria e os níveis de Stark formam o marco 6.3 da Luminescência, com ponte para o Magnetismo (seção 16). |
| NMRium | Aplicativo e biblioteca de código aberto para processar espectros de RMN no navegador. O plano propõe estudar os algoritmos e o modelo de estado do NMRium e avaliar, num spike, embuti-lo como motor do módulo de RMN (seções 3 e 14). |
| Orbach, Raman, direto e QTM | Mecanismos de relaxação da magnetização no AC: Orbach (por um estado excitado real), Raman (por fônons, via estado virtual), direto (com um fônon) e QTM (tunelamento quântico da magnetização). O plano os trata com o termo F/Tᵇ, a etapa Raman em duas etapas e cinco políticas de pesos; a cópia de desenvolvimento do HTML, de 22/10/2026, acrescenta Raman-I por par de fônons, três variantes de bottleneck e fatores Brons–Van Vleck (seção 13). |
| pó (EPR) | Amostra policristalina: o espectro de EPR é a soma sobre todas as orientações dos cristalitos, e a forma da linha depende da simetria do tensor g, axial (dois valores principais) ou rômbica (três). O plano prevê a simulação de pó no módulo de EPR, junto de B(n), W(n), hiperfina, S > 1/2 e radicais (seção 15). |
| preenchimento com zeros | Acréscimo de zeros ao fim do FID antes da transformada de Fourier. Não cria informação: só interpola o desenho do pico. O exemplo de texto de Métodos do plano traz o preenchimento “até 64 k pontos”, e a lib.fft o faz até SI (seções 5 e 14). |
| qNMR | RMN quantitativo: a pureza de um analito vem da razão entre a integral do seu sinal e a de um padrão pesado, com as massas, as massas molares, os números de núcleos e a pureza do padrão. No exemplo conferido do plano, a razão de integrais de 0,76296 dá Pa = 98,50%, com incerteza combinada de ± 0,72 ponto percentual; se a pureza passar de 100% dentro da incerteza, o app mostra a razão e as causas prováveis e não trunca o valor (seção 14). |
| Rietveld, LeBail e Pawley | Métodos de ajuste do difratograma de pó inteiro: o Rietveld refina a estrutura cristalina, e o LeBail e o Pawley ajustam o perfil sem modelo estrutural. Ficam fora do módulo de DRX: o app exporta dados e metadados em `.xy`, `.xye` e CSV para o GSAS-II, que os faz, e para o Profex, que usa o BGMN por baixo (seção 12). |
| RMN | Ressonância magnética nuclear. O módulo `plotfast.nmr` parte do FID e cobre a referência (TMS, solvente e Ξ), os picos e as integrais, os multipletos e o J, a atribuição e a comparação com o teórico, a figura para artigo, os passos e as receitas, as séries e o 2D, o método de Evans e o qNMR (seção 14). |
| Scherrer | Equação que estima o tamanho médio de cristalito pela largura de um pico de difração: D = Kλ / (β cos θ), com K o fator de forma e β a largura do pico já descontada a instrumental. O módulo de DRX a traz, com um oráculo independente (seção 12), e o marco 2.2 a junta a Williamson–Hall e aos parâmetros de rede (seção 22). |
| SF e SI | SF é a frequência do espectrômetro, em MHz, que converte ppm em Hz: J (Hz) = Δδ (ppm) × SF (MHz). SI é o número de pontos do espectro, a que o FID é preenchido com zeros (seção 14). |
| TG-DTA | Termogravimetria (TG), que mede a variação de massa, e análise térmica diferencial (DTA), que mede a diferença de temperatura entre a amostra e uma referência. O módulo `plotfast.tga` trata as duas. No plano, o onset de um evento de DTA é o extrapolado, a convenção usual para fusão de substâncias puras (a conferir contra a ASTM E794); o sentido exotérmico, para cima ou para baixo, varia entre equipamentos, e por isso o perfil o guarda, a figura mostra “exo ↑” ou “exo ↓” e o app nunca inverte em silêncio (seção 12). |
| TMS | Tetrametilsilano, o padrão de referência de 0 ppm no RMN de 1H e de 13C. O exemplo de texto de Métodos do plano refere os deslocamentos ao TMS (0,00 ppm), e a seção de RMN trata a referência com TMS, solvente e Ξ, a razão de frequências que permite referenciar outros núcleos a partir do 1H do TMS (seções 5 e 14). |
| TopSpin e MestReNova | Programas de processamento de RMN, da Bruker e da Mestrelab, tomados como referência no pedido original. O plano os compara com o NMRium na subseção “Posicionamento diante de TopSpin, MestReNova e NMRium” (seção 14) e valida o RMN contra o nmrglue e o TopSpin (seção 2). |
| troca dinâmica e coalescência | Em RMN de temperatura variável, dois sinais de populações iguais que trocam de posição se fundem na coalescência, e isso dá uma estimativa da barreira: na coalescência, k = π · Δν / √2, e a equação de Eyring converte k em energia livre de ativação. O plano a trata como estimativa (seção 14). |
| Williamson–Hall | Gráfico que separa, no alargamento dos picos de difração, a parte do tamanho de cristalito e a da microdeformação. O marco 2.2 do DRX o inclui, junto de Scherrer e dos parâmetros de rede (seção 22). |
| ΔBpp | Largura pico a pico da derivada de uma linha de EPR: a distância entre o máximo e o mínimo da derivada. É um dos parâmetros do ajuste de uma derivada lorentziana, junto de amplitude, B0 e deslocamento (seção 15). |
| μB e μef | μB é o magnetão de Bohr. μef é o momento magnético efetivo, em μB, calculado de χT: o app usa o coeficiente da tabela de constantes (2,8279) e o HTML usa `Math.sqrt(8 * C)`, que dá um μef maior em cerca de 2,0×10⁻⁴; o TC-12 trata a diferença como esperada (apêndices F.4 e F.5). |
| τ | Tempo de relaxação da magnetização, no AC. Os limites de τ e da taxa Γ são assimétricos, `exp(μ ± s)` e os inversos, e a definição de s fica gravada na figura. O plano separa três ideias de erro: o erro padrão local (covariância do ajuste), a largura da distribuição de ln τ (propriedade do modelo) e o resíduo; erro ausente é “desconhecido”, nunca zero (seção 13). |
| χ′ e χ″ | Partes em fase (χ′) e fora de fase (χ″) da susceptibilidade de corrente alternada. No Magnetismo AC, o tempo de relaxação τ e a largura da sua distribuição saem do ajuste dessas partes em função da frequência (seção 13). |
| χT e χMT | Produto da susceptibilidade molar pela temperatura, em cm³ K mol⁻¹; para spins independentes, é constante (lei de Curie). O plano estima g e S pelo patamar de alta temperatura, o spin total do estado fundamental pelo patamar de baixa (χMT tende a 0,12505 g² Stot(Stot+1)) e o sinal de J pela inclinação de χMT em baixa temperatura (seção 13). |

### H. Inventário de licenças de terceiros

O apêndice H reúne o que o plano sabe sobre as licenças dos componentes de terceiros que cita, em nove partes: como ler e como registrar (H.1), como cada família de licença é tratada (H.2), o que pode ir no instalador, na interface (H.3) e no núcleo, no motor e no sistema (H.4), o que serve só de referência e nunca entra no produto (H.5), os dados e as tabelas externos (H.6), as ferramentas de desenvolvimento, de teste e de integração contínua (H.7), o que o PlotFast.html já carrega (H.8) e o que conferir antes da primeira versão pública (H.9). Juntei as licenças que as seções 3, 4 e 8 a 21 registram, cada uma com a data de leitura que a seção dá, e li de novo, em 29/11/2026, a página de licença de 33 linhas distintas das tabelas H.3 a H.8, marcadas “Lida em 29/11/2026” (repositório, pacote ou documentação), e só uma página de terceiros em outras cinco, marcadas “Indicada”, tudo por WebFetch, que é indicativo: a linha de licença de uma página pode divergir do arquivo de licença da versão que o PlotFast vai fixar. Onde não achei a licença, a tabela diz “não encontrada” ou “a conferir”, e o que escrevi de memória vem dito. Em 11/12/2026 acrescentei as linhas da seção 26 (o D3 e o ECharts 6, só de memória) e mudei o papel do Plotly.js. Nada disto é parecer jurídico (seção 23): o apêndice diz o que li e o que falta ler.

**Recomendo tratar este inventário como a fonte do `THIRD_PARTY.md` e do `deny.toml` e revê-lo em cada PR que acrescenta, troca ou atualiza uma dependência (dedução minha).** Se uma seção do plano disser “a conferir” e este apêndice trouxer a licença com data de leitura, vale o apêndice, e a seção é corrigida na revisão seguinte; se a licença do PlotFast mudar (decisão `20.2`), todas as linhas são revistas.

#### H.1 Como ler e como registrar

As tabelas H.3 a H.7 têm uma coluna “Situação”, que usa quatro estados. A tabela abaixo diz o que cada um quer dizer e o que fazer antes de o componente entrar.

| Situação | O que significa | O que fazer antes de usar |
| --- | --- | --- |
| Lida em dd/mm/aaaa | Li a linha de licença na página do projeto, do pacote ou da documentação, na data dita e na fonte citada | Ler o arquivo de licença da versão fixada (`LICENSE` ou `COPYING`) e anotá-lo no ADR (seção 20) |
| Registrada | A licença vem de uma seção do plano, com a data de leitura que ela cita; não li de novo | Reler na versão fixada, antes de o componente entrar |
| Indicada | Li só uma página de terceiros (agregador de metadados ou espelho), e não a do projeto | Conferir na página ou no arquivo do projeto |
| A conferir | Não consultei. Se a coluna da licença trouxer um valor, é de memória e vem dito | Conferir antes de qualquer uso; sem licença declarada, o componente fica bloqueado (seção 19) |

Quatro registros guardam o resultado no repositório (seções 19 e 20):

- `THIRD_PARTY.md`. Um bloco por componente empacotado, com nome, versão, identificador SPDX, endereço e o aviso de direitos que a licença exige. É gerado a partir do SBOM, e um teste compara a lista com os lockfiles.
- `deny.toml` e o arquivo equivalente para o JS. Listas de licenças permitidas, revisadas caso a caso e bloqueadas (seção 19). Mudar a lista exige ADR.
- `third_party/`. Só o que a licença permite empacotar, com o texto da licença e um registro de origem (commit, hash e adaptações), como o `cobyla-provenance.json` do HTML (seção 20).
- ADR da dependência. Nome, versão, licença e data de consulta de toda ferramenta ou dependência nova (seções 19 e 20). O ADR de ferramentas de teste do marco Q0 parte da tabela H.7.

#### H.2 Como cada família de licença é tratada

A proposta inicial da seção 19 vale para qualquer licença do PlotFast: permitir MIT, Apache-2.0, BSD, ISC e semelhantes; revisar caso a caso MPL-2.0 e LGPL; bloquear GPL, AGPL, licenças de uso não comercial e pacotes sem licença declarada. A tabela aplica essa proposta às famílias que aparecem neste plano. O que cada família exige é descrição de uso geral, escrita de memória, e entra na pendência K.

| Família | Exemplos neste plano | Tratamento |
| --- | --- | --- |
| Permissivas (MIT, ISC, BSD, Apache-2.0, BSL-1.0) | Tauri, React, módulos do D3 e ECharts 6 (de memória, a conferir; seção 26), Plotly.js, Ceres (New BSD), resvg, SheetJS CE, rustls, Lucide | Permitidas. Exigem manter o aviso de direitos e o texto da licença no `THIRD_PARTY.md`; a Apache-2.0 pede também o arquivo NOTICE do projeto, se houver (de memória, a conferir) |
| Fontes sob SIL OFL 1.1 | Inter; Liberation Sans, como alternativa | Permitidas: a fonte vai embutida com o texto da licença e nunca é vendida isolada (de memória, a conferir) |
| Domínio público e CC0 | SQLite; dados do COD | Permitidos. O SQLite avisa que há jurisdições que não reconhecem o domínio público e que a Hwaci vende uma garantia de titularidade; o plano não prevê comprá-la, e a necessidade fica para a consulta jurídica, se a instituição a levantar (a conferir) |
| MPL-2.0 (copyleft por arquivo) | Eigen 3.4.0; gemmi (MPL 2.0 ou LGPL 3.0, à escolha); axe-core, só em teste | Revisar caso a caso. Proposta: permitir o Eigen se nenhum arquivo dele for modificado, com o aviso e a versão usada no `THIRD_PARTY.md`; um arquivo MPL modificado teria de ter o código-fonte da modificação publicado (de memória, a conferir; o encaixe é dedução minha) |
| LGPL | xylib e brukeropusreader, como oráculos; WebKitGTK, GTK e glibc no Linux (de memória) | Revisar caso a caso. Biblioteca que o plano escolhe como dependência não entra (seção 23). Biblioteca do sistema ligada dinamicamente é inevitável no Linux e vira pergunta nova da consulta jurídica (H.9) |
| GPL e AGPL | ccfit2, PHI, Veusz, Profex, xrayutilities; HyperFormula (GPLv3 ou proprietária) | Bloqueadas no que se distribui. Servem de referência e de oráculo local, sem copiar código; se as saídas podem virar casos dourados é a pergunta 2 da seção 23 |
| Uso não comercial | jcampconverter 12.5.0 (CC BY-NC-SA 4.0) | Bloqueada: proíbe uso comercial (seção 12). Só oráculo local |
| Comercial ou proprietária | `dockview-enterprise`; predição do Mnova; CSD, ICSD e PDF | Fora do plano. Do dockview entram só os pacotes MIT; o usuário traz os arquivos das bases licenciadas, e o PlotFast não os redistribui (seções 3 e 12) |
| Licença própria | GSAS-II (Open Source License do UChicago Argonne) | O plano só exporta dados para ele, e nenhum código entra. Se um dia entrar, revisão caso a caso, por causa da cláusula de retorno e da menção ao contrato com o Departamento de Energia dos EUA |
| Sem licença declarada | Qualquer pacote sem licença na página nem no manifesto | Bloqueado (seção 19) |
| Termos de serviço ou de uso | WebView2 Runtime, SignPath Foundation, Google Drive API, GitHub | Não são licenças de código: seções 18 e 21 e apêndice D |

#### H.3 Interface e módulos (TypeScript, webview e WebAssembly)

Componentes de interface, de leitura de arquivos e de figuras que vão no pacote do app ou nos módulos. “Candidato” quer dizer que o plano ainda não decidiu.

| Componente | Papel no plano | Licença | Situação | Seção |
| --- | --- | --- | --- | --- |
| Arimo | Fonte das figuras, quando a Arial não existe | Apache 2.0 | Registrada (seção 10) | 10 |
| D3 (d3-array, d3-scale, d3-format, d3-shape e d3-contour) | Escalas, formatos, formas e contornos do motor gráfico (candidato) | ISC (de memória, a conferir) | A conferir: não li a licença; a seção 26 a cita de memória | 26 |
| dockview | Layout de painéis, abas e janelas destacáveis | MIT; o mesmo repositório traz o `dockview-enterprise`, comercial, que o plano não usa | Lida em 29/11/2026 (README no GitHub); segundo o README, o `LICENCE.md` de cada pacote é a licença que vale | 4 |
| ECharts 6 | Reserva do motor gráfico, com quebra de eixo nativa (candidato) | Apache-2.0, projeto da Apache Software Foundation (de memória, a conferir) | A conferir: li só as páginas de novidades, de registro de mudanças, de renderização no servidor e de exemplo de quebra de eixo (apêndice I.10), e não a de licença | 26 |
| gemmi | Leitura de CIF e de grupos espaciais no DRX (candidato) | MPL 2.0 ou, à escolha, LGPL 3.0 | Lida em 29/11/2026 (PyPI, versão 0.7.5, de 02/03/2026); a seção 12 dizia “MPL, a conferir a versão” | 12 |
| Glide Data Grid | Planilha em canvas | MIT | Registrada (README, seções 4 e 11) | 4, 11 |
| Inter | Fonte da interface | SIL OFL 1.1 | Registrada (seção 10); a cobertura de grego sai do spike de design | 10 |
| jsPDF e svg2pdf.js | PDF vetorial a partir do SVG | MIT | Registrada (seção 8) | 8 |
| Liberation Sans | Alternativa à Arimo | SIL OFL (desde a versão 2.0, de julho de 2012) | Registrada (seção 10) | 10 |
| Lucide | Ícones de linha, em 16 e 20 px | ISC | Lida em 29/11/2026 (README no GitHub: “licensed under the ISC License”); a seção 10 dizia “a confirmar”. A página chama o projeto de fork do Feather Icons: se o `LICENSE` traz também o aviso do Feather, conferir | 10 |
| math.js | Avaliador de fórmulas, plano B do formula-v1 | Apache-2.0 | Registrada (seção 11; versão 14.5.3 no npm) | 11 |
| NMRium e nmr-processing | Motor e funções de RMN (candidatos do spike F4-2) | MIT (nmr-processing 13.0.2) | Registrada (seções 3 e 14) | 3, 14 |
| Paleta Okabe–Ito | Cores padrão das séries | Não registrada | A conferir: o plano só atribui a paleta a Okabe e Ito, e a atribuição vai na tela Sobre | 10 |
| Plotly.js | Desenho da tela no HTML congelado; no desktop, só como último recurso (seção 26) | MIT | Lida em 29/11/2026 (página do pacote plotly.js-dist no npm: “Code released under the MIT license”); os pacotes embutem dependências com avisos próprios (de memória, a conferir) | 8, 20 e 26 |
| React | Biblioteca de interface | MIT | Lida em 29/11/2026 (README no GitHub: “React is MIT licensed”) | 4 |
| SheetJS CE | Leitura de .xlsx, .xls e .ods | Apache-2.0 | Registrada (seção 11); versão 0.20.2 ou mais nova, da CDN do SheetJS | 11 |
| uPlot | Reserva para séries muito longas (candidato) | MIT | Registrada (seção 8) | 8 e 26 |

#### H.4 Núcleo em Rust, motor nativo e sistema

Componentes do núcleo em Rust, do motor de ajuste (C++, WebAssembly e TypeScript) e do sistema em que o app roda. Nos crates, “à escolha” quer dizer que a página oferece mais de uma licença e quem usa o crate escolhe uma. As linhas do sistema não são dependências que o plano escolhe: entram aqui porque o instalador as baixa ou as leva dentro.

| Componente | Papel no plano | Licença | Situação | Seção |
| --- | --- | --- | --- | --- |
| argon2 e chacha20poly1305 (RustCrypto) | Derivação de chave e cifra do arquivo de credenciais e dos dados no Drive (spike FD-5) | Apache-2.0 e MIT, à escolha | Lida em 29/11/2026 (docs.rs; argon2 0.6.0 e chacha20poly1305 0.11.0, que traz o XChaCha20Poly1305) | 18 |
| Ceres Solver 2.1.0 | Ajuste não linear, na mesma versão do HTML | New BSD (BSD de 3 cláusulas) | Lida em 29/11/2026 (documentação “latest”, que lista a 2.2 como estável: “licensed under the New BSD license”). A página avisa que as dependências opcionais têm licenças próprias, que podem mudar a licença do resultado; o motor usa DENSE\_QR e deve ser compilado sem elas (dedução minha) | 4, 9 |
| COBYLA (jcobyla) | Otimização com restrições do Magnetismo, vinda do HTML | MIT (jcobyla); a origem, o nlp.js do JSXGraph, tem licença dupla (MIT ou LGPL), usada como MIT | Registrada (seção 20, leitura de 12/11/2026); a cadeia do jcobyla até o código Fortran de Powell não foi conferida | 13, 20 |
| Eigen 3.4.0 | Álgebra linear e diagonalização, na mesma versão do HTML | MPL 2.0 | Lida em 29/11/2026 (README no GitLab: “licensed under the Mozilla Public License 2.0”). Um espelho do `COPYING.README`, de data que não conferi, diz “primarily MPL2 licensed” e que alguns arquivos trazem código de terceiros sob BSD ou outras licenças compatíveis com a MPL2: conferir quais entram no motor | 4, 9, 13 |
| Emscripten 6.0.11 | Compilador do C++ para WebAssembly, na versão do HTML | Não registrada | A conferir: a licença da ferramenta e a do código de apoio que ela acrescenta ao WebAssembly | 9, 13 |
| keyring | Chaveiro do sistema, para os tokens do Drive | MIT ou Apache-2.0 | Registrada (seção 18); o crate é usado direto, e o plugin tauri-plugin-keyring-store não é adotado | 18 |
| LAPACK e OpenBLAS | Diagonalização de matrizes grandes (candidatos do spike F3-2) | Não registrada | A conferir antes do F3-2 | 13 |
| ml-matrix | Motor de ajuste em JavaScript, plano B e oráculo | MIT | Lida em 29/11/2026 (README da 6.12.1 no unpkg: “MIT”); o plano usa a 6.15.0, cuja licença não li; no HTML, “MIT, com os avisos dentro do arquivo” (seção 20) | 9, 20 |
| oauth2 | OAuth 2.0 do Drive | Apache-2.0 e MIT | Lida em 29/11/2026 (GitHub: “Apache-2.0, MIT licenses found”); a página cita o PKCE só como tópico do repositório | 18 |
| Quadratura de Lebedev (biblioteca a escolher) | Média sobre orientações em M(H) de pó | Não registrada | A conferir no spike F3-4; sem licença compatível, outra grade esférica, como a seção 13 já admite | 13 |
| reqwest | Cliente HTTPS do Drive | Apache-2.0 e MIT, à escolha | Lida em 29/11/2026 (docs.rs, versão 0.13.5, de 08/09/2026) | 18 |
| resvg (com rustybuzz, ttf-parser e fontdb) | Rasterizador de PNG e TIFF a partir do SVG (candidato) | resvg: Apache-2.0 ou MIT | Registrada (seção 19, README da 0.47.0 lido em 10/11/2026); a licença das três bibliotecas de texto não li | 19 |
| rusqlite e SQLite | Arquivo `.plotfast`, que é um banco SQLite; o crate rusqlite é a escolha da implementação (dedução minha) | rusqlite: MIT; SQLite: domínio público | Lida em 29/11/2026 (README do rusqlite 0.40.0: “MIT”, e a opção `bundled` compila o SQLite 3.53.1 de dentro do libsqlite3-sys; página do SQLite: “in the public domain and does not require a license”) | 4, 5 |
| rustls | TLS do cliente HTTPS | Apache-2.0, MIT e ISC, à escolha | Lida em 29/11/2026 (README no GitHub). Os provedores de criptografia (aws-lc-rs ou ring) têm licenças próprias que a página não traz: a conferir | 18 |
| Tauri 2 | Runtime do app, atualizador, sidecar e plugins oficiais | Apache-2.0 e MIT | Lida em 29/11/2026: o código-fonte do crate tauri 2.6.2 no docs.rs traz `LICENSE_APACHE-2.0` e `LICENSE_MIT`; a expressão SPDX não apareceu, e uma página de terceiros mostrava só “apache-2.0” (a conferir no repositório). Os plugins oficiais não li | 4, 21 |
| WebKitGTK, GTK e glibc (Linux) | Webview e bibliotecas de base | LGPL (de memória, a conferir) | A conferir. O `.deb` e o `.rpm` dependem delas. O AppImage é portátil e não depende dos pacotes do sistema (seção 21), o que pressupõe empacotá-las (dedução minha). A seção 23 manda nada LGPL entrar no que se distribui; este caso é a pergunta nova do H.9 | 4, 21, 23 |
| WebView2 Runtime (Windows) | Webview do Windows | Termos próprios da Microsoft | A conferir: o instalador comum baixa o runtime, e o instalador do laboratório (`offlineInstaller`, cerca de 127 MB) e o modo `fixedRuntime` (cerca de 180 MB) o levam dentro do que distribuímos (seção 21); os termos de redistribuição não li | 21 |
| WKWebView (macOS) | Webview do macOS | Componente do sistema | Não aplicável: o app não o redistribui (dedução minha) | 4 |

#### H.5 Referências e oráculos (nunca entram no produto)

Programas e bibliotecas que o plano estuda, compara ou usa como destino de exportação, e que nunca entram no instalador nem em `third_party/`. Nenhum código deles é copiado, qualquer que seja a licença (seção 20). A licença decide só onde o oráculo roda: os de licença restritiva rodam apenas na máquina de desenvolvimento, sem distribuição, e se as saídas podem ser guardadas é a pergunta 2 da seção 23.

| Componente | Papel no plano | Licença | Situação | Seção |
| --- | --- | --- | --- | --- |
| BGMN | Motor de refinamento por baixo do Profex | Não consultada | A conferir | 12 |
| brukeropusreader | Referência do formato OPUS da Bruker | LGPLv3 | Registrada (seção 12) | 12 |
| ccfit2 5.14.0 | Oráculo e fonte das fórmulas do ajuste AC | GPL-3.0 | Registrada (seções 9 e 13) | 9, 13 |
| cheminfo/nmredata | Referência do formato NMReDATA | MIT | Registrada (seção 14); o marco 4.2 escreve o gravador próprio | 14 |
| ColorPy | Fonte da transcrição da tabela de funções de cor da CIE | Não registrada | A conferir, junto com as condições de uso da própria tabela (F6-2) | 16 |
| colour-science | Segundo cálculo da cor (CIE) nos testes | BSD de 3 cláusulas | Lida em 29/11/2026 (PyPI, versão 0.4.7, de 06/12/2025: “OSI Approved (BSD-3-Clause)”); a seção 16 dizia “a conferir” | 10, 16 |
| EasySpin 6.0.6 | Régua de comparação das simulações de EPR; fonte da lista de formatos | MIT | Registrada (seção 15): página do projeto no GitHub, conferida em 04/11/2026; ler o `LICENSE.md` antes de qualquer reaproveitamento | 3, 15 |
| epyr e pyepri | Leitores de BES3T em Python, para comparar | Não registrada | A conferir no spike F5-1 | 15 |
| geddes 1.0.1 | Referência de leitores de DRX, em Rust | MIT | Registrada (seção 12); de um único mantenedor | 12 |
| GSAS-II | Destino de exportação (Rietveld, LeBail e Pawley) | GSAS-II Open Source License, do UChicago Argonne: uso por qualquer pessoa, sem royalties, com condições de redistribuição | Lida em 29/11/2026 (texto `license2013.txt` do repositório do APS, com a cláusula sobre obras derivadas e a menção ao contrato com o Departamento de Energia dos EUA); a seção 12 dizia “a conferir”. Nenhum código entra | 12 |
| HyperFormula 3.2.0 | Planilha por célula, descartada | GPLv3 ou proprietária, em duas licenças | Registrada (seção 11) | 11 |
| impedance.py, impedancefitter e pyimpspec | Referências de EIS | Não registrada | A conferir no spike F7-4 | 17 |
| jcampconverter 12.5.0 | Leitor de JCAMP-DX em JavaScript | CC BY-NC-SA 4.0, que proíbe uso comercial | Registrada (seção 12); o plano escreve o analisador a partir da norma | 12 |
| MAGPACK | Oráculo do ajuste DC (spike F3-6) | Não encontrada | Procurei em 29/11/2026 e não achei a página de distribuição nem a licença; a conferir com os autores, e o plano não contacta ninguém sem instrução | 13 |
| nmrglue 0.12 | Oráculo de leitura Bruker, de filtro digital e de fase automática | BSD | Registrada (seções 3 e 14) | 3, 14 |
| NumPy, SciPy e scikit-image | Cálculos de conferência (apêndices E e F) e oráculos | Não registrada | A conferir (de memória, licenças BSD) | 4, 10; apêndices E e F |
| PHI | Oráculo do ajuste DC (spike F3-6) | GPL versão 3 ou, à escolha, qualquer posterior; o código-fonte é oferecido | Lida em 29/11/2026 (página do PHI: “either version 3 of the License, or (at your option) any later version”; o histórico da versão 3.0.4 diz “PHI is now licensed under GPLv3” e há o link “PHI v3.2.0 source code”). Corrige a seção 13, que dizia “ainda não consultada”: o PHI entra na regra do ccfit2 | 13 |
| Profex | Interface do BGMN e destino de exportação | GPL v2 ou posterior | Registrada (seção 3) | 3, 12 |
| ProteoWizard (msconvert) | Conversão de MS feita pelo usuário | Não registrada | A conferir (spikes F7-8 a F7-10) | 17 |
| pyngb 0.6.1 | Referência do `.ngb` da NETZSCH | MIT | Registrada (seção 12); não oficial e em estágio Alpha | 12 |
| pyTGA, nirs4all-formats, SpectroChemPy e spa-on-python | Descrições e leitores de referência de formatos de TG e de IV | Não registrada | A conferir antes de usar como oráculo | 12 |
| specio | Referência do `.sp` do PerkinElmer | BSD de 3 cláusulas | Lida em 29/11/2026 (PyPI, versão 0.1.0, de 09/02/2018: “OSI Approved (BSD3)”); a seção 12 dizia “a conferir” | 12 |
| Veusz | Referência da figura como árvore de objetos | GPL | Registrada (seção 3) | 3 |
| xrayutilities | Oráculo de DRX | GPL 2 ou posterior | Lida em 29/11/2026 (PyPI, versão 1.8.0, de 21/07/2026: “GPL-2.0-or-later”) | 12 |
| xylib 1.6 | Mapa de formatos de difração e espectroscopia | LGPL (a versão da licença não consta no plano) | Registrada (seções 3 e 12); sem versão desde 08/09/2020 | 3, 12 |

#### H.6 Dados, tabelas e bancos externos

Dados que o plano usa ou pode usar e que não são código: bancos abertos, tabelas de constantes, de massas atômicas e de cor, conjuntos certificados de teste e arquivos de exemplo. A pergunta é a mesma para todos: o que li sobre a reutilização e a redistribuição. A tabela repete as condições que as seções registram e não as completa de memória. As tabelas digitadas pelo próprio projeto a partir de artigos entram na lista porque a fonte e a versão de cada uma ficam gravadas nos arquivos de dados (seções 13 e 14).

| Componente | Papel no plano | Licença | Situação | Seção |
| --- | --- | --- | --- | --- |
| Arquivos de exemplo cedidos por fabricantes e usuários | Base dos leitores e dos casos dourados | Autorização escrita de quem cedeu | Registrada (seções 19 e 21): só entram no repositório aberto com licença ou permissão escrita, e os dados não publicados ficam no repositório privado de dados; a permissão necessária é a pergunta 5 da seção 23 | 7, 12, 19, 21, 23 |
| CIAAW, massas atômicas padrão | Massa molar sugerida a partir da fórmula, com a edição da tabela gravada (Magnetismo e TG) | Não registrada | A conferir: o plano usa a tabela da CIAAW e o valor convencional para os elementos de massa em intervalo, “a conferir” (seção 13), e as massas do exemplo do oxalato de cálcio (seção 12) também estão “a conferir com a tabela da IUPAC”; os termos de reutilização da tabela não li | 12, 13 |
| CIE 1931, funções de cor (tabela de 95 linhas) | Cor da luminescência: x, y, CCT e Duv, com a tabela embutida e interpolada por spline cúbica a cada 1 nm | Não registrada | A conferir: a tabela (360 a 830 nm, de 5 em 5 nm) foi transcrita da página do ColorPy (`ciexyz.py`), que reproduz os valores da CIE, e a transcrição passou em três critérios (as áreas das três funções, a cromaticidade do branco de energia igual e pontos do contorno espectral). As condições de uso dos dados da CIE e as do ColorPy ficam para o spike F6-2, antes de embutir a tabela no instalador | 16 |
| CODATA 2018 e 2022 | Valores das constantes físicas na tabela `const-v1`, com as duas edições (apêndice F) | Não registrada | A conferir: li os valores e não os termos. Os valores vêm das tabelas do SciPy 1.18.1 e foram comparados, por WebFetch (indicativo), com o cartaz do NIST de 2022 (`wall_2022.pdf`) e o cartão de bolso de 2018 (`wallet_2018.pdf`), lidos em 23/11/2026; o cartaz de 2018 não pôde ser lido. A licença das tabelas do SciPy e os termos de reutilização do NIST e da CODATA não li | 11, 13, 15, 16, 17; apêndice F |
| Crystallography Open Database (COD) | Estruturas de referência do DRX: pacote de dados sem código, com padrões calculados pelo motor | CC0, segundo a política do COD | Registrada (seção 12, com a política do COD citada lá); a seção manda reconferir no momento do download | 12 |
| CSD, ICSD e PDF | Bancos licenciados de estruturas e de padrões de DRX | Comercial ou proprietária | Registrada (seção 12): o usuário traz os arquivos que a instituição licencia, e o PlotFast não os redistribui | 3, 12 |
| Dados de exemplo do TopSpin | Testes locais do leitor e do processamento de RMN | Não registrada | A conferir (seção 14): a licença para redistribuí-los não li, e sem ela os arquivos ficam fora do repositório | 14 |
| NIST, composições isotópicas | Padrão isotópico por convolução das abundâncias naturais (extra de espectrometria de massas) | Não registrada | Registrada (seção 17): “versão e licença a conferir”, nos spikes F7-8 a F7-10, que só se definem quando o módulo entrar na fila | 17 |
| NIST SRD 35, IV em fase gasosa (JCAMP-DX) | Corpus de teste do IV, só se a licença permitir | Não registrada | Registrada (seção 12): as condições de redistribuição estão por verificar | 12 |
| NIST StRD (Statistical Reference Datasets) | Valores certificados de estatística, regressão linear, ANOVA e regressão não linear, que são os casos dourados do marco Q1 | Não registrada | Registrada (seções 9 e 11): as condições de redistribuição num repositório aberto são a pergunta 4 da seção 23, para antes da Fase 1 | 9, 11, 19, 23 |
| nmrshiftdb2 | Predição de deslocamentos de RMN, se o spike F4-6 aprovar | Dados: “open content license”, sem nome; software: código aberto, sem licença nomeada | Lida em 29/11/2026 (página do projeto: “The nmrshiftdb2 software is open source, the data is published under an open content license”); nenhuma licença é nomeada, e o spike F4-6 consulta a licença e os dados. Nenhum dado sem licença entra no repositório | 14 |
| Programas de demonstração e especificação da PicoQuant (GitHub) | Segundo leitor de `.ptu` e `.phu`, para o spike F6-1 | Não consta na página do repositório | Registrada (seção 16): a página não traz a licença do repositório, e o spike F6-1 a anota | 16 |
| Tabelas de solvente, de Ξ e de Pascal, digitadas da literatura | Referência de 0 ppm e solventes do RMN; diamagnetismo de Pascal do Magnetismo; arquivos de dados com fonte e versão | Não registrada | A conferir: o plano as digita e as confere duas vezes (Fulmer e colaboradores, 2010; Gottlieb e colaboradores, 1997; IUPAC, 2001, com a atualização de 2008 a conferir; Bain e Berry, 2008); os termos de reutilização dos artigos não li | 13, 14 |

#### H.7 Ferramentas de desenvolvimento, teste e CI

Ferramentas que ficam no repositório, na integração contínua (CI) e na máquina de quem desenvolve, escolhidas ou candidatas nas seções 4, 19, 20 e 21. Não entram no instalador, salvo o que a coluna “Situação” disser (dedução minha). O ADR de ferramentas do marco Q0 parte desta tabela e traz a versão fixada de cada uma. As linhas “Indicada” vêm de uma página de terceiros e não valem como leitura do projeto. “Nível” é o nível da pirâmide de testes da seção 19.

| Componente | Papel no plano | Licença | Situação | Seção |
| --- | --- | --- | --- | --- |
| Accessibility Insights for Web | Roteiro manual de acessibilidade, para o WCAG 2.1 AA (nível 9) | Não registrada | A conferir: a página do Playwright, lida em 09/11/2026, o chama de “gratuito e de código aberto”; a licença não li | 19 |
| Astro, Starlight e Pagefind | Site de documentação, publicado no GitHub Pages | Não registrada | A conferir: li a documentação do Starlight em 13/11/2026 e não anotei a licença dos três; o site não entra no instalador | 21 |
| axe-core e @axe-core/playwright 4.11.3 | Regras de acessibilidade e integração com o Playwright (nível 9): o teste afirma uma lista de violações vazia | MPL-2.0 | Lida em 29/11/2026 (axe-core: GitHub; @axe-core/playwright: campo `license` do `package.json` da versão 4.11.3, servido pelo jsDelivr); a seção 19 deixava “versão e licença do pacote” em aberto. Só roda em teste | 19 |
| cargo-deny | Verificação de licenças, pacotes proibidos, avisos de segurança e fontes dos crates (nível 10) | Apache-2.0 ou MIT | Registrada (seção 19, README lido em 09/11/2026) | 4, 19 |
| cargo-fuzz | Fuzzing dos leitores em Rust (nível 3), com o libFuzzer e o compilador nightly | MIT e Apache-2.0 | Lida em 29/11/2026 (README no GitHub) | 19 |
| Catch2 | Testes de unidade em C++, alternativa ao GoogleTest (nível 2) | BSL-1.0 | Indicada em 29/11/2026: a página do pacote 3.7.0 no registro de componentes da Espressif mostra a licença do pacote e não a do projeto; a seção 19 não tinha lido a página | 19 |
| criterion | Medidas de desempenho em Rust (nível 8) | Apache-2.0 ou MIT | Lida em 29/11/2026 (docs.rs); a seção 19 não tinha lido a página | 19 |
| Dependabot, GitHub Actions e GitHub Pages | Alertas de dependências, integração contínua e site | Termos de serviço do GitHub | A conferir: não são licenças de código, e os termos não li; a disponibilidade em repositório privado e os preços dos executores ficam para o ADR da CI no marco Q0 (seção 19) | 19, 20, 21 |
| fast-check | Testes de propriedade em TypeScript (nível 1) | MIT | Lida em 29/11/2026 (GitHub); a seção 19 dizia que a página lida não trazia a licença | 19 |
| Gerador de SBOM e verificador de licenças do JS (a escolher) | Lista de dependências em CycloneDX ou SPDX, anexada à versão, e verificação das licenças dos pacotes JS na CI | Não escolhidos | A conferir: o formato do SBOM sai do spike 5, e o verificador do ADR da CI no marco Q0; cada ferramenta escolhida entra aqui com a licença | 19, 21 |
| gitleaks | Varredura de segredos no repositório privado de dados de teste e hook antes do commit (candidato) | MIT | Lida em 29/11/2026 (GitHub); a seção 19 dizia que a licença não constava no trecho lido. Os comandos atuais seguem a conferir | 19 |
| GoogleTest | Testes de unidade em C++ (nível 2) | BSD de 3 cláusulas | Indicada em 29/11/2026: o arquivo `LICENSE` de um espelho em code.ornl.gov, e não o do projeto; a seção 19 não tinha lido a página | 19 |
| Jazzer.js | Fuzzing dos leitores em TypeScript (nível 3) | Apache-2.0 | Indicada em 29/11/2026: metadados do repositório no ecosyste.ms, e não a página do projeto; a seção 19 dizia que a página lida não trazia a licença | 19 |
| NSIS | Instalador do Windows (`-setup.exe`), o padrão do plano; o instalador gerado leva o código de execução do NSIS (dedução minha) | zlib/libpng; os módulos de compressão têm licenças próprias (bzip2 e, no módulo lzma, a Common Public License 1.0) | Indicada em 29/11/2026: uma cópia do manual do NSIS em documentation.help, e não o site do projeto; a versão que o Tauri usa não li | 6, 21 |
| Playwright | Testes de interface, de capturas e de acessibilidade, em Chromium (níveis 5, 7 e 9) | Apache-2.0 | Lida em 29/11/2026 (repositório microsoft/playwright no GitHub) | 4, 10, 19 |
| pnpm | Gerenciador de pacotes do JS | MIT, exceto o pnpr | Lida em 29/11/2026 (página do pnpr em pnpm.io: o pnpr é “source-available” e usa a PolyForm Shield License 1.0.0, e “This is the only part of the pnpm monorepo that is not MIT licensed”). O plano usa o pnpm e não o pnpr (dedução minha) | 4, 19, 20 |
| proptest | Testes de propriedade em Rust (nível 1) | MIT ou Apache-2.0 | Lida em 29/11/2026 (docs.rs); a seção 19 não tinha lido a página | 19 |
| release-please | Versões e changelog a partir dos commits, com a PR de release (seção 20) | Apache-2.0 | Lida em 29/11/2026 (README no npm: “Apache Version 2.0”) | 20, 21 |
| SignPath Foundation | Assinatura de código do Windows para projetos de código aberto, primeira opção se a licença permitir | Termos do serviço | Registrada (seção 21): o serviço exige licença aprovada pela OSI, sem dupla licença comercial em nenhum componente e sem componente proprietário, o que liga a escolha à decisão `20.2` | 21, 23 |
| tauri-driver | WebDriver do Tauri para o ponta a ponta no Windows e no Linux (nível 6) | Apache-2.0 ou MIT | Lida em 29/11/2026 (`Cargo.toml` da versão 2.0.6, no docs.rs: `Apache-2.0 OR MIT`) | 19 |
| Vite | Empacotador e servidor de desenvolvimento da interface; trechos de apoio dele podem ir no pacote do app (dedução minha) | MIT | Lida em 29/11/2026 (`LICENSE.md` da versão 8.1.5, no unpkg: licença do núcleo, MIT, seguida das licenças das dependências embutidas: Apache-2.0, BSD-2-Clause, CC0-1.0, ISC e MIT) | 4, 19, 20, 21 |
| Vitest | Testes de unidade, numéricos, de leitores e de contrato em TypeScript (níveis 1 a 4) | MIT | Indicada em 29/11/2026: a página do licenses.dev para a versão 2.1.9, e não a do projeto; a versão que o plano fixar pode diferir | 4, 19 |
| WebdriverIO e tauri-plugin-wdio-webdriver | Ponta a ponta no macOS, com o plugin embutido (spike da Fase 0, decisão `19.5`) | MIT, os dois | Lida em 29/11/2026 (WebdriverIO: README no GitHub, seção “License”; plugin 1.3.0, de 03/08/2026: página do docs.rs, que não conseguiu compilar essa versão e indica a 1.5.1 como a última compilação bem-sucedida) | 19, 24 |
| WiX Toolset | Instalador MSI do Windows, por máquina, para a TI, em melhor esforço na Fase 2 | Microsoft Reciprocal License (MS-RL) | Lida em 29/11/2026 (wixtoolset.org: “The WiX toolset is released under the Microsoft Reciprocal License (MS-RL)”). A documentação da FireGiant tem um link “Open Source Maintenance Fee” cujos termos não li, e a versão que o Tauri baixa não conferi: a conferir | 21 |

#### H.8 O que o PlotFast.html carrega

A seção 20 registra o que o arquivo carrega de terceiros, a partir de uma busca por avisos de licença no arquivo e da leitura de `src/vendor/`, feitas em 12/11/2026. A tabela repete essa lista, acrescenta o que li depois e inclui os arquivos de teste que a pasta do projeto guarda ao lado dele. O HTML fica parado, e nenhuma correção entra nele: os avisos que faltarem vão num `THIRD_PARTY.md` ao lado do arquivo, no repositório `plotfast-html` (dedução minha).

| Componente | Como entra no HTML | Licença | Situação | Seção |
| --- | --- | --- | --- | --- |
| Arquivos de `tests/fixtures/` e `.json` de teste com saídas do ccfit2 | Não entram no `PlotFast.html`: ficam na pasta `tests/` do projeto, que iria para o repositório `plotfast-html` | Origem não conferida | A conferir (seção 20): a origem dos dados de `tests/fixtures/` e dos `.json` com saídas do ccfit2 está por conferir. Se os arquivos de `colecole-txt` não forem do usuário, ou ele não puder publicá-los, vão para o repositório privado de dados. Saídas do ccfit2 (GPL-3.0) guardadas como casos dourados são a pergunta 2 da seção 23 | 19, 20, 23 |
| COBYLA (do nlp.js do JSXGraph) e jcobyla | Guardado em `src/vendor/`, com o texto da licença MIT e o `cobyla-provenance.json` (commit, hash do original, licença e adaptações); o jcobyla fica dentro dele e remete ao código Fortran de Powell | MIT (o nlp.js tem licença dupla, MIT ou LGPL, usada como MIT; jcobyla: MIT) | Registrada (seção 20, leitura de 12/11/2026); a cadeia do jcobyla até o Fortran de Powell não foi conferida | 13, 20 |
| ml-matrix e pacotes pequenos de apoio | Dentro do arquivo, com os avisos de licença | MIT, com os avisos dentro do arquivo | Registrada (seção 20, leitura de 12/11/2026); o plano não nomeia os pacotes pequenos, e listá-los é pendência | 9, 20 |
| Módulo C++ `createPlotFastCpp` (Emscripten 6.0.11) | Código próprio compilado para WebAssembly, que liga o Ceres 2.1.0 e o Eigen 3.4.0 (seção 9) | Código próprio; Ceres: New BSD; Eigen: MPL 2.0 (H.4) | A conferir: a lista da seção 20 não cita avisos do Ceres nem do Eigen no arquivo, e não conferi se o HTML os traz; vale o mesmo para o código de apoio que o Emscripten acrescenta (H.4) | 9, 20 |
| Plotly.js | Pedido por `<script src>` ao endereço `cdn.plot.ly`, com a versão no próprio endereço | MIT | Lida em 29/11/2026 (H.3, página do pacote plotly.js-dist no npm); a seção 20 dizia que a licença do Plotly não fora conferida | 8, 20 |

#### H.9 O que conferir antes da primeira versão pública

Lista de leitura e de decisão, na ordem em que cada item pode travar o lançamento (dedução minha). Nada aqui é parecer jurídico (seção 23), e o que não li está dito.

- Arquivo de licença de cada versão fixada. Para cada linha “Lida” ou “Registrada”, ler o `LICENSE` ou o `COPYING` da versão que o `Cargo.lock` e o `pnpm-lock.yaml` fixam e anotar no ADR a versão, o identificador SPDX e a data. A linha de licença de uma página pode divergir do arquivo, e o WebFetch devolve um resumo e não o texto.
- Linhas “Indicada” e “A conferir”. Ler a página ou o arquivo do projeto antes de o componente entrar: Vitest, GoogleTest, Catch2, Jazzer.js e NSIS (H.7); Emscripten, LAPACK, OpenBLAS e a biblioteca de Lebedev (H.4); NumPy, SciPy e scikit-image (H.5, de memória com licença BSD); as tabelas de H.6. As de H.7 saem no ADR de ferramentas do marco Q0, e as de dados saem nos spikes de cada módulo.
- PHI. A página diz GPL versão 3 ou posterior (H.5), então ele entra na regra do ccfit2: referência e oráculo local, sem copiar código. A seção 13 dizia “ainda não consultada”, e a pergunta 1 da seção 23 passa a incluí-lo.
- MAGPACK. Não achei a página de distribuição nem a licença. Se o spike F3-6 o quiser como oráculo, o contato com os autores é decisão do usuário, e o plano não escreve a ninguém sem instrução.
- Ceres e Eigen. Ler o texto de licença da versão 2.1.0 do Ceres e compilar o motor sem as dependências opcionais, que a página diz terem licenças próprias. Usar o Eigen sem modificar nenhum arquivo, com a versão e os avisos no `THIRD_PARTY.md`, e conferir quais arquivos entram no motor, porque o espelho do `COPYING.README` fala de código de terceiros em alguns deles (de memória, o Eigen tem a macro `EIGEN_MPL2_ONLY`, que deixa de fora o que não for MPL2; a conferir).
- Plotly.js. Fica no HTML congelado e só voltaria ao desktop se o spike 1 reprovar o motor próprio e o ECharts 6 (seção 26). Os pacotes embutem dependências com avisos próprios (de memória, a conferir): no HTML, o `THIRD_PARTY.md` as repete; no desktop, se ele voltar, o SBOM do app as lista.
- Motor gráfico (seção 26). Ler o `LICENSE` de cada módulo do D3 usado (`d3-array`, `d3-scale`, `d3-format`, `d3-shape` e `d3-contour`; ISC, de memória) e do ECharts 6 (Apache-2.0, de memória, e o arquivo NOTICE, se houver), na versão que o `pnpm-lock.yaml` fixar. O d3fc só serviu de referência para a escala descontínua, e a licença dele não li.
- rustls e criptografia. Os provedores (aws-lc-rs ou ring) têm licenças que a página do rustls não traz. O `deny.toml` precisa permiti-las com exceção por crate, e o ADR diz qual provedor vale.
- Árvore do Tauri. O primeiro `cargo deny check licenses` do marco Q0 lista as licenças de todos os crates transitivos. De memória, aparecem MPL-2.0, Unicode-3.0 e CDLA-Permissive-2.0 (a conferir), e cada uma pede uma linha no `deny.toml` ou uma revisão caso a caso (seção 19).
- Bibliotecas do sistema e WebView2. É a pergunta 9 da consulta jurídica (seção 23): o `.deb`, o `.rpm` e o AppImage dependem de bibliotecas LGPL do sistema (WebKitGTK, GTK e glibc, de memória), e o instalador do laboratório e o modo `fixedRuntime` levam o WebView2 Runtime dentro do que distribuímos, com termos de redistribuição que não li.
- Lucide. Ler o `LICENSE`: a página chama o projeto de fork do Feather Icons, e o arquivo pode trazer dois avisos de direitos.
- Pacotes comerciais. A verificação de licenças do JS deve bloquear o `dockview-enterprise` pelo nome, e o `package.json` do app lista só os pacotes MIT do dockview.
- Dados e tabelas. Nenhuma tabela de H.6 entra no instalador sem uma linha “Lida” ou uma decisão por escrito: CIE (spike F6-2), constantes e massas atômicas (apêndice F e seção 13), solventes e Ξ (pendência “na tabela de referência” da seção 14), Pascal (spike F3-8) e a paleta Okabe–Ito, cuja atribuição vai na tela Sobre.
- PlotFast.html. Criar o `THIRD_PARTY.md` do HTML no repositório `plotfast-html`, ao lado do arquivo, com Plotly, COBYLA, jcobyla, ml-matrix, os pacotes pequenos de apoio e o módulo C++ com Ceres e Eigen (H.8), e conferir a origem dos dados de `tests/fixtures/`. O HTML em si não é editado.
- Licença do PlotFast. Se a decisão `20.2` mudar, todas as linhas e as famílias de H.2 são revistas; a SignPath exige licença aprovada pela OSI e sem componente proprietário (seção 21).

### I. Fontes consultadas, com data

Este apêndice lista as páginas e os documentos de que o plano tira fatos, com o endereço, a data em que os li (quando a data ficou registrada) e, quando a página mostra, a data em que ela foi atualizada. Serve a dois usos: conferir o plano contra as fontes e saber o que reler antes de cada marco. As seções 18 a 21 e os apêndices C e D já trazem a data de leitura no próprio texto; as seções 3 a 17 não trazem, e para elas as tabelas I.4 a I.7 dão só o endereço. A seção 26 traz as datas no próprio texto, e a tabela I.10 repete as páginas dela com o endereço. Quando uma seção e este apêndice divergem, vale o apêndice, e a seção deve ser corrigida. Foi o que fiz em 02/12/2026 com a linha “Cobrança” da seção 18, em que a data de leitura de duas páginas do Google estava errada.

#### I.1 Como ler

A coluna “Situação” das tabelas seguintes usa só as palavras da tabela abaixo. Uma leitura, aqui, é a de uma página aberta pela ferramenta de leitura de páginas (WebFetch), que devolve um resumo feito por um modelo pequeno e não o texto integral; por isso a leitura vale como indício, e a conferência na própria página fica para quando a decisão for cara.

| Situação | O que significa |
| --- | --- |
| A conferir | O plano usa a informação, mas ela vem de memória ou de uma fonte que não abri; precisa de leitura antes de virar decisão. |
| Indicada em dd/mm/aaaa | A página só apareceu como resultado de busca ou como citação de outra página, na data indicada; não a abri. |
| Lida em dd/mm/aaaa | Abri a página nessa data e li o trecho que o plano usa; quando houve mais de uma leitura, a coluna traz todas as datas. |
| Não encontrada | As buscas de 02 a 04/12/2026 não devolveram uma página que eu possa dar como a mesma. |
| Não registrada | O plano cita a página, mas a data da leitura não ficou anotada. |
| Registrada (seção N) | A data da leitura está escrita na seção N do plano, mas o registro da leitura em si, com o endereço exato que abri, não existe mais. |

- **Datas.** As leituras de 30/11, de 01/12 e de 10/12/2026 foram conferidas no registro de chamadas desta sessão (horário de Brasília). As de 04 a 24/11/2026 e as de 08/12/2026 são as que o plano escreveu na época, e o registro delas não está mais disponível para conferência. Nas seções 3 a 17 não anotei as datas de leitura (tabelas I.4 a I.7).
- **Endereços.** Vêm do plano quando ele os traz (I.4 a I.7). Nas outras linhas são os que abri em 30/11 e 01/12/2026 ou, para leituras mais antigas, os que uma busca de 02, 03 ou 04/12/2026 devolveu para o assunto; nesse caso a página pode não ser exatamente a que li, e a conferência fica para quem for usar a fonte. Em I.10 são os que abri em 10/12/2026, achados por busca nesse dia, e os três do Plotly.js vêm da seção 26.
- **Atualizada em.** É a data que a própria página mostra; o traço indica que a página não mostra nenhuma, e “não anotada” indica que a data não foi conferida.
- **Duas situações na mesma linha.** Quando uma linha tem uma leitura registrada no plano e outra recente, escrevo as duas separadas por ponto e vírgula.
- **O que não li.** O que o plano diz não ter lido, ou que não abriu, está em I.9.

#### I.2 Google: Drive, login e verificação (seção 18)

Páginas da tabela de páginas oficiais da seção 18, em ordem alfabética. A seção diz que consultei as páginas oficiais em 07 e 08/11/2026, sem separar página por página, e que li ou reli quase todas em 30/11 e 01/12/2026; a coluna “Situação” traz só as datas que conferi no registro desta sessão. A leitura de 07 e 08/11 trazia outro modelo de cobrança (limiar diário de 400.000.000 unidades), que as de 30/11 e 01/12 substituíram.

| Página | Endereço | Atualizada em | Situação | Onde o plano usa |
| --- | --- | --- | --- | --- |
| Ajuda do Drive para computador | https://support.google.com/docs/answer/10838124 | não anotada | Registrada (seção 18) | Caminho A, pasta sincronizada pelo cliente do Drive |
| Apps de computador: OAuth 2.0 | https://developers.google.com/identity/protocols/oauth2/native-app | 19/11/2026 | Lida em 30/11 e 01/12/2026 | Linhas “Redirecionamento do login”, “PKCE e segredo do cliente” e “Navegador do login”; alternativas “Webview embutida” e “Esquema de URI próprio” |
| Apps não verificados | https://support.google.com/cloud/answer/7454865 | — | Lida em 30/11 e 01/12/2026 | Linha “App não verificado” e o risco da tela de app não verificado; spike FD-3 |
| Busca de arquivos | https://developers.google.com/drive/api/guides/search-files | 12/10/2026 | Lida em 01/12/2026 | Pasta raiz achada por `appProperties`; spike FD-2 |
| Camadas de uso das cotas | https://developers.google.com/workspace/guides/quota-usage-tiers | 28/11/2026 | Lida em 30/11/2026 | Linha “Cobrança” |
| Cobrança dos níveis de uso | https://developers.google.com/workspace/guides/quota-pricing | 27/11/2026 | Lida em 30/11/2026 | Linha “Cobrança” e o risco de mudança do modelo de cotas e de cobrança |
| Cotas da API do Drive | https://developers.google.com/workspace/drive/api/guides/quotas | 27/11/2026 | Lida em 30/11 e 01/12/2026 | Linhas “Cotas”, “Custo por chamada” e “Cobrança”; tabela da aritmética de cotas |
| Escolha de escopos do Drive | https://developers.google.com/workspace/drive/api/guides/api-specific-auth | 03/09/2026 | Lida em 30/11 e 01/12/2026 | Linhas “Classes de escopo do Drive” e “O que o `drive.file` cobre” |
| Exportação de arquivos do Google | https://developers.google.com/workspace/drive/api/reference/rest/v3/files/export | 26/08/2025 | Lida em 30/11 e 01/12/2026 | Linha “Exportar arquivos do Google” e a situação “Planilha acima de 10 MB” |
| Migração do endereço de loopback | https://developers.google.com/identity/protocols/oauth2/resources/loopback-migration | 19/11/2026 | Lida em 01/12/2026 | Apoio à linha “Redirecionamento do login”; a página diz que o fluxo segue valendo em apps de computador |
| Notificações por push | https://developers.google.com/workspace/drive/api/guides/push | 07/11/2026 | Lida em 01/12/2026 | Alternativa “Notificações de mudança” e a consulta periódica |
| OAuth 2.0 para acessar as APIs do Google | https://developers.google.com/identity/protocols/oauth2 | 19/11/2026 | Lida em 30/11 e 01/12/2026 | Linhas “Revogação” e “Validade do token de atualização”; spike FD-3 |
| Picker em apps de computador e celular | https://developers.google.com/workspace/drive/picker/guides/desktop-mobile-picker | 12/10/2026 | Lida em 30/11 e 01/12/2026 | Linha “Seletor em apps de computador” |
| Picker: visão geral | https://developers.google.com/workspace/drive/picker/guides/overview | 14/09/2026 | Lida em 01/12/2026 | Apoio à linha “Seletor em apps de computador” |
| Propriedades de arquivo | https://developers.google.com/drive/api/guides/properties | 07/11/2026 | Lida em 01/12/2026 | Marcas em `appProperties`: 124 bytes por propriedade e 30 privadas por app e por arquivo |
| Recurso files (referência REST) | https://developers.google.com/workspace/drive/api/reference/rest/v3/files | — | Lida em 30/11 e 01/12/2026 | Linha “Campos do arquivo”; a leitura veio truncada e sem os limites de `appProperties`, que vêm da página de propriedades |
| Revisões de arquivo | https://developers.google.com/workspace/drive/api/guides/manage-revisions | 03/09/2026 | Lida em 30/11 e 01/12/2026 | Linha “Revisões” |
| Upload de dados | https://developers.google.com/workspace/drive/api/guides/manage-uploads | 03/09/2026 | Lida em 30/11 e 01/12/2026 | Linha “Envio de arquivos” e o envio retomável |
| Verificação de escopos restritos | https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification | 10/11/2026 | Lida em 30/11 e 01/12/2026 | Linha “Escopos restritos” |
| Verificação de escopos sensíveis | https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification | 10/11/2026 | Lida em 01/12/2026 | Apoio à introdução da seção e à linha “App não verificado”; a página não menciona avaliação de segurança |

A página de cotas foi aberta em 30/11 também pelo endereço antigo `https://developers.google.com/workspace/drive/api/guides/limits`, que mostrou a mesma página. A de ajuda do Drive para computador não foi relida em 30/11 nem em 01/12. As páginas que o plano cita só nos apêndices C e D (ajuda do console de administração e política de dados do Google) estão em I.3.

#### I.3 GitHub, Claude Code, ferramentas e distribuição (seções 19 a 21 e apêndices C e D)

Páginas citadas nas seções 19 a 21 e nos apêndices C e D, em ordem alfabética. As datas de 09 a 19/11/2026 são as que o plano escreveu na época; as de 30/11 e 01/12/2026 foram conferidas no registro desta sessão. Das páginas que abri em 30/11 e 01/12/2026 o endereço é o que abri; dos demais, o que as buscas de 02 e 03/12/2026 devolveram para o assunto, e a página pode não ser exatamente a que li. As páginas do GitHub e do Claude Code lidas em 30/11 e 01/12/2026 não mostram data de atualização.

| Página | Endereço | Situação | Onde o plano usa |
| --- | --- | --- | --- |
| Apple: abrir app de desenvolvedor não identificado | https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unidentified-developer-mh40616/mac | Registrada (seção 21): 13/11/2026 | Seção 21, macOS: abrir um app de desenvolvedor não identificado |
| arc42: FAQ sobre o modelo de Nygard | https://faq.arc42.org/questions/C-9-3/ | Registrada (seção 20): 11/11/2026, pelo resumo do FAQ e não pelo texto original | Seção 20, decisões de arquitetura (ADR) |
| cargo-deny: README | https://github.com/EmbarkStudios/cargo-deny | Registrada (seção 19): 09/11/2026 | Seção 19, licenças e fontes das dependências Rust; seção 20, `deny.toml` |
| choosealicense.com | https://choosealicense.com/ | Registrada (seção 20): 12/11/2026 | Seção 20, tabela de licenças |
| Citation File Format: guia do esquema 1.2.0 | https://github.com/citation-file-format/citation-file-format/blob/1.2.0/schema-guide.md | Registrada (apêndice C): 18/11/2026; lida em 30/11/2026 | Apêndice C, `CITATION.cff` |
| Claude Code: memória e CLAUDE.md | https://code.claude.com/docs/en/memory | Registrada (seção 20): 11/11/2026; registrada (apêndice C): 18/11/2026; lida em 30/11 e 01/12/2026 | Seção 20, `CLAUDE.md` e `.claude/rules/`; apêndice C |
| Developer Certificate of Origin (Linux Foundation) | https://bestpractices.linuxfoundation.org/ip/contribution-mechanisms-dco.html | Registrada (seção 20): 11/11/2026 | Seção 20, DCO |
| Flathub: requisitos e política de IA | https://docs.flathub.org/docs/for-app-authors/requirements | Registrada (seção 21): 13/11/2026 | Seção 21, Flathub |
| Fowler: Architecture Decision Record | https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html | Registrada (seção 20): 11/11/2026 | Seção 20, ADR |
| GitHub: anúncio das releases imutáveis | https://github.blog/changelog/2025-10-28-immutable-releases-are-now-generally-available/ | Registrada (seção 20): 11/11/2026 | Seção 20, releases imutáveis |
| GitHub: blog, workflow lockfiles em prévia | https://github.blog/changelog/2026-10-14-github-actions-workflow-lockfiles-in-public-preview/ | Não registrada; a seção 20 cita a prévia de 14/10/2026 | Seção 20, lockfile de workflows |
| GitHub: cobrança do Git LFS | https://docs.github.com/en/billing/using-the-new-billing-platform/about-billing-for-git-large-file-storage | Registrada (seção 19): 10/11/2026 | Seção 19, repositório privado de amostras e Git LFS |
| GitHub: CODEOWNERS | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners | Registrada (seção 20): 11/11/2026; registrada (apêndice C): 18/11/2026; lida em 30/11/2026 | Seção 20, `CODEOWNERS`; apêndice C |
| GitHub: configuração dos modelos de issue | https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/configuring-issue-templates-for-your-repository | Registrada (apêndice C): 18/11/2026; lida em 30/11/2026 | Apêndice C, `config.yml` dos modelos de issue |
| GitHub: Dependabot, referência de opções | https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference | Registrada (seção 20): 11/11/2026; registrada (apêndice C): 18/11/2026; lida em 30/11 e 01/12/2026 | Seção 20, `dependabot.yml` e a espera de 3 dias; apêndice C |
| GitHub: eventos que disparam fluxos | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows | Registrada (seção 19): 10/11/2026 | Seção 19, PRs de forks e segredos |
| GitHub: executores hospedados | https://docs.github.com/en/actions/reference/runners/github-hosted-runners | Registrada (seção 19): 09/11/2026 | Seção 19, tamanho dos executores e custo |
| GitHub: exigir autenticação em dois fatores | https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-two-factor-authentication-for-your-organization/requiring-two-factor-authentication-in-your-organization | Registrada (seção 20): 11/11/2026 | Seção 20, dois fatores na organização |
| GitHub: gerenciamento de releases | https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository | Registrada (seção 20): 11/11/2026 | Seção 20, limites de uma release e o rótulo “latest” |
| GitHub: limites do Pages | https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits | Registrada (seção 20): 11/11/2026 | Seção 20, Pages: tamanho do site, banda e builds |
| GitHub: o que é o Pages | https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages | Registrada (apêndice D): 19/11/2026; lida em 30/11/2026 | Apêndice D, página de privacidade (registro do endereço IP do visitante) |
| GitHub: política de segurança (SECURITY.md) | https://docs.github.com/en/code-security/getting-started/adding-a-security-policy-to-your-repository | Registrada (seção 20): 11/11/2026 | Seção 20, `SECURITY.md` |
| GitHub: recursos de segurança | https://docs.github.com/en/code-security/getting-started/github-security-features | Registrada (seção 19): 10/11/2026 | Seção 19, varredura de segredos e de código |
| GitHub: regras disponíveis nos rulesets | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets | Registrada (seção 20): 11/11/2026 | Seção 20, regras do ruleset do ramo `main` |
| GitHub: relato privado de vulnerabilidade | https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/privately-reporting-a-security-vulnerability | Registrada (seção 20): 11/11/2026 | Seção 20, `SECURITY.md` |
| GitHub: releases imutáveis, como ligar | https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/prevent-release-changes | Registrada (seção 20): 11/11/2026 | Seção 20, releases imutáveis |
| GitHub: releases imutáveis, conceitos | https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases | Registrada (seção 20): 11/11/2026 | Seção 20, releases imutáveis |
| GitHub: segredos nos fluxos | https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets | Registrada (seção 19): 10/11/2026 | Seção 19, os três segredos da CI |
| GitHub: sintaxe do esquema de formulários | https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-githubs-form-schema | Registrada (seção 20): 11/11/2026; registrada (apêndice C): 18/11/2026 | Seção 20, a opção `required`; apêndice C |
| GitHub: sintaxe dos formulários de issue | https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms | Registrada (seção 20): 11/11/2026; registrada (apêndice C): 18/11/2026 | Seção 20, modelos em `.github/ISSUE_TEMPLATE`; apêndice C |
| GitHub: sobre as proteções de ramo | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches | Registrada (seção 20): 11/11/2026, como “página de regras de ramo”; qual das duas páginas é, a conferir | Seção 20, revisores obrigatórios e rulesets em repositório privado |
| GitHub: sobre os arquivos CITATION | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-citation-files | Registrada (seção 20): 11/11/2026 | Seção 20, `CITATION.cff` |
| GitHub: sobre os rulesets | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets | Registrada (seção 20): 11/11/2026, como “página de regras de ramo”; qual das duas páginas é, a conferir | Seção 20, revisores obrigatórios e rulesets em repositório privado |
| GitHub: uso seguro do Actions | https://docs.github.com/en/actions/reference/security/secure-use | Registrada (seção 19): 11/11/2026; registrada (seção 20): 11/11/2026 | Seções 19 e 20, fixar por SHA, permissão mínima do token e executor próprio |
| Google: ajuda do console de administração | https://knowledge.workspace.google.com/admin/apps/control-which-third-party-and-internal-apps-access-google-workspace-data | Registrada (apêndice D): 19/11/2026; lida em 30/11/2026; a página mostra atualização em 10/11/2026 | Apêndice D, pedido de liberação do login do Google |
| Google: política de dados de usuário dos serviços de API | https://developers.google.com/terms/api-services-user-data-policy | Registrada (apêndice D): 19/11/2026; lida em 30/11/2026; a página mostra atualização em 15/02/2024 | Apêndice D, página de privacidade |
| Homebrew: notas da versão 5.0.0 | https://brew.sh/2025/11/12/homebrew-5.0.0 | Registrada (seção 21): 13/11/2026, pela regra geral da seção | Seção 21, Homebrew |
| InfoQ: lockfiles de workflows, disponibilidade geral | https://infoq.com/news/2026/11/github-actions-lockfiles-ga | Não registrada; a seção 20 cita a disponibilidade geral em 28/10/2026 | Seção 20, lockfile de workflows |
| JOSS: políticas | https://joss.readthedocs.io/en/latest/policies.html | Registrada (seção 20): 11/11/2026 | Seção 20, política de uso de IA |
| JOSS: submissão | https://joss.readthedocs.io/en/latest/submitting.html | Registrada (seção 20): 11/11/2026 | Seção 20, requisitos de submissão |
| Keep a Changelog 1.1.0 | https://keepachangelog.com/en/1.1.0/ | Registrada (seção 20): 11/11/2026 | Seção 20, notas de versão e tipos de bloco |
| Lei 9.609/1998 (Câmara dos Deputados) | https://www2.camara.leg.br/legin/fed/lei/1998/lei-9609-19-fevereiro-1998-364738-publicacaooriginal-1-pl.html | Registrada (seção 20): 12/11/2026 | Seção 20, titularidade dos direitos sobre o programa |
| Microsoft: winget, envio do manifesto | https://learn.microsoft.com/windows/package-manager/package/repository | Registrada (seção 21): 13/11/2026 | Seção 21, winget |
| Playwright: testes de acessibilidade | https://playwright.dev/docs/accessibility-testing | Registrada (seção 19): 09/11/2026 | Seção 19, o teste automático de acessibilidade não basta |
| release-please-action: README | https://github.com/googleapis/release-please-action | Registrada (seção 20): 11/11/2026 | Seção 20, release-please |
| resvg: README | https://github.com/linebender/resvg | Registrada (seção 19): 10/11/2026, README da versão 0.47.0 | Seção 19, rasterizador do núcleo |
| resvg: versões no docs.rs | https://docs.rs/crate/resvg/latest | Registrada (seção 19): 10/11/2026; a lista chegava à 0.48.1, de 02/08/2026 | Seção 19, rasterizador do núcleo |
| SemVer 2.0.0 | https://semver.org/ | Registrada (seção 20): 11/11/2026 | Seção 20, versões |
| SignPath Foundation: termos | https://signpath.org/terms | Registrada (seção 21): 13/11/2026 | Seção 21, assinatura no Windows |
| Starlight: internacionalização | https://starlight.astro.build/guides/i18n | Registrada (seção 21): 13/11/2026 | Seção 21, site de documentação |
| tauri-action: README | https://github.com/tauri-apps/tauri-action | Registrada (seção 21): 13/11/2026 | Seção 21, publicação das releases |
| Tauri: API Rust do atualizador (docs.rs) | https://docs.rs/tauri-plugin-updater | Registrada (seção 21): 12/11/2026 | Seção 21, canais por idioma e proxy (`updater_builder()`) |
| Tauri: assinatura de código no macOS | https://v2.tauri.app/distribute/sign/macos/ | Registrada (seção 21): 13/11/2026 | Seção 21, macOS |
| Tauri: assinatura de código no Windows | https://v2.tauri.app/distribute/sign/windows/ | Registrada (seção 21): 12/11/2026 | Seção 21, Windows |
| Tauri: atualizador (plugin updater) | https://v2.tauri.app/plugin/updater/ | Registrada (seção 21): 12/11/2026 | Seção 21, atualização do app; também citada nas seções 4 e 6 (I.5) |
| Tauri: distribuição por Flatpak | https://v2.tauri.app/distribute/flatpak/ | Registrada (seção 21): 13/11/2026 | Seção 21, Flathub |
| Tauri: instalador do Windows | https://v2.tauri.app/distribute/windows-installer/ | Registrada (seção 21): 13/11/2026 | Seção 21, instalação silenciosa (MSI e NSIS); também citada na seção 6 (I.5) |
| Tauri: Microsoft Store | https://v2.tauri.app/distribute/microsoft-store/ | Registrada (seção 21): 13/11/2026 | Seção 21, gerenciadores de pacotes |
| Tauri: testes com WebDriver | https://v2.tauri.app/develop/tests/webdriver/ | Registrada (seção 19): 09/11/2026; a seção diz que a página foi atualizada em 29/06/2026 | Seção 19, `tauri-driver` |
| UFMG CTIT: cartilha de programa de computador | https://www.ctit.ufmg.br/wp-content/uploads/2026/01/Cartilha-Desenvolvimento-de-Pograma-de-Computador-UFMG.pdf | Registrada (seção 20): 12/11/2026 | Seção 20, titularidade em universidade |
| Zenodo: integração com o GitHub | https://help.zenodo.org/docs/github | Registrada (seção 20): 11/11/2026 | Seção 20, DOI por release |

O plano usa ainda páginas que diz não ter lido ou que não abriram; elas estão em I.9.

#### I.4 Referências estudadas (seção 3)

Páginas citadas primeiro na seção 3, em ordem alfabética. Os endereços são os que o plano traz, e a situação de todas as linhas é “Não registrada”: o plano cita a página como fonte, mas a data da leitura não ficou anotada. A coluna “Seções” diz em quais seções o plano cita a página.

| Página | Endereço | Seções |
| --- | --- | --- |
| COD: Crystallography Open Database | https://www.crystallography.net/cod | 3 |
| EasySpin | https://easyspin.org | 3 |
| EasySpin: eprload | https://easyspin.org/documentation/eprload.html | 3 e 7 |
| EPyR Tools: eprload | https://epyrtools.readthedocs.io/en/latest/api/epyr.eprload.html | 3 |
| Fiji e ImageJ: sites de atualização | https://imagej.net/update-sites/setup | 3 e 6 |
| GSAS-II (GitHub) | https://github.com/Kvieta1990/GSAS-II | 3 e 12 |
| LabPlot (KDE) | https://apps.kde.org/labplot2/ | 3 |
| Mnova: formatos de arquivo de RMN aceitos | https://support.mestrelab.com/kb/article/419-nmr-supported-file-formats%E2%80%8B/ | 3 e 7 |
| Mnova: guia de treinamento (Universidade de Wisconsin, versão 8.0) | https://www2.chem.wisc.edu/\~cic/nmr/Guides/Other/Mnova\_NMR\_Training\_for\_chemists\_on\_1D\_and\_2D\_NMR-Version\_8.0.pdf | 3 |
| nmrglue (PyPI) | https://pypi.org/project/nmrglue | 3 |
| nmrglue: `rm_dig_filter` | https://nmrglue.readthedocs.io/en/latest/reference/generated/nmrglue.fileio.bruker.rm\_dig\_filter.html | 3 |
| NMRium 2.0.0: README | https://cdn.jsdelivr.net/npm/nmrium@2.0.0/README.md | 3 |
| nmr-processing (npm) | https://npmjs.com/package/nmr-processing | 3 |
| Obsidian: publicação de plugins | https://docs.obsidian.md/plugins/releasing/submit-plugin | 3 e 6 |
| Origin e OriginPro: página do produto | https://www.originlab.com/index.aspx?lm=109 | 3 |
| Origin: tutorial de programação | https://cloud.originlab.com/doc/Tutorials/Programming | 3 |
| PHI: artigo de Chilton e colaboradores (portal da ANU) | https://researchportalplus.anu.edu.au/en/publications/phi-a-powerful-new-program-for-the-analysis-of-anisotropic-monome/ | 3 e 13 |
| Plotares | https://plotares.com | 3 |
| Profex: artigo no Journal of Applied Crystallography | https://journals.iucr.org/j/issues/2015/05/00/kc5013/ | 3 e 7 |
| SciDAVis (Flathub) | https://flathub.org/apps/net.sourceforge.scidavis | 3 |
| Spectragryph: manual | https://effemm2.de/spectragryph/about\_help\_manual\_file.html | 3 |
| TopSpin: guia de processamento (Universidade de Cambridge) | https://nmr.ch.cam.ac.uk/files/topspin-processing-2016-10-31-handouta.pdf | 3 |
| Veusz 2.2.1 (PyPI) | https://pypi.org/project/veusz/2.2.1 | 3 |
| VS Code: manifesto de extensão | https://code.visualstudio.com/api/references/extension-manifest | 3 e 6 |
| xylib (GitHub) | https://github.com/wojdyr/xylib | 3, 7 e 12 |

#### I.5 Arquitetura, projeto, módulos, importação e exportação (seções 4 a 8)

Páginas citadas primeiro nas seções 4 a 8, em ordem alfabética; a situação de todas as linhas é “Não registrada”. As páginas do atualizador e do instalador do Windows do Tauri aparecem também em I.3, com as datas que a seção 21 registra.

| Página | Endereço | Seções |
| --- | --- | --- |
| cef-rs (Tauri, GitHub) | https://github.com/tauri-apps/cef-rs | 4 |
| dockview 6.5.0: README | https://cdn.jsdelivr.net/npm/dockview@6.5.0/README.md | 4 |
| Electron: cronograma de versões | https://electronjs.org/docs/latest/tutorial/electron-timelines | 4 |
| Elsevier: dimensionamento de figuras | https://www.elsevier.com/authors/policies-and-guidelines/artwork-and-media-instructions/artwork-sizing | 8 |
| Glide Data Grid: README | https://cdn.jsdelivr.net/gh/glideapps/glide-data-grid@main/README.md | 4 e 11 |
| Hackernoon: seis meses com o Tauri (relato) | https://hackernoon.com/six-months-with-tauri-the-benefits-and-the-bill | 4 |
| lttb (PyPI) | https://pypi.org/project/lttb/ | 8 |
| Manusights: requisitos do JACS | https://manusights.com/blog/jacs-formatting-requirements | 8 |
| Manusights: requisitos do RSC Advances | https://manusights.com/blog/rsc-advances-formatting-requirements | 8 |
| Nature: instruções para figuras finais | https://nature.com/documents/nature-final-artwork.pdf | 8 |
| nmrglue: exemplo de processamento Bruker 1D | https://nmrglue.readthedocs.io/en/latest/examples/proc\_bruker\_1d.html | 7 |
| Plotly: desempenho | https://plotly.com/python/performance/ | 8 |
| Plotly.js 4.1.2: README de distribuição | https://unpkg.com/plotly.js@4.1.2/dist/README.md | 8 e 11 |
| Spectragryph: recursos | https://effemm2.de/spectragryph/about\_feat.html | 7 |
| SQLite: formato de arquivo de aplicação | https://sqlite.org/appfileformat.html | 4 e 5 |
| svg2pdf.js (openapps.pro) | https://openapps.pro/packages/svg2pdf-js | 8 |
| Tauri: atualizador (plugin updater) | https://v2.tauri.app/plugin/updater/ | 4 e 6 |
| Tauri: binários externos (sidecars) | https://v2.tauri.app/develop/sidecar | 4 e 6 |
| Tauri: gráficos no Linux | https://v2.tauri.app/develop/debug/linux-graphics/ | 4 |
| Tauri: instalador do Windows | https://v2.tauri.app/distribute/windows-installer/ | 6 |
| uPlot (npm) | https://npmjs.com/package/uplot | 8 |

#### I.6 Ajuste, design e Plot genérico (seções 9 a 11)

Páginas citadas primeiro nas seções 9 a 11, em ordem alfabética; a situação de todas as linhas é “Não registrada”. As duas páginas do Ceres são cópias no pacote da CentOS 8, e a seção 9 manda conferir na versão 2.1.0 os padrões da documentação.

| Página | Endereço | Seções |
| --- | --- | --- |
| arXiv 2305.00332 (artigo) | https://arxiv.org/pdf/2305.00332 | 11 |
| Ceres: cabeçalho `loss_function.h` (cópia no pacote da CentOS 8) | https://git.stg.centos.org/source-git/ceres-solver/blob/c8/f/include/ceres/loss\_function.h | 9 |
| Ceres: mínimos quadrados não lineares (cópia no pacote da CentOS 8) | https://git.stg.centos.org/source-git/ceres-solver/blob/c8/f/docs/html/nnls\_solving.html | 9 |
| Croscore fonts (Wikipedia) | https://en.wikipedia.org/wiki/Croscore\_fonts | 10 |
| Digital A11y: resumo do critério 1.4.11 | https://www.digitala11y.com/understanding-sc-1-4-11-non-text-contrast/ | 10 |
| Glide Data Grid: documentação (`llms-full.txt`) | https://docs.grid.glideapps.com/llms-full.txt | 11 |
| HyperFormula 3.2.0: README | https://cdn.jsdelivr.net/npm/hyperformula@3.2.0/README.md | 11 |
| Inter (fonte, GitHub) | https://github.com/rsms/inter | 10 |
| khroma: vignette sobre as paletas de Tol | https://www.stats.bris.ac.uk/R/web/packages/khroma/vignettes/tol.html | 10 |
| Libraries.io: xlsx (npm) | https://libraries.io/npm/xlsx | 11 |
| Machado, Oliveira e Fernandes (IEEE TVCG, 2009): simulação de daltonismo | https://www.inf.ufrgs.br/\~oliveira/pubs\_files/CVD\_Simulation/CVD\_Simulation.html | 10 |
| math.js | https://mathjs.org/ | 11 |
| math.js (npm) | https://npmjs.com/mathjs | 11 |
| math.js: página de segurança | https://mathjs.org/docs/expressions/security.html | 11 |
| Matplotlib: mapas de cores | https://matplotlib.org/stable/users/explain/colors/colormaps | 10 |
| NIST: Statistical Reference Datasets (StRD) | https://data.commerce.gov/nist-statistical-reference-datasets-srd-140 | 9 e 11 |
| Origin: linhas de cabeçalho da planilha | https://docs.originlab.com/origin-help/wksheaderrow-datasupportdisplay/ | 11 |
| SciPy: `least_squares` | https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.least\_squares.html | 9 |
| SheetJS: aviso do CVE-2024-22363 | https://cdn.sheetjs.com/advisories/CVE-2024-22363.html | 11 |
| Siegal (NYU): paleta de cores | https://siegal.bio.nyu.edu/color-palette/ | 10 |
| W3C: WCAG 2.1, critério 1.4.3 (contraste mínimo) | https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum | 10 |
| W3C: WCAG 2.2, tamanho mínimo do alvo | https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | 10 |

#### I.7 Módulos IV, TG-DTA, DRX e Magnetismo (seções 12 e 13)

Páginas citadas primeiro nas seções 12 e 13, em ordem alfabética; a situação de todas as linhas é “Não registrada”. Esta é só a lista das páginas: o que cada seção deixa “a conferir” (por exemplo, o texto da norma JCAMP-DX, as normas ASTM E794 e E1582 e as licenças de bibliotecas) segue marcado na própria seção.

| Página | Endereço | Seções |
| --- | --- | --- |
| ASTM E1641-23 | https://store.astm.org/e1641-23.html | 12 |
| ASTM E2550-17 | https://store.astm.org/e2550-17.html | 12 |
| Bain e Berry (J. Chem. Educ. 2008, 85, 532) | https://doi.org/10.1021/ed085p532 | 13 |
| Borrás-Almenar e colaboradores (J. Comput. Chem. 2001, 22, 985): MAGPACK | https://producciocientifica.uv.es/documentos/5eb2cae829995223401a7d39?lang=en | 13 |
| brukeropusreader (README) | https://software.mcgoron.com/Lab\_NHMFL/brukeropusreader/src/branch/master/README.md | 12 |
| COD: política de dados (slides do NOBUGS 2024) | https://www.crystallography.net/archives/2024/talks/NOBUGS-Talk/slides2-policy.pdf | 12 |
| Essential FTIR: ATR avançado | https://essentialftir.com/advancedATR.html | 12 |
| geddes 0.2.0 (docs.rs) | https://docs.rs/crate/geddes/0.2.0 | 12 |
| geddes (PyPI) | https://pypi.org/project/geddes/ | 12 |
| gemmi: documentação | https://gemmi.readthedocs.io/en/stable/ | 12 |
| IUPAC: Chemistry International (2006) | https://publications.iupac.org/ci/2006/2803/pac5\_7803x0613.html | 12 |
| IUPAC: norma JCAMP-DX para infravermelho (1988) | https://iupac.org/wp-content/uploads/2021/08/JCAMP-DX\_IR\_1988.pdf | 12 |
| jcampconverter 12.5.0: README | https://cdn.jsdelivr.net/npm/jcampconverter@12.5.0/README.md | 12 |
| Kahn, Molecular Magnetism (registro da biblioteca da Universidade de Patras) | https://find.library.upatras.gr/Record/121836?lng=en | 13 |
| Match!: tamanho de cristalito | https://crystalimpact.com/match/v3\_help/idh\_crystallite\_size.htm | 12 |
| NETZSCH: BeFlat | https://analyzing-testing.netzsch.com/en/application-literature/beflat-what-is-it | 12 |
| NETZSCH: glossário, estabilidade térmica | https://analyzing-testing.netzsch.com/en/know-how/glossary/thermal-stability | 12 |
| NETZSCH Kinetics: importar dados definidos pelo usuário | https://kinetics.netzsch.com/en/learn/import-of-user-defined-data | 12 |
| NETZSCH Kinetics Neo: análise livre de modelo | https://kinetics.netzsch.com/en/features/model-free-analysis | 12 |
| nirs4all-formats: Nicolet OMNIC | https://nirs4all-formats.readthedocs.io/en/stable/formats/nicolet-omnic.html | 12 |
| nirs4all-formats: Perkin-Elmer | https://nirs4all-formats.readthedocs.io/en/stable/formats/perkin-elmer.html | 12 |
| Notas do MIT e do Jade sobre tamanho de cristalito (PDF em eng.uc.edu) | https://www.eng.uc.edu/\~beaucag/Classes/Properties%20of%20Materials/MITCrystalSizeAnalysis.pdf | 12 |
| Origin: linha de base por ALS | https://docs.originlab.com/app/baseline-with-als/ | 12 |
| pkynetics: importador de TGA | https://pkynetics.readthedocs.io/en/latest/modules/data\_import/tga\_importer.html | 12 |
| pyngb (PyPI) | https://pypi.org/project/pyngb | 12 |
| pyTGA: leitura de arquivos | https://pytga.readthedocs.io/en/latest/notebooks/parsing.html | 12 |
| Specac: profundidade de penetração em ATR | https://specac.com/application-note/depth-of-penetration-for-atr-measurements/ | 12 |
| specio: formato SP | https://specio.readthedocs.io/en/latest/format\_sp.html | 12 |
| TA Instruments: nota técnica TN-11 | https://www.tainstruments.com/pdf/literature/TN11.pdf | 12 |
| USGS: manual sobre 2θ e distância interplanar | https://pubs.usgs.gov/of/2001/of01-041/htmldocs/methods/2theta2d.htm | 12 |

#### I.8 Constantes, EasySpin e licenças (seção 15 e apêndices F e H)

Páginas lidas e registradas fora das seções 18 a 21, em ordem alfabética. Os endereços são os que as buscas de 04/12/2026 devolveram para os arquivos e a página que o plano nomeia; a leitura original pode ter sido por outro endereço do mesmo conteúdo.

| Página | Endereço | Situação | Onde o plano usa |
| --- | --- | --- | --- |
| CODATA 2018: cartão de bolso do NIST (`wallet_2018.pdf`) | https://www.physics.nist.gov/cuu/pdf/wallet\_2018.pdf | Registrada (apêndice F): 23/11/2026, por WebFetch | F.2: sete das nove constantes medidas; o cartão não traz μN nem o fator g do elétron |
| CODATA 2022: cartaz do NIST (`wall_2022.pdf`) | https://www.physics.nist.gov/cuu/pdf/wall\_2022.pdf | Registrada (apêndice F): 23/11/2026, por WebFetch | F.2: as nove constantes medidas, comparadas com as tabelas do SciPy 1.18.1 |
| EasySpin: repositório no GitHub | https://github.com/StollLab/EasySpin | Registrada (seção 15): 04/11/2026 | Seção 15: a página do projeto indica a licença MIT, e o plano manda ler o `LICENSE.md` antes de qualquer reaproveitamento |

O apêndice H registra a leitura de 29/11/2026 de 33 componentes (repositório, pacote ou documentação), cada uma com o tipo de página e a licença que ela mostrou. Não guardei o endereço exato dessas leituras: para conferir uma licença, a página é a do componente indicado em H, e a que vale é a do arquivo de licença da versão que o PlotFast fixar. O que H marca “Indicada” ou “A conferir” está em I.9.

#### I.9 O que não li, não abri ou não achei

Esta lista traz o que o plano diz expressamente não ter lido, não ter conseguido abrir ou não ter achado, em ordem alfabética, com o lugar onde isso aparece. A situação de todas as linhas é “A conferir”: o plano segue em frente, mas a informação precisa de leitura antes de virar decisão. As pendências de conferência de cada seção, no fim dela, e o apêndice K trazem o resto, inclusive o que cada spike deve conferir.

| O que não li ou não achei | O que o plano diz | Onde |
| --- | --- | --- |
| Apple: lista de países da inscrição | Não achei lista de países; se a Apple aceita um titular brasileiro fica a conferir. | Seção 21 |
| Apple: permissões (entitlements) do runtime reforçado | A notarização costuma exigir o runtime reforçado, que pode pedir permissões; a página do Tauri não trata disso e não li a da Apple. A conferir no F0-3 e no spike 5. | Seção 21 |
| Atestado de procedência do build (artifact attestations) | Não li a documentação do recurso; a decisão fica para depois do spike 5. | Seção 20 |
| axe: cobertura dos critérios novos do WCAG 2.2 | Não li a cobertura do axe para os critérios novos; por isso alvo de clique e foco têm teste próprio. | Seção 19 |
| Backup do GitHub | Não li as páginas de backup; como copiar as issues e as PRs é a conferir, e um espelho clonado todo mês serve de teste de restauração. | Seção 20 |
| Changesets, git-cliff e scripts próprios | Alternativas ao release-please que não li; só entram se o spike 5 reprovar o release-please. | Seção 20 |
| Citation File Format: lista de releases do repositório | A busca que fiz não mostrou esquema mais novo que o 1.2.0, mas não abri a lista de releases do repositório do formato. | Apêndice C |
| CLA (acordo de licença do contribuidor): ferramentas e modelos | Não li as ferramentas nem os modelos. | Seção 20 |
| Claude Code: hooks e configurações | A página de memória manda para essas páginas quando se quer garantia, e não as li; enquanto isso, as regras que não podem falhar têm verificação fora do modelo. | Seção 20 e apêndice C |
| Commitlint e Action de título semântico | Candidatos para validar o título da PR na CI; a ferramenta é a escolher e não li as páginas. | Seção 20 |
| Dependabot: lockfile de workflows (documentação oficial) | Li só o blog do GitHub e o InfoQ (I.3), que divergem na data; o formato, o que o lockfile cobre e como o Dependabot o atualiza são a conferir. | Seção 20 |
| ECharts 6: o que não rodei nem li | Não o rodei, porque o acesso ao registro de pacotes foi recusado nesta sessão (resposta 403), e não contornei a recusa. A quebra de eixo com eixo logarítmico ou invertido, o texto com subscrito e sobrescrito, a licença e o uso do componente `graphic` para os objetos seguem a conferir. | Seção 26 |
| Engenharia reversa de formatos fechados: lei e contrato | A legalidade depende do contrato e da lei, que não li; a conferir antes. | Seção 20 |
| Executores hospedados: lista de ferramentas instaladas | Não li a lista; por isso o executor hospedado não substitui uma máquina limpa. | Seção 19 |
| Formulários de issue: validador de YAML | A CI valida o YAML dos formulários; a ferramenta é a escolher e não li. | Seção 20 |
| GitHub Actions: lista de Actions aceitas | Existe uma configuração que limita as Actions a uma lista; não li a página que a descreve. | Seção 20 |
| GitHub: arquivar um repositório | Não li a página; que o repositório do HTML fique somente leitura ao ser arquivado é dedução minha. | Seção 20 |
| GitHub: declaração de privacidade e termos de serviço | Não li a declaração de privacidade (só a página do Pages) nem os termos de serviço; o que o GitHub registra de quem baixa os arquivos das versões fica a conferir. | Seção 21 e apêndices D e H |
| GitHub Discussions | Não li a documentação; o plano começa só com documentação e issues e avalia o Discussions depois da primeira versão pública. | Seções 20 e 24 |
| GitHub: log de auditoria da organização | O que ele registra no plano gratuito é a conferir; não li a página. | Seção 20 |
| GitHub Pages: endereço antigo depois de uma troca de nome | Se a organização ou o repositório mudar de nome, o endereço do Pages muda; o que o GitHub faz com o endereço antigo eu não li. | Seção 21 |
| GitHub Projects | Não li a documentação de Projects. | Seção 20 |
| GitHub: remoção de dados sensíveis | Não li a página oficial; o que o plano diz sobre reescrever o histórico e pedir ao suporte a limpeza das visões em cache é a conferir. | Seção 20 |
| Highcharts: referência de `xAxis.breaks` | Vi só o endereço, num resultado de busca, e não abri a página. O Highcharts saiu da lista pela licença comercial (de memória, a conferir), e o que a opção faz eu não li. | Seção 26 |
| Homebrew: desativação de casks em setembro de 2026 | A página de notas diz que casks do repositório oficial que falharem no Gatekeeper seriam desativados em setembro de 2026; não li se isso já foi aplicado. | Seção 21 |
| Homebrew: regras do repositório oficial de casks e chave `auto_updates` | Não li as regras de aceitação nem a chave `auto_updates`; o plano abre só um tap, e o repositório oficial fica para depois. | Seção 21 |
| Instalador `.deb`: página do Tauri | Não li a página do `.deb`; a conferir. | Seção 21 |
| Instalar uma versão mais antiga por cima (NSIS e DMG) | Não li como o NSIS e o DMG se comportam nesse caso; a conferir no spike 5. | Seção 21 |
| Lei de Inovação (Lei 10.973/2004) | Trata dos núcleos de inovação e do que a instituição pode fazer com as criações; não li o texto. | Seção 20 |
| LGPD: texto oficial da lei | A página oficial da lei não abriu para mim; por isso o plano não cita artigos nem afirma obrigações. | Seções 21 e 23 |
| Licenças que o apêndice H marca “Indicada” ou “A conferir” | Ler a página ou o arquivo do projeto antes de o componente entrar: Jazzer.js e NSIS (H.7); o D3 e o ECharts 6 (H.3); Emscripten, LAPACK, OpenBLAS e a biblioteca de Lebedev (H.4); NumPy, SciPy e scikit-image (H.5); as tabelas de H.6. Seguem abertas as licenças das bibliotecas de texto do resvg e do ml-matrix 6.15.0 e os termos da WiX. | Apêndice H |
| Mac App Store | Não li as regras e não planejo. | Seção 21 |
| NIST: cartaz de 2018 (`wall_2018.pdf`) | Não pôde ser lido em 23/11/2026 (erro do servidor); a comparação de F.2 usa o cartão de bolso de 2018. | Apêndice F |
| PlotFast.html (arquivo inteiro) | Li o arquivo só por busca de texto, em 23 e 24/11/2026: achei três constantes soltas, mas pode haver outras, a conferir. | Apêndice F (F.1 e F.4) |
| Plotly.js: `rangebreaks` na versão em uso | Li o registro de mudanças da 4.0.0 só em parte. Que o `rangebreaks` vale só para eixos de data (PR 4614) não está confirmado na versão em uso, a 4.1.2, e a conferência fica para o spike 1. | Seção 26 |
| pnpm: página sobre a verificação de licenças | Não consegui abrir a página; em 29/11/2026 li outra, a do pnpr, só para a licença (H.7). A ferramenta de verificação de licenças do JS é a escolher. | Seção 19 |
| Prazos de aprovação da assinatura de código (Apple, certificado OV e SignPath) | Os prazos não dependem de nós e não li nenhum; o único que li é o do Azure Artifact Signing (de 1 a 20 dias úteis), que não atende o Brasil. | Seção 21 |
| Preço por minuto dos executores hospedados em repositório privado | Li a página dos executores em 09/11/2026, mas não os valores nem os minutos incluídos no plano. | Seções 19 e 22 |
| Relatório da CODATA 2022 | Não li o relatório; que a constante de estrutura fina explique o padrão das diferenças descrito em F.2 é hipótese minha. | Apêndice F (F.2) |
| release-please: `extra-files`, `Cargo.lock` e tipo `rust` | O esboço assume que os caminhos de `extra-files` são relativos ao pacote, que o `Cargo.lock` acompanha a versão e que o release-please atualiza a `Cargo.toml` pelo tipo `rust` em vez da anotação; ainda não li. | Seção 20 |
| SciPy e NIST: licença das tabelas e termos de reutilização | Não li a licença das tabelas do SciPy nem os termos de reutilização do NIST e da CODATA; o endereço da tabela de texto de cada edição também está por achar. | Apêndices F e H |
| Snap, AUR, Chocolatey e Scoop | Não li as regras de nenhum, e o projeto não os mantém; terceiros podem empacotar o PlotFast se a licença permitir. | Seção 21 |
| svg2pdf.js: tratamento de texto | Não li como o svg2pdf.js trata subscrito e sobrescrito; o spike 1d confere. No resvg, li no código do usvg (versão 0.50.0) que o `baseline-shift` é aceito, mas não o rodei. | Seção 26 |
| Tauri: atualização incremental | Não li sobre atualização incremental; o atualizador baixa o pacote inteiro. | Seção 21 |
| Tauri: o que o atualizador acrescenta ao pedido | Não li o que o atualizador do Tauri acrescenta ao pedido (a versão e o sistema, por exemplo); o spike 5 confere com um proxy de inspeção. | Seção 21 |
| Tauri: o que o atualizador exige no Linux | Não li o que o atualizador exige no Linux; a conferir no spike 5. | Seção 21 |
| TI: como distribuir o MSI (Intune, SCCM e scripts) | Não li como a TI distribui o MSI; o plano entrega o arquivo e as opções silenciosas. | Seção 21 |
| Vitest, GoogleTest e Catch2: páginas dos projetos | Não li as páginas (níveis 1 e 2). Em 29/11/2026 só achei, por busca, páginas de terceiros ou espelhos com a licença (H.7); a do projeto fica por ler antes de adotar. As de proptest e criterion li só para a licença. | Seção 19 e apêndices G e H |
| winget: ferramenta do manifesto e regra para PR feita com ajuda de IA | Não li a ferramenta que gera o manifesto e abre a PR nem a regra do winget para PR feita com ajuda de IA; até lá o mantenedor abre a PR à mão. | Seção 21 |
| Zenodo: tipos de DOI | Em geral o Zenodo dá um DOI por versão e outro que reúne todas; não li a página que explica isso. | Seção 20 |

As citações que o plano escreve de memória têm lista própria no fim da seção que as usa, sob o título “Citações a verificar antes de qualquer publicação”. A tabela abaixo as reúne com as palavras do plano; todas estão “A conferir”.

| Onde | O que o plano manda conferir |
| --- | --- |
| Apêndice E (E.2 e E.3) | De memória, todas: Akaike (1974), Schwarz (1978), Hurvich e Tsai (1989), Burnham e Anderson (2002), Savitzky e Golay (1964), Steinier e colegas (1972), Rachinger (1948), Caglioti e colegas (1958), Thompson e colegas (1987), Kauppinen e colegas (1981), Deacon e Phillips (1980), Hyndman e Fan (1996), York (1966), York e colegas (2004), Langford e Wilson (1978) e Pearson (1901). Não li nenhuma; conferi as contas. |
| Seção 12 | A recomendação da ICTAC (páginas e volume), as normas ASTM E794 e E1582, o fator de Lorentz-polarização com monocromador, as fórmulas de ATR na fonte de Harrick, as edições dos materiais de referência do NIST e as citações clássicas de E.3. |
| Seção 13 | O livro do Kahn e as fontes primárias do spike F3-3: Bleaney e Bowers, Kambe, Van Vleck, Lines, Figgis e Hitchman, Estes, Bonner e Fisher, Johnston e colaboradores, Slichter e Drickamer, Pascal, Honda e Owen. Do livro do Kahn a seção cita só o registro de uma biblioteca (I.7). |
| Seção 14 | Chen e colaboradores (2002), de Brouwer (2009), Eilers e Boelens (2005), Harris e colaboradores (2001), Thordarson (2011), Malz e Jancke (2005), Evans (1959), Schubert (1992) e Piguet (1997). |
| Seção 15 | Aasa e Vänngård (1975), Alderman e colaboradores (1986), Golub e Pereyra, Weil e Bolton e Eaton e Eaton. |
| Seção 16 | de Mello, Wittmann e Friend (1997); Werts, Jukes e Verhoeven (2002); Brites e colaboradores; Binnemans (2015); McCamy (1992); Brouwer (2011); Lakowicz; Wyman, Sloan e Shirley (2013); Edlén (1966); o diagrama de Dieke. |
| Seção 17 | Makuła, Pacia e Macyk (2018); Thommes e colaboradores (2015); Rouquerol e colaboradores; Gritzner e Kůta (1984); Schönleber e colaboradores (2014); Vyazovkin e colaboradores (2011); Nicholson; o estudo de reprodutibilidade do BET. |

As buscas de 04/12/2026 indicaram páginas para quatro itens desta lista. Não as abri, e a situação de cada uma é “Indicada em 04/12/2026”:

- **Cartaz de 2018 do NIST (`wall_2018.pdf`).** https://www.physics.nist.gov/cuu/pdf/wall\_2018.pdf
- **Relatório da CODATA 2022.** Em arXiv, https://arxiv.org/pdf/2409.03787 (arXiv 2409.03787); no NIST, https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf (Rev. Mod. Phys. 97, 025002).
- **Brites e colaboradores, “Thermometry at the nanoscale” (Nanoscale, 2012).** https://pubs.rsc.org/en/content/articlehtml/2012/nr/c2nr30663h
- **Brites e colaboradores, “Lanthanide-Based Thermometers: At the Cutting-Edge of Luminescence Thermometry” (Advanced Optical Materials).** https://doi.org/10.1002/adom.201801239 (endereço montado a partir do DOI 10.1002/adom.201801239, que a busca devolveu). A seção 16 diz só “Brites e colaboradores” e manda conferir autores e anos; não sei qual das duas revisões o plano tinha em mente.

#### I.10 Motor gráfico, ferramentas e quebra de eixo (seção 26)

Páginas da seção 26, em ordem alfabética. Os endereços são os que abri em 10/12/2026, achados por busca nesse dia, e os três do Plotly.js, que a seção traz. A seção registra a leitura de 08/12/2026 de todas as páginas lidas. A de 10/12/2026 conferiu os números que a seção cita (o limite de sete quebras do Origin, as datas das versões 6.0.0 e 6.1.0 do ECharts, a versão 0.50.0 do usvg e as marcas dentro da faixa do d3fc) e corrigiu uma frase: a página de novidades do ECharts fala em expandir a quebra por clique, e a seção dizia expandir e recolher. Como em I.1, cada leitura é um resumo da ferramenta e vale como indício.

| Página | Endereço | Situação | Onde o plano usa |
| --- | --- | --- | --- |
| d3fc: README de `d3fc-discontinuous-scale` (versão 4.1.1) | https://unpkg.com/@d3fc/d3fc-discontinuous-scale@4.1.1/README.md | Lida em 10/12/2026; Registrada (seção 26): 08/12/2026 | Seção 26, “Avaliação dos motores”: a escala descontínua do d3fc remove faixas do domínio, e as marcas dentro da faixa pedem tratamento à parte; o plano só a usa como referência |
| ECharts: exemplo de quebra de eixo (página de teste do repositório) | https://apache.googlesource.com/echarts/+/refs/heads/next/test/axis-break.html | Lida em 10/12/2026; Registrada (seção 26): 08/12/2026 | Seção 26, “Avaliação dos motores”: as opções `breaks`, `start`, `end`, `gap` e `breakArea` da quebra de eixo e os exemplos com barra, linha e dispersão, em eixos de valor e de tempo |
| ECharts: guia de renderização no servidor | https://echarts.apache.org/handbook/en/how-to/cross-platform/server | Lida em 10/12/2026; Registrada (seção 26): 08/12/2026 | Seção 26, “Avaliação dos motores”: SVG sem DOM por `renderToSVGString`, estático e com largura e altura fixas |
| ECharts: novidades da versão 6 | https://echarts.apache.org/handbook/en/basics/release-note/v6-feature | Lida em 10/12/2026; Registrada (seção 26): 08/12/2026 | Seção 26, “Avaliação dos motores”: a quebra de eixo nativa da versão 6 (efeito de papel rasgado) e a expansão por clique |
| ECharts: registro de mudanças | https://echarts.apache.org/changelog.html | Lida em 10/12/2026; Registrada (seção 26): 08/12/2026 | Seção 26, “Avaliação dos motores”: a quebra de eixo entra na 6.0.0, de 30/07/2025, e a 6.1.0 é de 18/05/2026 |
| Highcharts: referência da opção `xAxis.breaks` | https://api.highcharts.com/highcharts/xAxis.breaks | Indicada em 10/12/2026 | Seção 26, “Avaliação dos motores”: só o endereço, que apareceu num resultado de busca; a página não foi aberta |
| Origin: aba “Breaks” do diálogo de eixos (ajuda) | https://docs.originlab.com/origin-help/axesref-breaks/ | Lida em 10/12/2026; Registrada (seção 26): 08/12/2026 | Seção 26, “A quebra de eixo”: o modelo das opções (De, Até, posição em % do comprimento do eixo e escala depois da quebra) e o limite de sete quebras por eixo |
| Plotly.js: opções de configuração | https://plotly.com/javascript/configuration-options/ | Registrada (seção 26): 08/12/2026 | Seção 26, “Por que não manter o Plotly.js”: os botões de desenho de forma e a opção `editable` |
| Plotly.js: PR 4614 (`rangebreaks`) | https://github.com/plotly/plotly.js/pull/4614 | Registrada (seção 26): 08/12/2026 | Seção 26, “Por que não manter o Plotly.js”: o `rangebreaks` ligado a eixos de data |
| Plotly.js: registro de mudanças da 4.0.0 | https://app.unpkg.com/plotly.js@4.0.0/files/CHANGELOG.md | Registrada (seção 26): 08/12/2026, lida só em parte | Seção 26, “Por que não manter o Plotly.js”: o `rangebreaks` citado só numa melhoria de desempenho |
| usvg: código-fonte do texto (`text.rs`, versão 0.50.0) | https://docs.rs/crate/usvg/latest/source/src/tree/text.rs | Lida em 10/12/2026; Registrada (seção 26): 08/12/2026 | Seção 26, “Arquitetura do motor”: o `BaselineShift` com `Subscript`, `Superscript` e número |

O que não li dessas fontes e do resto da seção 26 está em I.9, nas linhas do ECharts 6, do Highcharts, do Plotly.js e do svg2pdf.js.

### J. Campos que o usuário preenche

Os modelos dos apêndices A e D trazem campos entre colchetes, em maiúsculas, e os exemplos de arquivo dos apêndices B e C trazem marcas entre `<` e `>`. Eu não preencho nenhum deles: não tenho o seu nome, a sua instituição, os endereços do projeto nem os números das versões, e não vou inventá-los. Este apêndice lista cada campo na ordem em que aparece no texto, com o que vai nele, de onde o dado vem e quando ele passa a existir. Os apêndices E a I e o K não trazem modelos nem campos a preencher.

- **Uma vez só.** A tabela J.1 reúne os dados que se repetem nos modelos (nome, função, laboratório, instituição, e-mail e colaboradores). Preencha-a primeiro; as outras tabelas só trazem o que muda de um texto para outro.
- **Opções com barra.** Onde o campo traz opções separadas por barra, como \[gratuito e de código aberto / a definir\], deixe uma só e apague as outras, a barra e os colchetes.
- **Frases condicionais e lembretes.** Onde o campo diz “APAGUE” ou “SE EXISTIR”, a frase só fica se a condição valer. Os campos que começam por “CONFIRA” ou “REVISÃO” são marcas de pendência: o texto só sai depois que o usuário resolve a pendência e apaga a marca.
- **Quando.** A coluna “Quando” diz “Já” se o usuário tem o dado hoje; nos outros casos, diz o que precisa existir antes: uma decisão da seção 24, um spike, uma fase ou uma versão publicada. O que o plano ainda não confirmou continua “a conferir” na tabela.
- **Antes de enviar ou publicar.** Procure no texto os colchetes que sobraram; nenhum campo pode ficar sem resposta. Nos arquivos do apêndice C, procure do mesmo modo as marcas entre `<` e `>`.
- **O que fica público.** A página de privacidade (texto 3) vai para o site, e o `CITATION.cff` vai para o repositório, que a decisão 19.7 recomenda público quando a licença é aberta. O nome, o e-mail, a instituição e o ORCID que o usuário puser neles ficam visíveis a quem abrir o site ou o repositório, e o usuário só coloca o que aceita publicar.

#### J.1 Dados que se repetem (preencher uma vez)

Valem para os apêndices A e D. No apêndice A, cada campo tem um par no modelo em inglês, que vem entre parênteses.

| Campo | O que vai nele | Onde aparece |
| --- | --- | --- |
| \[NOME\] (\[NAME\]) | O seu nome completo, como quer assinar. | A, pedidos aos fabricantes e a colegas; D, textos 1 e 2 |
| \[FUNÇÃO\] (\[ROLE\]) | A sua função no laboratório; o texto diz “\[FUNÇÃO\] no \[LABORATÓRIO\]”. | A, pedidos aos fabricantes; D, textos 1 e 2 |
| \[LABORATÓRIO\] (\[LABORATORY\]) | O nome do seu laboratório ou grupo de pesquisa. | A, pedidos aos fabricantes; D, textos 1 e 2 |
| \[INSTITUIÇÃO\] (\[INSTITUTION\]) | O nome da sua instituição, por extenso. | A, pedidos aos fabricantes; D, texto 2 (no assunto) |
| \[E-MAIL INSTITUCIONAL\] (\[INSTITUTIONAL E-MAIL\]) | O endereço em que quer receber a resposta. No texto 2, é o e-mail da conta do Google em que o login falha. | A, pedidos aos fabricantes; D, textos 1 e 2 |
| \[COLABORADORES\] (\[COLLABORATORS\]) | Quem desenvolve o PlotFast com você. Se mais ninguém participa, apague a expressão toda, com as vírgulas (em inglês, “With \[COLLABORATORS\],”). | A, pedidos aos fabricantes |

#### J.2 Apêndice A: pedido ao fabricante

Um pedido por fabricante e por técnica (regras de uso do apêndice A). Estes são os campos que mudam a cada pedido, na ordem do texto; o par em inglês vem entre parênteses.

| Campo | O que vai nele | De onde vem | Quando |
| --- | --- | --- | --- |
| \[EXTENSÃO\] (\[EXTENSION\]) | A extensão do arquivo nativo, com o ponto (por exemplo, .sp). | A coluna “Formatos” do catálogo da seção 7, ou o arquivo que o laboratório já tem. | Já |
| \[EQUIPAMENTO\] (\[INSTRUMENT\]) | O fabricante e o modelo do equipamento do laboratório. | O catálogo da seção 7 traz a linha de cada fabricante; o modelo exato é o do laboratório. | Já |
| \[SUPPORT TEAM\], só no modelo em inglês | O nome da equipe de suporte técnico ou de aplicações, ou o da pessoa de contato, como o fabricante o indica no site. | O site do fabricante; o plano não traz endereços de contato. | Já |
| \[gratuito e de código aberto / a definir\] (\[a free and open-source / a free / a\]) | Uma só opção. Em inglês há três: “a free and open-source”, “a free” (gratuito, sem código aberto) e “a” (a definir). | As decisões 24.2 e 20.2; sem decisão tomada, a opção “a definir”. | Já |
| \[SOFTWARE E VERSÃO\] (\[SOFTWARE AND VERSION\]) | O nome e a versão do programa do fabricante que grava o arquivo, como o programa os mostra. | O computador do equipamento. | Já |
| \[TÉCNICA\] (\[TECHNIQUE\]) | A técnica: IV, TG-DTA, DRX, Magnetismo (DC ou AC), RMN, EPR ou Luminescência. | A coluna “Técnica” do catálogo da seção 7. | Já |
| \[MODOS DA TÉCNICA\] (\[MODES OF THE TECHNIQUE\]) | As variações que interessam a essa técnica, no item 4 do pedido. | A subseção da técnica, indicada na tabela “O que acrescentar por técnica” do apêndice A (seções 12 a 17). | Já |
| \[em repositório privado do projeto / em repositório público\] (\[in a private project repository / in a public repository\]) | Uma só opção. O padrão do plano é o repositório privado; o público só com a autorização escrita de quem cede o arquivo. | A decisão 19.1 e, para cada técnica, a decisão sobre dados de teste (privados por padrão; públicos só com autorização escrita). | Já |

#### J.3 Apêndice A: pedido a colegas e laboratórios parceiros

Os campos \[TÉCNICA\], \[EQUIPAMENTO\] e \[gratuito e de código aberto / a definir\] são os da tabela J.2, e o \[NOME\] da assinatura é o da J.1. Os quatro abaixo são só deste modelo.

| Campo | O que vai nele | De onde vem | Quando |
| --- | --- | --- | --- |
| \[NOME DO COLEGA\] | O nome de quem recebe o pedido, na saudação. | O usuário. | Já |
| \[QUANTIDADE\] | Quantos arquivos o usuário pede. | As subseções de amostras da técnica dizem quais arquivos interessam (seção 13, “Pedido de amostras e dados de teste”; seções 14 a 17, “Amostras a pedir”). | Já |
| \[PROGRAMA\] | O programa em que o colega já obteve o resultado, para a comparação (por exemplo, TopSpin ou MestReNova, no RMN). | O colega. | Já |
| \[só do projeto / também de PESSOAS\] | Uma só opção: “só do projeto” ou “também de” seguido dos nomes de quem mais terá acesso ao repositório privado (troque PESSOAS pelos nomes). | A decisão 19.1, que define quem acessa o repositório privado de dados de teste. | Depois da decisão 19.1 |

#### J.4 Apêndice D, texto 1: liberação do instalador pela TI

O texto vai para a TI da instituição. Os campos que dependem de uma versão só podem ser preenchidos quando houver instalador; para um instalador de testes, as frases de assinatura e de MSI se resolvem apagando o que não vale.

| Campo | O que vai nele | De onde vem | Quando |
| --- | --- | --- | --- |
| \[VERSÃO\] | A versão do app que a TI vai liberar, escrita como no nome do instalador. | O arquivo da versão. | Quando houver instalador |
| \[COMPUTADORES OU GRUPO\] | Os computadores (nomes ou quantidade) ou o grupo (sala, laboratório) em que o app será instalado. | O usuário, com a TI. | Já |
| \[NOME\], \[FUNÇÃO\], \[LABORATÓRIO\] e \[E-MAIL INSTITUCIONAL\] | Os da tabela J.1. | A tabela J.1. | Já |
| \[ENDEREÇO DA PÁGINA PARA A TI\] | O endereço da página “Para a TI” do site do projeto. | O site (seção 21, “Site e documentação”; decisão 21.10). | Depois de publicar o site |
| \[NOME DO ARQUIVO\] | O nome do instalador, exatamente como aparece nos arquivos da versão. | A versão publicada; os nomes finais saem do spike 5. | Quando houver instalador |
| \[SHA-256 DO ARQUIVO DE SOMAS DA VERSÃO\] | O SHA-256 do instalador, copiado da linha dele no `SHA256SUMS.txt`. | O `SHA256SUMS.txt` da versão (seção 21). | Quando houver instalador |
| \[CAMINHO DO INSTALADOR\] | Onde o instalador ficará guardado, se a TI liberar por caminho. | O usuário, com a TI. | Já |
| \[APAGUE O QUE NÃO VALER:\] | Deixe só uma das três frases sobre a assinatura (sem assinatura; assinatura em nome de \[TITULAR DO CERTIFICADO\]; assinatura em nome de \[ORGANIZAÇÃO DO PROJETO\]) e apague as outras duas e esta marca. | A decisão 21.1; até a primeira versão pública, os instaladores de testes saem sem assinatura no Windows (seção 21). | Quando houver instalador |
| \[TITULAR DO CERTIFICADO\] | O nome que aparece no certificado. Com a SignPath Foundation, o certificado sai em nome dela (termos lidos em 13/11/2026). | A decisão 21.1 e o instalador assinado. | Depois do primeiro instalador assinado |
| \[ORGANIZAÇÃO DO PROJETO\] | O nome da organização titular de um certificado só do PlotFast (a opção do certificado OV da decisão 21.1). | As decisões 20.1 e 21.1. | Depois de emitido o certificado |
| \[APAGUE SE A VERSÃO AINDA NÃO TIVER MSI\] | A frase do instalador por máquina (MSI): apague-a, com esta marca, se a versão ainda não tiver MSI. | O MSI entra na Fase 2 (seção 21). | Quando houver instalador |
| \[ORGANIZAÇÃO\] | O nome da organização no GitHub, igual ao do endereço do site. | As decisões 20.1, 21.11 e 24.3. | Depois de criar a organização |
| \[LISTA FINAL DE ENDEREÇOS, DA MEDIÇÃO DO PROJETO, SE JÁ EXISTIR.\] | A lista de endereços que o app contatou na medição; sem medição, apague a marca e fique com a lista provisória do texto. | O spike 5 (seção 18 e tabela de contatos de rede da seção 21). | Depois do spike 5 |
| \[APAGUE SE O SPIKE NÃO CONFIRMOU:\] | A frase sobre o proxy do sistema: deixe-a só se o spike 5 confirmou que o app lê o proxy do sistema; senão, apague a frase e esta marca. | O spike 5. | Depois do spike 5 |
| \[CAMINHO NO SISTEMA\] | O caminho do `policy.json`, num local que usuários comuns não alteram. | A Fase 2, com o MSI (apêndice B). | Na Fase 2 |
| \[CAMINHO DA PASTA DE DADOS\] | O caminho da pasta de dados do usuário, onde ficam os módulos e as configurações. | O spike 5 e a Fase 2 (apêndice D). | Depois do spike 5 e da Fase 2 |
| \[E, SE EXISTIREM, OS ATESTADOS DE PROCEDÊNCIA E A LISTA DE DEPENDÊNCIAS (SBOM)\] | Deixe só se a versão publicar esses arquivos; senão, apague a marca e fique com o arquivo de somas. | A seção 21 (“Instituições e laboratórios (TI)”): o formato do SBOM se escolhe no spike 5, e os atestados de procedência são a conferir (seção 20). | Quando houver instalador |
| \[E-MAIL OU ENDEREÇO DO RELATO PRIVADO\] | O contato de segurança do projeto: o endereço do relato privado de vulnerabilidade do repositório ou um e-mail do projeto. | O repositório (seção 20, “SECURITY.md e relato privado”); o endereço que o apêndice C usa é de memória, a conferir. | Depois de criar o repositório |

#### J.5 Apêndice D, texto 2: liberação do login do Google

O texto vai para a administração do Google Workspace da instituição, no dia em que o `admin_policy_enforced` aparecer (apêndice D). Os dados do Google Cloud só existem depois de criar o projeto e o cliente OAuth (seção 18).

| Campo | O que vai nele | De onde vem | Quando |
| --- | --- | --- | --- |
| \[INSTITUIÇÃO\], \[NOME\], \[FUNÇÃO\], \[LABORATÓRIO\] e \[E-MAIL INSTITUCIONAL\] | Os da tabela J.1; o e-mail é o da conta do Google em que o login falha. | A tabela J.1. | Já |
| \[A MINHA CONTA / O GRUPO / A UNIDADE ORGANIZACIONAL\] | Uma só opção: a abrangência da liberação que o usuário pede. | O usuário, com a administração. | Já |
| \[ID DO CLIENTE OAUTH\] | O ID de cliente do cliente OAuth do tipo aplicativo para computador. | O console do Google Cloud (seção 18, “Projeto no Google Cloud e tela de consentimento”). | Depois de criar o cliente OAuth |
| \[NOME OU NÚMERO DO PROJETO\] | O nome ou o número do projeto do Google Cloud. | O console do Google Cloud (decisão 18.4). | Depois de criar o projeto |
| \[TITULAR E E-MAIL DE SUPORTE DA TELA DE CONSENTIMENTO\] | Quem é o titular do app e o e-mail de suporte que a tela de consentimento mostra. | A tela de consentimento, no console (decisão 18.4). | Depois de configurar a tela |
| \[A SITUAÇÃO NO CONSOLE DO GOOGLE CLOUD, POR EXEMPLO EM PRODUÇÃO, VERIFICADO OU NÃO\] | O estado da tela de consentimento, como o console o mostra no dia do envio. | O console do Google Cloud. | No dia do envio |
| \[ENDEREÇO DA PÁGINA DE PRIVACIDADE\] | O endereço da página “Privacidade” do site (texto 3). | O site (decisão 18.5). | Depois de publicar a página |
| \[ENDEREÇO DA PÁGINA PARA A TI\] | O mesmo do texto 1. | A tabela J.4. | Depois de publicar o site |
| \[PELO CANAL QUE A INSTITUIÇÃO INDICAR\] | Deixe a expressão (sem os colchetes) ou troque pelo canal que o usuário prefere para receber o ID de cliente da própria instituição. | O usuário. | Já |

#### J.6 Apêndice D, texto 3: política de privacidade

O texto 3 é uma página Markdown do site, e tudo o que o usuário escrever nela fica público quando o site for publicado. O apêndice D manda publicá-la só depois de preencher os campos e de passar pela revisão de quem conheça a lei (decisão 21.16), e por isso as marcas de pendência saem uma a uma.

| Campo | O que vai nele | De onde vem | Quando |
| --- | --- | --- | --- |
| \[AAAA-MM-DD\] | A data da versão em vigor do texto, no formato aaaa-mm-dd. | O dia em que o usuário publicar ou alterar a página. | Ao publicar |
| \[APAGUE ESTA LINHA DEPOIS DA REVISÃO: texto-base do plano, ainda sem revisão de quem conheça a lei.\] | Apague a frase entre colchetes, com os colchetes, depois que quem conheça a lei revisar o texto. | A decisão 21.16 e a pergunta 7 da seção 23. | Depois da revisão |
| \[NOME DO TITULAR DO PROJETO\] | A pessoa ou a organização que responde pelo projeto. | As decisões 24.1 e 20.1. | Depois dessas decisões |
| \[E-MAIL DE PRIVACIDADE\] | O e-mail para assuntos de privacidade; pode ser o mesmo de \[E-MAIL DE CONTATO\]. | O usuário. | Já |
| \[CONFIRA NO APP ANTES DE PUBLICAR.\] | Confira no app se o registro (log) troca o caminho da pasta pessoal por `~`; depois apague a marca. | O app da versão. | Quando houver instalador |
| \[CONFIRA NO SPIKE 5: o que o atualizador acrescenta ao pedido, como a versão e o sistema.\] | Troque a marca pelo que o atualizador de fato acrescenta ao pedido, ou apague-a se nada for acrescentado. | O spike 5. | Depois do spike 5 |
| \[ENDEREÇO DA DECLARAÇÃO DE PRIVACIDADE DO GITHUB\] | O endereço da declaração geral de privacidade do GitHub, para a qual a página do GitHub sobre o Pages aponta. | A página do GitHub sobre o Pages; não li a declaração nem registrei o endereço (apêndice I.9). | Já |
| \[LISTA PROVISÓRIA, A CONFERIR NO FD-3 E NO FD-4\] | Depois da medição, apague a marca e acrescente à lista os endereços do Google que a medição achar. | O FD-3 e o FD-4 (seção 18). | Depois do FD-3 e do FD-4 |
| \[ENDEREÇO DA PÁGINA DE PERMISSÕES DA CONTA GOOGLE\] | O endereço da página da conta do Google em que a pessoa vê e revoga o acesso de aplicativos. | O plano não traz esse endereço (a conferir); o usuário o abre na própria conta e o copia. | Já |
| \[ENDEREÇO DA PÁGINA PARA A TI\] | O mesmo do texto 1. | A tabela J.4. | Depois de publicar o site |
| \[REVISÃO JURÍDICA: por quanto tempo o projeto guarda as mensagens recebidas por e-mail, quais são os direitos das pessoas e como exercê-los.\] | Troque a marca inteira pelo texto que a revisão indicar. O plano não escreve essa parte. | A decisão 21.16 e a pergunta 7 da seção 23. | Depois da revisão |
| \[E-MAIL DE CONTATO\] | O e-mail de contato do projeto. | O usuário. | Já |
| \[ENDEREÇO DO ARQUIVO NO REPOSITÓRIO\] | O endereço do arquivo da página no monorepo (`apps/site/`), onde fica o histórico deste texto. | O repositório (seção 21, “Site e documentação”). | Depois de criar o repositório |

#### J.7 Apêndices B e C: exemplos de arquivo

No apêndice B todos os valores são fictícios e nada se preenche à mão, salvo os nomes `<org>` e `<repo>`, que o usuário escolhe; o hash e as assinaturas saem do fluxo de lançamento. O apêndice C traz o rascunho do pacote de arranque, e o usuário preenche as marcas da segunda tabela antes de copiar os arquivos para o repositório.

| Marca no apêndice B | Onde aparece | De onde vem |
| --- | --- | --- |
| `<org>` e `<repo>` | Os endereços de download em `registry.json` e em `latest.json`. | Escolha do usuário (decisões 20.1, 21.11 e 24.3). |
| `<64 hexadecimais>` | O campo `sha256` em `manifest.json` e em `registry.json`. | Calculado no fluxo de lançamento; a CI recalcula e confere (apêndice B). |
| `<assinatura da lista de arquivos, feita com a chave de módulos>` | O campo `signature` em `manifest.json`. | Gerada no fluxo de lançamento do módulo, com a chave de módulos (seção 21). |
| `<conteúdo do arquivo .sig>` | O campo `signature` de cada plataforma em `latest.json`. | Gerado no job de release, com a chave do atualizador (seção 21, “Ordem das assinaturas no job de release”). |

No apêndice C, o usuário preenche as marcas e os nomes abaixo, que valem para os arquivos do pacote de arranque.

| Marca no apêndice C | Onde aparece | O que vai nela | Quando |
| --- | --- | --- | --- |
| `<org>` | `.github/CODEOWNERS` (em todas as linhas), `.github/ISSUE_TEMPLATE/config.yml` (duas vezes) e `CITATION.cff` (duas vezes). | O nome da organização no GitHub, igual ao do endereço do site. O nome do repositório (`plotfast` nos exemplos) é o da decisão 21.11. | Depois de criar a organização (decisões 20.1, 21.11 e 24.3) |
| `maintainers` e `nmr-reviewers`, em `@<org>/maintainers` e `@<org>/nmr-reviewers` | `.github/CODEOWNERS`. | Os nomes das equipes da organização: os mantenedores e os revisores de domínio (RMN). Com um só mantenedor, o dono pode ser uma pessoa ou uma equipe de uma pessoa, e cada dono precisa de permissão de escrita no repositório. | Depois de criar as equipes; os revisores de domínio são a decisão 22.10 |
| `<sobrenome>`, `<nome>` e `<instituição>` | `CITATION.cff`, em `authors`. | O sobrenome, o nome e a instituição de cada autor, uma entrada por autor. O pacote de arranque leva o arquivo sem os autores (seção 20, passo 5). | Ao montar o pacote de arranque |
| `<0000-0000-0000-0000>` | `CITATION.cff`, em `orcid`. | O ORCID do autor: quatro grupos de quatro dígitos, e o último caractere pode ser X. O campo não está entre os obrigatórios (`authors`, `cff-version`, `message` e `title`, segundo o guia lido em 18/11/2026). | Já |
| `<versão do app, igual à do manifesto>` e `<AAAA-MM-DD, data da release>` | `CITATION.cff`, em `version` e `date-released`. | A versão e a data de cada release do app. A CI confere os dois contra o app (seção 20); como o release-please os atualiza é a conferir no spike 5. | A cada release |
| `<identificador SPDX da licença escolhida>` | `CITATION.cff`, em `license`. | O identificador SPDX da licença da decisão 20.2 (a recomendada é a Apache-2.0). | Depois da decisão 20.2 |
| As linhas “Claim”, “Spike” e “Revisão de quem conhece o domínio”, entre colchetes | `.github/pull_request_template.md`. | Em cada PR: os ids de `claims/` e de spikes que a mudança usa (ou “nenhum”) e o nome e o módulo de quem revisou o domínio. | A cada PR, por quem a abre |

### K. Pendências de conferência

O apêndice K reúne, num só lugar, o que o plano deixou por conferir: tudo o que as seções e os apêndices marcam “a conferir”, “de memória”, “não li”, “dedução minha” ou “estimativa minha”, e o que as tabelas de fontes chamam de “Indicada” e “Não registrada” (G.1 e I.1 dão o sentido de cada marca). Ele não repete as listas: cada uma fica onde nasceu, no fim da seção ou do apêndice, com o lugar em que a pendência se resolve. Aqui eu digo onde cada lista está, o que nela pesa mais e por qual caminho a pendência sai. As listas dos apêndices E e F, que dizem “entra na pendência K”, entram aqui por endereço (K.3). Montei as tabelas a partir do texto do plano em 05/12/2026 e acrescentei a seção 26 em 11/12/2026; se este apêndice divergir da lista da própria seção, vale a lista da seção, e o apêndice K é corrigido na mesma PR (dedução minha).

**Recomendo abrir este apêndice no começo de cada fase e resolver primeiro o que a coluna “O que pesa mais” aponta para ela; o que sair da lista de uma seção sai também daqui, na mesma PR (dedução minha).**

#### K.1 Como ler e como cada pendência se resolve

- **O que não entra.** O que o plano calculou, simulou, mediu ou leu, e diz que leu (“calculei”, “Lida em”), não é pendência. A exceção é a leitura que foi um resumo da ferramenta de leitura de páginas (WebFetch): ela vale como indício e pede conferência na própria página antes de uma decisão cara (I.1 e H.9).
- **A coluna “O que pesa mais”.** É escolha minha (dedução minha): o que, se estiver errado, muda uma decisão da seção 24 ou um número que o usuário publicaria. O resto da lista continua valendo, e quem precisar dele a encontra na seção ou no apêndice indicado.
- **Seções 3 a 11.** Não têm lista própria. Os pontos abertos delas aparecem no texto como “a confirmar”, “a medir no spike” ou “validar no spike”, e a coluna “Situação” do catálogo de equipamentos (seção 7) diz quais leitores ainda não têm amostra.
- **Nomes dos spikes.** Os da Fase 0 são os spikes 1 a 6 da seção 4, também chamados F0-1 a F0-6 (seção 20). Os das outras fases são F1-n a F7-n, os da camada 1 dos extras são FE-1 a FE-5 e os do Drive são FD-1 a FD-5 (verbete “spike” do glossário, G.4).

Toda pendência sai por uma de sete rotas. A tabela diz quem percorre cada uma e onde o resultado entra; as outras tabelas deste apêndice trazem só o nome da rota.

| Rota | Serve para | Quem a percorre | Onde o resultado entra |
| --- | --- | --- | --- |
| Spike | Dúvida técnica ou numérica que só um ensaio com arquivo, código ou máquina resolve | Eu faço o ensaio; o usuário fornece o que o spike pede (arquivos, contas, máquinas) | `docs/spikes/<id>.md`, com pergunta, método, resultado e conclusão; a decisão que sai dele vira ADR (seção 20), e o texto do plano que dependia dele é corrigido (dedução minha) |
| Leitura | Fonte que não abri, que abri só em resumo ou cuja data de leitura não anotei: as linhas “A conferir”, “Indicada” e “Não registrada” do apêndice I e a lista I.9 | Eu | A situação da linha em I passa a “Lida em” com a data; onde a seção e o apêndice I divergem, vale o apêndice, e a seção é corrigida |
| Decisão | Escolha que o plano deixa para o usuário (seção 24) | O usuário, que pode responder “aceito os padrões” ou listar as mudanças | Um ADR em `docs/adr/`, uma linha em “Registro das confirmações” e uma entrada no diário (seção 24) |
| Consulta jurídica | Licenças, titularidade, LGPD, marca, contratos de fabricantes e bibliotecas do sistema: as nove perguntas da seção 23. Nada neste plano é parecer jurídico | Quem conheça a lei, que o usuário indica (decisão 23.1) | O diário (seção 20) e, se a resposta mudar o plano, um ADR (seção 23) |
| Ação externa | O que depende de terceiros e só o usuário pode iniciar: amostras de fabricantes, inscrição na Apple, assinatura de código no Windows (SignPath ou certificado OV), winget e verificação do Google | O usuário, ou quem ele indicar (decisão 22.6, para as amostras) | A tabela de controle dos pedidos (apêndice A), a situação do leitor no catálogo da seção 7 e os prazos no diário; os prazos externos são desconhecidos até o pedido sair (seção 22) |
| Medição | Hipótese de tempo, de custo ou de desempenho que só a primeira execução mostra: as faixas de semanas da seção 22, os minutos de CI, as metas de desempenho dos módulos e as hipóteses de aceite | A própria CI e a Fase 1, que mede o tempo real | O relatório do marco e a recalibração no fim de cada fase (seção 22) |
| Revisão científica | Fórmulas, constantes, convenções e citações dos módulos que uma pessoa do domínio fecha ao refazer a conta e abrir a fonte | Uma pessoa do domínio por módulo, indicada pelo usuário (decisão 22.10) | O campo `reviewedBy` dos casos dourados e a tela “Sobre a validação”; sem revisor, o campo fica vazio e a tela explica |

#### K.2 Seções 3 a 24 e 26

Uma linha por seção, na ordem do plano. “Onde está a lista” diz o título ou o lugar do texto em que a pendência foi escrita.

| Seção | Onde está a lista | O que pesa mais | Rota |
| --- | --- | --- | --- |
| 3. Referências estudadas | Sem lista própria; o fim da seção diz o que ficou como pendência, e o apêndice I.4 traz as fontes | O preço e o suporte a macOS e Linux do Plotares e a estrutura interna dos arquivos `.dat` da Quantum Design, que exige amostra do fabricante | Leitura; ação externa |
| 4. Arquitetura e escolha de tecnologia | Tabela “Spikes da Fase 0” | Os spikes 1 a 5 decidem se o Tauri segue ou se o Electron assume, e o spike 6 mostra se o módulo de RMN reaproveita o NMRium | Spike |
| 5. Modelo de dados, projeto e proveniência | Sem lista própria | O desempenho dos arrays em blocos de BLOB e a compressão, que o spike 4 mede e fixa, e o esquema final, que o esboço da seção não traz | Spike |
| 6. Sistema de módulos | Sem lista própria | Carregar o código de um módulo sem reiniciar o app e o fluxo de baixar, conferir e atualizar módulos, que o spike 5 ensaia, e a fase do Drive, marcada “a confirmar” (decisão 22.5) | Spike; decisão |
| 7. Importação de dados brutos | Coluna “Situação” do catálogo de equipamentos | Os leitores marcados “a confirmar” e “Sem amostra” (TG-DTA da Netzsch, da TA Instruments, da Mettler Toledo, da PerkinElmer, da Setaram e da Hitachi; RMN da Varian, da Agilent, da JEOL e de outros): cada um só muda com a amostra do fabricante | Ação externa |
| 8. Motor gráfico e exportação para artigo | Sem lista própria | O spike 1, que confirma ou reprova o motor gráfico próprio (seção 26): a quebra de eixo, o texto científico, a fonte embutida no PDF (svg2pdf.js) e o SVG igual byte a byte nos três sistemas; os valores das predefinições ACS e RSC nas instruções oficiais | Spike; leitura |
| 9. Motor de ajuste e numérica | Sem lista própria | A paridade entre o motor nativo e o WebAssembly com as mesmas opções (spike 3); a citação de Burnham e Anderson para AIC, AICc e BIC; o gerador `rng-v1`, “a confirmar na implementação” | Spike; leitura |
| 10. Design e interface | Sem lista própria | O teste com os leitores de tela NVDA e VoiceOver, marcado “a confirmar” (spike F1-1) | Spike |
| 11. Núcleo e Plot genérico | Sem lista própria; os pontos abertos estão nos spikes F1-1 a F1-4 | A paridade e as tolerâncias dos dois motores de fórmulas (F1-2); a decimação de espectros, MinMax contra LTTB, com amostras reais (F1-4); polar e radar, “a avaliar” no spike 1; a licença de uma dependência do ExcelJS e a verificação de licenças do grafo inteiro antes da primeira versão pública | Spike; leitura |
| 12. Módulos IV, TG-DTA e DRX | Último parágrafo, “Pendências de conferência desta seção” | A recomendação da ICTAC, as normas ASTM E794 e E1582, o fator de Lorentz-polarização com monocromador, as fórmulas de ATR na fonte de Harrick, a licença do BGMN e o comportamento do geddes e do pyngb com arquivos do laboratório; as convenções que divergem entre normas e programas (onset, Δm, K de Scherrer) são comparadas com o programa do fabricante no F2-8 | Leitura; spike |
| 13. Módulo Magnetismo DC e AC | Último parágrafo, “Pendências de conferência desta seção”, e a lista que o segue, “Decisões do usuário que alimentam a seção 24” | O livro do Kahn e as fontes primárias do spike F3-3, que não li; o valor de J do acetato de cobre(II) monoidratado e a forma do Hamiltoniano do Co(II); as licenças do MAGPACK, do LAPACK, do OpenBLAS e da biblioteca de Lebedev; os formatos dos outros magnetômetros | Leitura; spike; decisão |
| 14. Módulo RMN | Lista “Pendências de conferência”, depois da tabela de riscos | Uma linha por spike. O F4-1 (paridade com o TopSpin: BYTORDA, `ser`, FCOR, fase e filtro digital) vem antes de tudo; as equações de Evans e de qNMR ficam “a conferir” até o F4-7; a licença do nmrshiftdb2 é do F4-6; nove citações a verificar antes de publicar | Spike; leitura; ação externa |
| 15. Módulo EPR | Lista “Pendências de conferência”, depois da tabela de riscos | Uma linha por spike. O F5-1 (chaves do `.DSC` da Bruker em BES3T), o F5-2 (g e incerteza de DPPH, Mn²⁺ em MgO e pitch) e o F5-4 (expoentes e fatores da contagem de spins, em parte dedução minha); as deduções minhas e as citações listadas no fim | Spike; leitura; ação externa |
| 16. Módulo Luminescência | Lista “Pendências de conferência”, depois da tabela de riscos | Uma linha por spike. Os formatos `.ptu`, `.phu`, `.sdt` e `.fs`, que só entram com amostra, e a licença do repositório da PicoQuant (F6-1); a tabela CIE e a licença do ColorPy (F6-2); os padrões do rendimento quântico (F6-6); a termometria cita “Brites e colaboradores” sem dizer qual das revisões | Spike; leitura; ação externa |
| 17. Extras: recursos transversais e módulos opcionais | Lista “Pendências de conferência”, por camada e por spike | As versões do RO-Crate e do `CITATION.cff`, a licença da biblioteca de XLSX e a rota de Python (FE-1 a FE-5); os formatos de espectros, de potenciostatos e de adsorção e as licenças de impedance.py, impedancefitter e pyimpspec (F7-1 a F7-5) | Spike; leitura; ação externa |
| 18. Integração com o Google Drive | Lista “Pendências de conferência”, por spike (FD-1 a FD-5) | O que o `drive.file` cobre em pastas e em arquivos de outro dono (FD-1); a tela de “app não verificado” e o caminho no console do Workspace, com uma conta de teste (FD-3); as cotas e a retomada do envio (FD-4); as deduções minhas da lista viram teste ou medida | Spike; ação externa |
| 19. Qualidade e testes | Lista “Pendências de conferência”, por tema, no fim da seção | O spike 1 (rasterizador do PNG, comparador de pixels, fonte das figuras); as licenças do Jazzer.js, do Vitest, do GoogleTest e do Catch2, só vistas em páginas de terceiros; o que o GitHub oferece em repositório privado; as condições de redistribuição do NIST StRD; as hipóteses de tempo da CI | Spike; leitura; consulta jurídica; medição |
| 20. GitHub: repositórios, versões, commits e registro das alterações | Lista “Pendências de conferência (seção 20)”, por tema, no fim da seção | O spike 5 (se o release-please cria a release como rascunho e com tag por pacote, e qual é o token mais restrito que funciona); os releases imutáveis e os atestados de procedência; o que o GitHub assina no commit de squash; a titularidade do código (Lei 10.973/2004, alterações da Lei 9.609/1998 e contrato de bolsa ou de projeto) e as ferramentas de DCO e de CLA; a origem dos dados de `tests/fixtures/` do HTML | Spike; leitura; consulta jurídica |
| 21. Distribuição e atualização | Lista “Pendências de conferência (seção 21)”, por tema | O ponto em que a conferência de assinatura falha na troca da chave ativa pela reserva do atualizador; se a SignPath Foundation aceita o projeto e a licença e se o certificado OV na nuvem funciona nos executores do GitHub; se a Apple aceita a inscrição de pessoa física no Brasil; as regras do winget (PR com ajuda de IA), do Homebrew (casks sem assinatura) e do Flathub (política de IA); a revisão da LGPD | Spike; ação externa; consulta jurídica |
| 22. Roadmap | Lista “Pendências de conferência (seção 22)” | Todas as faixas de semanas são estimativa minha, sem medição, e a Fase 1 mede e recalibra; os prazos externos só correm depois que o usuário inicia cada pedido; o spike 2 pede duas máquinas Linux com GPUs diferentes, que o usuário pode não ter; a revisão científica ainda não tem pessoa indicada | Medição; ação externa; revisão científica |
| 23. Riscos e mitigação | Lista “Pendências de conferência (seção 23)” e tabela “Perguntas para a consulta jurídica” | As nove perguntas jurídicas, sem resposta; a LGPD, cuja página oficial não abriu para mim (o plano não cita artigos); a rotação da chave de atualização, não exercitada até o simulacro do marco Q3; chances e impactos, que são avaliação minha | Consulta jurídica; spike; medição |
| 24. Decisões do usuário | Lista “Pendências de conferência (seção 24)” e tabela “Registro das confirmações” | Os padrões de 24.1 a 24.12 e os do Magnetismo (13.1 a 13.6) são deduções minhas; o registro de confirmações está vazio e nenhum ADR existe; os custos externos (Apple, certificado OV, domínio, minutos de CI) e o nome PlotFast, sem pesquisa de marca | Decisão; consulta jurídica |
| 26. Motor gráfico, ferramentas do gráfico e quebra de eixo | Lista “Pendências de conferência (seção 26)”, no fim da seção | As semanas do motor, das ferramentas e do spike 1, que são estimativa minha, sem medição; o ECharts 6 e o Plotly.js, que não rodei (o registro de pacotes foi recusado), e o suporte do Plotly.js a quebra em eixo linear, que não confirmei na versão em uso; as licenças do D3, do ECharts e do Highcharts, de memória; as medições do protótipo, feitas num Chromium sem GPU, que não valem para os webviews do Tauri | Spike; leitura; medição; decisão |

#### K.3 Apêndices A a J

Uma linha por apêndice, com a mesma leitura de K.2. As listas dos apêndices E e F, que o próprio texto manda para a pendência K, entram nas linhas E e F.

| Apêndice | Onde está a lista | O que pesa mais | Rota |
| --- | --- | --- | --- |
| A. Pedidos de arquivos de exemplo | Sem lista própria; as regras de uso e a tabela de controle dizem o que falta | O plano não traz endereços de contato e não conferi nenhum; cada pedido é ato do usuário, ou de quem ele indicar, e qualquer condição que o fabricante imponha (termo de uso, confidencialidade) é decisão do usuário, depois da seção 23 | Ação externa; consulta jurídica |
| B. Exemplos de arquivos de módulos e de atualização | Frase final da parte `latest.json` e linha `network.proxy` da tabela de `policy.json` | Os nomes dos arquivos de atualização que o Tauri gera em cada sistema, as chaves de plataforma de NSIS, AppImage e `.app` e a leitura do proxy do sistema pelo webview; os exemplos são desenhos (dedução minha), e o formato definitivo sai dos spikes e dos ADRs da Fase 0 | Spike |
| C. Arquivos do repositório | Lista final, “O que ficou a conferir na parte C” | Nenhum arquivo foi aceito por um repositório real, e só validei a sintaxe dos exemplos; o ensaio do spike 5 confere formulário, modelo de PR, donos do código, Dependabot e citação, e o que as páginas não dizem fica “a conferir” (`render: text`, o endereço do relato privado, workspaces e Actions fixadas por SHA, a versão do esquema do CFF, os hooks do Claude Code) | Spike; leitura |
| D. Textos para a TI, para o Google e política de privacidade | Lista final, “O que ficou a conferir no apêndice D” | Os fatos de 19/11/2026 vêm de resumos da ferramenta de leitura e valem como indício; os rótulos do console do Google e a caixa dos escopos de risco não alto para o `drive.file` dependem do FD-3; a declaração que a SignPath pede e a revisão da LGPD ficam para antes de enviar ou publicar qualquer texto | Leitura; spike; consulta jurídica |
| E. Linguagem de fórmulas, comparação de modelos e fórmulas clássicas | Lista final, “O que ficou a conferir no apêndice E” | Nenhum dos artigos citados em E.2 e E.3 foi lido, e os números escritos de memória (os sete coeficientes do TCH, o Rachinger do Cu, os dados de Pearson e York) precisam de fonte; a paridade e as tolerâncias dos dois motores saem do F1-2 | Leitura; spike |
| F. Constantes físicas, conversões e testes de aceite | Lista final, “O que ficou a conferir no apêndice F” | As constantes de 2022 e de 2018 foram comparadas com resumos de páginas do NIST, o que é só indício; μN e g de 2018 vêm só do SciPy; o sinal do fator g, a cadência da CODATA e o valor de c₂ da CIE são de memória; a igualdade dos 64 bits entre os motores é projeto, e não resultado, até o F1-2 | Leitura; spike |
| G. Glossário | Sem lista própria; a introdução e os grupos G.2 e G.5 dizem onde há texto de memória | A parte geral de cada verbete (o que é um Cargo, o que é uma cadeia de Bonner–Fisher) é escrita de memória e fica “a conferir”; o que cita seção, apêndice ou marco vem do texto do plano | Leitura |
| H. Inventário de licenças de terceiros | A subparte H.9, em ordem de risco para o lançamento, e as linhas “Indicada”, “A conferir” e “Não registrada” de H.3 a H.8 | O `LICENSE` de cada versão fixada; Vitest, GoogleTest, Catch2, Jazzer.js e NSIS, só indicados; o PHI (GPL), que entra na pergunta 1 da seção 23, e o MAGPACK, de que não achei a licença; o Ceres e o Eigen; a árvore de licenças do Tauri; o WiX (termos da FireGiant); as bibliotecas LGPL do sistema e o WebView2 (pergunta 9 da seção 23); o D3 e o ECharts 6, de licença só de memória (seção 26); o `THIRD_PARTY.md` do HTML | Leitura; consulta jurídica |
| I. Fontes consultadas, com data | A subparte I.9 e as situações “A conferir”, “Indicada” e “Não registrada” de I.2 a I.8 e de I.10 | I.9 lista, em ordem alfabética, o que o plano diz não ter lido, aberto ou achado; as seções 3 a 17 não têm data de leitura; quatro páginas “Indicadas em 04/12/2026” (o cartaz de 2018 do NIST, o relatório da CODATA 2022 e duas revisões de Brites e colaboradores) não foram abertas, e a do Highcharts, “Indicada em 10/12/2026” (seção 26), também não | Leitura |
| J. Campos que o usuário preenche | Sem lista própria; a coluna “Quando” de J.2 a J.6 e a segunda tabela de J.7 | Os campos que dependem de uma decisão, de um spike, de uma fase ou de uma versão publicada continuam “a conferir”; as marcas “CONFIRA” e “REVISÃO” dos textos só saem quando o usuário resolve a pendência | Decisão; spike |

#### K.4 Pendências que atravessam o plano

Estas pendências não pertencem a uma seção só, e quem lê uma seção isolada pode não vê-las.

- **Leituras em resumo.** Toda leitura de página registrada no apêndice I passou pela ferramenta de leitura (WebFetch), que devolve um resumo feito por um modelo pequeno, e não o texto integral. Ela vale como indício: antes de uma decisão cara, como assinatura de código, licença, cota ou preço, a conferência é na própria página (I.1 e H.9).
- **Datas e endereços.** As seções 3 a 17 não trazem a data de leitura, e as leituras de 04 a 24/11/2026 e de 08/12/2026 são as que o plano escreveu na época, sem registro que eu possa conferir (I.1). Nas linhas de leitura antiga cujo endereço não vem do plano, ele é o que uma busca de 02, 03 ou 04/12/2026 devolveu para o assunto, e a página pode não ser a que li.
- **Citações.** Os artigos e os livros que I.9 lista não foram lidos. As citações do apêndice E são de memória, e as das seções 12 a 17 estão na lista de cada seção (nas seções 14 a 17, sob “Citações a verificar antes de qualquer publicação”). Enquanto isso, o texto do app que depende delas aparece como “não verificado” (seção 19).
- **Texto de memória.** O que o glossário (G) diz em geral sobre cada termo, e o que H.2 diz sobre o que cada família de licença exige, é de memória e fica “a conferir”. A regra que o plano adota para as licenças vem da seção 19; a descrição de cada família precisa de conferência antes de valer como obrigação.
- **Deduções e estimativas.** A dedução minha vale como proposta até um teste ou uma fonte a confirmar (G.1). Nas seções 15 a 18, cada lista separa as suas, com o teste ou a medida que as confirma; as estimativas da seção 22 e as chances e os impactos da seção 23 são sem medição, e a Fase 1 mede o tempo real.
- **Metas e hipóteses.** As metas de desempenho dos módulos e as hipóteses de aceite dos marcos (como 10 minutos e cobertura de 98%) são minhas e não foram medidas. O mesmo vale para as hipóteses de tempo da CI na seção 19: a PR em 15 minutos, o fuzz de 60 segundos e de 30 minutos, a quarentena de 14 dias, a folga de três vezes na máquina B e o alerta de 25% na tendência.
- **Nada rodou num repositório real.** Os arquivos do apêndice C, os exemplos do apêndice B, o fluxo de release e as regras do repositório foram escritos a partir de páginas de documentação, e nenhum arquivo foi aceito por um repositório real. O ensaio é o spike 5 (F0-5), num repositório de teste (seções 20 e 22).
- **O motor gráfico.** O protótipo da seção 26 rodou só num Chromium sem GPU, e o ECharts e o Plotly.js não rodaram, porque o registro de pacotes foi recusado pelo proxy desta sessão e não contornei a recusa. O spike 1 mede nos três webviews e decide a troca (decisão 26.1).
- **Esperas externas.** Os prazos da Apple, da SignPath ou do certificado OV, do winget, do Google e dos fabricantes são desconhecidos até o usuário iniciar cada pedido. Enquanto a resposta não vem, o leitor continua “sem amostra”, e, se nenhuma assinatura de código sair até o marco Q2, a decisão 23.4 diz o que fazer (seções 22 e 23).
- **A licença do PlotFast.** A decisão 20.2 (público com Apache-2.0, depois da conversa com a instituição) condiciona a assinatura pela SignPath, que exige licença aprovada pela OSI e sem componente proprietário, a visibilidade do repositório e a lista de licenças permitidas na CI. Se ela mudar, todas as linhas e as famílias de H.2 são revistas (H.9).
- **O HTML parado e o `THIRD_PARTY.md`.** O arquivo ainda não existe; vai ao lado do `PlotFast.html`, no repositório `plotfast-html` (dedução minha). Falta nomear os pacotes pequenos de apoio que o HTML carrega, conferir a origem dos dados de `tests/fixtures/` e dos `.json` com saídas do ccfit2 e ver se o HTML traz os avisos do Ceres e do Eigen (H.8 e H.9). O HTML em si não é editado.

#### K.5 O que só o usuário pode fornecer ou iniciar

Reúno aqui, pelo lado das pendências, o que as seções 13 a 24 já pedem ao usuário. Nada é novo: cada linha diz onde está o pedido original.

| O que o usuário fornece ou inicia | O que isso destrava | Onde está |
| --- | --- | --- |
| Pedidos de amostra aos fabricantes, enviados por ele ou por quem indicar | Cada leitor “sem amostra” só passa a “experimental” e depois a “verificado” com o arquivo | Apêndice A; seção 7; decisão 22.6 |
| Arquivos de teste dos módulos: pares `fid` e `1r` do TopSpin, pares `.DSC` e `.DTA` do EPR, arquivos de espectrofluorímetros e de decaimento e três a cinco compostos de validação do Magnetismo | Os spikes F4-1, F5-1 e F6-1 e a validação do Magnetismo não correm sem eles | Seções 13 a 16; decisões 13.3, 14.6, 15.1, 15.7, 16.1 e 16.9 |
| Inscrição no Apple Developer Program, pedido de assinatura no Windows (SignPath Foundation ou certificado OV), domínio e verificação do Google com uma conta de Workspace de teste | Assinatura, instalação sem alerta, endereço estável de atualização e login do Drive | Seções 18, 21 e 22; FD-3; decisões 21.11 e 22.5 |
| Máquinas: um Linux com GPU NVIDIA, outro com Intel ou AMD e um Mac com Apple Silicon | O spike 2 e os testes nos três sistemas; sem máquina, o relatório diz “não medido” | Seções 19 e 22 |
| Consulta jurídica, revisão da LGPD e conversa com a instituição sobre titularidade e licença | As nove perguntas da seção 23; até as respostas, o plano segue o lado restritivo | Seções 21 e 23; decisões 21.16 e 23.1 |
| Uma pessoa do domínio por módulo para a revisão científica e um segundo mantenedor | Fechar fórmulas, constantes e citações; dar continuidade ao projeto | Seções 22 e 23; decisões 22.10 e 23.2 |
| Participantes das sessões de usabilidade e, se houver intenção de publicar os resultados, a consulta ao comitê de ética da instituição | A primeira rodada de testes do marco Q1 | Seções 19 e 22; decisões 19.10 e 22.7 |
| As decisões da seção 24, em bloco (“aceito os padrões”) ou linha a linha | O padrão recomendado só vale depois de confirmado, e cada confirmação vira ADR | Seção 24 |
