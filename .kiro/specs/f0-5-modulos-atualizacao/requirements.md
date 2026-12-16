# Requirements — Spike 5 (`F0-5`): Fluxo de módulos e atualização

## Objetivo
Validar, com um **repositório de teste descartável**, que o fluxo de **módulos** (`.plotfast-module`) e de **atualização do app** do plano funciona de ponta a ponta no núcleo **Rust** do aplicativo **Tauri 2** (Seções 4, 6 e 21):

1. **Baixar um módulo** a partir de um `registry.json` estático assinado e servido pelo GitHub Pages do repositório de teste.
2. **Conferir hash (SHA-256) e assinatura** do pacote `.plotfast-module` (ZIP com `manifest.json`) antes de ativá-lo; falha vai para **quarentena** com mensagem clara.
3. **Instalar** o módulo em etapas (pasta temporária → troca da versão ativa), com a versão anterior preservada para **reverter**.
4. **Atualizar o app** pelo atualizador do Tauri lendo um `latest.json` hospedado no Pages, com **assinatura obrigatória** conferida antes de instalar.

Este spike mede o **caminho de distribuição e confiança**; não implementa a UI final do Gerenciador de módulos, o SDK completo, a assinatura de código do sistema (Authenticode/Developer ID) nem o pipeline de release de produção. Chaves de assinatura de teste são **geradas no próprio spike** e **nunca** são as chaves de produção (AGENTS.md §5).

## Fonte autoritativa
Hierarquia (AGENTS.md §1; steering `workflow-agents.md` §1): `docs/adr/` (decisões fechadas) > `Plano (parte 3) — seção 26.md` (não toca em distribuição) > `PlotFast Desktop — plano de criação.md` **Seção 4** (tabela de Spikes, linha 5; "atualizador com assinatura obrigatória"; capacidades mínimas e nenhum conteúdo remoto) e **Seção 6** (anatomia do `.plotfast-module`, `manifest.json`, registro e distribuição, instalação em etapas, segurança e confiança) e **Seção 20** (passo 8 e passo 9 da implantação inicial; decisões 6 e 8; pendências "a conferir" do spike 5) > **Seção 21** da Parte 2 (o que se distribui; assinatura do atualizador; chaves e credenciais; rotação da chave; atualização do app; atualização dos módulos). Steering `rust-native.md`: núcleo Rust fino (registro de módulos, chaveiro, atualizador) atrás da ponte `PlotFastHost`; nenhuma crate nova sem `cargo deny check` + registro em `THIRD_PARTY.md`.

Enunciado do gate (Seção 4, tabela de Spikes, linha 5): *"O fluxo de módulo e atualização funciona com um repositório de teste? — Baixar módulo, conferir hash e assinatura, instalar e atualizar o app por latest.json."*

Enunciado complementar (Seção 20, passo 8 da implantação inicial): o spike 5 roda **no repositório descartável** e **vira ADR**; valida, entre outros, release-please com tag por módulo, release em rascunho, imutabilidade e lockfile de workflows (decisão 6, confirmada em F0-5; decisão 8, Zenodo depois do spike 5).

## Invariantes do produto aplicáveis
- **Assinatura obrigatória, nunca desligável.** O atualizador do Tauri não permite desligar a verificação de assinatura (Seção 4, "atualizador com assinatura obrigatória"; Seção 21, "essa conferência não se desliga"). O spike nunca introduz um caminho que instale sem conferir.
- **Nenhum conteúdo remoto não assinado no webview.** O webview só carrega código do próprio app ou de **módulo assinado** (Seção 4, "capacidades mínimas e nenhum conteúdo remoto"). O cliente evita a API do GitHub e usa **apenas JSON estático e URLs de asset** (Seção 6, item 4 do registro).
- **Confiança vem da assinatura.** Na fase inicial só há módulos oficiais assinados por nós; a confiança vem da chave, não de sandbox (Seção 6, "Segurança e confiança"). Módulos de terceiros/iframe isolado ficam fora deste spike.
- **Duas assinaturas independentes.** A **chave do atualizador** (`.sig` sobre o pacote de atualização) e a **chave de módulos** (assina cada `.plotfast-module` e o `registry.json`) são chaves distintas; o vazamento de uma não entrega a outra (Seção 21, "Assinatura de código"). O spike as mantém separadas.
- **Chaves privadas fora do repositório.** A chave privada de assinatura fica fora do repositório (Seção 6, "Chaves"). No spike, as chaves de teste são geradas localmente, a pública entra no app de teste e a privada **nunca** é versionada nem aparece em conversa/documento (AGENTS.md §5; Seção 21, "Segredo não circula").
- **Reversibilidade.** Cada módulo mantém a versão anterior no disco para voltar com um clique (Seção 6, "Reverter"; AGENTS.md §3). Instalar/atualizar um módulo tem o inverso "Voltar à versão anterior" sem baixar nada.
- **Filtro de compatibilidade não age sozinho destrutivamente.** O app só **oferece** versões cujo `engines.plotfast` cobre a versão instalada; se não cobre, **sugere** atualizar o app primeiro (Seção 6; Seção 21, "Atualização dos módulos"). Filtros apenas avisam/orientam (AGENTS.md §3).
- **Atualização por escolha, não sozinha.** Nada se instala (app ou módulo) sem o aceite do usuário (Seção 21, "Atualização do app"/"Atualização dos módulos"). O spike confere que existe um ponto de confirmação explícito.
- **Comparador não rebaixa.** O atualizador só aceita versão **maior** que a instalada (`update.version > current`); um `latest.json` antigo reposto por engano não rebaixa o app (Seção 21, "Rotação e perda da chave do atualizador").
- **Dados do usuário intactos.** A atualização do app não altera projetos, resultados nem preferências; módulos vão para a pasta de dados do usuário e são **somente leitura** depois de instalados (Seção 6; Seção 21).
- **Privacidade.** O módulo de teste e o `latest.json`/`registry.json` de teste não contêm dado bruto de fabricante, planilha privada, nome pessoal nem segredo (AGENTS.md §3). O repositório de teste é **descartável** (Seção 20, passo 3).
- **Licenças.** Nenhuma crate nova (cliente HTTP, verificação de assinatura, ZIP) sem `cargo deny check` e registro em `THIRD_PARTY.md` (steering `rust-native.md`).

## Critérios de Aceite (Gate do Spike 5)

1. **Repositório de teste descartável com índices estáticos no Pages:**
   - Existe (ou é simulado localmente de forma fiel) um repositório de teste que publica, via **GitHub Pages ou servidor estático equivalente**, um `registry.json` assinado e um `latest.json` por canal/idioma, mais os assets (`.plotfast-module` e os instaladores/binários de atualização do app de teste).
   - O cliente consome **apenas JSON estático e URLs de asset** (sem API do GitHub), usa **ETag** para o índice e **valida a assinatura do `registry.json`** antes de listar (Seção 6, item 4). O que o `.gitignore` versiona ou não (assets grandes, chaves) está documentado.

2. **Download e verificação de integridade do módulo:**
   - O app de teste baixa um `.plotfast-module` (ZIP com `manifest.json`, código ESM/CSS de exemplo e, opcionalmente, um binário por plataforma declarado em `bin`), **confere o SHA-256** contra o valor do `registry.json` e **confere a assinatura do conjunto** com a **chave pública de módulos** embutida no app de teste.
   - **Caminho de falha obrigatório:** hash divergente **ou** assinatura inválida → o pacote vai para **quarentena** e o usuário recebe uma **mensagem clara**; o módulo **não** é ativado. O teste exercita os dois tipos de falha (hash adulterado; assinatura inválida) e um caso bom.

3. **Validação do `manifest.json` e do contrato:**
   - O `manifest.json` do módulo de teste tem os campos mínimos da Seção 6 (`id`, `name`, `version` em SemVer; `engines.plotfast`; `api`; `files`, `sha256`, `signature`) e a versão do manifesto é **igual à da tag** da release do módulo (regra do Obsidian, Seção 6 item 2).
   - O app confere `engines.plotfast` contra a versão do app de teste (**filtro de compatibilidade**): versão incompatível **não é oferecida** e o app **sugere atualizar o app primeiro**; nada é instalado nesse caso.

4. **Instalação em etapas e reversão:**
   - A instalação baixa → confere SHA-256 + assinatura → desempacota numa **pasta temporária** → **só então** troca a versão ativa; se qualquer etapa falhar, a versão anterior **continua valendo** (Seção 21, "Instalação em etapas").
   - Módulos vão para a **pasta de dados do usuário**, ficam **somente leitura** após instalados e **não exigem administrador**.
   - **Reverter:** após uma atualização do módulo (v1 → v2), "Voltar à versão anterior" reativa a v1 guardada no disco **sem baixar nada**. O teste cobre instalar v1, atualizar para v2 e reverter para v1.

5. **Atualização do app por `latest.json` (atualizador do Tauri):**
   - O app de teste consulta a lista de `endpoints` (dois endereços: domínio e Pages, o segundo só tentado após resposta fora de 2XX), lê um `latest.json` com `version` e, por plataforma (`<sistema>-<arquitetura>`), `url` e `signature`.
   - O app **valida o arquivo inteiro antes de comparar versões** (uma plataforma incompleta invalida o arquivo para todas), **confere a assinatura** com a chave pública do atualizador antes de instalar e **só instala com o aceite** do usuário.
   - O **comparador não rebaixa**: um `latest.json` com versão **menor ou igual** à instalada não oferece atualização. O teste cobre: versão maior (oferece), versão igual/menor (não oferece), assinatura inválida (recusa com aviso e aponta a página de download).

6. **Geração dos índices sem segredos e a `uploadUpdaterJson: false`:**
   - O `latest.json` é gerado por uma ferramenta de teste (`tools/make-latest-json` equivalente) que **lê os assets já publicados** (URLs e arquivos `.sig`), confere que cada plataforma tem `url` e `signature`, e grava um arquivo por canal/idioma **sem acessar segredos** (Seção 21, "Atualização do app"). O `tauri-action` roda com `uploadUpdaterJson: false` (o `latest.json` mora no Pages, não na release).

7. **Resolver as pendências "a conferir" do spike 5 (Seção 20):**
   - **release-please:** confirmar se cria a release como **rascunho** e com **tag por pacote/módulo** (`<id>-vX.Y.Z` para módulo; `app-vX.Y.Z` para o app); se os caminhos de `extra-files` são relativos ao pacote; como o `Cargo.lock` acompanha a versão; qual é o **token mais restrito** que funciona. Registrar o que foi medido vs. o que ficou "a conferir" (decisão 6).
   - **Releases imutáveis / atestados:** quais planos/visibilidades aceitam o recurso e como convive com o rascunho do release-please (registrar como "a conferir" se não for exercitável no repositório de teste gratuito).
   - **Assinatura do atualizador (Seção 21, passo 4 da "Ordem das assinaturas"):** confirmar que o `.sig` vale para **o arquivo que o usuário realmente baixa** (gerado após todas as assinaturas anteriores).
   - **Rotação da chave do atualizador (Seção 21):** ensaiar o desenho de **duas chaves públicas** (ativa + reserva) no app: assinar a versão seguinte com a reserva e confirmar que o app que falha a conferência com a ativa tenta a reserva (`updater_builder().pubkey(...)`). Registrar o ponto exato em que a conferência falha e o que a API devolve.

8. **Sem reiniciar (Seção 6, "validar no spike 5"):**
   - Confirmar que o núcleo serve os arquivos do módulo por um **protocolo próprio** e carrega o código **sob demanda**, de modo que instalar/ativar um módulo **não exige reiniciar o app**. Se não for alcançável no spike, registrar o motivo e a decisão.

9. **Relatório final e ADR:**
   - Registrar medições e resultados reais (índices servidos e assinados; download + verificação de hash/assinatura com um caso bom e dois de falha; instalação em etapas + reversão; atualização do app por `latest.json` com os três casos de versão/assinatura; rotação de chave ensaiada; pendências resolvidas vs. "a conferir"; plataformas cobertas; horas gastas) em `docs/spikes/F0-5-modulos-atualizacao.md` e **confirmar ou reprovar** o fluxo de módulos/atualização, alimentando o **ADR do spike 5** (Seção 20, passo 8) e a decisão 6 (release-please).

## Fora de escopo (reservado para fases posteriores)
- **Gerenciador de módulos** final (UI), assistente do primeiro uso, cartões de módulo, pacotes ("Química inorgânica", "RMN", "Só gráficos") e página "Baixar" com caixas de seleção (Seções 6 e 21; Fase 1+).
- **SDK completo** (`@plotfast/sdk`, CLI `plotfast-module init/dev/test/pack/sign`, módulo-modelo, ambiente de teste de perfis) — o spike usa um pacote de exemplo mínimo, não o SDK de produção (Seção 6, "SDK para criar módulos").
- **Assinatura de código do sistema**: Authenticode/SignPath/OV no Windows e Developer ID + notarização no macOS (Seção 21, "Assinatura de código"); são a **terceira** assinatura e dependem de contas/prazos do usuário.
- **Instaladores nativos de produção** (NSIS, MSI/WiX, DMG, AppImage, `.deb`, `.rpm`), WebView2 install modes, pacote offline do laboratório e versão portátil (Seção 21) — o spike usa artefatos de atualização mínimos só para exercitar o atualizador.
- **Módulos de terceiros**, iframe isolado, permissões declaradas com consentimento, leitores em WebAssembly e revisão automática do registro (Seção 6, "Fase posterior").
- **Deep link `plotfast://`**, `single-instance` e o fluxo "Instalar os módulos escolhidos" a partir do site (Seção 21).
- **Zenodo/JOSS, Dependabot, Projects/Discussions** e as demais pendências de GitHub da Seção 20 não ligadas diretamente a módulo/atualização (só se tocam o gate; o resto fica "a conferir").
- **Gerenciadores de pacotes** (winget, Homebrew, Flathub) e política de TI (`policy.json`), SBOM, proxy/firewall (Seção 21) — exceto o que o gate exigir medir.
- **Lista de revogação** de chaves de módulos em produção (Seção 6/21) — o spike pode simular uma versão/chave revogada para exercitar o caminho de desativação, sem o processo de produção.
