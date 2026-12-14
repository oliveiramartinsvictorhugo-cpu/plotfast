# PlotFast Desktop — plano de criação

Oct 26, 2026 · @Víctor

## 1. Resumo executivo

**Recomendo construir o PlotFast Desktop como um aplicativo Tauri 2 com núcleo pequeno e módulos de técnica que o usuário instala dentro do próprio app, começando por seis testes de viabilidade (a Fase 0) e lançando a primeira versão pública com IV, TG-DTA e DRX, antes do Magnetismo, do RMN, do EPR e da Luminescência.** O `PlotFast.html` fica congelado como versão leve, e o desktop reaproveita dele os leitores, o motor de ajuste (Ceres e Eigen) e as baterias de teste. O que a auditoria científica de 08/10/2026 não certificou, como a suavização, a linha de base e a modificação visual de picos de IV e DRX, entra como protótipo a validar, e não como código a copiar (seção 12).

Este resumo traz só o que decide. Cada linha diz onde mora o detalhe, e, se um número daqui divergir da seção de origem, vale a seção. O plano tem 26 seções em três partes: as seções 1 a 20 estão nesta, as seções 21 a 25 (distribuição e atualização, roadmap, riscos, decisões do usuário e apêndices) estão na segunda, “Plano (parte 2) — seções 21 a 25”, e a seção 26 (motor gráfico, barra de ferramentas e quebra de eixo, acrescentada em 08/12/2026 a pedido do usuário) está na terceira, “Plano (parte 3) — seção 26”. A interface tem um mockup de telas estáticas: [abrir o mockup](https://claude.ai/artifact/8JvPoFJ2p5tQCvo8hRG91b) (versões exportadas locais em `planejamento/mockup_visual/`). Para navegação rápida pelos documentos e memória do projeto, consulte `docs/INDEX.md`.

### A ideia em dez linhas

1. **Um lugar só.** O pesquisador solta o arquivo cru do equipamento, processa, ajusta, compara e exporta a figura de artigo sem trocar de programa (seção 2).
2. **Para quem.** Alunos de IC e de mestrado, doutorandos e pós-docs, orientadores e operadores de equipamento: fácil para quem nunca viu o programa e rigoroso para quem vai pôr o número num artigo (seção 2).
3. **Núcleo pequeno, módulos sob demanda.** O instalador-base traz só o núcleo (importar texto, tabela, gráfico e exportação); cada técnica é um pacote assinado, escolhido no assistente do primeiro uso ou instalado depois pela página “Módulos” (seção 6).
4. **Um projeto, um arquivo.** O `.plotfast` é um banco SQLite com o dado cru imutável e guardado com hash, os passos reversíveis, os resultados e as figuras; cada número de um artigo leva de volta ao arquivo do instrumento (seção 5).
5. **Importação por equipamento.** O usuário solta o arquivo, confirma o equipamento e vê o gráfico; cada perfil de instrumento nasce de uma amostra real, e o leitor que ainda não tem amostra aparece como tal (seção 7 e apêndice A).
6. **Figura de artigo no fluxo normal.** Toda figura sai de uma especificação em JSON e é desenhada por um motor gráfico próprio, que gera a tela e o arquivo da mesma cena, com tamanhos de revista, fontes embutidas, zoom com inset, quebra de eixo, barra de ferramentas personalizável e paleta segura para daltônicos (seções 8, 10 e 26).
7. **Ciência verificável.** Todo resultado precisa de um oráculo (algo independente contra o qual ele é conferido), de uma tolerância escrita antes do teste e de um registro de quando foi verificado; o que não tem isso aparece no app como “não verificado” (seção 19).
8. **Local primeiro.** O aplicativo funciona offline e nada sai do computador sem uma ação do usuário; o Drive é uma ponte opcional, com o escopo `drive.file`, e a recomendação é nenhuma telemetria (seções 18 e 21; decisão 21.15).
9. **Registro aberto.** Código, versões e instaladores ficam no GitHub, numa organização com dois proprietários (decisão 20.1): Conventional Commits, SemVer por pacote, uma decisão por ADR e notas de versão por módulo (seção 20).
10. **Um módulo por vez.** O trabalho vai do risco para o valor: seis testes de viabilidade (spikes), núcleo e Plot genérico, IV, TG-DTA e DRX, e só então Magnetismo, RMN, EPR, Luminescência e extras; cada fase fecha quando os critérios do seu marco de qualidade passam (seções 19 e 22).

### Os pedidos do usuário e onde o plano os responde

- **O HTML parado, como versão leve.** Fica congelado no repositório `plotfast-html`, só com correções críticas; o desktop reaproveita leitores, motor de ajuste e testes e cita o commit de origem (seções 2, 4 e 20).
- **Interface fácil, como a do Plotares.** Uma só anatomia de janela em todos os módulos, metas de usabilidade com o jeito de medir cada uma (primeiro gráfico em menos de 10 s; figura aceitável de um novato em menos de 5 min) e um mockup (seções 2, 3, 10 e 11).
- **Módulos escolhidos no download e baixados depois.** Assistente do primeiro uso com cartões de módulos, página “Módulos” no app, pacotes como “RMN” e “Só gráficos” e instalação offline (seções 6 e 21; decisão 24.10).
- **IV, TG-DTA e DRX, a partir do HTML.** Os três juntos, na Fase 2, sobre a mesma espinha de trabalho; o HTML é protótipo, e cada resultado ganha um oráculo independente (seção 12).
- **Magnetismo DC e AC, com o ajuste de Kahn.** Migração do que o HTML já faz; depois o ajuste do DC por Hamiltoniano de spin, no espírito do Kahn, com complexos, dímeros e trímeros (a decisão 13.1 trata de “metais como cobre e cobalto”) e um construtor de Hamiltonianos para χMT(T) e M(H), como o ccfit2 faz no AC; as equações do livro ficam a conferir com o exemplar (seção 13).
- **RMN, a partir do TopSpin e do MestReNova.** Trilha de oito etapas editáveis, cada uma gravada como passo reproduzível; as seis ideias chegam nos marcos 4.1 e 4.2, e a predição de deslocamentos, no 4.3 (seção 14).
- **EPR, Luminescência e emissão por temperatura.** O EPR em quatro marcos, do espectro com g e incerteza ao ajuste de S > 1/2 em várias bandas; a Luminescência em três, da emissão com cor CIE 1931 à termometria e aos níveis de Stark, com ponte para o Magnetismo (seções 15 e 16).
- **Plot genérico, como o Origin e o SciDAVis.** Planilha com colunas por fórmula, estatística, ajuste, gráficos avançados e lote; é também o campo de prova do aplicativo (seção 11).
- **Dados brutos por equipamento e amostras das empresas.** O usuário solta o arquivo e confirma o equipamento; os modelos de pedido ficam prontos, e quem os envia é o usuário ou quem ele indicar, porque eu não contato ninguém (seção 7; apêndice A; decisão 22.6).
- **Google Drive.** Ponte opcional e explícita, com o escopo `drive.file`; o projeto continua sendo um arquivo local; a pasta sincronizada com segurança (D0) entra na Fase 1, e o módulo e o projeto na nuvem (D1 e D2), na Fase 3, a confirmar (seção 18).
- **Etapas, atualizações e commits no GitHub.** Oito fases com marcos de qualidade; organização no GitHub, Conventional Commits, SemVer, ADRs, diário de desenvolvimento e atualização por `latest.json` e `registry.json` (seções 20 a 22).
- **Pesquisa, design e extras.** Referências e alternativas avaliadas, com o veredito de cada uma (seções 3, 4, 6 e 21); verde-azulado do HTML, paleta Okabe–Ito e temas claro e escuro (seção 10); recursos transversais e módulos opcionais (seção 17).
- **Motor gráfico à escolha e barra de ferramentas do gráfico.** O gráfico não precisa ser do Plotly.js: recomendo um motor próprio sobre o D3, a confirmar pelo spike 1; em volta do gráfico fica uma barra de ferramentas personalizável, com texto, formas, barras, setas e a quebra de eixo, essencial para picos altos de DRX (seção 26).
- **Escolhas do usuário.** 114 decisões, cada uma com um padrão recomendado e um prazo (seção 24; adiante), mais 7 sobre o motor gráfico (seção 26).

### A pilha recomendada

O Tauri reaproveita quase todo o HTML (TypeScript, workers e WebAssembly) e mantém o instalador-base pequeno; o Electron fica como plano B. O Tauri segue se os spikes 1 a 5 (experimentos curtos, cada um com um critério de resultado) passarem em Windows e macOS e o plano alternativo do Linux funcionar; se não, o Electron assume e só a ponte Host muda (seção 4). Qt, .NET com Avalonia e Flutter foram descartados, porque obrigariam a reescrever interface e gráficos.

- **Casca e núcleo.** Tauri 2, com núcleo fino em Rust (SQLite, cliente do registro de módulos, OAuth, chaveiro do sistema e atualizador); a interface fala com ele por uma ponte `PlotFastHost`, que também tem implementação para navegador e, se preciso, para Electron (seção 4).
- **Interface.** TypeScript, React e Vite; layout com dockview; planilha em canvas com Glide Data Grid (seções 4 e 10).
- **Cálculo.** Web Workers em TypeScript e WebAssembly para o que é leve (leitores portados do HTML, FFT, linha de base e ajustes leves) e um motor nativo em C++ (Ceres 2.1.0 e Eigen 3.4.0, as versões do HTML) como sidecar do Tauri para o que é pesado, com o mesmo código-fonte também compilado para WebAssembly (seções 4 e 9).
- **Projeto e módulos.** O projeto é um arquivo `.plotfast` (SQLite); cada módulo é um pacote `.plotfast-module` (ZIP com `manifest.json`), assinado e listado num `registry.json` publicado no GitHub Pages (seções 5 e 6).
- **Figuras.** Especificação declarativa em JSON; motor gráfico próprio (SVG e Canvas, sobre módulos pequenos do D3) na tela e na exportação, com barra de ferramentas e quebra de eixo; rasterizador nativo fixado (o resvg é o candidato) (seções 8 e 26).
- **Distribuição.** Instaladores nativos do Tauri (NSIS, DMG, AppImage e `.deb`) e atualizador com um `latest.json` por canal e por idioma (seção 21).
- **Código e versões.** GitHub, numa organização; monorepo `plotfast`; Conventional Commits; SemVer por pacote; ADRs em `docs/adr/` (seção 20).
- **Verificação.** Oráculo independente, tolerância escrita antes e registro por resultado; CI em Windows, macOS e Ubuntu 22.04 (seção 19).

### Os módulos e a ordem de construção

A ordem é a da seção 22. O risco vem primeiro (a Fase 0 gasta de 7 a 11 semanas para descobrir cedo o que pode não funcionar); o que todos usam vem antes de qualquer técnica (nenhum módulo começa antes de o marco Q1 passar); o que o HTML já faz vem antes do que parte do zero; e um módulo de cada vez, porque uma pessoa só em dois módulos divide a atenção (dedução minha). Parar depois de qualquer fase deixa um produto utilizável, e os módulos das Fases 3 a 7 entram pelo registro, sem novo instalador.

- **F0, base mínima (marco Q0; 7 a 11 semanas focadas).** Repositório, integração contínua nos três sistemas e os seis spikes de viabilidade, o primeiro deles com o protótipo do motor gráfico (seção 26).
- **F1, núcleo e Plot genérico (Q1; 23 a 40 semanas).** Projeto `.plotfast`, importação, tabela, motor gráfico e ferramentas do gráfico, exportação, ajuste e gerenciador de módulos, com o módulo `plotfast.plot`; primeira versão para testadores, sem assinatura.
- **F2, IV, TG-DTA e DRX (Q2; 17 a 28 semanas).** Leitores de fabricante, os três módulos (`plotfast.ir`, `plotfast.tga` e `plotfast.xrd`), instaladores assinados, atualizador e site; primeira versão pública.
- **F3, Magnetismo e nuvem (Q3; 17 a 28 semanas, mais 5 a 7 com o Drive).** Marcos 3.1 a 3.3 de `plotfast.magnetism` e tabela de resultados com Métodos; o Drive (`plotfast.drive`, D1 e D2), a confirmar, fica fora da soma.
- **F4, RMN (Q4; 18 a 30 semanas).** `plotfast.nmr`, marcos 4.1 a 4.3.
- **F5, EPR (Q4; 10 a 17 semanas).** `plotfast.epr`, marcos 5.1 a 5.4 e o ajuste simultâneo com o Magnetismo.
- **F6, Luminescência (Q4; 8 a 13 semanas).** `plotfast.lum`, marcos 6.1 a 6.3.
- **F7, extras (Q4; 16 a 29 semanas).** Pacote FAIR e Python opcional; UV-Vis, eletroquímica, sorção de gases, calor específico, Raman e TG-DTA ampliado, na ordem da demanda (marcos 7.1 a 7.5).

### Quanto tempo leva

As estimativas são minhas, sem medição, em semanas de trabalho focado: 40 horas de uma pessoa, com o Claude Code escrevendo parte do código e dos testes; essa ajuda já está dentro das faixas (dedução minha) e é o que a Fase 1 vai medir. A tabela converte as semanas em meses de calendário. Calculei cada valor como semanas focadas × 40 ÷ horas por semana ÷ 4,33 e arredondei ao mês inteiro mais próximo.

| Horas por semana | Primeira versão pública (F0 a F2, 47 a 79 semanas) | Até o Magnetismo (F0 a F3, 64 a 107 semanas) | Todas as fases (F0 a F7, 116 a 196 semanas) |
| --- | --- | --- | --- |
| 40 | 11 a 18 meses | 15 a 25 meses | 27 a 45 meses |
| 30 | 14 a 24 meses | 20 a 33 meses | 36 a 60 meses |
| 20 | 22 a 36 meses | 30 a 49 meses | 54 a 91 meses |
| 10 | 43 a 73 meses | 59 a 99 meses | 107 a 181 meses |

No ritmo de referência de 20 horas por semana (decisão 22.1), a primeira versão pública fica entre quase dois anos e três anos de distância. Três pontos pedem atenção:

- **O que fica fora das somas.** O Marco 2.3 (5 a 9 semanas), o Drive (D1 e D2, 5 a 7 semanas), o Marco 7.6 (só por demanda), a tradução para inglês e espanhol e as esperas de terceiros, como assinatura, amostras e revisão.
- **A incerteza.** Antes da Fase 1 considero a incerteza de pelo menos 50 % para cima (dedução minha). No fim de cada fase comparo o tempo real com a faixa, ajusto as fases seguintes e registro o resultado no diário.
- **Como encurtar.** Da alavanca que menos tira do produto para a que mais tira: uma segunda pessoa para revisão e testes; lançar o IV antes e entregar TG-DTA e DRX por atualização do registro, o que corta 5 a 9 semanas (decisão 22.2); e adiar o que está fora dos critérios de aceite, como as calculadoras e a ficha de caracterização, e, no motor gráfico, a personalização da barra e as famílias de gráfico menos usadas (seção 26). Afrouxar os marcos de qualidade não é uma alavanca do plano.

### As decisões que vencem primeiro

O plano reúne 114 decisões na seção 24, cada uma com um padrão recomendado e um prazo. Em 08/12/2026 o usuário aceitou os padrões de todas (o registro está na seção 24), e cada uma vira um ADR no repositório (seção 20). As 12 abaixo, o bloco “Para começar (dias 1 a 7)” da seção 24, vencem primeiro (as de titularidade, modelo, nome e organização precedem a criação da organização e dos repositórios), junto com as cinco do escopo, que a aprovação do plano fecha: o que fica fora do plano (decisões 15.8, 16.8 e 17.8), a ordem dos recursos transversais (17.2) e quando o Drive entra (18.2). Mudanças entram por referência, como em “22.1: 10 horas por semana”, e qualquer decisão pode ser reaberta (seção 24). Aceitar o padrão de uma decisão que manda o usuário agir, como conversar com a instituição (24.1), não substitui a ação. A seção 26 traz sete decisões novas sobre o motor gráfico (26.1 a 26.7), cujos padrões recomendados foram aceitos pelo usuário em 14/12/2026 (registro na seção 24; 26.1 e 26.7 seguem condicionadas ao resultado do spike 1).

- **22.1, horas por semana que o usuário dedica ao PlotFast.** Recomendação: 20 horas, como ritmo de referência (a primeira versão pública fica entre 22 e 36 meses); alternativas: 10, 30 ou 40 horas.
- **22.2, primeira versão pública.** Recomendação: no fim da Fase 2, com IV, TG-DTA e DRX; o IV primeiro só se o calendário apertar, porque corta 5 a 9 semanas; alternativas: IV primeiro, com TG-DTA e DRX por atualização do registro; só depois da Fase 3, com o Magnetismo.
- **22.3, ordem dos módulos das Fases 3 a 7.** Recomendação: a do plano até a primeira versão pública e, depois dela, a demanda dos testadores; alternativas: só pela demanda dos usuários; outra ordem, escolhida pelo usuário.
- **22.4, Marco 2.3** (leitores restantes, calibração, cinética, séries in situ, referências do COD e biblioteca do usuário; 5 a 9 semanas). Recomendação: depois do lançamento, como atualização MINOR, sem bloquear; alternativas: bloquear o lançamento; deixar fora do plano, para entrar só por demanda.
- **24.1, titularidade do código e vínculo com a instituição.** Recomendação: conversar com a instituição antes de abrir o repositório, levando a pergunta 6 da seção 23, e só então decidir (nada aqui é parecer jurídico); alternativas: projeto pessoal; projeto da instituição; projeto conjunto, com acordo.
- **23.1, quem responde às nove perguntas da consulta jurídica.** Recomendação: a instituição, na mesma conversa; sem consulta, vale o lado restritivo (dedução minha); alternativas: advogado particular; nenhuma consulta.
- **24.2, modelo do PlotFast.** Recomendação: gratuito e aberto, sem versão comercial por ora (dedução minha); qualquer plano comercial volta aqui antes de mudar a licença; alternativas: aberto com módulos ou serviços pagos; comercial e fechado.
- **20.1, organização e proprietários.** Recomendação: organização nova, com dois proprietários, a menos que a instituição exija a dela; alternativas: organização da instituição; conta pessoal.
- **24.3, nome PlotFast e nomes de fabricantes nos rótulos dos leitores.** Recomendação: manter PlotFast se a consulta (pergunta 8 da seção 23) não achar impedimento, e usar nomes de fabricantes só para dizer qual formato o leitor lê, sem logotipos e sem sugerir apoio; alternativa: trocar o nome antes de criar a organização.
- **21.11, nome definitivo da organização, do repositório e do domínio.** Recomendação: congelar antes da primeira versão pública, porque os apps instalados guardam os endereços de atualização; alternativa: poder mudar depois.
- **24.4, orçamento recorrente do projeto e quem paga.** Recomendação: o usuário define o teto, e o plano assume só a inscrição na Apple (US$ 99 por ano, a conferir no pedido) e, se quiser, um domínio; alternativa: outro teto, definido pelo usuário.
- **24.5, sistemas suportados e testados na CI.** Recomendação: começar pela hipótese da seção 19 (Windows 11, macOS em Apple Silicon e Ubuntu 22.04 mais uma distribuição mais nova), ajustada ao que o laboratório e os colaboradores usam, com MSI, `.rpm` e macOS Intel em melhor esforço; alternativa: outra lista de sistemas, informada pelo usuário.

Outras cinco decisões mudam o produto e vencem na Fase 0, quando os relatórios dos spikes chegam:

- **24.6, pilha do aplicativo.** Recomendação: Tauri 2 como ponto de partida, com a decisão final no fim da Fase 0, pelos relatórios dos spikes; alternativa: Electron, o plano B.
- **20.2, visibilidade e licença.** Recomendação: público com Apache-2.0, depois da conversa com a instituição, se houver vínculo; alternativas: MIT ou GPL-3.0; código fechado.
- **21.1, assinatura no Windows.** Recomendação: SignPath Foundation, se a licença for aberta e sem dupla licença comercial, e certificado OV como segunda opção; alternativas: certificado OV com assinatura na nuvem; sem assinatura.
- **24.8, idiomas da interface, da ajuda e das notas de versão.** Recomendação: português, inglês e espanhol na interface e nas notas, e, no site e na ajuda, o português como padrão, com as outras línguas por tradução gradual; alternativas: português e inglês; só português, com os catálogos prontos para traduzir.
- **24.10, como o usuário escolhe os módulos ao baixar.** Recomendação: o assistente do primeiro uso mais uma página “Baixar” com caixas de seleção; alternativas: só o assistente; instalador do Windows com página de componentes.

As nove perguntas da seção 23 (licenças dos oráculos, formatos de fabricantes, titularidade, LGPD, nome e bibliotecas do sistema) esperam por quem conheça a lei; nada neste plano é parecer jurídico, e, até as respostas chegarem, o plano segue o lado mais restritivo. O que só o usuário pode fornecer ou iniciar (pedidos de amostra, arquivos de teste, inscrição na Apple, máquinas, consulta jurídica, revisores e participantes dos testes) está reunido no apêndice K.5.

### O que pode dar errado

A seção 23 traz os oito riscos que mais pesam, com chance e impacto (avaliação minha, sem medição), um sinal de alerta e a primeira resposta a cada um. Quatro ameaçam o calendário, e quatro, a confiança no programa:

- **Calendário.** Uma só pessoa à frente do projeto (chance alta, impacto alto); a estimativa que estoura e o escopo que cresce (alta, alto), que o motor gráfico próprio agrava (seção 26); a assinatura de código atrasada (média, alto); e a pilha que falha em um sistema (média, alto).
- **Confiança.** As licenças dos oráculos e dos formatos (média, alto); o resultado errado que passa nos testes (média, alto); os dados de terceiros ou de pesquisa que vazam (média, alto); e a perda da chave de atualização (baixa, alto).

Recomendo tratar na Fase 0 os que se resolvem cedo (pessoas, chaves, assinatura, pilha e consulta jurídica) e rever o registro no fechamento de cada fase, junto com a recalibração das estimativas.

### Como ler as marcas do plano

- **“Dedução minha” e “estimativa minha, sem medição”.** Conclusões e prazos que são propostas minhas, válidas até um teste ou uma fonte confirmarem (apêndice G.1).
- **“A conferir”, “não li” e “de memória”.** O que não verifiquei em fonte primária nem por teste; as pendências de cada seção e de cada apêndice estão reunidas no apêndice K.
- **“Calculei”, “simulei”, “medi” e “verifiquei”.** Só aparecem quando fiz a conta, a simulação, a medição ou a verificação, com o programa e a versão ditos junto quando importam (apêndice F).
- **Páginas lidas.** As páginas da web que li estão no apêndice I, com a data e a situação de cada uma (as seções 3 a 17 não trazem a data de leitura). Toda leitura passou por uma ferramenta que devolve um resumo, e não o texto integral, e por isso vale como indício até a conferência na própria página (apêndice K.4).
- **Ainda não há código do desktop.** O que existe é o `PlotFast.html` (`plotfast-html/PlotFast.html`), este plano, o mockup (`planejamento/mockup_visual/`) e um protótipo descartável da quebra de eixo (seção 26); os arquivos e os fluxos do repositório foram escritos a partir da documentação, e nenhum arquivo foi aceito por um repositório real (apêndice K.4).

## 2. Visão, público e princípios

**O PlotFast Desktop será o lugar único onde o pesquisador solta o arquivo cru do equipamento, processa, ajusta, compara e exporta a figura pronta para o artigo, sem trocar de programa.** O PlotFast.html fica congelado como versão leve e rápida de usar; o desktop é o produto completo e modular.

### Para quem

| Persona | Contexto | O que precisa |
| --- | --- | --- |
| Aluno de IC ou mestrado | Primeira análise, pouco tempo, sem manual | Caminho guiado, resultado correto sem configurar, erro explicado em linguagem de bancada |
| Doutorando e pós-doc | Dezenas de amostras, várias técnicas, artigo em andamento | Lote, ajuste com incerteza, figura no tamanho da revista, informação suplementar pronta |
| Orientador | Revisar e reproduzir o que o aluno fez | Uma tela por amostra com dados, método, parâmetros e gráficos; histórico do que foi alterado |
| Operador do equipamento | Computador do instrumento, às vezes sem internet | Instalador offline, abrir o arquivo e ver, pasta monitorada |

### Princípios do produto

1. **Arrastar e ver.** Soltar um arquivo reconhecido produz o gráfico sem nenhuma configuração obrigatória.
2. **O dado bruto é intocável.** O arquivo importado fica guardado com hash; tudo o que acontece depois é uma etapa registrada e reversível.
3. **Todo número tem origem.** Figura e tabela sabem de qual arquivo vieram, qual versão do algoritmo e quais parâmetros foram usados. O aplicativo escreve o parágrafo de métodos.
4. **Ciência verificável.** Cada algoritmo cita sua equação e é validado contra um programa de referência (nmrglue/TopSpin, EasySpin, PHI, ccfit2, GSAS-II).
5. **Local primeiro.** Funciona offline e nada sai do computador sem uma ação do usuário.
6. **Módulos sob demanda.** O núcleo é pequeno; cada técnica é um pacote que se instala quando necessário.
7. **Uma interface, vários módulos.** Mesma anatomia de janela, mesmos atalhos e mesmo vocabulário em todas as técnicas.
8. **A figura de artigo é prioridade.** Tamanhos de revista, fontes embutidas, exportação vetorial e zoom com inset fazem parte do fluxo normal, não de um passo extra.
9. **Três idiomas desde o início.** Português, inglês e espanhol, com unidades e separador decimal seguindo a escolha do usuário.

### Como saberemos que a interface é fácil

| Meta | Como medir |
| --- | --- |
| Do arquivo cru ao primeiro gráfico em menos de 10 s | Cronometrar com arquivos reais de cada instrumento |
| Novato exporta uma figura aceitável em menos de 5 min | Teste com 5 alunos que nunca viram o programa |
| Toda ação é desfazível | Desfazer e refazer cobrem 100% das operações que alteram dados ou figura |
| Mensagens de erro dizem o que fazer | Revisão de todas as mensagens por alguém de fora do desenvolvimento |
| Nenhuma tela exige ler documentação para a tarefa principal | Lista de verificação por módulo antes de cada versão |

### Fora do escopo por enquanto

- Aquisição de dados no instrumento, LIMS ou caderno de laboratório eletrônico completo.
- Refinamento Rietveld completo (GSAS-II, TOPAS e FullProf continuam sendo as ferramentas; o PlotFast se integra a elas).
- Edição de estruturas químicas e colaboração em tempo real.
- Versão para celular.

## 3. Referências estudadas

Entre as referências estudadas, nenhuma reúne interface simples, leitura direta de arquivos de instrumento e análise específica por técnica; o PlotFast Desktop propõe unir as três. Cada tabela traz o que a fonte consultada afirma e a lição para o projeto.

### Plotagem e usabilidade

| Referência | O que a fonte afirma | Lição para o PlotFast |
| --- | --- | --- |
| [Plotares](https://plotares.com) | App para Windows 10/11 (64 bits) com importação inteligente (CSV, Excel, TXT, DAT, DPT), 25 paletas, 20 tipos de gráfico, ajuste com 9 famílias, detecção de picos, insets de zoom e exportação até 1200 DPI. Quatro idiomas, trocáveis sem reinstalar. | Copiar: vídeo curto por função, pré-visualização antes de aplicar, resultados prontos para copiar e um “Hub” para tarefas repetitivas do laboratório. A página mostra só Windows e não cita formatos de instrumento. |
| [Origin / OriginPro](https://www.originlab.com/index.aspx?lm=109) | Programável por LabTalk, Origin C e Python (pacote originpro), com integração a R, MATLAB, Mathematica e LabVIEW. “Apps” como Peak Deconvolution e Global Peak Fit chegam pelo File Exchange e se instalam arrastando e soltando ([programação](https://cloud.originlab.com/doc/Tutorials/Programming)). Licenças acadêmica, comercial, governo e outras. | Copiar: extensões como unidades instaláveis, com galeria própria, e análises reutilizáveis (as X-Functions do Origin). No PlotFast, tarefas comuns não exigem script. |
| [LabPlot](https://apps.kde.org/labplot2/) | Aplicativo livre da KDE com planilha, gráficos, ajuste com modelos prontos ou próprios, suavização e notebooks (Maxima, Octave, R, Sage, Scilab, Python, Julia). Exporta imagens e vetores. | Planilha e folha de gráficos como duas áreas ligadas; script e notebook como recurso opcional. |
| [Veusz](https://pypi.org/project/veusz/2.2.1) | Pacote GPL em Python com interface gráfica, linha de comando e scripts. Monta o gráfico com widgets e exporta PDF e SVG; a página cita a versão 4.2.1 (4/4/2026) como a mais nova. | Figura como árvore de objetos (página, eixos, curvas, insets), editável e reproduzível por script. |
| [SciDAVis](https://flathub.org/apps/net.sourceforge.scidavis) | Aplicativo gratuito para análise e gráficos de publicação, com scripts. A listagem comunitária da Flathub mostra a 2.9.2 como a mais recente, publicada “há mais de 4 anos”. | Manutenção contínua é parte do produto: o plano inclui cadência de versões, testes automáticos e arquivos de dados abertos. |
| [Spectragryph](https://effemm2.de/spectragryph/about_help_manual_file.html) | Reconhece 89 formatos de importação, aceita colar da área de transferência e exporta SGD, SPV, SPC, JCAMP-DX, DAT, CSV e NIR; figuras em PNG, SVG, PDF, EPS, EMF/WMF e BMP. | Reconhecer muitos formatos de instrumento e aceitar colagem direta; os eixos seguem o último arquivo aberto. |

### RMN

| Referência | O que a fonte afirma | Lição para o PlotFast |
| --- | --- | --- |
| [TopSpin](https://nmr.ch.cam.ac.uk/files/topspin-processing-2016-10-31-handouta.pdf) | Roteiro 1D de um guia de 2016 da Universidade de Cambridge: janela (lb, gb), efp (multiplicação exponencial, FT e fase padrão), fase automática (apk) ou manual (ph0 e ph1), calibração (.cal), linha de base (abs, basl), picos (ppf, pps), integrais (.int), multipletos (mana) e plot com layouts salvos. | Cada passo tem parâmetros explícitos e reproduzíveis; o vocabulário de comandos nomeia os passos, e a interface os expõe como botões e painéis. |
| [Mnova](https://www2.chem.wisc.edu/~cic/nmr/Guides/Other/Mnova_NMR_Training_for_chemists_on_1D_and_2D_NMR-Version_8.0.pdf) | Guia da versão 8.0: processamento automático ao abrir o fid; ferramentas de fase, linha de base e calibração; picos por GSD; análise automática de multipletos em um clique (picos, agrupamento, ajuste de J, integração); gerenciadores de multipleto e de integral; relatório no formato de periódico; tabelas de atribuição; modelos de layout; scripts. A predição exige licença separada. | Copiar: um clique para multipletos e relatório, layout em modelo, tabela de atribuição. Evitar: depender de módulo pago para a predição. |
| [Formatos do Mnova](https://support.mestrelab.com/kb/article/419-nmr-supported-file-formats%E2%80%8B/) | Bruker (TopSpin, XWIN-NMR/UXNMR, WinNMR, Aspect), JEOL (Delta, Alice, EX/GX, Lambda), Varian (VNMR, Spinsight), Magritek Prospa, Nanalysis, Oxford RINMR, NMRPipe, Tecmag, JCAMP-DX e CSV, entre outros. | Mapa dos formatos de RMN a priorizar (seção 7). |
| [NMRium](https://cdn.jsdelivr.net/npm/nmrium@2.0.0/README.md) e [nmr-processing](https://npmjs.com/package/nmr-processing) | Componente React sob licença MIT, mantido pela Zakodium, e biblioteca MIT (13.0.2) de funções puras agrupadas em xy, xyz, peaks, signals, ranges, prediction e assignment. | Estudar os algoritmos e o modelo de estado; avaliar, em um spike, embutir o NMRium como motor do módulo. |
| [nmrglue](https://pypi.org/project/nmrglue) | Biblioteca Python BSD (0.12, de 16/8/2026) que lê Varian, Bruker, NMRPipe e Sparky; a função [rm\_dig\_filter](https://nmrglue.readthedocs.io/en/latest/reference/generated/nmrglue.fileio.bruker.rm_dig_filter.html) remove o filtro digital Bruker a partir de DECIM, DSPFVS e GRPDLY. | Referência para validar o nosso leitor Bruker e a remoção do filtro digital. |

### EPR e magnetismo

| Referência | O que a fonte afirma | Lição para o PlotFast |
| --- | --- | --- |
| [EasySpin](https://easyspin.org) | Toolbox MATLAB de código aberto, gratuito, versão 6.0.6, para Windows, Linux e macOS. A função [eprload](https://easyspin.org/documentation/eprload.html) lê Bruker BES3T (DTA/DSC) e ESP (spc/par), SpecMan, Magnettech, Active Spectrum, Adani, JEOL, Varian e outros. | Referência para validar simulações de EPR e fonte da lista de formatos. A página do projeto no GitHub indica licença MIT (conferida em 04/11/2026, seção 15); mesmo assim, nenhum código é copiado. |
| [EPyR Tools](https://epyrtools.readthedocs.io/en/latest/api/epyr.eprload.html) | Pacote Python v0.4.0 cujo eprload lê Bruker BES3T e ESP/WinEPR. | Versão 0.x: usar só como comparação de leitura. |
| [PHI](https://researchportalplus.anu.edu.au/en/publications/phi-a-powerful-new-program-for-the-analysis-of-anisotropic-monome/) | Programa de Chilton e colaboradores (J. Comput. Chem. 34, 1164, 2013) para sistemas de spin grandes e com degenerescência orbital; ajusta dados magnéticos e espectroscópicos ao mesmo tempo. Os autores relatam velocidade cerca de 12 vezes maior que a do MAGPACK. | Meta funcional do módulo de Magnetismo DC: ajuste simultâneo de χT(T), M(H) e EPR. |

### DRX e dados cristalográficos

| Referência | O que a fonte afirma | Lição para o PlotFast |
| --- | --- | --- |
| [GSAS-II](https://github.com/Kvieta1990/GSAS-II) | Projeto Python livre, com interface gráfica e API de scripts: Rietveld, integração de imagens 2D, função de distribuição de pares (PDF), espalhamento de baixo ângulo e refletometria; Windows, macOS e Linux. | Rietveld completo fica fora do escopo; o PlotFast exporta para GSAS-II e Profex. |
| [Profex](https://journals.iucr.org/j/issues/2015/05/00/kc5013/) | Interface para o refinamento BGMN (Doebelin e Kleeberg, J. Appl. Cryst. 2015), sob GPL v2 ou posterior. Importa Bruker RAW e BRML, PANalytical XRDML, Philips RD e UDF, Seifert VAL, Rigaku BIN/DAT/RIG/DIF/RAW, MDI Jade XML/DIF, Stoe PRO/RAW e XY em ASCII. | Lista de formatos de DRX a priorizar. |
| [xylib](https://github.com/wojdyr/xylib) | Biblioteca C++ LGPL com leitores de dezenas de formatos de difração e espectroscopia; a última versão listada é a 1.6, de 8/9/2020. | Usar como mapa de formatos, sem depender dela. |
| [COD](https://www.crystallography.net/cod) | Banco aberto com 512.960 entradas, “colocadas em domínio público pelos contribuintes”. | Fonte de CIFs para gerar padrões de referência no DRX. |

### Modelos de extensão e distribuição de módulos

| Referência | O que a fonte afirma | Lição para o PlotFast |
| --- | --- | --- |
| [Obsidian](https://docs.obsidian.md/plugins/releasing/submit-plugin) | Cada plugin tem manifest.json com versão SemVer, uma release no GitHub com tag igual à versão e os arquivos main.js, manifest.json e styles.css anexados; um diretório faz a revisão automática. | Modelo do registro de módulos (seção 6). |
| [VS Code](https://code.visualstudio.com/api/references/extension-manifest) | Manifesto com name, version, publisher, engines.vscode (faixa de versões compatíveis), activationEvents, contributes, extensionDependencies e extensionPack. | Faixa de compatibilidade, ativação sob demanda, dependências e “pacotes” de módulos. |
| [Fiji / ImageJ](https://imagej.net/update-sites/setup) | “Update sites”: locais web com um índice (db.xml.gz) que o atualizador lê; cada usuário adiciona só os sites que quer. | Catálogo opcional por fonte; o usuário escolhe o que instalar. |

### O que evitar

- **Interface que exige aprender comandos antes de ver o gráfico.** Foi a queixa do usuário sobre os produtos do mercado; o plano a transforma em meta mensurável (seção 2).
- **Dependência de projetos parados ou de módulos pagos.** xylib não tem versão desde 2020, e a predição do Mnova é licenciada à parte.
- **Código GPL embutido sem decisão de licença.** Veusz e Profex são GPL, e o ccfit2 (referência do ajuste AC) é GPL-3.0; enquanto a licença do PlotFast não for definida (seção 24), essas ferramentas servem só para estudo e validação.
- **Plataforma única sem justificativa.** A página do Plotares mostra apenas Windows; o PlotFast deve nascer multiplataforma (seção 4).

### Não confirmado nas páginas abertas

Preço e suporte a macOS/Linux do Plotares e a estrutura interna dos arquivos .dat da Quantum Design (exige amostra do fabricante) ficam como pendências.

## 4. Arquitetura e escolha de tecnologia

Recomendo Tauri 2: interface em TypeScript e React, núcleo fino em Rust e cálculos pesados fora da interface. Isso reaproveita quase todo o PlotFast.html e mantém o instalador-base pequeno. O Electron fica como plano B, e seis testes (spikes) na Fase 0 confirmam a escolha.

### Alternativas avaliadas

| Opção | Reaproveita o HTML? | Instalador-base | Renderização | Riscos | Veredito |
| --- | --- | --- | --- | --- | --- |
| **Tauri 2** (webview do sistema + Rust) | Quase tudo: TypeScript, workers e WebAssembly | 12 MB (Windows) e 18 MB (macOS) em um app Tauri real, contra 201 MB e 290 MB no app Electron comparado ([relato](https://hackernoon.com/six-months-with-tauri-the-benefits-and-the-bill)) | WebView2 (Windows), WKWebView (macOS) e WebKitGTK (Linux), que divergem em CSS, entrada e GPU | No Linux com GPU NVIDIA, janela em branco ou travamentos; o WebGL pode rodar em software sem dar erro ([Tauri](https://v2.tauri.app/develop/debug/linux-graphics/)); curva de aprendizado do Rust | Recomendado, sujeito aos spikes |
| **Electron** (Chromium + Node) | Tudo | 201 MB (Windows) e 290 MB (macOS) no mesmo exemplo | Chromium embutido: o mesmo motor nos três sistemas | Instalador grande antes de qualquer módulo; só as três últimas versões principais têm suporte, com uma nova a cada 8 semanas ([Electron](https://electronjs.org/docs/latest/tutorial/electron-timelines)) | Plano B |
| **Qt/PySide, .NET/Avalonia, Flutter** | Nada: interface e gráficos seriam reescritos | Não medido | Nativa de cada kit | Perde o código já validado (leitores, ajustes, gráficos) e o ritmo de evolução do HTML | Descartados |

Existe ainda um caminho híbrido, o Tauri com Chromium embutido: o repositório [cef-rs](https://github.com/tauri-apps/cef-rs), da organização tauri-apps, traz bindings do CEF para Rust, mas a página consultada não o apresenta como runtime do Tauri nem mostra versão publicada. Fica fora do plano.

### Por que o Tauri vence neste projeto

1. **Módulos sob demanda.** Um instalador-base de poucas dezenas de MB combina com “baixe só o que precisa”; no Electron a base já come cerca de 200 MB.
2. **Motor nativo.** O Tauri documenta [binários externos (sidecars)](https://v2.tauri.app/develop/sidecar) com o sufixo do triplo de plataforma e permissão por argumento, o caminho natural para o C++ com Ceres e Eigen que já existe.
3. **Fronteira de privilégio explícita.** Comandos e arquivos de capacidades listam o que a interface pode pedir ao sistema, o que importa para módulos baixados e para o token do Google Drive.
4. **Atualizador com assinatura obrigatória.** O [plugin updater](https://v2.tauri.app/plugin/updater/) não permite desligar a verificação e lê um latest.json hospedado no GitHub Releases.

O custo está em três pontos: webviews diferentes, Rust e testes de ponta a ponta mais trabalhosos. A resposta do plano é uma ponte “Host” que isola o runtime, uma matriz de CI nos três sistemas desde o primeiro dia e a regra de que o Rust só faz o que a interface não pode fazer.

### Camadas e processos

&#91;embedded content: camadas do app · webview, ponte Host, núcleo, motor nativo e módulos\]

As setas cheias mostram quem chama quem: a interface só pede ao Rust pela ponte Host, os workers rodam no próprio webview e o núcleo aciona o motor nativo como processo à parte. As linhas tracejadas mostram onde os módulos se encaixam: no webview, com painéis e leitores, e no núcleo, que os baixa e os serve.

| Camada | Tecnologia | Responsabilidade |
| --- | --- | --- |
| Interface (webview) | TypeScript, React e Vite; layout com [dockview](https://cdn.jsdelivr.net/npm/dockview@6.5.0/README.md) (abas, grupos, janelas flutuantes e destacáveis, layout serializável); planilha em canvas com [Glide Data Grid](https://cdn.jsdelivr.net/gh/glideapps/glide-data-grid@main/README.md) (MIT, “milhões” de linhas; ordenar e filtrar ficam por nossa conta) | Janela, painéis, gráficos, planilha, desfazer e refazer, paleta de comandos |
| Ponte Host | Interface TypeScript PlotFastHost, com implementações para Tauri, para navegador (testes e versão leve) e, se preciso, para Electron | Isola o resto do código da escolha do runtime |
| Núcleo | Rust sobre Tauri 2, com SQLite, cliente do registro de módulos, OAuth, chaveiro do sistema e atualizador | Arquivos, projeto, módulos, tarefas, segurança |
| Workers | Web Workers em TypeScript e WebAssembly: leitores portados do HTML, FFT, linha de base e ajustes leves | Cálculo interativo sem travar a tela |
| Motor nativo | C++ com Ceres 2.1.0 e Eigen 3.4.0 (as mesmas versões do HTML), um binário por plataforma | Ajustes pesados, bootstrap, diagonalização de Hamiltonianos, RMN 2D |
| Módulos | Pacotes baixados no app (seção 6) | Contribuem painéis, leitores, modelos de ajuste e modelos de figura |

### Onde cada cálculo roda

| Cálculo | Onde | Motivo |
| --- | --- | --- |
| Leitura e conversão de arquivos (texto e binários) | Worker em TypeScript, portado do HTML; Rust só se a medição pedir | Reaproveita leitores já validados byte a byte, como o .sp do PerkinElmer e o .tad da Shimadzu |
| FFT, janelas, fase e linha de base de RMN 1D | Worker em TypeScript ou WebAssembly | Leve o bastante para 1D e responde na hora |
| Ajustes com dezenas de parâmetros e milhares de pontos | Worker (WebAssembly com Ceres, como hoje) | Sem processo extra e sem latência de ponte |
| RMN 2D, simulações de EPR e de spin, ajuste global, bootstrap | Motor nativo C++ (ou Rust) | Vários núcleos, sem o limite de memória do WebAssembly, cancelável encerrando o processo |
| Cálculos opcionais em Python | Sidecar Python opcional, em módulo separado e em fase tardia | Fica fora do instalador-base; Python serve nos testes como oráculo (SciPy, nmrglue) |

### Dados grandes, segurança e desempenho

- **Arrays em binário, não em JSON.** No relato de seis meses com Tauri, os resultados cruzam a ponte como JSON; o autor paginou em 500 linhas e gravou exportações grandes direto do Rust em arquivo. O plano usa ArrayBuffer e valida isso no spike 3.
- **Cancelamento e progresso em toda tarefa.** Cada cálculo pesado tem identificador, barra de progresso e botão de cancelar; cancelar o motor nativo é encerrar o processo.
- **Capacidades mínimas e nenhum conteúdo remoto.** O webview só carrega código do próprio app ou de módulo assinado; tokens ficam no chaveiro do sistema.
- **Arquivos de terceiros com cautela.** O SQLite avisa que um usuário pode ser induzido a abrir um banco malicioso ([guia](https://sqlite.org/appfileformat.html)); projetos recebidos abrem em modo seguro e os leitores passam por testes de fuzzing (seção 19).
- **Linux.** Compilar em contêiner Ubuntu 22.04: no relato, um build feito no 24.04 (glibc 2.39) não iniciava no 22.04 (glibc 2.35). O motor gráfico não usa WebGL no caminho comum (seção 26); se algum recurso vier a usá-lo, haverá alternativa automática e uma chave nas configurações, como a própria documentação do Tauri recomenda.

### Spikes da Fase 0

| # | Pergunta | Aprovado quando |
| --- | --- | --- |
| 1 | O protótipo do motor gráfico próprio desenha a figura do DRX com quebra de eixo, texto científico e objetos, e aguenta 200 mil pontos em 3 curvas sem WebGL, nos três webviews? | Zoom e arrasto sem engasgo perceptível; SVG igual byte a byte, PDF com a fonte embutida e PNG dentro da tolerância nos três sistemas (subtestes 1a a 1f na seção 26) |
| 2 | O Linux funciona com GPU NVIDIA e com Intel ou AMD? | A janela abre e o Canvas desenha nos dois; qualquer recurso que use WebGL tem alternativa automática e chave nas configurações |
| 3 | O motor C++ nativo roda como sidecar e devolve 1 milhão de pontos? | Resultado em ArrayBuffer sem travar a tela; cancelar em menos de 1 s |
| 4 | Um projeto .plotfast (SQLite) de 200 MB abre e salva rápido? | Salvamento incremental e recuperação após fechar à força |
| 5 | O fluxo de módulo e atualização funciona com um repositório de teste? | Baixar módulo, conferir hash e assinatura, instalar e atualizar o app por latest.json |
| 6 | O NMRium roda embutido e abre um fid Bruker de exemplo? | Renderiza, exporta o estado em JSON e define se o módulo de RMN o reaproveita |

O Tauri segue se os spikes 1 a 5 passarem em Windows e macOS e o plano alternativo do Linux funcionar. Se não, o Electron assume e só a ponte Host muda. O spike 1 decide também o motor gráfico (seção 26): se o protótipo reprovar, valem as reservas dessa seção, sem mudar a pilha.

### Ferramentas auxiliares propostas

- **Interface e módulos:** Vite, pnpm workspaces, Vitest e Playwright (em Chromium, com a ponte de navegador); módulos pequenos do D3 (d3-array, d3-scale, d3-format, d3-shape e d3-contour) no motor gráfico (seção 26).
- **Núcleo e motor:** cargo com clippy e cargo-deny; CMake para o motor C++.
- **Integração contínua:** GitHub Actions em matriz Windows, macOS e Ubuntu 22.04 (seções 19 e 21).
- **Decisão registrada:** ADR-0001 “Tauri 2 com ponte Host”, revista ao fim da Fase 0 (seção 20).

## 5. Modelo de dados, projeto e proveniência

O projeto é um único arquivo .plotfast, um banco SQLite que guarda amostras, dados brutos imutáveis, passos de processamento, resultados e figuras. Assim, cada número de um artigo leva de volta ao arquivo original do instrumento.

### Por que SQLite como formato de arquivo

O próprio SQLite defende o uso como formato de aplicativo ([guia oficial](https://sqlite.org/appfileformat.html)). Os argumentos que valem para o PlotFast:

- **Arquivo único.** Fácil de copiar, anexar e versionar; o application\_id no cabeçalho identifica o tipo do arquivo.
- **Gravação atômica e incremental.** Uma queda de energia não corrompe o projeto, só as páginas alteradas são regravadas, e o desfazer e refazer pode sobreviver a um reinício.
- **Consultável por SQL.** Perguntas como “todas as medições desta amostra abaixo de 10 K” viram uma consulta.
- **Longevidade.** Formato documentado, compatível desde 2004 e recomendado pela Biblioteca do Congresso dos EUA para preservação.

Os avisos do guia também entram no plano: ferramentas como grep não enxergam o conteúdo, as escritas são serializadas entre processos e um banco malicioso pode ser aberto por engano (tratado na seção 4). Um ZIP de JSON e binários perderia a consulta e obrigaria a regravar tudo a cada salvamento.

### Entidades

| Entidade | O que guarda | Regra |
| --- | --- | --- |
| Amostra | Nome, fórmula, massa molar, massa pesada, observações, etiquetas | Centro do modelo: toda medição pertence a uma amostra |
| Medição | Técnica, perfil de instrumento, data, metadados de aquisição | Uma amostra tem várias medições, de várias técnicas |
| Arquivo bruto | Bytes originais, SHA-256, nome e data do arquivo | Imutável; embutido por padrão e apenas ligado quando for gigante |
| Conjunto de dados | Colunas lidas (x, y, incertezas, extras), unidades, versão do leitor | Saída do leitor, nunca editada |
| Passo | Tipo, versão, parâmetros, ordem, ligado ou desligado | Função pura do dado anterior; guarda parâmetros, não arrays |
| Análise | Modelo e versão, motor, configurações, parâmetros, covariância, qualidade do ajuste | Reproduzível com a mesma semente |
| Figura | Especificação declarativa (seção 8) | Refere dados e análises, sem copiá-los |
| Histórico | Comandos do usuário, cada um com o seu inverso | Alimenta desfazer, refazer e auditoria |

O explorador do projeto segue essa árvore: Projeto, Amostras e, dentro de cada amostra, as medições agrupadas por técnica. Uma amostra pode ter DRX, TG-DTA, IV, χT(T), EPR e luminescência no mesmo lugar, o que permite uma ficha de caracterização da amostra numa página só (seção 17).

### Processamento não destrutivo

O dado bruto nunca muda. O conjunto de dados lido dele também não: toda correção é um passo com parâmetros, aplicado em ordem, e o app guarda a lista de passos, não as cópias intermediárias. Trocar um parâmetro recalcula só o que vem depois dele.

Isso entrega o pedido de “salvar etapas” do RMN: a sequência fica no projeto, pode ser nomeada como uma versão de processamento, desfeita passo a passo e exportada como receita (.plotfast-recipe.json) para aplicar a outros espectros em lote.

### Desfazer, refazer e recuperação

- **Cada ação é um comando** com seu inverso, gravado na tabela de histórico; desfazer e refazer funcionam sem limite prático e continuam depois de fechar e reabrir.
- **Pontos de controle nomeados** marcam uma posição do histórico (por exemplo “antes de trocar o modelo”) e permitem voltar a ela.
- **Salvamento contínuo.** O app grava a cada alteração em modo WAL do SQLite; após uma queda, reabre no último estado consistente e avisa o que foi recuperado.

### Proveniência e texto de Métodos

Qualquer número exibido (um J, um g, uma temperatura de transição) tem o comando “Origem”: ele mostra o arquivo bruto com o SHA-256, a versão do leitor, os passos com seus parâmetros, o modelo, o motor e a semente do ajuste. Com a mesma cadeia o app monta o parágrafo de Métodos, em português ou inglês, e cita a versão do PlotFast Desktop e a do módulo usado.

Exemplo ilustrativo de texto gerado para RMN de 1H, com valores fictícios:

```markdown
O FID foi multiplicado por uma exponencial (LB = 0,30 Hz), preenchido com zeros
até 64 k pontos e transformado por Fourier. Fase e linha de base foram corrigidas
e os deslocamentos foram referenciados ao TMS (0 ppm). Picos e integrais foram
obtidos no PlotFast Desktop 0.5.0 (módulo RMN 0.3.1).
```

### Esboço do esquema

```sql
PRAGMA application_id = 0x504C4654;  -- "PLFT"; o esquema fica em user_version
CREATE TABLE sample      (id TEXT PRIMARY KEY, name TEXT, formula TEXT, molar_mass_g_mol REAL, mass_mg REAL, notes TEXT);
CREATE TABLE measurement (id TEXT PRIMARY KEY, sample_id TEXT REFERENCES sample(id), technique TEXT, instrument_profile TEXT, acquired_at TEXT, meta_json TEXT);
CREATE TABLE raw_file    (id TEXT PRIMARY KEY, measurement_id TEXT REFERENCES measurement(id), name TEXT, sha256 TEXT, size_bytes INTEGER,
                          storage TEXT CHECK (storage IN ('embedded','linked')), link_path TEXT, content BLOB);
CREATE TABLE dataset     (id TEXT PRIMARY KEY, raw_file_id TEXT REFERENCES raw_file(id), importer TEXT, importer_version TEXT, columns_json TEXT, n_rows INTEGER, data BLOB);
CREATE TABLE step        (id TEXT PRIMARY KEY, dataset_id TEXT REFERENCES dataset(id), position INTEGER, kind TEXT, kind_version INTEGER, params_json TEXT, enabled INTEGER);
CREATE TABLE analysis    (id TEXT PRIMARY KEY, dataset_id TEXT REFERENCES dataset(id), model_id TEXT, model_version TEXT, engine TEXT, settings_json TEXT, result_json TEXT);
CREATE TABLE figure      (id TEXT PRIMARY KEY, spec_json TEXT, preset TEXT);
CREATE TABLE history     (seq INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, command TEXT, patch_json TEXT, inverse_json TEXT);
```

O esboço mostra as relações, não o esquema final; o spike 4 (seção 4) mede o desempenho com arrays em BLOBs divididos em blocos e define a compressão.

### Arquivos e extensões

| Extensão | Conteúdo |
| --- | --- |
| .plotfast | Projeto completo (SQLite) |
| .plotfast-recipe.json | Receita de processamento reutilizável |
| .plotfast-preset.json | Estilo de figura, paleta e tipografia |
| .plotfast-module | Pacote de módulo (seção 6) |
| Pacote de exportação (.zip) | JSON, CSV, figuras em SVG e arquivos brutos, prontos para anexar a um artigo |

### Compatibilidade, unidades e números

- **Migração só para frente**, com cópia de segurança automática antes de migrar; um arquivo de versão maior abre em modo somente leitura, com aviso claro.
- **Importador do HTML.** O JSON plotfast-analysis-3 do PlotFast.html vira um projeto, sem perda de curvas, ajustes nem metadados.
- **A unidade acompanha o valor.** Conversões (Oe e T, emu e A·m²) ficam registradas e nunca acontecem em silêncio.
- **Mesmos números em motores diferentes.** O mesmo ajuste em WebAssembly e em código nativo pode divergir nos últimos dígitos; os testes usam tolerância relativa e cada resultado grava a versão do motor.

## 6. Sistema de módulos

Cada técnica é um pacote assinado que o usuário instala dentro do app: o instalador-base traz só o núcleo, e o primeiro uso oferece cartões de módulos, no estilo das extensões do VS Code e dos plugins do Obsidian. O núcleo continua útil sem nenhum módulo: importa texto, mostra tabela e gráfico simples e exporta a figura.

### Módulos previstos

&#91;embedded content: mapa de módulos · nove módulos, cinco bibliotecas ocultas e o núcleo\]

Cada ponto é uma dependência da coluna “Depende de” da tabela abaixo; a coluna Fase repete a ordem de construção da seção 22. As linhas do pacote “Química inorgânica” vêm juntas porque o pacote é um atalho que instala os seis módulos de uma vez; “RMN” e “Só gráficos” são atalhos do mesmo tipo.

| Módulo (id) | Conteúdo | Depende de | Fase |
| --- | --- | --- | --- |
| Plot genérico (plotfast.plot) | Planilha com fórmulas, estatística, ajustes, tipos de gráfico avançados e lote | lib.curves, lib.fit | 1 |
| IV, infravermelho (plotfast.ir) | Espectros FTIR, linha de base, picos e atribuição de bandas | lib.curves, lib.fit | 2 |
| TG-DTA (plotfast.tga) | Perda de massa, DTG, etapas e eventos térmicos | lib.curves, lib.fit | 2 |
| DRX (plotfast.xrd) | Difratogramas, picos, comparação com padrões, Scherrer | lib.curves, lib.fit | 2 |
| Magnetismo DC e AC (plotfast.magnetism) | χ(T), M(H), Curie-Weiss, ajustes de Kahn, AC com ccfit2 | lib.fit, lib.spin, lib.fft, engine.native | 3 |
| RMN (plotfast.nmr) | FID para FT, fase, linha de base, picos, J, multipletos, figura de artigo | lib.curves, lib.fit, lib.fft, lib.spin, engine.native | 4 |
| EPR (plotfast.epr) | Espectros, g, integração, simulação de pó e ajuste | lib.curves, lib.fit, lib.spin, engine.native | 5 |
| Luminescência (plotfast.lum) | Emissão e excitação, CIE 1931, decaimentos, termometria | lib.curves, lib.fit | 6 |
| Google Drive (plotfast.drive) | Salvar e abrir arquivos da nuvem | núcleo | 3, a confirmar |

As bibliotecas compartilhadas (lib.curves, lib.fit, lib.fft, lib.spin e engine.native) são módulos ocultos: o usuário não as escolhe, o gerenciador as instala quando um módulo as pede (o engine.native é a exceção: o binário já vem no instalador, com a versão do app, e o módulo só declara a dependência). Assim a mesma linha de base, o mesmo ajuste e o mesmo motor de spin servem a várias técnicas e são testados uma vez só. A coluna “Depende de” reúne as bibliotecas de todos os marcos do módulo: no RMN, por exemplo, a lib.fit entra no marco 4.2, e a lib.spin e o engine.native, no 4.3. A ordem das fases é a proposta da seção 22.

### Anatomia de um pacote .plotfast-module

O pacote é um ZIP com manifest.json, o código da interface (ESM, CSS, workers e WebAssembly), perfis de instrumento, modelos, traduções, ajuda com arquivos de exemplo e, se preciso, binários nativos por plataforma. O manifesto toma emprestado o que já funciona em outros ecossistemas:

| Campo | Função | Inspirado em |
| --- | --- | --- |
| id, name, version | Identidade; a versão segue SemVer e a tag da release repete a versão | [Obsidian](https://docs.obsidian.md/plugins/releasing/submit-plugin) |
| engines.plotfast | Faixa de versões do app com as quais o módulo funciona | [VS Code](https://code.visualstudio.com/api/references/extension-manifest) (engines.vscode) |
| api | Versão do contrato do SDK que o módulo usa | Próprio |
| activationEvents | Quando carregar: ao importar um arquivo da técnica, ao abrir uma medição ou ao rodar um comando | VS Code (activationEvents) |
| contributes | Técnicas, perfis de instrumento, leitores, painéis, comandos, passos, modelos de ajuste, presets de figura, ferramentas do gráfico (seção 26), textos de Métodos e traduções | VS Code (contributes) |
| dependencies | Outros módulos e bibliotecas, com faixa de versão | VS Code (extensionDependencies) |
| pack | Lista de módulos instalados juntos | VS Code (extensionPack) |
| bin | Binários nativos por tripla de plataforma | [Tauri](https://v2.tauri.app/develop/sidecar) (externalBin) |
| permissions | O que o módulo pede: ler arquivos escolhidos, rede para um host, motor nativo | Tauri (capabilities) |
| files, sha256, signature | Integridade de cada arquivo e assinatura do conjunto | [Tauri updater](https://v2.tauri.app/plugin/updater/) (assinatura obrigatória) |

Um exemplo completo de manifest.json está no apêndice (seção 25).

### Registro e distribuição

1. A integração contínua de cada módulo gera o pacote, calcula o SHA-256 e assina com a chave de módulos.
2. A release no GitHub recebe o pacote como asset, com tag no formato modulo-vX.Y.Z (seção 20); a CI confere que a versão do manifesto é igual à da tag, regra que o Obsidian também adota.
3. Uma ação regenera o registry.json (ids, versões, faixas de compatibilidade, URLs, hashes, tamanhos e changelog), assina o índice e o publica no GitHub Pages.
4. O app baixa o índice com ETag, valida a assinatura, mostra os módulos e só então baixa o asset da release. O cliente evita a API do GitHub e usa apenas JSON estático e URLs de asset.
5. Antes de ativar, o app confere SHA-256 e assinatura; se falhar, o pacote vai para quarentena e o usuário recebe uma mensagem clara.

O Obsidian mostra que esse desenho funciona: o diretório lê o manifesto do repositório, o app baixa os arquivos da release de mesma tag, e a revisão é automática. O Fiji acrescenta a ideia de fontes opcionais: cada “update site” tem um índice próprio ([db.xml.gz](https://imagej.net/update-sites/setup)) e o usuário adiciona só os que quer. O PlotFast adota o mesmo princípio: o usuário pode acrescentar o registro de um laboratório ou grupo.

### Caminhos de instalação

| Caminho | Como funciona |
| --- | --- |
| Assistente do primeiro uso (padrão) | Cartões com descrição e tamanho de cada módulo; instala em segundo plano; dá para pular e voltar depois |
| Página “Módulos” no app | Instalar, atualizar, desativar, desinstalar e reverter para a versão anterior, com changelog e instrumentos suportados |
| Pacotes de módulos | Atalhos como “Química inorgânica” (IV, TG-DTA, DRX, Magnetismo, EPR e Luminescência), “RMN” e “Só gráficos”, no estilo extensionPack do VS Code |
| Instalação offline | Instalador do laboratório com WebView2 offline (cerca de 127 MB a mais, segundo a [documentação do Tauri](https://v2.tauri.app/distribute/windows-installer/)) e os módulos escolhidos; ou arrastar um .plotfast-module para a janela |
| Fonte adicional | O usuário cadastra o endereço de outro registro (grupo de pesquisa ou laboratório); fontes de terceiros só carregam perfis declarativos até existir sandbox |

O pedido de escolher os módulos “na hora do download” vira o assistente do primeiro uso, que se comporta igual nos três sistemas. Uma página de download com caixas de seleção e um instalador com página de componentes (NSIS personalizado, só Windows) ficam como melhoria posterior; a decisão está na seção 24.

### Compatibilidade e atualização

- **SemVer em tudo.** Patch corrige, minor acrescenta, major quebra; um módulo só atualiza dentro da mesma major da API do SDK.
- **Filtro de compatibilidade.** O app só oferece versões cujo engines.plotfast cobre a versão instalada; se não, sugere atualizar o app primeiro.
- **Reverter.** Cada módulo mantém a versão anterior no disco para voltar com um clique.
- **Projeto sem o módulo.** O arquivo abre em leitura: dados, passos e figuras aparecem como estão, com o botão “Instalar o módulo RMN” para editar.
- **Instalação por usuário.** Módulos vão para a pasta de dados do usuário e são somente leitura depois de instalados; não exigem administrador. O instalador do Windows também instala por usuário por padrão.
- **Sem reiniciar.** O núcleo serve os arquivos do módulo por um protocolo próprio e carrega o código sob demanda; validar no spike 5.

### Segurança e confiança

- **Fase inicial:** só módulos oficiais, assinados por nós; o código roda no webview com as permissões do app, e a confiança vem da assinatura.
- **Fase posterior:** módulos de terceiros em iframe isolado, com permissões declaradas e consentimento do usuário; leitores de arquivo em WebAssembly; revisão automática no registro antes de listar.
- **Chaves:** a chave privada de assinatura fica fora do repositório (segredo do CI ou token de hardware), com lista de revogação no registro.

### SDK para criar módulos

Uma CLI (plotfast-module: init, dev, test, pack, sign) e o pacote @plotfast/sdk com tipos, um módulo-modelo e um ambiente de teste que roda os arquivos de exemplo de cada perfil de instrumento. Os módulos oficiais usam o mesmo SDK, o que o mantém honesto e abre caminho para que laboratórios e fabricantes contribuam com perfis de instrumento.

## 7. Importação de dados brutos

O usuário arrasta o arquivo, confirma o equipamento e vê o gráfico em segundos. Cada equipamento tem um perfil de instrumento que sabe reconhecer, ler e interpretar o arquivo, e cada perfil nasce de uma amostra real, fornecida pelo fabricante ou pelo laboratório.

### Fluxo do usuário

1. **Escolher a técnica** ou soltar o arquivo em qualquer lugar e deixar o app sugerir.
2. **Confirmar o equipamento.** A lista é organizada por técnica e fabricante, com busca; “Detectar automaticamente” é o padrão, e o app lembra os equipamentos do laboratório (“Meus equipamentos”).
3. **Soltar os arquivos:** um, vários, uma pasta ou um ZIP; ou colar da área de transferência.
4. **Reconhecimento.** O app testa primeiro o perfil escolhido e depois os demais, usando assinatura binária, marcadores de cabeçalho e extensão. Se o arquivo parece de outro equipamento, avisa e propõe a troca.
5. **Relatório de leitura:** pontos lidos, colunas, unidades, metadados, linhas rejeitadas e avisos, com a pré-visualização do gráfico padrão da técnica.
6. **Confirmação.** O usuário corrige massa, unidades ou separador decimal; o arquivo bruto vai para o projeto (seção 5) e o gráfico aparece.

O PlotFast.html já faz a parte do reconhecimento automático para os formatos que lê; o desktop generaliza isso com perfis.

### O perfil de instrumento

| Parte do perfil | Para que serve |
| --- | --- |
| Identidade | Fabricante, modelo, software e versão |
| Detecção | Extensões, assinatura binária, marcadores de texto e expressões regulares do cabeçalho |
| Leitura | Declarativa para texto (seções, separadores, colunas); código em TypeScript ou WebAssembly para binários |
| Mapeamento | Colunas do arquivo para grandezas do modelo (temperatura, campo, momento, 2θ, número de onda), com unidade e fator |
| Metadados | O que extrair do cabeçalho: data, taxa de aquecimento, atmosfera, frequência, amplitude |
| Amostras de teste | Arquivos de exemplo anonimizados e a saída esperada |
| Situação | Sem amostra, experimental ou validado contra a exportação do software do fabricante |
| Origem e licença | Quem forneceu a amostra e se pode ser redistribuída |

A validação segue o método que já funcionou no HTML: o leitor do .sp do PerkinElmer foi conferido byte a byte contra o .asc exportado pelo software do fabricante, e o do .tad da Shimadzu contra o .txt do mesmo ensaio.

### Dois tipos de leitor e o assistente de formato

- **Declarativo (texto).** Um perfil em JSON descreve seções, separadores, colunas e unidades; quem não programa consegue mantê-lo.
- **Em código (binário).** Leitor em TypeScript ou WebAssembly, testado contra arquivos dourados e submetido a fuzzing; nunca executa nada do arquivo.
- **Assistente de formato.** Para um arquivo desconhecido, o app mostra as primeiras linhas (ou uma visão hexadecimal), o usuário marca onde começam os dados, o delimitador, o decimal e as colunas com unidades, vê a prévia e salva o perfil como “Meu equipamento”. Um botão opcional prepara uma amostra anonimizada para enviar ao projeto e virar perfil oficial.

### Catálogo de equipamentos e situação

A lista parte do que o HTML já lê e do que as fontes consultadas listam. Formatos marcados “a confirmar” não foram verificados e dependem da amostra do fabricante. A coluna Situação é um menu: atualize-a conforme as amostras chegarem.

| Técnica | Fabricante e linha | Formatos | Situação |
| --- | --- | --- | --- |
| IV | PerkinElmer Spectrum One e Two | .sp (binário) e .asc | Já no HTML |
| IV | JCAMP-DX e “Spectacle” | .jdx, .dx e texto com cabeçalho JCAMP | Já no HTML |
| IV | Thermo Nicolet (OMNIC) | .spa e .spg ([Spectragryph](https://effemm2.de/spectragryph/about_feat.html)) | Sem amostra |
| IV | Bruker (OPUS) | .0, .1, .2 e seguintes, e .dpt (Spectragryph) | Sem amostra |
| IV | Agilent (Microlab, Cary 630) | .asp e .a2r (Spectragryph) | Sem amostra |
| TG-DTA | Shimadzu TA-60 | .tad (binário) e .txt exportado com `[Data]` | Já no HTML |
| TG-DTA | Netzsch (Proteus) | .ngb-ss3, .ngb-bs3 e .ngb-ds3 (binário, pelo pyngb) e texto exportado com cabeçalho de chave e valor; a confirmar com amostra | Sem amostra |
| TG-DTA | TA Instruments (TRIOS) | Excel (.xls, aba Details) e texto do TRIOS e do Q500 (pyTGA); a confirmar com amostra | Sem amostra |
| TG-DTA | Mettler Toledo (STARe) | Texto exportado, sem método nem calibração (pyTGA); a confirmar com amostra | Sem amostra |
| TG-DTA | PerkinElmer (Pyris), Setaram e Hitachi | PerkinElmer: texto exportado com seções (pyTGA); Setaram: importador do pkynetics; Hitachi segue a confirmar | Sem amostra |
| DRX | Texto de 2 ou 3 colunas e saídas do Mercury | .xy, .scn, .dat, .tsv, .xye e .hkl | Já no HTML |
| DRX | Bruker (DIFFRAC) | .raw (versões 1 a 4), .brml e .uxd (geddes, [Profex](https://journals.iucr.org/j/issues/2015/05/00/kc5013/), [xylib](https://github.com/wojdyr/xylib)) | Sem amostra |
| DRX | Malvern Panalytical e Philips | .xrdml (também no geddes), .rd e .udf (Profex, xylib) | Sem amostra |
| DRX | Rigaku | BIN, DAT, RIG, DIF e RAW (Profex), .ras e .rasx (geddes) | Sem amostra |
| DRX | STOE e Seifert | PRO, RAW e VAL (Profex) | Sem amostra |
| DRX | Outros formatos de pó (GSAS, FIT2D e CIF) | GSAS (.gsas, .gsa, .fxye, .gda), FIT2D (.chi) e CIF de pó, pelo geddes | Sem amostra |
| Magnetismo | Quantum Design MPMS, MPMS3 e PPMS (MultiVu) | .dat com `[Header]` e `[Data]`, DC e ACMS | Já no HTML |
| Magnetismo | Cryogenic | .res (momento em A·m² ou emu, escolhido pelo usuário) | Já no HTML |
| Magnetismo | Lake Shore, MicroSense e outros VSM | A confirmar | Sem amostra |
| RMN | Bruker (TopSpin) | Pasta do experimento: fid ou ser, acqus e pdata ([Mnova](https://support.mestrelab.com/kb/article/419-nmr-supported-file-formats%E2%80%8B/), [nmrglue](https://nmrglue.readthedocs.io/en/latest/examples/proc_bruker_1d.html)) | Sem amostra |
| RMN | Varian e Agilent (VnmrJ) | Pasta com fid e procpar (a confirmar) | Sem amostra |
| RMN | JEOL (Delta) | Formato nativo, a confirmar | Sem amostra |
| RMN | Magritek (Prospa), Nanalysis, Oxford e Tecmag | Listados pelo Mnova; a confirmar | Sem amostra |
| RMN | JCAMP-DX e CSV | .jdx, .dx, .csv e .txt (Mnova) | Sem amostra |
| EPR | Bruker | BES3T (.DTA e .DSC) e ESP/WinEPR (.spc e .par) ([EasySpin](https://easyspin.org/documentation/eprload.html)) | Sem amostra |
| EPR | Magnettech | .spe (binário) e .xml (EasySpin) | Sem amostra |
| EPR | JEOL, Adani, Active Spectrum e SpecMan | Extensão variável (JEOL), .dat e .json (Adani), .ESR (Active Spectrum), .d01 e .exp (SpecMan) | Sem amostra |
| Luminescência | Horiba (DataMax) | .prn (Spectragryph) | Sem amostra |
| Luminescência | Edinburgh Instruments | .fs (Spectragryph) | Sem amostra |
| Luminescência | PerkinElmer | .sp, o mesmo leitor do IV, segundo o Spectragryph | Sem amostra |
| Luminescência | JASCO | .jws (Spectragryph) | Sem amostra |
| Luminescência | Espectrômetros de CCD (Ocean Insight, Avantes, Andor e Princeton Instruments) | Texto e binários próprios; o SPE da Princeton é lido pelo xylib em 1D | Sem amostra |

O HTML hoje lê, em DRX, apenas texto de 2 ou 3 colunas; os binários da Bruker, da Rigaku e da Malvern Panalytical entram só com amostras reais.

### Como conseguir as amostras

Quem contata os fabricantes é o usuário; o plano só prepara o pedido, com um modelo de e-mail no apêndice (seção 25).

| O que pedir | Por quê |
| --- | --- |
| Um arquivo nativo pequeno, com valores conhecidos | Base do leitor e do teste dourado |
| O mesmo ensaio exportado em texto, CSV ou JCAMP-DX pelo software do fabricante | Permite validar o leitor ponto a ponto |
| Documentação do formato ou SDK, se existir | Evita engenharia reversa e erros em campos raros |
| Variações: com e sem metadados, modos diferentes (DC e AC, 1D e 2D), software antigo e novo | Cobre as diferenças reais entre versões |
| Permissão escrita para publicar a amostra como dado de teste | Permite versionar o teste no repositório |
| Um contato para dúvidas e avisos de mudança de formato | Manutenção ao longo do tempo |

Sem resposta do fabricante, o plano B são os arquivos do próprio laboratório, de colegas e conjuntos públicos de projetos abertos (verificar a licença antes de usar). Engenharia reversa fica como último recurso, só com arquivos do próprio usuário, sem quebrar proteção e com consulta jurídica sobre o contrato do software (seção 23).

### Qualidade e segurança dos leitores

- **Nunca adivinhar em silêncio.** Unidade, massa ou separador incertos geram pergunta ou aviso no relatório de leitura.
- **Codificação e localização.** Os leitores tratam BOM, UTF-8 e Latin-1, vírgula decimal e quebras de linha de qualquer sistema.
- **Versão do leitor no dado.** O conjunto de dados guarda a versão do leitor; quando um erro é corrigido, o app oferece reimportar.
- **Arquivos corrompidos ou truncados** não podem travar nem estourar a memória; cada leitor passa por fuzzing (seção 19).
- **Exportar de volta** em formatos abertos (CSV e JCAMP-DX) com metadados preservados.

### Pasta monitorada, lote e séries

- **Pasta monitorada.** O usuário indica a pasta de saída do equipamento; arquivos novos aparecem numa caixa de entrada e entram com um clique, no último perfil usado.
- **Lote.** Ao soltar centenas de arquivos, o app mostra uma tabela com o perfil detectado, o nome da amostra deduzido do nome do arquivo (por exemplo {amostra}\_{T}K.dat) e permite corrigir antes de importar.
- **Séries.** Vários espectros de uma mesma amostra viram uma matriz (temperatura ou campo por comprimento de onda), base da luminescência por temperatura e da RMN em série.

## 8. Motor gráfico e exportação para artigo

O PlotFast Desktop desenha toda figura a partir de uma especificação declarativa em JSON. Recomendo que um motor gráfico próprio (SVG e Canvas, sobre módulos pequenos do D3) gere a tela e o arquivo da mesma cena, no lugar do Plotly.js que o HTML usa; a decisão, o motor, a barra de ferramentas e a quebra de eixo estão na seção 26, e o spike 1 a confirma ou reprova (decisão 26.1). Esta seção guarda o que vale com qualquer motor: a especificação, o desempenho, a exportação para artigo e o estilo. Um dos motivos da troca é que o Plotly embute os traços WebGL como bitmap ao exportar SVG ou PDF ([Plotly](https://plotly.com/python/performance/)).

### Opções de renderização

| Opção | Papel no PlotFast | O que as fontes dizem |
| --- | --- | --- |
| Motor próprio sobre o D3 (SVG e Canvas) | Recomendado: tela e arquivo a partir da mesma cena | Prototipado só em parte (quebra de eixo e decimação, em Chromium sem GPU); o spike 1 decide (seção 26) |
| Plotly.js (SVG e WebGL) | Só no HTML congelado; no desktop, último recurso | Já usado no HTML (versão 4.1.2). Traços WebGL representam “até cerca de um milhão de pontos”; o README de distribuição ([4.1.2](https://unpkg.com/plotly.js@4.1.2/dist/README.md)) lista pacotes parciais, quase todos entre 1,2 e 1,8 MB minificados |
| ECharts 6, Highcharts, LightningChart e SciChart | O ECharts 6 é a reserva se o spike 1 reprovar; os outros três ficam de fora | ECharts: quebra de eixo nativa desde a versão 6.0.0 (li a documentação; não o rodei). Os outros três são comerciais, e as licenças estão a conferir (seção 26) |
| [uPlot](https://npmjs.com/package/uplot) | Referência para séries muito longas; não adotado | MIT, cerca de 45 a 50 KB, Canvas 2D; 150 mil pontos em cerca de 90 ms a frio; sem séries empilhadas e sem arrasto nativo |

### Especificação de figura (FigureSpec)

A figura é dado, não código: um JSON guardado no projeto que qualquer renderizador sabe ler.

```json
{
  "version": 1,
  "page": { "preset": "elsevier-single", "width_mm": 90, "height_mm": 70, "font": "Arial", "font_pt": 7 },
  "panels": [{
    "id": "a", "label": "a",
    "axes": { "x": { "title": "T (K)", "range": [2, 300] },
              "y": { "title": "χ<sub>M</sub>T (cm³ K mol⁻¹)", "scale": "linear", "breaks": [] } },
    "series": [
      { "type": "scatter", "data": { "dataset": "ds_01", "x": "temperature", "y": "chiT" },
        "style": { "color": "#16211D", "marker": "circle", "size": 4 } },
      { "type": "line", "data": { "analysis": "an_07", "curve": "fit" },
        "style": { "color": "#C23B33", "width": 1 } }
    ],
    "insets": [{ "source": { "x": [2, 20] }, "box": { "x": 0.55, "y": 0.10, "w": 0.40, "h": 0.40 } }],
    "objects": [{ "id": "o1", "type": "text", "anchor": { "space": "data", "x": 150, "y": 0.40 }, "text": "S = 1/2" }]
  }]
}
```

- **Dados por referência.** As séries apontam para conjuntos de dados e análises do projeto (seção 5), nunca para cópias; mudar um passo de processamento redesenha a figura.
- **Independente da biblioteca.** O mesmo JSON alimenta o motor próprio, na tela e na exportação, e, se preciso, outro renderizador (o ECharts 6, a reserva da seção 26).
- **Objetos com identidade.** Regiões, marcadores de pico, inserts e anotações, criados pela barra de ferramentas (seção 26), têm id, e as análises os usam como entrada (integrar esta região, ajustar este trecho).
- **Testável.** A saída SVG é determinística, então vira teste de regressão (seção 19).

### Desempenho com muitos pontos

| Situação | Estratégia |
| --- | --- |
| Até algumas dezenas de milhares de pontos por curva | Canvas 2D com todos os pontos; eixos, texto e objetos em SVG sobre o Canvas; o limite sai do spike 1b (seção 26) |
| De dezenas de milhares até cerca de 1 milhão | Canvas 2D com decimação visual (mínimo e máximo por coluna de pixels nos espectros e LTTB nas demais séries, seção 11), refeita a cada zoom a partir dos dados completos, em Worker; sem WebGL |
| Mais de 1 milhão (RMN 2D, séries longas) | Decimação só visual por LTTB, que preserva a forma e a variabilidade, mas não é agregação estatística ([lttb](https://pypi.org/project/lttb/), baseado na tese de Steinarsson, 2013); mapas 2D viram imagem |
| Muitas figuras na tela ao mesmo tempo | Cada figura é um Canvas e não gasta contexto WebGL; o Plotly cita o limite de 8 a 16 contextos WebGL por página e, na prática, 4 a 8 figuras ([Plotly](https://plotly.com/python/performance/)); as figuras fora da tela não redesenham (dedução minha) |
| Linux sem aceleração confiável | O Canvas 2D funciona sem GPU confiável, só mais devagar (a medir no spike 2); se algum recurso usar WebGL, alternativa automática e chave nas configurações (seção 4) |

A decimação é só visual: ajustes, integrais e picos usam sempre todos os pontos.

### Exportação para artigo

Cada revista pede larguras, fontes e resoluções diferentes. O app guarda presets e confere a figura contra eles antes de exportar.

| Preset | Larguras | Texto e linhas | Resolução e formato | Fonte |
| --- | --- | --- | --- | --- |
| Elsevier | 30 mm (mínimo), 90, 140 e 190 mm | Texto de 7 pt; subscritos e sobrescritos a partir de 6 pt | 1000 dpi (traço), 500 (combinado) e 300 (meio-tom) | [Elsevier](https://www.elsevier.com/authors/policies-and-guidelines/artwork-and-media-instructions/artwork-sizing) |
| Nature | 89 e 183 mm; 1,5 coluna com 120 ou 136 mm | Sans-serif (Helvetica ou Arial); rótulo de painel em 8 pt negrito; demais textos entre 5 e 7 pt; texto não pode virar curvas | Vetorial (AI, EPS, PDF); fotos a 300 dpi; PNG, TIFF e JPEG não são aceitos | [Nature](https://nature.com/documents/nature-final-artwork.pdf) |
| ACS (JACS) | Até 3,33 pol. (cerca de 84,6 mm) e até 7 pol. (cerca de 177,8 mm) | Fonte mínima de 4,5 pt; linha mínima de 0,5 pt; Helvetica ou Arial | 1200 dpi (traço), 600 (cinza) e 300 (cor) | [Manusights](https://manusights.com/blog/jacs-formatting-requirements), que atribui os valores à ACS |
| RSC Advances | 8,3 e 17,1 cm | Arial ou Helvetica de 7 pt em estruturas químicas | 600 dpi; TIFF preferido | [Manusights](https://manusights.com/blog/rsc-advances-formatting-requirements), que atribui os valores à RSC |
| Personalizado | Largura e altura em mm | Fontes e espessuras à escolha | dpi à escolha | — |

As duas últimas linhas vêm de páginas de terceiros e precisam ser conferidas nas instruções oficiais antes de virarem preset. Cada preset guarda o link e a data de verificação, e o app avisa quando passam de 12 meses.

**Conferência antes de exportar (preflight):**

- Largura e altura dentro do preset, com a figura mostrada em tamanho real (1:1 em milímetros).
- Menor fonte efetiva, já na escala final, e menor espessura de linha acima do mínimo da revista.
- Texto continua texto: SVG e PDF com fonte embutida, sem converter em curvas, porque a Nature exige texto editável.
- Resolução-alvo para PNG e TIFF e modo de cor RGB por padrão.
- Cores distinguíveis em escala de cinza e para daltonismo (seção 10).
- Quebra de eixo, se houver: marca presente, fronteiras rotuladas e máximo cortado escrito na figura (seção 26).

**Como a exportação funciona:**

1. O motor desenha a mesma cena da tela na largura final em milímetros, com tamanhos em pontos reais, na saída SVG; todas as séries viram caminhos vetoriais.
2. Séries muito densas são decimadas só no desenho vetorial; as tabelas exportadas usam todos os pontos.
3. O SVG sai direto. O PDF sai por svg2pdf.js com jsPDF (MIT, mantido pela yWorks), que converte SVG em operadores vetoriais de PDF ([página do pacote](https://openapps.pro/packages/svg2pdf-js)).
4. PNG e TIFF saem da rasterização do SVG na resolução do preset; EPS e CMYK ficam para uma fase posterior.
5. Um relatório de conformidade acompanha o arquivo, e o pacote de exportação (seção 5) leva figura, dados e receita juntos.

A documentação do svg2pdf.js não detalha o tratamento de fontes; por isso o teste de PDF com fonte embutida nos três sistemas entra no spike 1.

### Elementos de figura científica

- **Eixos:** invertido (RMN em ppm, IV em número de onda), logarítmico, duplo (T e 1/T), com quebra (seção 26), e rótulos com subscrito, sobrescrito e unidades (cm⁻¹, emu·mol⁻¹).
- **Séries:** pontos, linhas, barras de erro, bandas de incerteza, preenchimento, curvas empilhadas com deslocamento (cascata), mapas de calor e contornos.
- **Inserts:** o usuário desenha uma caixa de seleção sobre a região e o app cria o quadro ampliado, com linhas de ligação e moldura ajustável; é o pedido do RMN e um dos destaques do Plotares.
- **Painéis:** a, b, c com rótulos automáticos e áreas de plotagem alinhadas.
- **Anotações:** picos, bandas, setas, texto e, no RMN, a régua de J, todas criadas pela barra de ferramentas do gráfico (seção 26).

### Estilo, paletas e modelos

O estilo é um preset (.plotfast-preset.json) com fontes, tamanhos, espessuras, paleta, grade e posição das marcas. O Plotares oferece 25 paletas e dois estilos (clássico e moderno); o PlotFast parte das paletas que o HTML já usa (IV, DRX e Magnetismo) e acrescenta paletas seguras para daltônicos (seção 10). Cada módulo traz modelos de figura prontos, como “RMN de 1H para artigo”.

### O que vem do HTML

- **figure-editor.js:** substituições de estilo por figura (nome, cor, espessura, visibilidade, títulos), a base do painel de opções.
- **axis-typography.js:** tipografia de eixos compartilhada; passa de pixels CSS para pontos reais.
- **graph-export.js:** exportação por painel com Plotly.downloadImage (PNG, SVG e JPEG); no desktop é substituída pela exportação do motor gráfico, com o preflight.

## 9. Motor de ajuste e numérica

**Recomendo manter o motor do HTML (Ceres 2.1.0 com Eigen 3.4.0) como núcleo numérico do desktop, compilado do mesmo código-fonte em duas formas (WebAssembly e executável nativo), e acrescentar em volta dele o que o HTML ainda não faz: ajuste global, perfil e bootstrap para qualquer parâmetro, comparação de modelos e uma biblioteca de modelos descrita em dados.** O motor já foi comparado com o SciPy (102 casos anteriores e 18 novos) e, em parte, com o ccfit2; reescrevê-lo jogaria essa validação fora.

### Alternativas avaliadas

| Opção | Vantagem | Custo | Veredito |
| --- | --- | --- | --- |
| **Ceres + Eigen (C++), em WebAssembly e nativo** | Já validado contra SciPy e ccfit2; derivadas automáticas; o mesmo código nos dois alvos | Compilar por plataforma (Emscripten e CMake) | Recomendado |
| Reescrever em Rust, com bibliotecas de otimização | Uma linguagem só no núcleo | Perde a validação já feita; as bibliotecas não foram avaliadas a fundo | Não agora |
| Só TypeScript (ml-matrix) | Sem compilação | O motor JS do HTML é próprio (não é o TRF do SciPy) e não foi medido em modelos pesados | Plano B, já existe |
| Python (SciPy) como sidecar | Ecossistema científico maduro | Instalador maior e um processo a mais (seção 4) | Só nos testes e, mais tarde, como módulo opcional |

### O que já está validado e será mantido

| Item | Como é hoje no HTML | Fonte ou observação |
| --- | --- | --- |
| Algoritmo | Levenberg–Marquardt do Ceres com solver linear DENSE\_QR, uma thread e até 500 iterações por tentativa | Com solvers por fatoração, o Ceres usa o LM de passo exato e indica o DENSE\_QR para problemas pequenos de Jacobiana relativamente densa ([Ceres](https://git.stg.centos.org/source-git/ceres-solver/blob/c8/f/docs/html/nnls_solving.html), cópia da documentação no pacote da CentOS 8; conferir os padrões na versão 2.1.0) |
| Derivadas | Automáticas (autodiff do Ceres) | Servem para fórmulas fechadas; modelos que diagonalizam matrizes pedem outro caminho (abaixo) |
| Tolerâncias | Função 1e-12, gradiente 1e-10 e parâmetros 1e-12 | Padrões do Ceres: 1e-6, 1e-10 e 1e-8. No [SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.least_squares.html), ftol, xtol e gtol valem 1e-8. Cada resultado grava as tolerâncias usadas |
| Limites | Limites nos parâmetros; com limite ativo, o motor reavalia o conjunto ativo e tenta liberar cada coordenada, retendo a tentativa só se o RSS não aumenta | O Ceres aplica limites dentro da região de confiança e avisa que a busca linear não os aceita; no SciPy o método lm também não. Por isso o núcleo fica na região de confiança. A estratégia de liberação é do PlotFast, não é o TRF do SciPy |
| Covariância | SVD da Jacobiana com corte relativo de posto 1e-10; intervalo aproximado de 95% = estimativa ± 1,96 erro padrão | Sem erro padrão quando não convergiu, faltam graus de liberdade, há parâmetro em limite, o posto é incompleto ou a condição chega a 1e8 |
| Pesos | Só com erros completos nas duas componentes; sem eles, escala comum estimada pelo resíduo | A coluna genérica de desvio do momento DC não vira peso |
| Parametrização | Escala interna (χ dividido pela maior susceptibilidade da série) e logaritmo para τ e outras grandezas positivas; a covariância volta em parâmetros físicos | — |
| Precisão | binary64; Emscripten 6.0.11 sem fast-math | O mesmo ajuste em WebAssembly e em código nativo pode divergir nos últimos dígitos (seção 5) |
| Alternativa | Motor em JavaScript (ml-matrix 6.15.0) que o usuário escolhe; se o C++ falha, o app avisa e não troca em silêncio | Serve de plano B e de oráculo nos testes |

Os valores vêm de dois documentos do projeto: a versão estável com o núcleo C++ (08/10/2026) e o registro dos ajustes científicos.

### O que entra de novo

| Capacidade | Hoje no HTML | Plano para o desktop | Fase |
| --- | --- | --- | --- |
| Ajuste global | Cada espectro, temperatura ou campo é ajustado à parte; não há ajuste conjunto H/T nem simultâneo de χT(T) e M(H) | Um problema com vários blocos de dados, parâmetros compartilhados ou próprios de cada bloco e peso declarado por bloco. O ccfit2 já tem modelos H/T e o PHI ajusta dados magnéticos e espectroscópicos juntos (seção 3) | 3 |
| Perfil de verossimilhança | Só para o campo ótimo (Hopt), na família QTM + potência | Perfil de qualquer parâmetro livre ou grandeza derivada, reotimizando os demais, com os mesmos limiares e regras de apresentação | 3 |
| Bootstrap | Paramétrico normal, só para Hopt | Paramétrico e de resíduos, para qualquer análise | 3 |
| Comparação de modelos | R², RSS e diagnósticos | AIC, AICc e BIC, resíduos padronizados e avisos (abaixo) | 2 |
| Perda robusta | Nenhuma (mínimos quadrados) | Opcional e desligada por padrão | 2 |
| Derivadas numéricas | Só autodiff | Diferenças finitas de 3 pontos para modelos que diagonalizam Hamiltonianos | 3 |
| Paralelismo | Uma thread por ajuste, em Worker | No motor nativo, vários ajustes independentes ao mesmo tempo | 3 |
| Modelo escrito pelo usuário | Não existe | Fórmula digitada no app, com parâmetros, limites e unidades, salva como modelo (seção 11) | 1 |
| Waveform AC | Não implementado | Sinal no tempo com FFT na lib.fft, no módulo de Magnetismo (seção 13) | 3 |

- **Perda robusta.** O SciPy oferece soft\_l1, huber, cauchy e arctan, com a escala f\_scale; o Ceres traz Huber, SoftLOne, Cauchy, Arctan, Tolerant e Tukey, e o custo de cada termo é ½·ρ(s) ([cabeçalho do Ceres](https://git.stg.centos.org/source-git/ceres-solver/blob/c8/f/include/ceres/loss_function.h)). No PlotFast a perda robusta fica desligada por padrão e a escala escolhida é gravada no resultado. A covariância por JᵀJ presume perda quadrática; com perda robusta o app não mostra erro padrão local e oferece bootstrap.
- **Diferenças finitas.** O SciPy documenta o esquema de 3 pontos como mais preciso e de custo cerca de duas vezes o do esquema de 2 pontos, que é o padrão. Modelos de spin passam por autovetores, que não são únicos em níveis degenerados, e derivadas por esse caminho são instáveis; por isso usam diferenças centrais (seção 13).
- **Paralelismo.** O Ceres recomenda o máximo de threads para avaliar a Jacobiana em problemas grandes, mas os problemas do PlotFast têm poucos parâmetros e muitos ajustes independentes (réplicas de bootstrap, inícios múltiplos, uma temperatura por tarefa). A paralelização é entre ajustes, e cada ajuste segue com uma thread.

### Restrições, parâmetros fixos e vínculos

- **Limites** em todo parâmetro com sentido físico; grandezas positivas (τ, taxas, χ) são otimizadas em logaritmo.
- **Fixos** têm derivada zero e não entram na covariância; o resultado marca quais foram fixados.
- **Compartilhados** entre blocos do ajuste global, por exemplo um g ou um J comum a vários conjuntos.
- **Igualdades entre parâmetros** por reparametrização exata, não por penalidade numérica. É o que o perfil de Hopt do HTML faz: a condição de ponto estacionário vira uma relação entre coeficientes.
- **Restrições não lineares gerais** ficam fora do núcleo; nos testes, o SciPy com SLSQP serve de oráculo, como já ocorreu na verificação do perfil de Hopt.

### Biblioteca de modelos

Todo modelo é uma descrição em dados mais um núcleo de cálculo. A descrição diz o que o usuário vê (nomes, unidades, limites, chutes iniciais, referência) e o núcleo calcula. Esboço ilustrativo, não o esquema final:

```json
{
  "id": "plotfast.magnetism/ac-debye-generalized",
  "version": "1.0.0",
  "title": { "pt": "Debye generalizado", "en": "Generalized Debye" },
  "equation": "χ = χS + Δχ / [1 + (i·2πf·τ)^(1−α)]",
  "reference": "ccfit2, teoria da susceptibilidade AC",
  "independent": [{ "name": "f", "unit": "Hz" }],
  "observables": ["chi_re", "chi_loss"],
  "parameters": [
    { "name": "chiS",  "unit": "cm³ mol⁻¹", "internal": "scaled", "bounds": [0, 10] },
    { "name": "dchi",  "unit": "cm³ mol⁻¹", "internal": "scaled", "bounds": [1e-12, 100] },
    { "name": "tau",   "unit": "s", "internal": "log", "bounds": "4 décadas além de 1/(2πf) medido" },
    { "name": "alpha", "unit": "", "bounds": [0, 0.99] }
  ],
  "kernels": { "native": "ac_hn", "ts": "acHn" },
  "starts": "auto:ac-spectrum",
  "tests": ["golden/ac-debye-gen-01.json"]
}
```

Os limites de χS e Δχ valem na escala interna (dividida pela maior susceptibilidade absoluta da série), como no HTML. As regras da biblioteca:

- **Dois núcleos por modelo.** Um em C++ (nativo e WebAssembly, com autodiff) e uma implementação de referência em TypeScript. A de TypeScript é a alternativa explícita e o oráculo dos testes, como o motor JS do HTML, e as duas precisam concordar nos casos dourados.
- **Unidade, limite e referência em todo parâmetro.** A ajuda do modelo mostra a equação e a fonte.
- **Versão do modelo no resultado.** Mudou a equação, é uma versão nova.
- **Chutes iniciais declarados no modelo.** O HTML usa seis condições para modelos AC simples, oito para o duplo livre e nove para τ(T); vários inícios não provam o ótimo global.
- **Degenerescências conhecidas viram aviso do modelo.** Exemplo do HTML: no bottleneck direto com m = 1, os coeficientes A e β não se separam.
- **Combinações incompatíveis são bloqueadas com mensagem.** Exemplo do HTML: somar um modelo Brons–Van–Vleck à versão base que usa os mesmos parâmetros.

Os modelos de cada técnica estão nas seções 11 a 16.

### Quando o ajuste não é confiável

Os avisos vêm das condições que o HTML já detecta. Nenhum deles exclui ponto ou série por conta própria: exclusão é sempre manual, reversível e registrada.

| O que foi detectado | O que o app diz (rascunho) | O que sugere |
| --- | --- | --- |
| Não convergiu no máximo de iterações | “O ajuste não terminou.” | Mudar os chutes, liberar menos parâmetros ou trocar de modelo |
| Parâmetro em um limite | “τ ficou no limite inferior; não calculei o erro padrão.” | Rever a faixa medida e o modelo; não afrouxar o limite só para subir o R² |
| Posto incompleto ou condição de 1e8 ou mais | “Dois parâmetros não se separam nestes dados.” | Fixar um deles, medir em outra faixa ou olhar a matriz de correlação |
| Menos pontos que parâmetros livres | “Há mais parâmetros livres que pontos.” | Fixar parâmetros ou incluir mais pontos |
| Pico previsto fora da faixa medida | Aviso, sem exclusão | Conferir a janela de frequência ou de temperatura |
| Resíduos com estrutura | “O modelo não descreve a forma dos dados.” | Comparar modelos; os erros padrão deixam de valer |

### Incerteza em degraus

| Degrau | Quando usar | O que garante e o que não garante | Situação |
| --- | --- | --- | --- |
| 1. Local, por covariância (SVD) | Padrão, instantâneo | Aproximação normal ao redor do mínimo; não é perfil nem bootstrap e pode ultrapassar limites físicos. Ausência de erro padrão não significa erro zero | No HTML, comparado com o SciPy em 17 casos AC: diferença relativa máxima de 9,3×10⁻⁷ nos erros padrão |
| 2. Perfil de verossimilhança | Parâmetros correlacionados ou perto de limite | Fixa o parâmetro e reotimiza os demais; o limiar de 95% é χ²(1) = 3,8414588207, assintótico, sem garantia em amostras pequenas | No HTML, só para Hopt |
| 3. Bootstrap paramétrico | Perfil caro ou não linearidade forte | Condicional ao modelo, aos pesos e aos valores exatos de x; semente e algoritmo gravados | No HTML, só para Hopt |
| 4. Bootstrap de resíduos | Dados sem σ conhecido | Reamostra os resíduos; só faz sentido se eles não tiverem estrutura | Novo |
| 5. Bayesiano (MCMC) | Posteriores com mais de um modo, como em ajustes de spin | Exige prioris explícitas e custa caro; só no motor nativo | Fase tardia, opcional |

Regras de apresentação, todas herdadas do que o HTML já faz:

- **Todo intervalo diz o que é**: “aproximado, local” ou “percentil de bootstrap, condicional ao modelo e aos pesos”.
- **Intervalo só quando todas as réplicas são regulares.** As réplicas se classificam em interior, borda, platô, múltiplos mínimos, não confiável e falha; se alguma for irregular, o intervalo não é apresentado e as contagens ficam à vista. É uma regra conservadora do PlotFast, não um critério do ccfit2 nem prova de cobertura.
- **Nunca repetir sementes para obter uma execução sem falhas.** Semente e algoritmo do gerador ficam no resultado.
- **Estatística do perfil.** Com σ conhecido, RSS(h) − RSSmín; com escala desconhecida, N·ln\[RSS(h)/RSSmín\] com N igual ao número de pontos.
- **Cobertura medida, não presumida.** Na calibração do HTML (nove cenários de 100 experimentos com 199 réplicas), a cobertura calibrada ficou entre 93% e 100%, e o próprio relatório diz que isso não garante 95% de modo uniforme. Antes de chamar de validado qualquer intervalo genérico, o estudo se repete para ele.
- **O que não se propaga sozinho**: massa, massa molar, amplitude, calibração e erros sistemáticos. Usar o erro padrão de uma etapa como σ da seguinte é hipótese, não medida.

### Comparar modelos sem se enganar

Para erros normais de variância comum e o mesmo conjunto de pontos e de pesos nos modelos comparados, o app calcula:

```text
AIC  = N·ln(RSS/N) + 2k
AICc = AIC + 2k(k + 1) / (N − k − 1)
BIC  = N·ln(RSS/N) + k·ln(N)
```

Aqui k conta os parâmetros livres e a variância. São as fórmulas padrão de seleção de modelos (Burnham e Anderson, 2002; citação a conferir); a implementação será testada contra um programa de referência. Daí em diante valem as regras:

- **Sem vencedor automático.** O app mostra ΔAIC, ΔBIC e os pesos de Akaike, e recusa a comparação quando os modelos não usam os mesmos pontos e pesos.
- **R² sozinho não justifica um modelo.** Em um caso de teste do HTML, liberar mais parâmetros subiu o R² de 0,81 para 0,99, e isso não provou o mecanismo.
- **Identificabilidade antes de interpretar.** Posto da Jacobiana, número de condição, matriz de correlação e parâmetros em limite aparecem num painel de leitura simples.
- **Resíduos à vista.** Resíduo contra x, resíduo padronizado e histograma ou gráfico Q–Q; resíduos com estrutura invalidam a leitura dos erros padrão.

### Contrato do serviço de ajuste

Os três motores (nativo, WebAssembly e TypeScript) falam o mesmo contrato. Esboço:

```ts
interface FitRequest {
  model: { id: string; version: string };
  blocks: Array<{                      // um bloco por conjunto de dados; ajuste global = vários blocos
    dataset: string;                   // id no projeto (seção 5)
    x: Float64Array; y: Float64Array;
    sigma?: Float64Array;              // só se completo; senão o app não pondera
    include: Uint8Array;               // 1 = usado; exclusões são manuais e registradas
  }>;
  params: Array<{ name: string; value: number; fixed?: boolean;
                  lower?: number; upper?: number; shared?: boolean }>;
  weights: "none" | "sigma" | "common-scale";
  engine: "auto" | "native" | "wasm" | "ts";
  options: { maxIterations: number; functionTol: number; gradientTol: number; parameterTol: number;
             multistart?: { starts: number; seed: number };
             loss?: { kind: "huber" | "soft-l1"; scale: number } };
  uncertainty: Array<"local" | "profile" | "bootstrap-parametric" | "bootstrap-residual">;
}

interface FitResult {
  status: "converged" | "no-convergence" | "failed";
  engine: { name: string; version: string; sha256: string };
  cost: number; rss: number; dof: number; rank: number; condition: number;
  params: Array<{ name: string; value: number; se?: number; ci95?: [number, number];
                  atBound?: "lower" | "upper" }>;
  covariance?: Float64Array;
  warnings: string[];
}
```

- **Sem troca silenciosa de motor.** Se o motor escolhido falha, o app diz e oferece outro; o resultado informa qual rodou.
- **Entradas conferidas.** O motor recusa valores não finitos e casos com menos pontos que parâmetros livres, com mensagem clara.
- **Tarefa com identificador, progresso e cancelamento.** O progresso conta ajustes concluídos (réplica, início, temperatura). Cancelar é encerrar o Worker ou o processo, e resultado de tarefa antiga nunca é publicado, como já faz o Worker do HTML.
- **Sementes reproduzíveis em paralelo.** Cada réplica deriva a semente da semente mestra e do seu número, então o resultado é o mesmo com 1 ou 16 threads. O gerador do HTML (xorshift32 com Box–Muller) fica como rng-v1, para reproduzir resultados antigos; um algoritmo novo ganha id novo. É decisão do plano, a confirmar na implementação.
- **O resultado grava tudo o que alimenta “Origem” e o texto de Métodos** (seção 5): modelo e versão, motor, versão e SHA-256, configurações, inícios e limites internos, política de pesos, pontos incluídos e excluídos, diagnósticos (convergência, iterações, custo, posto, condição), covariância e método de incerteza.

### Validação numérica

| Oráculo | O que compara | Já feito no HTML | Para o desktop |
| --- | --- | --- | --- |
| SciPy least\_squares (TRF) | Custo (RSS) e erros padrão em casos sintéticos e espectros reais | 17 casos AC: diferença relativa máxima de 3,9×10⁻⁶ nos parâmetros e 9,3×10⁻⁷ nos erros padrão; C++ contra SciPy em 102 + 18 casos, com tolerância de RSS de 1e-10 + 1e-4·abs(RSS do SciPy) | Rodar a mesma bateria nos três motores a cada mudança do núcleo |
| ccfit2 5.14.0 | Modelo Debye generalizado em 76 espectros; funções de taxa dos mecanismos | Comparações pontuais; resultado ausente não conta como concordância | Ampliar a outros modelos. Só como programa de referência nos testes, sem copiar código (GPL-3.0) |
| Recuperação de parâmetros sintéticos | Dados gerados com parâmetros conhecidos | Feita para os mecanismos novos e para Hopt | Obrigatória para todo modelo novo |
| [NIST StRD](https://data.commerce.gov/nist-statistical-reference-datasets-srd-140), regressão não linear | Valores certificados em problemas de dificuldade baixa, média e alta | Não executado | Entra na Fase 1 como teste do solver. A página avisa que a dificuldade depende do algoritmo |
| Simulações de cobertura | Fração de intervalos que contêm o valor verdadeiro | Hopt: nove cenários de 100 experimentos | Repetir para os intervalos genéricos |
| Entre motores | WebAssembly, nativo e TypeScript | Só C++ (WebAssembly) contra JS | Tolerância relativa por caso |

- **Comparar custo; comparar parâmetros só onde são identificáveis.** No HTML, um coeficiente desprezível variou entre otimizadores justamente por não ser identificado; o custo concordou.
- **Nenhuma alegação de certificação.** Ruído, cobertura e limites ainda pedem estudos mais amplos, e o app não se declara validado de forma geral nem equivalente ao ccfit2.

### Limites que o plano assume

- Vários inícios não provam o ótimo global.
- Intervalos locais não substituem perfil ou bootstrap em parâmetros correlacionados ou próximos de um limite.
- Propagar a incerteza das etapas em cadeia (espectro, depois τ(T), depois mecanismos) fica como trabalho futuro; hoje cada etapa trata o erro da anterior como dado.
- As licenças do Ceres (New BSD) e do Eigen (MPL 2.0) estão no apêndice H.4, lidas em 29/11/2026, e o texto de cada versão fixada deve ser lido antes da primeira versão pública; a licença do PlotFast está na seção 24.

### Ordem de entrega do motor

1. **Fase 0:** extrair o kernel.cpp e o script de compilação do protótipo para uma biblioteca C++ com interface C, sem nada do navegador.
2. **Fases 0 e 1:** compilar duas saídas do mesmo código (Emscripten e executável nativo por plataforma), com as mesmas opções e sem fast-math; medir no spike 3.
3. **Fase 1:** portar as baterias do HTML (núcleo C++, mecanismos térmicos, bootstrap e perfil de Hopt, calibração) para rodar nos dois motores e no TypeScript, e acrescentar o NIST StRD.
4. **Fase 1:** fechar o contrato do serviço e gravar motor, versão e SHA-256 em todo resultado.
5. **Fases 2 e 3:** comparação de modelos, ajuste global, perfil e bootstrap genéricos.

## 10. Design e interface

**O PlotFast Desktop mantém a identidade do HTML (verde-azulado sobre neutros esverdeados), usa uma única anatomia de janela em todos os módulos e trata acessibilidade e cores seguras para daltônicos como requisito de projeto, não como retoque.** Os valores desta seção foram calculados, não escolhidos a olho: o contraste pela fórmula do WCAG e a distinção entre cores por simulação de daltonismo. O mockup acompanha o plano (link no fim da seção).

### Princípios visuais

1. **O gráfico é o protagonista.** Painéis e barras recuam; em janelas estreitas, explorador e inspetor recolhem sozinhos e abrem por cima do gráfico.
2. **Mesmo DNA do HTML.** Quem usa a versão leve reconhece a desktop: verde-azulado como cor de destaque, fundo de papel esverdeado, painéis brancos e títulos de seção em caixa-alta com um filete de 3 px na cor de destaque, como nos painéis recolhíveis atuais.
3. **Cor de interface e cor de dado não se misturam.** A paleta de séries vive só dentro da figura; aviso e erro nunca usam cores de série.
4. **Caminho feliz à vista, o resto recolhido.** Opções avançadas ficam em seções recolhidas.
5. **Densidade de ferramenta de trabalho.** Texto-base de 13 px, linhas de tabela compactas e espaçamento em grade de 4 px, para ler por horas sem desperdiçar tela.

### Cores da interface

Os tons partem dos tokens do HTML e foram ajustados para passar nos critérios de contraste. Os números são razões de contraste calculadas com a fórmula do WCAG, sobre o painel e sobre o fundo (papel).

| Token | Claro | Escuro | Uso | Contraste claro (painel / papel) | Contraste escuro (painel / papel) |
| --- | --- | --- | --- | --- | --- |
| paper | #EEF1EC | #0F1714 | Fundo da janela | — | — |
| panel | #FFFFFF | #16201C | Painéis, cartões e campos | — | — |
| raised | #FFFFFF com sombra | #1D2924 | Menus e janelas flutuantes | — | — |
| ink | #16211D | #E8EEEA | Texto principal | 16,5 / 14,5 | 14,2 / 15,5 |
| muted | #636E65 | #9AA79E | Texto de apoio e rótulos | 5,3 / 4,7 | 6,7 / 7,3 |
| border | #7F8A82 | #6E7A72 | Borda de campos, botões e caixas | 3,6 / 3,1 | 3,7 / 4,1 |
| line | #CCD5CC | #2B3832 | Divisórias decorativas | 1,5 / 1,3 | 1,4 / 1,5 |
| accent | #1F7A6C | #2FA08E | Botão primário e seleção ativa; texto branco no claro e #0B1512 no escuro | 5,2 (branco sobre accent) | 5,8 (#0B1512 sobre accent) |
| accent-text | #1A6D60 | #5CC2B1 | Links e texto em destaque | 6,2 / 5,4 | 7,8 / 8,5 |
| accent-soft | #E7F3F0 | #1B3530 | Linha selecionada e realce | — | — |
| warn | #A35826 | #E0925A | Aviso | 5,3 / 4,6 | 6,7 / 7,3 |
| danger | #B23A48 | #E5707E | Erro e ações destrutivas | 5,9 / 5,1 | 5,5 / 6,0 |
| info | #2E6E9E | #6FA8DC | Informação | 5,5 / 4,8 | 6,6 / 7,2 |

O que mudou em relação ao HTML: o muted (#6E7A70) dava 4,49:1 sobre branco e 3,94:1 sobre o papel, e o warn (#B5622A) dava 4,43:1 e 3,88:1. Abaixo de 4,5:1 não atendem o critério AA para texto pequeno ([W3C, SC 1.4.3](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum)), que aceita 3:1 só para texto grande (18 pt ou 14 pt em negrito); os dois foram escurecidos. A divisória decorativa (1,5:1) não tem exigência, mas a borda de campos e botões é componente de interface e precisa de 3:1 ([resumo do SC 1.4.11](https://www.digitala11y.com/understanding-sc-1-4-11-non-text-contrast/), fonte de terceiros). Um script de contraste roda na integração contínua sobre esta tabela (seção 19).

### Tipografia, espaço e forma

| Uso | Escolha | Observação |
| --- | --- | --- |
| Interface | Inter variável, empacotada com o app | Licença SIL OFL 1.1 e números tabulares ([Inter](https://github.com/rsms/inter)). A página não informa a cobertura de grego: o spike de design confere χ, τ, α e Δ, e caractere ausente cai para a fonte do sistema |
| Reserva da interface | Pilha do sistema do HTML (-apple-system, Segoe UI, Roboto, Helvetica Neue, Arial) | Entra se a fonte empacotada falhar |
| Números | Inter com dígitos de largura fixa, alinhados à direita; dados brutos em fonte monoespaçada do sistema (ui-monospace, Cascadia Code, Consolas) | Colunas legíveis sem alinhar à mão |
| Texto das figuras | Arial, se instalada; senão Arimo embutida | Arimo tem licença Apache 2.0 e métrica compatível com Arial e Helvetica ([Croscore](https://en.wikipedia.org/wiki/Croscore_fonts)); a Liberation Sans (OFL, desde a versão 2.0, de julho de 2012) é a alternativa. O preset da revista manda (seção 8) |
| Escala | 11, 12, 13 (base), 14, 16, 20 e 24 px | Base de 13 px, como no HTML |
| Espaço e forma | Grade de 4 px (4, 8, 12, 16, 24, 32); raios de 6 px (controles), 8 px (painéis) e 999 px (chips) | O HTML usa 6, 10, 16 e 24 px; a grade de 4 px é mais fácil de manter |
| Alvos de clique | No mínimo 24×24 px | WCAG 2.2, critério 2.5.8, nível AA ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)) |

### Cores de dados: séries, mapas e fundo da figura

A paleta padrão das séries é a de Okabe e Ito, com 8 cores (valores da [página do laboratório Siegal, NYU](https://siegal.bio.nyu.edu/color-palette/), que a atribui a Masataka Okabe e Kei Ito), em uma ordem escolhida por contraste: as cinco primeiras passam de 3:1 sobre o branco e o amarelo vai por último.

| Ordem | Cor | Hex | Contraste sobre branco | Uso sugerido |
| --- | --- | --- | --- | --- |
| 1 | Preto | #000000 | 21,0 | Dados principais |
| 2 | Azul | #0072B2 | 5,2 | Segunda série |
| 3 | Vermelhão | #D55E00 | 3,9 | Curva ajustada ou modelo |
| 4 | Verde-azulado | #009E73 | 3,4 | Série adicional |
| 5 | Roxo-avermelhado | #CC79A7 | 3,1 | Série adicional |
| 6 | Laranja | #E69F00 | 2,3 | Abaixo de 3:1: linha de 1,5 pt ou mais |
| 7 | Azul-céu | #56B4E9 | 2,3 | Abaixo de 3:1: linha de 1,5 pt ou mais |
| 8 | Amarelo | #F0E442 | 1,3 | Só marcador com contorno escuro |

Para saber se as cores se distinguem, simulei protanopia, deuteranopia e tritanopia com as matrizes de [Machado, Oliveira e Fernandes (IEEE TVCG, 2009)](https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html), na severidade 1,0, e medi a diferença de cor CIEDE2000 (ΔE) entre todos os pares. A tabela traz o menor ΔE de cada conjunto; quanto maior, mais fácil de distinguir.

| Conjunto | Visão normal | Protanopia | Deuteranopia | Tritanopia | Em cinza |
| --- | --- | --- | --- | --- | --- |
| 3 primeiras séries | 39,2 | 41,3 | 38,2 | 41,5 | 8,2 |
| 4 primeiras | 38,4 | 18,2 | 20,5 | 12,4 | 3,3 |
| 6 primeiras | 22,2 | 12,2 | 12,5 | 10,9 | 2,9 |
| 8 séries | 21,7 | 12,2 | 11,6 | 10,9 | 0,6 |
| Paleta atual do HTML (IV e magnetismo, 6 cores) | 20,1 | 9,6 | 6,0 | 5,1 | 1,4 |
| Paleta atual do DRX (6 cores) | 15,7 | 9,6 | 4,1 | 5,1 | 0,6 |

- **A paleta atual do HTML tem pares frágeis.** No IV e no magnetismo, roxo e azul chegam a ΔE 6,0 na deuteranopia e verde-azulado e azul a 5,1 na tritanopia; no DRX, vermelho e laranja ficam em 4,1 na deuteranopia. Ela continua disponível como “PlotFast clássico”, para projetos importados do HTML.
- **Cor nunca é o único canal.** Em cinza, a partir da 4ª série o menor ΔE cai a 3,3 e, com 8 séries, a 0,6; por isso cada série também recebe marcador e traço próprios (círculo, quadrado, triângulo, losango; contínuo, tracejado, pontilhado, traço-ponto) e a legenda pode ser trocada por rótulos junto das curvas.
- **Mapas de calor e 2D.** O padrão é o viridis, que o Matplotlib lista entre os mapas perceptualmente uniformes, nos quais a luminosidade cresce de forma monótona, e a mesma página desaconselha o jet e o hsv ([Matplotlib](https://matplotlib.org/stable/users/explain/colors/colormaps)). Para curvas de nível positivas e negativas (RMN 2D), proponho azul (#0072B2) e vermelhão (#D55E00), e evitar pares vermelho e verde.
- **Outras paletas opcionais.** Os esquemas bright, vibrant e muted de Paul Tol são descritos como seguros para daltônicos (7, 7 e 9 cores; [vignette do pacote khroma](https://www.stats.bris.ac.uk/R/web/packages/khroma/vignettes/tol.html)); os códigos hex entram só depois de conferidos na fonte original.
- **Fundo da figura.** Branco por padrão nos dois temas, para a pré-visualização refletir o papel; a variante para fundo escuro troca o preto por #E8EEEA, e o azul #0072B2 mantém 3,2:1 sobre o painel escuro.
- **Limites da simulação.** É aproximada: a página das matrizes não diz se elas valem para RGB linear (usei RGB linear), e a implementação será conferida contra a biblioteca de código aberto colour-science nos testes. Os números acima foram calculados com o CIEDE2000 do scikit-image.

### Anatomia da janela

| Zona | Conteúdo | Tamanho inicial | Comportamento |
| --- | --- | --- | --- |
| Barra de título | Nome do projeto, estado (“Salvo” ou “Salvando…”), desfazer e refazer, caixa de comandos | 40 px | Menu nativo no macOS; menu compacto no Windows e no Linux |
| Trilho de módulos | Início, Projeto, Importar, um ícone por módulo instalado, Biblioteca, Módulos, Configurações | 48 px | Dica ao passar o mouse; sinal de atualização disponível |
| Explorador | Árvore Projeto, Amostras e medições por técnica; caixa de entrada da pasta monitorada | 260 px (200 a 420) | Soltar arquivos aqui importa; menu de contexto com Origem, Duplicar e Exportar |
| Área de trabalho | Abas Gráfico, Tabela, Análise e Relatório da amostra | O restante | Dividir e destacar abas (dockview, seção 4); layout salvo por módulo e por projeto |
| Inspetor | Contextual: dados da série, opções do gráfico, objeto selecionado (seção 26), parâmetros do ajuste | 320 px (280 a 480) | Seções recolhíveis; “Avançado” começa recolhido |
| Painel inferior | Passos (a receita), Resultados, Resíduos e Registro | 220 px | Redimensionável; recolhe com Ctrl+J |
| Barra de estado | Coordenadas do cursor, motor (nativo, WebAssembly ou TypeScript), tarefas com progresso e cancelar, idioma, versão, nuvem | 24 px | Clicar abre os detalhes |

No HTML, cada aba é uma amostra isolada; no desktop a amostra vira um nó do explorador e a aba passa a ser uma vista da amostra. A janela mínima é de 1024×680.

### Navegação e fluxo de trabalho

- **Três níveis.** Técnica (trilho), amostra (explorador) e vista (abas).
- **Trilha da técnica.** Acima do gráfico, uma faixa de passos mostra onde o usuário está, por exemplo no RMN: FID, Janela e FT, Fase, Linha de base, Referência, Picos e integrais, Multipletos, Figura. Cada passo abre o painel certo no inspetor e vira um passo registrado no projeto (seção 5); dá para pular qualquer um.
- **Arrastar e ver.** Soltar o arquivo em qualquer lugar reconhece o equipamento e mostra o gráfico; abaixo dele, ações sugeridas da técnica (“Corrigir linha de base”, “Marcar picos”, “Ajustar modelo”).
- **Manipulação direta.** Arrastar no gráfico desenha a caixa de zoom, com a opção “Criar inset”; duplo clique restaura; botão direito oferece “Origem”, “Copiar valor” e “Marcar pico aqui”; o cursor mostra x e y exatos. A barra de ferramentas em volta do gráfico (seção 26) acrescenta texto, formas, setas, barras e a quebra de eixo, e o ponteiro padrão mantém este comportamento.
- **Desfazer em vez de confirmar.** Ações destrutivas mostram um aviso com “Desfazer” por 8 s, sem janela de “Tem certeza?”; só apagar dado bruto ou projeto pede confirmação.

### Paleta de comandos e atalhos

A paleta (Ctrl+K no Windows e no Linux, ⌘K no macOS), no estilo do VS Code, lista toda ação do app e dos módulos (os comandos vêm de contributes, seção 6), com busca aproximada, atalho ao lado e itens recentes: “ir para a amostra”, “exportar figura no padrão Nature”, “fase automática”. Os nomes de comando do TopSpin (lb, gb, efp, apk, ph0, ph1, abs, basl, ppf, pps, mana) entram como apelidos de busca, para quem vem de lá. Os atalhos são configuráveis, inclusive os das ferramentas do gráfico (seção 26).

| Ação | Windows e Linux | macOS |
| --- | --- | --- |
| Paleta de comandos | Ctrl+K | ⌘K |
| Importar arquivos | Ctrl+I | ⌘I |
| Abrir projeto | Ctrl+O | ⌘O |
| Criar ponto de controle (o salvamento é contínuo) | Ctrl+S | ⌘S |
| Desfazer e refazer | Ctrl+Z e Ctrl+Y | ⌘Z e ⇧⌘Z |
| Exportar figura | Ctrl+E | ⌘E |
| Pacote de exportação | Ctrl+Shift+E | ⇧⌘E |
| Mostrar ou ocultar explorador | Ctrl+B | ⌘B |
| Mostrar ou ocultar painel inferior | Ctrl+J | ⌘J |
| Alternar abas | Ctrl+Tab ou Ctrl+1 a 9 | ⌃Tab ou ⌘1 a 9 |
| Fechar aba | Ctrl+W | ⌘W |
| Renomear | F2 | F2 |
| Restaurar o zoom do gráfico | Duplo clique | Duplo clique |
| Configurações | Ctrl+, | ⌘, |

### Primeiro uso, estados vazios e ajuda

1. **Assistente do primeiro uso**, em cinco passos curtos e todos opcionais: idioma e tema; “O que você analisa?”, com os cartões de módulos (tamanho e descrição); “Seus equipamentos”, a lista para a importação automática; pasta de dados a monitorar; e um botão para abrir o projeto de exemplo. Tudo pode ser refeito em Configurações.
2. **Estados vazios.** Cada painel vazio diz em uma frase o que fazer e oferece uma ação (“Solte aqui os arquivos do equipamento”), com um link para o exemplo.
3. **Projeto de exemplo por técnica**, com dados públicos ou anonimizados e licença conhecida.
4. **Ajuda no ponto de uso.** Um “?” ao lado de cada parâmetro mostra a equação e a referência; vídeos curtos por função, a lição do Plotares (seção 3); “O que mudou” após cada atualização.
5. **Mensagens de erro em três partes:** o que aconteceu, por quê e o que fazer (rascunhos na seção 9).

### Acessibilidade

A meta é o nível AA do WCAG 2.2 na interface; a figura exportada segue as regras da revista (seção 8).

| Requisito | Meta | Como verificar |
| --- | --- | --- |
| Contraste de texto | 4,5:1; 3:1 só para texto grande | Script sobre os tokens, na CI |
| Contraste de componentes e gráficos | 3:1 | Mesmo script, para bordas, ícones e séries |
| Alvos de clique | 24×24 px ou mais | Teste automático de dimensões |
| Foco visível | Contorno de 2 px na cor de destaque, afastado 2 px, como no HTML | Revisão manual por tela |
| Teclado | Toda função sem mouse, ordem de foco lógica | Playwright |
| Leitor de tela | Papéis ARIA em árvore, grade e abas; resumo em texto de cada gráfico e botão “Ver como tabela” | Teste com NVDA e VoiceOver (a confirmar) |
| Cor nunca é o único canal | Marcador, traço e rótulo direto | Preflight de cor (abaixo) |
| Movimento e contraste do sistema | Respeitar prefers-reduced-motion e o modo de alto contraste | Teste manual |
| Escala | Texto ampliável sem perder função | Teste em 200% |

### Preflight de cor

Antes de exportar, o app confere a figura: simula as três deficiências e a escala de cinza, calcula o ΔE entre as séries e avisa quando um par fica abaixo de 10 sem diferir em marcador ou traço, oferecendo “Usar marcadores e traços diferentes”. O limiar de 10 é um parâmetro inicial do projeto, a calibrar com usuários; a paleta padrão de 8 cores já fica acima dele nas três deficiências.

### Temas, idiomas e densidade

- **Temas:** claro, escuro e “seguir o sistema” (padrão). Só a interface muda; a figura continua com fundo branco.
- **Idiomas:** português, inglês e espanhol, com os textos em catálogos por módulo (nunca no código); separador decimal e unidades vêm da preferência do usuário (seção 2).
- **Densidade:** normal e compacta; a compacta usa linhas de tabela de 24 px, ainda dentro do mínimo de alvo.
- **Ícones:** um único conjunto de linhas, em 16 e 20 px; Lucide é o candidato (licença ISC, segundo a página do projeto, lida em 29/11/2026; apêndice H.3).
- **Privacidade:** sem telemetria por padrão; relatório de erro só com ação do usuário (princípio “Local primeiro”).

### Mockup

O mockup da interface está num quadro de telas estáticas (não é um protótipo clicável): [abrir o mockup](https://claude.ai/artifact/8JvPoFJ2p5tQCvo8hRG91b) — com exportações locais em `planejamento/mockup_visual/conjunto/` e `planejamento/mockup_visual/telas_individuais/`. Ele mostra o assistente de primeiro uso com a escolha dos módulos, a tela inicial, os módulos de Magnetismo DC e de RMN nos temas claro e escuro, e um quadro do sistema visual com cores, tipografia e componentes. Os dados dos gráficos são simulados (um dímero de Cu(II) e o espectro de 1H do acetato de etila em CDCl3), mas o ajuste, as incertezas e a medida de J foram calculados de verdade sobre eles. Os tamanhos dos módulos aparecem como marcador, e o logotipo é o traço do PlotFast.html, que continua para decidir na seção 24.

## 11. Núcleo e Plot genérico

**Recomendo que o núcleo traga o que todo pesquisador usa em qualquer técnica (importar texto, ver a tabela, desenhar um gráfico e exportar a figura) e que o módulo Plot genérico (plotfast.plot, Fase 1) acrescente a planilha completa: colunas por fórmula, estatística, ajuste de curvas, gráficos avançados e lote.** A planilha segue o que o Origin tem de melhor, as linhas de cabeçalho com nome, unidade e comentário, e deixa de fora o que pesa na curva de aprendizado. O módulo também é o campo de prova do aplicativo: lib.curves, lib.fit, o contrato do serviço de ajuste (seção 9) e o gerador de figuras (seção 8) nascem e são testados aqui, antes de qualquer técnica depender deles.

### O que é núcleo e o que é módulo

| Capacidade | Núcleo (sempre instalado) | Módulo Plot genérico |
| --- | --- | --- |
| Importar | Texto (CSV, TSV, TXT) com assistente de formato e colagem da área de transferência (seção 7) | Excel (.xlsx, .xls, .ods), lote de arquivos e reimportação |
| Tabela | Ver, rolar, buscar, ordenar e filtrar na tela e copiar; a barra de status mostra n, soma e média da seleção | Editar e colar células, máscaras, designação de colunas, colunas por fórmula e operações de tabela |
| Gráfico | Dispersão e linha, eixos linear e logarítmico, painéis e inserts (FigureSpec, seção 8) | Barras, histograma, caixa, violino, mapa de calor, contorno, eixos duplos e os demais tipos da tabela de gráficos, adiante |
| Análise | Estatística descritiva da seleção | Estatística completa, suavização, linha de base, picos, derivada, integral, ajuste e modelos do usuário |
| Exportar | Figura (SVG, PDF e PNG) com presets e preflight; tabela em CSV | XLSX, JSON, LaTeX e pacote de exportação |
| Reaproveitar | Desfazer, refazer e histórico | Receitas e processamento em lote |

Dois ajustes ao modelo de dados (seção 5) acompanham a divisão. A técnica “Genérica” aceita medição sem amostra, agrupada em “Dados avulsos” no explorador, para curvas de calibração, dados da literatura e tabelas que ainda não pertencem a uma amostra. E todo conjunto de dados de qualquer módulo abre na tabela; o caminho inverso, tratar uma tabela genérica como medição de uma técnica, passa pelo assistente de formato (seção 7), que mapeia as colunas.

### A tabela

O Origin mostra por padrão as linhas Long Name, Units, Comments e F(x)= e permite acrescentar Categories, Sampling Interval, Sparklines, Filters, Parameters e User Parameters ([documentação do Origin](https://docs.originlab.com/origin-help/wksheaderrow-datasupportdisplay/)). O PlotFast adota a ideia e dá a cada coluna dois nomes: o curto, que serve de identificador nas fórmulas, e o longo, que vira o título do eixo.

| Linha de cabeçalho | Para que serve | Entrega |
| --- | --- | --- |
| Nome curto | Identificador nas fórmulas (T, chiT, tau) | Fase 1 |
| Nome longo | Título do eixo e da legenda, com subscrito e sobrescrito | Fase 1 |
| Unidade | Entra no rótulo do eixo e nas conversões registradas | Fase 1 |
| Comentário | Notas livres: instrumento, data, quem mediu | Fase 1 |
| Fórmula | Mostra a fórmula de uma coluna calculada | Fase 1 |
| Designação | Papel da coluna no gráfico (tabela abaixo) | Fase 1 |
| Parâmetros do usuário | Metadados e resumos da coluna (média, desvio), que podem usar fórmulas | Depois |
| Filtro | Mostra a condição quando a coluna está filtrada | Depois |
| Intervalo de amostragem | Gera o X de séries sem coluna X, a partir de início e passo | Depois |
| Categorias e miniaturas (sparklines) | Colunas categóricas e mini-gráficos de tendência | Depois |

| Designação | Efeito |
| --- | --- |
| X | Variável independente do gráfico e do ajuste |
| Y | Uma série por coluna |
| Erro de Y e erro de X | Barras de erro; só viram peso no ajuste quando a coluna está completa (seção 9) |
| Z | Mapa de calor, contorno e 3D |
| Rótulo | Texto junto ao ponto (nome da amostra, temperatura) |
| Grupo | Divide as colunas Y em uma série por categoria |
| Ignorar | Fica fora de gráficos e análises |

**Tipos, vazios e erros:**

- **Tipos.** Número (64 bits), texto, data e hora (ISO 8601), categoria (lista de rótulos) e lógico. Números ficam em Float64Array e categorias em índices inteiros, sem virar objetos do JavaScript (seção 4).
- **Vazio e erro.** Célula vazia é NaN. Um cálculo inválido (0/0, raiz de negativo) também gera NaN, mas a célula fica marcada como erro e mostra o motivo ao passar o mouse; divisão por zero dá infinito, exibido como ∞. Estatísticas ignoram vazios e erros e dizem quantos ignoraram, e o gráfico deixa uma quebra na linha onde há NaN em vez de ligar os vizinhos.
- **Máscara.** Excluir um ponto é marcar a linha, não apagá-la: o ponto sai de gráficos e análises, aparece em cinza, volta com um clique e fica no histórico. É a coluna include do contrato de ajuste (seção 9).
- **Data e hora.** Chegam em ISO 8601 e viram tempo decorrido (s, min ou h) por fórmula, por exemplo a diferença para o primeiro instante.

### Edição, origem e desfazer

- **Tabela importada** (arquivo, ou colagem em tabela vazia, que guarda o texto colado como arquivo bruto): continua intocável. Corrigir uma célula cria o passo “Editar células” (linha, coluna, valor antigo e novo), e uma coluna nova vira um passo de fórmula (seção 5).
- **Tabela digitada:** é a própria fonte, e cada edição é um comando com inverso no histórico, o que mantém desfazer e refazer sem limite prático.
- **Uma colagem, um comando.** Colar 5 mil células é um único item do histórico, e desfazer volta tudo de uma vez.
- **Reimportar.** Quando o arquivo de origem muda, o app compara o hash e reaplica os passos; edições de célula que não casam com os dados novos aparecem como conflito para o usuário resolver.

### O que o Glide Data Grid traz e o que construímos

| Necessidade | O que o Glide Data Grid traz | O que construímos |
| --- | --- | --- |
| Muitas linhas | Canvas que, segundo o README, “scales to millions of rows”, com células desenhadas sob demanda | Dados em arrays tipados, fora do estado do React; metas de desempenho adiante |
| Edição | Embutida (onCellEdited e validateCell); quem grava o novo valor é o app | Cada edição vira comando com inverso; texto numa coluna numérica é recusado com mensagem |
| Copiar e colar | Copiar fica desligado até configurar getCellsForSelection; colar com onPaste, e onCellsEdited recebe a colagem inteira | Copiar como TSV e HTML; colar do Excel, do LibreOffice e de páginas web |
| Ordenar e filtrar | Não tem: a FAQ diz que é preciso implementar na fonte de dados | Vista por permutação de índices (Uint32Array) calculada em Worker; a ordem original não muda |
| Cabeçalho | Grupos de colunas (getGroupDetails) e gancho para o menu de coluna, que o app desenha | Linhas de nome longo, unidade, comentário e fórmula; menu com designação, formato e ordenação |
| Colunas | Redimensionar, mover e congelar (freezeColumns) | Largura, ordem e congelamento guardados no projeto |
| Busca | Embutida (showSearch) | Ctrl+F e busca por coluna |
| Desfazer | Não documentado | Histórico do projeto (seção 5) |
| Acessibilidade | O README responde “Yes”, mas admite que “none of the primary developers are accessibility users so there are likely flaws”; a documentação lista a opção experimental disableAccessibilityTree | Teste com leitor de tela no spike F1-1; se falhar, tabela HTML paginada como alternativa nas configurações |

Fontes: [README](https://cdn.jsdelivr.net/gh/glideapps/glide-data-grid@main/README.md) (MIT, React 16 a 19) e [documentação](https://docs.grid.glideapps.com/llms-full.txt) do Glide Data Grid. A documentação não traz testes nem limite de linhas por trás da frase sobre milhões de linhas; por isso o desempenho é medido no spike F1-1.

### Operações de tabela

| Operação | O que faz | Entrega |
| --- | --- | --- |
| Ordenar, filtrar e buscar | Vista só na tela ou passo registrado que altera o conjunto derivado | Núcleo |
| Preencher e gerar série | Constante, sequência, linspace e logspace | Fase 1 |
| Transpor, empilhar e desempilhar | Passa do formato largo ao longo (uma coluna de valores e outra de categorias) e volta | Fase 1 |
| Juntar por X com interpolação | Alinha duas curvas medidas em grades diferentes, por exemplo para subtrair o fundo ou dividir uma pela outra | Fase 1 |
| Reamostrar | Para uma grade regular ou a de outra curva, com o método de interpolação escolhido | Fase 1 |
| Remover duplicados e valores fora de faixa | Só com revisão do usuário linha a linha | Fase 1 |
| Converter unidades | Apenas conversões registradas, pela função conv (adiante) | Fase 1 |
| Dividir por categoria | Uma tabela por grupo | Depois |
| Tabela dinâmica (pivot) | Não planejada | Fora |

### Importar e exportar tabelas

- **Ler.** O SheetJS CE (Apache-2.0) lê .xlsx, .xls e .ods. Cuidado com a instalação: a página do [Libraries.io](https://libraries.io/npm/xlsx) mostra a 0.18.5 (24/3/2022) como a versão do npm, e o [aviso do CVE-2024-22363](https://cdn.sheetjs.com/advisories/CVE-2024-22363.html) diz que todas as versões até a 0.20.1 sofrem negação de serviço por expressão regular (ReDoS) e que a correção está na 0.20.2 ou mais nova, publicada na CDN oficial do SheetJS. O plano usa a 0.20.2 ou mais nova, instalada da CDN do SheetJS com versão e hash fixados, e não a do npm (0.18.5, vulnerável).
- **Isolar.** O arquivo Excel é de terceiros: a leitura roda em Worker, com limite de tamanho e de tempo (seção 4), e um arquivo malformado falha com mensagem.
- **Gravar.** O SheetJS CE grava .xlsx; se o spike F1-3 mostrar que ele não cobre formatos numéricos, larguras e várias abas, avalia-se o [ExcelJS](https://www.npmjs.com/exceljs) (MIT), cuja manutenção precisa ser verificada: a página do npm lista versões até a 4.3.0 sem datas.
- **Texto.** CSV, TSV e TXT usam o assistente de formato da seção 7, com BOM, UTF-8 e Latin-1, vírgula decimal e separadores à escolha.
- **Sempre abertos.** A exportação inclui CSV e JSON com metadados e uma aba “Metadados” no XLSX (unidades, origem e versões).
- **Licenças desta seção.** Conferidas até agora: Glide Data Grid (MIT), SheetJS CE (Apache-2.0), math.js (Apache-2.0), ExcelJS (MIT; a verificação automática da [licenses.dev](https://licenses.dev/npm/exceljs/4.3.0) não identificou a licença de uma dependência) e HyperFormula (GPLv3 ou proprietária). Antes da primeira versão pública, a verificação de licenças roda em todo o grafo de dependências (cargo-deny no Rust e uma ferramenta equivalente para o pnpm, a escolher).

### Fórmulas

As colunas calculadas e os modelos de ajuste do usuário usam a mesma linguagem, pequena e vetorial: uma fórmula age sobre a coluna inteira, termo a termo, e os nomes são os nomes curtos das colunas. No campo da coluna escreve-se só o lado direito; o nome curto da coluna é o lado esquerdo.

```text
chiT  = chi * T                          # coluna inteira, termo a termo
Tcel  = T - 273.15
invT  = 1000 / T
dchiT = deriv(chiT, T)                   # derivada numérica com passos desiguais
ok    = if(T > 2 && T < 300, chiT, nan)  # fora da faixa vira vazio
norm  = y / max(y)                       # max() devolve um número, que vale para a coluna inteira
Ecm   = conv(E_eV, 'eV', 'cm-1')         # só conversões registradas
```

**Regras da linguagem:**

- **Nomes.** Valem os nomes curtos das colunas; i é o índice da linha (a partir de 1) e n é o número de linhas. i, n, pi, nan e os nomes de função são reservados, e o app recusa esses nomes para colunas.
- **Notação.** Ponto decimal e vírgula entre argumentos, em qualquer idioma da interface; o editor avisa ao ver `0,5` e sugere `0.5`. A tabela mostra os números no formato escolhido pelo usuário (seção 2).
- **Operadores.** `+ - * / ^` (potência), comparações, `&&`, `||`, `!` e a função `if(condição, a, b)`.
- **Vazios.** Uma operação com NaN dá NaN; a constante `nan` escreve um vazio.
- **Unidades.** A linguagem não faz álgebra de unidades, de propósito, para continuar previsível. Somar ou subtrair colunas com unidades conhecidas e incompatíveis (K e Oe, por exemplo) gera aviso na fórmula, e a coluna calculada pede a unidade de saída.
- **Versão.** A linguagem tem versão (formula-v1), gravada no projeto. Mudar a semântica cria formula-v2, como o rng-v1 do gerador de números aleatórios (seção 9).

| Família | Funções (exemplos) | Observação |
| --- | --- | --- |
| Elementares | abs, sqrt, exp, ln, log10, sin, cos, tan, asin, acos, atan, atan2, sinh, cosh, tanh, floor, ceil, round, hypot | Termo a termo; domínio inválido gera erro marcado |
| Especiais | erf, erfc, gamma | Úteis em modelos de ajuste e estatística |
| Resumo da coluna | sum, mean, median, sd, min, max, count, quantile(x, p) | Devolvem um número; ignoram vazios e erros e dizem quantos. Com dois argumentos, min e max comparam termo a termo |
| Vizinhança e acumulados | shift(x, k), diff(x), cumsum(x), rolling(x, w, 'mean') | As bordas ficam vazias, não repetidas |
| Curvas (lib.curves) | deriv(y, x), integ(y, x), interp(x0, xs, ys), smooth(y, 'sg', 11, 3), normalize(y, 'max') | Os mesmos algoritmos da seção de curvas; o método fica escrito no resultado |
| Lógica | if, isnan, nan |  |
| Constantes e conversões | const('kB'), conv(x, 'Oe', 'T') | Constantes do CODATA, com a edição do projeto gravada em cada resultado (apêndice F.1, seção 25); conversões só entre unidades registradas (seção 5 e apêndice F.3) |

**Qual motor de fórmulas.** A decisão pesa três opções:

| Opção | O que as fontes dizem | Encaixe no PlotFast | Veredito |
| --- | --- | --- | --- |
| **Analisador próprio**, com avaliação vetorial | A construir | Semântica sob nosso controle (vazio, erro, versão da linguagem); sem eval; derivadas exatas por números duais para modelos de ajuste; a mesma árvore pode virar bytecode para o motor C++ | Recomendado, sujeito ao spike F1-2 |
| [math.js](https://mathjs.org/) (Apache-2.0; versão 14.5.3 no [npm](https://npmjs.com/mathjs)) | “Contains a flexible expression parser”; aceita números, números grandes, bigint, complexos, frações, unidades, strings, arrays e matrizes. A [página de segurança](https://mathjs.org/docs/expressions/security.html) diz que o parser impede o acesso ao eval e ao new Function, mas admite “unknown security vulnerabilities”, lista import, createUnit, evaluate, parse, simplify, derivative e resolve entre as funções que podem ser desativadas e recomenda rodar o parser em Worker ou processo filho que possa ser encerrado | Maduro e pronto; a velocidade em colunas de 1 milhão de linhas e a derivada exata para ajuste não foram medidas; unidades e complexos, que não usamos, ampliam a superfície | Plano B e oráculo nos testes |
| [HyperFormula](https://cdn.jsdelivr.net/npm/hyperformula@3.2.0/README.md) 3.2.0 | Planilha sem interface (“headless spreadsheet”) em TypeScript, com cerca de 400 funções; duas licenças, GPLv3 e proprietária | Resolve fórmulas por célula (A1), que não é o modelo de colunas deste plano; a GPLv3 depende da decisão da seção 24 | Descartado por ora; reavaliar só se pedirem fórmulas por célula e a licença for GPL |

O analisador próprio custa manutenção, e o plano a limita: a gramática é fixa e documentada (apêndice, seção 25), a lista de funções cresce por pedido e com teste, e math.js e NumPy entram como oráculos (dependência de desenvolvimento, fora do instalador). Se o spike F1-2 mostrar que o math.js em Worker atende velocidade, memória e derivadas, a decisão é revista por ADR (seção 20).

**Segurança e limites:**

- **Sem eval nem new Function.** O texto vira uma árvore e só as funções da lista são aceitas; não há acesso a objetos, propriedades, arquivos nem rede.
- **Em Worker, com cancelamento.** O cálculo roda em Worker com identificador e progresso (seção 4); se passar do tempo ou da memória, o Worker é encerrado. É a mesma recomendação da documentação do math.js para qualquer analisador de expressões.
- **Limites por expressão.** Comprimento do texto, profundidade da árvore e tamanho dos vetores têm teto, definido no spike F1-2, o que barra casos como pedir uma série de um trilhão de pontos.
- **Projetos recebidos.** O modo seguro (seção 4) pode manter o recálculo ligado, porque a linguagem não alcança nada fora dela; o limite de tempo continua valendo.

**Recalcular e dependências:**

- **Só o que mudou.** Cada coluna calculada guarda de quais colunas depende; ao mudar uma célula, recalculam só as afetadas, em ordem topológica.
- **Ciclos.** A dependência circular é detectada ao salvar a fórmula, e a mensagem aponta as colunas envolvidas.
- **Três modos.** Automático (padrão), manual (botão “Recalcular”) e travado, que congela o resultado depois de validado e guarda os valores.
- **Renomear com segurança.** Mudar o nome curto de uma coluna reescreve as fórmulas que a usam.

**Ajuda ao digitar:**

- **Editor com ajuda.** Destaque de sintaxe, preenchimento de nomes e funções com a equação e a unidade esperada de cada argumento.
- **Prévia antes de aplicar.** Os primeiros valores e o tempo de cálculo aparecem antes de confirmar, a lição do Plotares sobre pré-visualização (seção 3).
- **Erro com posição e sugestão.** Por exemplo: “A função lg não existe; você quis dizer log10?”, em linguagem de bancada (meta da seção 2).

### Estatística

Entra o que o dia a dia do laboratório pede: descrever, correlacionar, ajustar retas e comparar grupos, com resultados que dizem o que foi calculado.

| Grupo | O que entrega | Referência nos testes | Entrega |
| --- | --- | --- | --- |
| Descritiva | n, soma, média, mediana, desvio padrão amostral (n − 1), variância, erro padrão da média, mínimo, máximo, quartis e percentis, assimetria e curtose, com a definição escrita ao lado | NIST StRD (estatística univariada), NumPy | Núcleo e Fase 1 |
| Intervalos | Intervalo de confiança da média por t de Student | SciPy | Fase 1 |
| Correlação | Pearson e Spearman, com matriz e valor-p | SciPy | Fase 1 |
| Regressão linear e polinomial | Mínimos quadrados, também ponderados; erro padrão e intervalo dos coeficientes, R² e R² ajustado, tabela ANOVA, resíduos, bandas de confiança e de predição | NIST StRD (Wampler e Longley), SciPy | Fase 1 |
| Regressão com erro em x e y | Retas com incerteza nas duas variáveis (Arrhenius, por exemplo), pelo algoritmo de York; citação a conferir | Casos publicados do método | Fase 2 |
| Comparação de grupos | t de Welch e pareado e ANOVA de um fator; depois Mann–Whitney, Kruskal–Wallis e o pós-teste de Tukey | NIST StRD (ANOVA), SciPy | Fase 1 (t e ANOVA) e Fase 2 |
| Normalidade e atípicos | Gráfico Q–Q e Shapiro–Wilk; a regra do IQR e o teste de Grubbs só marcam | SciPy | Fase 2 |
| Distribuições | Histograma com largura de classe à escolha (Sturges, Scott ou Freedman–Diaconis) e curvas normal e lognormal ajustadas | NumPy | Fase 1 |

**Regras de apresentação:**

- **O app escreve o método.** Cada resultado traz o teste, a hipótese, o n usado (e quantos vazios e erros foram ignorados), a estimativa, o intervalo e o valor-p. Ele não escreve “significativo” sozinho.
- **Definições explícitas.** Quartis, assimetria e curtose têm mais de uma definição e as ferramentas divergem; o app grava a usada e deixa trocar.
- **Nada some sem ação do usuário.** Pontos atípicos são marcados, nunca removidos (regra da seção 9).
- **Distribuições próprias.** t, F, χ² e normal, com as inversas, implementadas por nós e testadas contra o SciPy numa grade de valores; se um teste mostrar que uma biblioteca auditada serve melhor, ela entra por ADR (seção 20).
- **Referência de teste.** A página do [NIST](https://data.commerce.gov/nist-statistical-reference-datasets-srd-140) organiza os conjuntos em estatística univariada, regressão linear (Wampler, gerados, e Longley, real), regressão não linear (entre os reais, Daniel e Wood) e análise de variância (Simon e Lesage, gerados), com valores certificados e dificuldade baixa, média ou alta. A página avisa que a dificuldade depende do algoritmo e que passar na coleção não garante acerto nos dados do usuário. A seção 9 já prevê a regressão não linear; aqui entram as outras três categorias.

### Análise de curvas (lib.curves)

A biblioteca lib.curves reúne as operações que várias técnicas compartilham e nasce neste módulo. Cada operação é um passo com parâmetros (seção 5), nunca uma cópia do dado.

| Operação | Métodos | Observações | Entrega |
| --- | --- | --- | --- |
| Interpolação e reamostragem | Linear, spline cúbica natural e PCHIP | O PCHIP preserva a monotonicidade dos dados; a grade de saída pode ser regular ou a de outra curva | Fase 1 |
| Suavização | Média móvel (a do HTML), Savitzky–Golay (janela e ordem) e LOWESS | Método, janela e tratamento das bordas ficam escritos no passo | Fase 1 |
| Derivada | Diferenças finitas com passos desiguais, ou Savitzky–Golay | Amplifica o ruído: a suavização usada aparece junto da curva | Fase 1 |
| Integral | Trapézios acumulados e integral de uma região (id da região na figura, seção 8) | A linha de base da região é declarada | Fase 1 |
| Linha de base | Âncoras com interpolação linear (a do HTML), ou polinômio e spline pelas âncoras | Métodos iterativos de mínimos quadrados assimétricos ficam para a Fase 2, com dados de IV e DRX | Fase 1 |
| Picos | Máximos ou mínimos locais com altura mínima e distância mínima (a do HTML), mais proeminência, largura à meia altura e área | Limiar automático a partir do ruído estimado, a avaliar; a polaridade (vale no IV, pico no DRX e na TG) é parâmetro | Fase 1 |
| Normalização | Pelo máximo, pela área, mín–máx ou por um ponto de referência | Registrada como passo | Fase 1 |
| FFT e filtros | Vêm com a lib.fft (RMN) | Seção 14 | Fase 4 |

**O que vem do HTML:**

- **Curva científica e curva de exibição.** O HTML separa a versão “científica” (média móvel e linha de base subtraída, usada na detecção de picos) da de exibição (escala, reforço de picos e deslocamento). O desktop mantém a separação: suavização e linha de base são passos no dado; escala e deslocamento ficam na figura.
- **Média móvel, linha de base por âncoras e detecção de picos** (movingAverage, interpolateBaseline e detectPeaks): portadas para a lib.curves com os mesmos casos de teste e depois estendidas. A detecção de hoje aceita qualquer máximo local acima de um percentual do máximo; com a linha de base deslocada e não subtraída, o ruído passa por pico. A proeminência corrige isso.
- **Derivada da TG** por interpolação quadrática local com passos desiguais: vira a função deriv e segue para o módulo TG-DTA (seção 12).

**Suavizar não entra no ajuste:** suavizar antes de ajustar correlaciona os resíduos e invalida os erros padrão (seção 9). Por isso a detecção de picos usa a curva limpa, mas o ajuste usa os dados originais, com a linha de base como parte do modelo ou subtraída por um passo declarado.

### Ajuste de curvas

O Plot genérico usa o motor e o contrato da seção 9 sem mexer neles; o que é novo aqui são os modelos e a tela. A comparação de modelos por AIC, AICc e BIC chega na Fase 2.

| Família | Forma | Uso típico |
| --- | --- | --- |
| Linear e polinomial | y = a0 + a1·x + a2·x² + ... | Calibrações e tendências |
| Potência | y = a·x^b | Leis de escala |
| Exponencial | y = c + a1·exp(−x/τ1) + a2·exp(−x/τ2), com uma ou duas componentes; crescimento e saturação | Cinética e decaimentos |
| Exponencial esticada | y = c + a·exp(−(x/τ)^β) | Decaimentos com distribuição de tempos |
| Logarítmica | y = a + b·ln(x) | Saturação lenta |
| Picos | Gaussiana, lorentziana e pseudo-Voigt, com linha de base polinomial; um ou vários picos | Espectros e difratogramas |
| Sigmoides | Boltzmann, logística de 4 parâmetros e Hill | Titulações e curvas de resposta |
| Arrhenius | ln k = ln A − Ea/(R·T), direto ou linearizado | Cinética térmica |
| Langmuir e Freundlich | Isotermas de sorção | Seção 17 |

- **Formato da seção 9.** Cada modelo traz equação, unidades, limites, referência e chutes iniciais declarados (por exemplo, amplitude = máximo − mínimo e centro = x do máximo), com dois núcleos (C++ e TypeScript).
- **Termos intercambiáveis.** Soma de exponenciais e vários picos pedem ordenação dos parâmetros por reparametrização exata (por exemplo, τ2 = τ1 + exp(δ)), para o ajuste não trocar os termos de lugar entre rodadas.
- **Picos na Fase 1.** Ajuste de um ou vários picos com chutes vindos da detecção de picos; a edição interativa (arrastar centro e largura) chega com IV e DRX, na Fase 2.

**Modelo escrito pelo usuário** (a promessa da seção 9):

1. **Digitar a equação,** por exemplo `y = c + a*exp(-x/tau)`.
2. **Reconhecer os parâmetros.** O app separa a variável (x) dos parâmetros (nomes que não são colunas nem funções) e pede unidade, limites e chute de cada um.
3. **Ver antes de ajustar.** A curva com os chutes aparece sobre os dados, e o usuário arrasta o chute no gráfico (a pré-visualização antes de aplicar, como no Plotares).
4. **Ajustar** e ler resultados, resíduos e avisos (seção 9).
5. **Salvar como modelo do projeto,** que pode ser exportado em JSON no formato da biblioteca e compartilhado pelo grupo.

Esboço ilustrativo do modelo salvo, não o esquema final:

```json
{
  "id": "user.decaimento",
  "version": "1.0.0",
  "title": { "pt": "Decaimento exponencial com base" },
  "equation": "y = c + a*exp(-x/tau)",
  "independent": [{ "name": "x", "unit": "s" }],
  "observables": ["y"],
  "parameters": [
    { "name": "c",   "unit": "u.a.", "bounds": [-1e6, 1e6] },
    { "name": "a",   "unit": "u.a.", "bounds": [-1e6, 1e6] },
    { "name": "tau", "unit": "s", "internal": "log", "bounds": [1e-6, 1e6] }
  ],
  "kernels": { "ts": "expression" },
  "formulaLanguage": "formula-v1",
  "starts": "user"
}
```

- **Derivadas exatas.** O texto vira árvore, e as derivadas em relação aos parâmetros saem por números duais (diferenciação automática de modo direto), o que dá a Jacobiana exata sem escrever derivada à mão.
- **Motor “ts”.** O modelo do usuário roda no interpretador em TypeScript, o motor “ts” do contrato; o app informa qual motor rodou e não troca em silêncio (seção 9). Proposta para depois: compilar a expressão em bytecode que o motor C++ interpreta com o tipo Jet do Ceres, para usar ajuste global e bootstrap nativos; a validar no spike 3 (seção 4).
- **Só funções ponto a ponto.** Dentro do modelo valem as funções elementares e especiais, sem sum, cumsum nem shift.
- **Funções não diferenciáveis.** abs, min, max e if geram aviso, porque o ajuste por mínimos quadrados não lineares presume resíduo diferenciável.
- **Domínio e estouro.** ln de não positivo e exponenciais enormes geram erro marcado, e o motor recusa parâmetros que produzam valores não finitos (seção 9).

### Gráficos

A tabela mostra o que o Plot genérico desenha e como o motor gráfico próprio (seção 26) o desenha; a coluna “Entrega” segue a ordem do plano, e a decisão 26.5 diz o que pode sair da Fase 1 se o calendário apertar.

| Tipo | Desenho no motor próprio | Entrega | Observação |
| --- | --- | --- | --- |
| Dispersão, linha e linha com símbolos | Canvas 2D, com decimação visual | Núcleo | O limite de pontos sai do spike 1b |
| Degraus e área | Linha em degrau e preenchimento, no Canvas | Fase 1 |  |
| Barras (agrupadas, empilhadas e horizontais) | Retângulos, no Canvas ou no SVG | Fase 1 |  |
| Barras de erro (x e y, simétricas e assimétricas) | Segmentos e travessões sobre a série | Fase 1 | A figura diz o que a barra representa |
| Histograma, 1D e 2D | Barras sobre classes calculadas com o d3-array; o 2D é um mapa de calor | Fase 1 | Com curva de distribuição ajustada |
| Caixa e violino | Quartis e densidade calculados no núcleo | Fase 1 | Com os pontos sobrepostos |
| Mapa de calor, contorno e imagem | Imagem no Canvas; contornos pelo d3-contour, em Worker | Fase 1 | Base da RMN 2D e da luminescência por temperatura |
| Q–Q e resíduos | Dispersão com linhas de referência | Fase 1 | Saem das análises |
| Ternário | Projeção própria, ainda não desenhada | Fase 2, se pedirem | No Plotly era o scatterternary; no motor próprio é trabalho novo (dedução minha) |
| 3D (superfície e dispersão) | Não previsto no motor próprio | Depois | Exigiria WebGL ou outra biblioteca, só para o 3D |
| Polar e radar |  | A avaliar | Projeção polar a avaliar no motor próprio; decide-se na primeira demanda |

- **Sem pacote de traços.** O README do Plotly.js 4.1.2 lista o pacote cartesian (1,51 MB), que traz bar, box, contour, heatmap, histogram, histogram2d, histogram2dcontour, image, pie, scatter, scatterternary e violin; o scattergl está no gl2d (1,49 MB); os traços 3D, no gl3d (1,76 MB); e o pacote completo tem 4,83 MB; isso vale para o HTML. No motor próprio não há pacote de traços para escolher: o custo de cada família entra nas semanas da seção 26 (decisão 26.5), e o motor usa cinco módulos do D3 (d3-array, d3-scale, d3-format, d3-shape e d3-contour; licença ISC, de memória, a conferir).
- **Eixos.** Linear, logarítmico e invertido, com quebra de eixo (seções 8 e 26); eixo y duplo (esquerda e direita); eixo secundário calculado por uma fórmula monótona (1000/T ao lado de T, por exemplo), com marcas escolhidas pelo app.
- **Séries por grupo.** A coluna de grupo define cor e símbolo por categoria, com a legenda montada pelo nome longo e pela unidade.
- **Barras de erro.** O app pergunta o que elas representam (desvio padrão, erro padrão ou intervalo de 95%) e escreve a resposta na legenda.
- **Ajuste na figura.** Curva do ajuste, banda de confiança ou de predição e painel de resíduos abaixo, com um clique.
- **Referências.** Linhas e regiões com id (seção 8): y = 0, uma temperatura de transição, uma faixa integrada.
- **Gráfico ligado à tabela.** A figura aponta para colunas (seção 8); mudar um dado, uma fórmula ou uma máscara redesenha.
- **Do dado ao gráfico.** Selecionar colunas e pedir “Gráfico” escolhe o tipo pela designação: X e Y dão dispersão com linha; só Y usa o índice como X; Y com erro dá barras de erro; Grupo dá uma série por categoria.

**Muitos pontos.** A decimação continua só visual (seção 8). O LTTB, atribuído pelo artigo citado abaixo a Steinarsson (dissertação de mestrado, Universidade da Islândia, 2013), escolhe em cada intervalo o ponto que forma o maior triângulo com o ponto anterior escolhido e a média do intervalo seguinte; custa O(N) e exige uma passada sequencial. O MinMaxLTTB pré-seleciona os extremos de cada intervalo (MinMax) e roda o LTTB só neles, e o [artigo](https://arxiv.org/pdf/2305.00332) relata ganho de cerca de 10 vezes sobre o LTTB, ou 30 com paralelismo. O plano:

- **LTTB por padrão,** em Worker, e MinMaxLTTB acima de cerca de 1 milhão de pontos, se o spike F1-4 confirmar o ganho.
- **Espectros** (RMN, IV e DRX) usam MinMax por coluna de pixels, para o pico mais alto nunca sumir; o LTTB não garante manter o ponto mais alto de cada intervalo. A validar no spike F1-4 com amostras reais.
- **Redecimar no zoom,** a partir dos dados completos da faixa visível; a figura mostra “N de M pontos” e, até uns 200 mil, oferece desenhar tudo.
- **Laços de histerese** (M(H)) não são funções de x: o comportamento da decimação neles é avaliado com dados reais antes de ligar por padrão.

### Resultados e tabelas para o artigo

- **Resultado é tabela.** Parâmetros, erros e intervalos formam uma tabela como as demais: podem ser plotados, copiados e exportados, e cada número tem o comando “Origem” (seção 5).
- **Incerteza no formato da revista.** O app arredonda pela incerteza (um ou dois algarismos na incerteza, à escolha) e escreve 118.0(4), 118.0 ± 0.4 ou notação científica, com o separador decimal do usuário.
- **Copiar para onde for usar.** Word (tabela HTML), LaTeX (tabular) e planilha (TSV), com unidades no cabeçalho e subscritos corretos.
- **Pacote de exportação.** Dados, tabela de resultados, figura e receita juntos (seção 5).

### Lote e receitas

- **Receita.** O processamento de uma tabela (passos, fórmulas e ajuste) vira uma receita (seção 5), que se aplica a muitas tabelas. As colunas são encontradas por nome curto ou por designação; se faltar uma, aquele item falha com mensagem e o lote continua.
- **Tabela de resultados do lote.** Uma linha por arquivo, com parâmetros, erros, R², avisos e estado (ok, aviso ou erro); é uma tabela comum, e o gráfico de parâmetro contra variável (por exemplo, τ contra temperatura) sai em um clique.
- **Controle.** Progresso, cancelamento, “reprocessar só os que falharam” e registro no painel Registro (seção 10); a identificação dos arquivos em lote segue a seção 7.
- **Tarefa do laboratório.** Receita, preset de figura e modelo de tabela de resultados empacotados juntos, a ideia do “Hub” do Plotares (seção 3). Como são conteúdos declarativos, o registro adicional de um grupo (seção 6) pode distribuí-los.

### Ideias extras

- **Digitalizador de gráficos.** Carregar a imagem de um gráfico de artigo, calibrar os eixos com pontos conhecidos e marcar os pontos, para comparar os dados do usuário com a literatura (depois da Fase 1).
- **Modo comparação.** Sobrepor medições de amostras diferentes, normalizar e empilhar com deslocamento (cascata, seção 8), com a legenda pelo nome da amostra.
- **Versões de processamento lado a lado.** Duas versões do mesmo processamento (“salvar etapas”, seção 5) comparadas na mesma figura.
- **Exemplos para aprender.** Tabelas de exemplo, abertas pelo Início, que mostram fórmulas, ajustes e uma figura pronta; elas se somam ao projeto de exemplo por técnica (seção 10).

### Fora do escopo

- **Fórmulas por célula** no estilo do Excel (A1 e intervalos), macros e tabelas dinâmicas. Regra de ouro: se uma função existe no Excel mas não serve a dados de laboratório, ela não entra.
- **Scripts** (LabTalk, Origin C e Python do Origin, seção 3): tarefas comuns não exigem script, e um módulo opcional de Python fica para fase tardia (seção 4).
- **Projetos do Origin e do SciDAVis** (.opj e similares): o usuário exporta os dados em Excel ou CSV.
- **Gráficos 3D avançados e mapas geográficos,** e edição colaborativa em tempo real (seção 2).

### Ordem de entrega da Fase 1

1. **Núcleo mínimo:** projeto .plotfast, explorador, importação de texto com assistente, tabela de leitura, gráfico de dispersão e linha, exportação de figura. Pronto quando um CSV vira figura de artigo em menos de 10 s.
2. **Tabela editável:** edição, colagem, designações, máscaras, ordenar e filtrar, operações de tabela e Excel. Pronto quando a colagem do Excel funciona e toda ação tem desfazer.
3. **Fórmulas:** analisador, grafo de dependências, funções, editor com prévia. Pronto quando a bateria de expressões iguala o oráculo e os testes de segurança passam.
4. **lib.curves e estatística:** interpolação, suavização, derivada, integral, linha de base, picos, regressão e testes. Pronto quando os casos do NIST StRD e do SciPy ficam dentro da tolerância.
5. **Ajuste:** biblioteca de modelos, modelo do usuário, contrato do serviço, resultados, resíduos e avisos. Pronto quando a recuperação de parâmetros sintéticos, o NIST StRD não linear e a concordância entre motores passam (seção 9).
6. **Gráficos avançados, lote e receitas.** Pronto quando um lote de 100 arquivos conclui, lista as falhas e gera a tabela de resultados.

### Spikes da Fase 1

As metas abaixo são do plano e ainda não foram medidas; um spike pode revisá-las com justificativa.

| # | Pergunta | Aprovado quando |
| --- | --- | --- |
| F1-1 | A tabela com Glide Data Grid aguenta 1 milhão de linhas por 10 colunas, colagem grande e leitor de tela? | Rolagem sem engasgo perceptível; colar 100 mil linhas do Excel sem travar a interface; NVDA (Windows) e VoiceOver (macOS) anunciam cabeçalho e célula; se falhar, vale o plano da tabela HTML paginada |
| F1-2 | Analisador próprio ou math.js em Worker? | 1 milhão de linhas com uma expressão de 10 operações em menos de 1 s; nenhum acesso a globais nos testes de segurança; derivadas exatas de um modelo de 6 parâmetros; erros com posição |
| F1-3 | Qual biblioteca lê e grava Excel? | SheetJS CE 0.20.2 ou mais novo, da CDN do SheetJS, lê .xlsx, .xls e .ods de exemplo (datas, várias abas, células mescladas) e grava formatos numéricos e várias abas; arquivo de 50 MB sem travar; arquivo malformado falha com mensagem. Se a gravação não bastar, avaliar o ExcelJS |
| F1-4 | A decimação visual em Worker acompanha o zoom? | 5 milhões de pontos redesenhados em menos de 100 ms depois do zoom; picos e forma conferem com o desenho completo em amostras de RMN e DRX |

### Critérios de aceite da Fase 1

| Critério | Como verificar |
| --- | --- |
| Do arquivo ao primeiro gráfico em menos de 10 s (seção 2) | Cronometrar com um CSV de 1 milhão de linhas e com arquivos de exemplo |
| Toda ação é desfazível (seção 2) | Teste automático: cada comando aplicado e desfeito deixa o projeto idêntico (hash do conteúdo) |
| Fórmulas iguais ao oráculo | Bateria de expressões comparada com NumPy (e math.js) em tolerância relativa registrada, e testes de segurança (sem eval, sem acesso a globais, limites de tempo e memória) |
| Estatística e regressão certificadas | NIST StRD (estatística univariada, regressão linear e ANOVA) e SciPy, com tolerância por caso |
| Ajuste conforme a seção 9 | Recuperação de parâmetros sintéticos em todo modelo, NIST StRD não linear e concordância entre os três motores |
| Modelo do usuário | Os exemplos (decaimento e gaussiana) recuperam parâmetros sintéticos e geram aviso ao usar abs, min, max ou if |
| Lote | 100 arquivos com 3 defeituosos terminam, listam as falhas e geram a tabela de resultados |
| Figura de artigo | Passa no preflight (seção 8) em todos os tipos de gráfico da Fase 1 |
| Acessibilidade | Teclado completo e leitor de tela na tabela (seção 10, WCAG 2.2 AA) |
| Novato em menos de 5 min (seção 2) | Teste com 5 alunos: importar, calcular uma coluna, ajustar e exportar a figura |

## 12. Módulos IV, TG-DTA e DRX

**Recomendo construir os três módulos juntos, na Fase 2, sobre a mesma espinha de trabalho (leitor, conjunto de dados, passos de processamento, picos ou ajuste, tabela de resultados e figura), e tratar o que o HTML já faz como protótipo a validar, não como código a copiar.** O HTML lê os formatos mais comuns do laboratório e desenha bem, mas a auditoria científica de 08/10/2026 registra que suavização, linha de base e modificação visual de picos de IV e DRX não foram certificadas como pré-processamento quantitativo, e que falta uma bateria analítica para área, posição e largura de picos. O desktop mantém o que já foi conferido contra o software do fabricante (o .tad da Shimadzu e o .sp do PerkinElmer), troca por versões estruturadas o que hoje é heurístico e acrescenta o que falta, cada item com um oráculo independente: etapas e onset em TG, área de DTA com calibração, eixos d e Q, Kα2, perfil de pico, Scherrer e padrão calculado a partir de um CIF em DRX.

A seção segue esta ordem: o que o HTML já tem, a arquitetura comum, cada técnica, o que muda no catálogo de formatos, a ordem de entrega com critérios de aceite e os riscos. As citações clássicas que o plano traz de memória (Savitzky e Golay, Rachinger, Caglioti, Thompson, Cox e Hastings, Kauppinen, Deacon e Phillips) valem como “a conferir” e entram no apêndice (seção 25) com essa marca até alguém checá-las na fonte.

### O que o HTML já faz e o que muda

| Técnica | Hoje no PlotFast.html | Limites conhecidos | No desktop |
| --- | --- | --- | --- |
| IV | Lê .asc (marcador #DATA), .sp do PerkinElmer (binário PEPE, conferido contra o .asc do mesmo ensaio), JCAMP-DX (##FIRSTX, ##LASTX e ##XYDATA, um Y por linha, vírgula decimal), texto no estilo QUINOX e ATR e tabela colada (duas colunas, σ opcional). Média móvel, linha de base por âncoras com interpolação linear, detecção de picos com platôs (mínimos em transmitância, máximos em absorbância), empilhamento com escala e deslocamento e o “reforço seletivo de picos” | O .sp é lido por heurística (procura o número de pontos no cabeçalho e lê os últimos NPoints × 8 bytes como float64); o JCAMP não trata ##XFACTOR, ##YFACTOR nem compressão (ASDF, SQZ, DIF); só há média móvel; o reforço multiplica a curva exibida por gaussianas; nada disso foi certificado como pré-processamento quantitativo | Analisador estruturado do .sp, JCAMP completo, passos com parâmetros gravados, Savitzky–Golay, ALS, correção de ATR e tabela de picos com área e largura; o reforço vira realce, marcado como tal |
| TG-DTA | Lê o .txt do DTG-60 e DTG-60H da Shimadzu (marcador \[Data\]; tempo, temperatura, DTA e TGA, com DrTGA opcional) e o .tad binário do TA-60 (blocos de float32 por grandeza, conferidos contra o .txt do mesmo ensaio). Massa inicial pelo cabeçalho (Sample Weight), senão pelo primeiro ponto, senão pelo usuário; massa em % = 100·m/m0; DTG do instrumento ou calculada por interpolação quadrática em malha não uniforme, com lacunas marcadas e a origem sinalizada; TG, DTA e DrTGA em eixos separados; exclusão de pontos com recálculo da derivada | Sem etapas, onset, resíduo, taxa de aquecimento, linha de base ou área de DTA; metadados do .tad não mapeados; só Shimadzu. A derivada por secante, que a auditoria mostrou errada em malha não uniforme (3 em vez de 2 para y = x² em x = 0, 1 e 3), já foi trocada | As análises que faltam, leitores de outros fabricantes por perfis, calibração e cinética, mantendo a distinção entre derivada do instrumento e derivada calculada |
| DRX | Lê texto de duas ou três colunas (.scn, .xy, .dat, .tsv, .xye; a terceira coluna vira incerteza) e o .hkl do Mercury (h k l d F² multiplicidade), convertendo d em 2θ = 2·asin(λ/2d) com o fator de Lorentz-polarização (1 + cos²2θ)/(sin²θ·cosθ) e desenhando barras; λ informada pelo usuário (sugestão 1,54056 Å); picos, suavização, linha de base e empilhamento comuns à IV; eixo sem presumir Cu Kα | Ignora a λ da primeira linha do .xye; não trata Kα2; sem eixos d e Q, Scherrer, ajuste de perfil nem padrão calculado a partir de CIF; só texto, nenhum binário de fabricante | Leitores binários, eixos d e Q, Kα2, ajuste de perfil, Scherrer, Williamson–Hall, parâmetros de rede, padrão calculado de CIF e comparação com padrões |

O HTML não guarda uma sessão reimportável de IV, TG-DTA ou DRX (a auditoria aponta a falta de restauração completa de sessão; a verificação no código fica para o início da Fase 2). A migração é reabrir os arquivos brutos, que o app reconhece e plota em segundos (seção 7); marcas manuais feitas no HTML (âncoras de linha de base, picos marcados, pontos excluídos) precisam ser refeitas.

### Entrega por marco

Cada módulo tem versão própria (seção 6). Os marcos abaixo ordenam a Fase 2 por valor para o usuário; a seção 22 dá as datas e pode mover qualquer item do marco 2.3 para versões menores seguintes.

| Marco | IV (plotfast.ir) | TG-DTA (plotfast.tga) | DRX (plotfast.xrd) |
| --- | --- | --- | --- |
| 2.1 Paridade e base | Leitores de .sp (estruturado), .asc, JCAMP-DX completo e texto; recorte, tipo de sinal, linha de base por âncoras, média móvel, picos, empilhamento e figura | Leitores da Shimadzu (.tad e .txt); massa de referência; DTG do instrumento e calculada; exclusão de pontos; figura de TG, DTG e DTA | Leitores de texto e .hkl do Mercury; eixo 2θ; picos; empilhamento; barras do .hkl; figura |
| 2.2 Análises novas | ATR, ALS, Savitzky–Golay e derivadas, normalização, subtração espectral e tabela de picos com área e largura | Etapas de perda de massa (onset ISO e ASTM, Δm, resíduo), taxa de aquecimento, correção de branco, eventos de DTA e interpretação estequiométrica | Eixos d e Q, Kα2, fundo, ajuste de perfil, largura instrumental, Scherrer, Williamson–Hall e padrão calculado de CIF |
| 2.3 Ampliação | Leitores de OMNIC e OPUS (com amostra), compensação atmosférica, deconvolução de bandas e busca em biblioteca do usuário | Leitores da Netzsch, TA, Mettler e PerkinElmer; calibração de temperatura e de sensibilidade; cinética isoconversional | Leitores binários (Bruker, Rigaku, Panalytical); parâmetros de rede; comparação com padrões (COD); séries in situ |

### Arquitetura comum aos três módulos

**Regras que valem para os três módulos:**

- **Cada número tem origem.** O comando “Origem” (seção 5) mostra o arquivo bruto, a versão do leitor, os passos com seus parâmetros, o modelo e o motor.
- **Medido, processado e realçado não se misturam.** Medido é o que o leitor trouxe e nunca muda. Processado é o resultado dos passos registrados (linha de base, suavização, normalização) e é o único que alimenta análises e tabelas de resultados. Realce é uma transformação só para ver. O “reforço seletivo de picos” do HTML passa a ser um realce: fica marcado na legenda, o preflight (seção 8) avisa na exportação, o texto de Métodos o declara e nenhuma análise o usa. Isso atende ao pedido da auditoria por uma distinção clara entre dados medidos, transformados e usados em cálculo.
- **Nenhum passo decide sozinho.** Não há atribuição automática de picos, escolha silenciosa de definição de onset ou exclusão automática de pontos; a exclusão é manual, reversível e registrada, como na seção 9.
- **O método vai junto com o resultado.** A tabela de Scherrer traz K, λ e o tipo de largura; a de etapas, a definição de onset; a de DTA, se há calibração; a de linha de base, o algoritmo e seus parâmetros.
- **Leitor honesto.** O relatório de leitura e a coluna Situação (sem amostra, experimental ou validado) da seção 7 valem para todo formato; um formato sem amostra nunca aparece como suportado.
- **Um só motor de ajuste.** Picos, bandas e perfis usam o contrato da seção 9, com os mesmos avisos de identificabilidade; por isso IV, TG-DTA e DRX dependem da lib.curves e da lib.fit (seção 6).

**Colunas canônicas e metadados:**

| Técnica | Colunas do conjunto de dados | Metadados que o leitor procura |
| --- | --- | --- |
| IV | número de onda (cm⁻¹); sinal em transmitância (% ou fração) ou absorbância; σ opcional | Equipamento e software, data, resolução, número de varreduras, acessório (ATR, pastilha de KBr), tipo de sinal e unidade do eixo |
| TG-DTA | tempo (s); temperatura (°C); massa (mg); DTA (µV ou mW); DTG do instrumento, opcional | Massa inicial, nome da amostra, programa de temperatura (segmentos e taxa), atmosfera e vazão, cadinho, referência, data |
| DRX | 2θ (°); intensidade (contagens ou contagens por segundo); σ opcional | Comprimento de onda (Kα1, Kα2 e razão), passo, tempo por passo, fendas (fixas ou variáveis), geometria, temperatura da câmara, data |

### IV: leitores

| Formato | Plano | Fonte e cuidado |
| --- | --- | --- |
| PerkinElmer .sp | Analisador estruturado, no lugar da heurística do HTML: o arquivo abre com PEPE e uma descrição fixa e segue uma árvore de blocos tipados em little-endian (bloco raiz de identificador 120, cabeçalho de 6 bytes por bloco, com números, textos e vetores de float64) que o leitor percorre | [nirs4all-formats](https://nirs4all-formats.readthedocs.io/en/stable/formats/perkin-elmer.html) (a confirmar contra os arquivos reais). Arquivos do Spectrum 10 podem trazer blocos finais extras, e os blocos de eixo tipados valem mais que a faixa do rodapé. O leitor [specio](https://specio.readthedocs.io/en/latest/format_sp.html) serve de referência (BSD de 3 cláusulas, segundo a página do PyPI, lida em 29/11/2026; apêndice H.5) |
| PerkinElmer .asc | Texto com marcador #DATA, como no HTML | Oráculo do .sp: o mesmo ensaio exportado pelo software do fabricante |
| JCAMP-DX (.jdx, .dx) | Analisador próprio e completo (abaixo) | [Norma do IV](https://iupac.org/wp-content/uploads/2021/08/JCAMP-DX_IR_1988.pdf) |
| Texto genérico, QUINOX e ATR com cabeçalho ##, tabela colada | Assistente de formato (seção 7) | O HTML já lê esses casos |
| Thermo OMNIC (.spa, .spg) | Sem amostra; só com arquivo real | Começa com “Spectral Data File”; tabela de chaves de 16 bytes (chave 02, cabeçalho espectral; chave 03, intensidades em float32), segundo o [nirs4all-formats](https://nirs4all-formats.readthedocs.io/en/stable/formats/nicolet-omnic.html). Referências abertas existem (SpectroChemPy, spa-on-python); licenças a conferir |
| Bruker OPUS (.0, .1, .2, .dpt) | Sem amostra; só com arquivo real | [brukeropusreader](https://software.mcgoron.com/Lab_NHMFL/brukeropusreader/src/branch/master/README.md) (LGPLv3, Python) e opusreader2 (R) como referência de leitura, sem copiar código |
| Agilent (.asp, .a2r) | Sem amostra | Listado pelo Spectragryph (seção 7) |

**Analisador JCAMP-DX próprio.** A norma do IV é de McDonald e Wilks (Applied Spectroscopy 42(1), 1988, p. 151; versão 4.24), e a IUPAC mantém o formato em evolução ([Chemistry International](https://publications.iupac.org/ci/2006/2803/pac5_7803x0613.html)). O analisador trata:

- **Registros:** ##TITLE, ##XUNITS e ##YUNITS, ##FIRSTX, ##LASTX, ##NPOINTS, ##FIRSTY, ##XFACTOR e ##YFACTOR, ##RESOLUTION e ##DELTAX, ##XYDATA, ##XYPOINTS, ##PEAK TABLE e ##PEAK ASSIGNMENTS.
- **Compressões:** decimal puro (AFFN) e as formas comprimidas ASDF (PAC, SQZ, DIF, DUP e DIFDUP), inclusive o valor de verificação no início da linha seguinte, no modo DIF (a conferir no texto da norma).
- **Unidades e fatores:** X e Y reconstruídos com os fatores do arquivo (o HTML reconstrói X de forma linear, sem fatores), com recusa clara quando ##NPOINTS não bate com o número de valores lidos.
- **Exportação:** o app também escreve JCAMP-DX, para o “exportar de volta” da seção 7, e o ciclo escrever e ler é um teste.
- **Licença:** o leitor mais usado em JavaScript, o jcampconverter, está na versão 12.5.0 sob [CC BY-NC-SA 4.0](https://cdn.jsdelivr.net/npm/jcampconverter@12.5.0/README.md), que proíbe uso comercial; por isso o plano **não** o empacota e escreve o analisador a partir da norma. O pacote só serviria como oráculo local de desenvolvimento, fora do que se distribui, e se a licença permite esse uso fica para a consulta jurídica da seção 23.
- **Corpus de teste:** arquivos exportados pelos equipamentos do laboratório, arquivos gerados pelo próprio app e, se a licença permitir, a base de IV em fase gasosa do NIST e da EPA em JCAMP-DX (SRD 35; condições de redistribuição a verificar).

### IV: passos de processamento

Cada passo é uma função pura do dado anterior, com versão e parâmetros gravados (seção 5), e todos têm prévia sobre o gráfico antes de aplicar.

| Passo | O que faz | Parâmetros gravados | Cuidados |
| --- | --- | --- | --- |
| Recorte | Limita a faixa de número de onda | Mínimo e máximo | O dado bruto continua inteiro |
| Tipo de sinal | Converte transmitância em absorbância, A = −log10(T) com T em fração, ou A = 2 − log10(%T) | Direção; fração ou % | Recusa T ≤ 0 e avisa T acima de 100 %. Exemplos de teste: 50 %T dá A = 0,301; 10 %T, 1; 1 %T, 2 |
| Correção de ATR | Compensa o fato de a profundidade de penetração crescer com o comprimento de onda, o que realça as bandas de baixo número de onda | Índice do cristal (n1), ângulo, índice da amostra (n2) | A profundidade depende de comprimento de onda, ângulo, n1 e n2; valores típicos: diamante 2,4, germânio 4,0, amostra 1,5, a 45° ([Specac](https://specac.com/application-note/depth-of-penetration-for-atr-measurements/), que avisa que as fórmulas costumam ser mal reproduzidas e remete a Harrick, 1965). A correção simples entra no marco 2.2; a avançada, que também remove a dispersão anômala ([Essential FTIR](https://essentialftir.com/advancedATR.html) cita Bertie), fica para depois, com validação contra espectros de referência |
| Linha de base | Âncoras manuais (interpolação linear ou spline), polinômio iterativo e ALS (mínimos quadrados assimétricos) | Método, âncoras ou parâmetros, faixa | O app mostra a linha de base sobre o dado e o espectro corrigido, e grava os parâmetros (abaixo). Em transmitância o desvio de base é multiplicativo: o app divide pela linha de base em vez de subtrair, ou pede antes a conversão para absorbância |
| Normalização | Pelo máximo, pela área, por uma banda de referência ou pela norma do vetor | Método, faixa de referência, fator aplicado | Normalizar pelo máximo muda as intensidades relativas; o fator fica na tabela |
| Suavização e derivada | Savitzky–Golay (janela, grau, ordem da derivada) e média móvel, mantida por paridade com o HTML | Janela em pontos e em cm⁻¹, grau, ordem | Avisa se a janela é menor que a resolução do espectro (inútil) ou larga demais frente às bandas (distorce) |
| Subtração espectral | A − k·B, com k escolhido pelo usuário ou por mínimo do resíduo numa faixa | B, k, faixa | Solvente, vapor de água, CO₂; k fica gravado. Se as grades de número de onda diferem, B é reamostrado na grade de A por interpolação linear, e isso também fica registrado |
| Compensação atmosférica | Ajusta espectros de referência de vapor de água e CO₂ e os subtrai | Referências, faixas, coeficientes | Marco 2.3 |
| Deconvolução de bandas | Ajuste de várias bandas (gaussiana, lorentziana, pseudo-Voigt) com linha de base, pelo contrato da seção 9 | Modelo, chutes, limites | A segunda derivada e a autodeconvolução de Fourier (Kauppinen e colegas, 1981, a conferir) só sugerem chutes; o app avisa quando as bandas não se separam (identificabilidade) |
| Conversão de eixo | cm⁻¹, µm e nm | Unidade | λ (µm) = 10 000 / ν (cm⁻¹) |

**Linha de base por ALS.** O método é o de Eilers e Boelens (“Baseline correction with asymmetric least squares smoothing”, relatório do Leiden University Medical Centre, 2005): uma curva suave que pesa os pontos acima dela por p e os demais por 1 − p. O [Origin](https://docs.originlab.com/app/baseline-with-als/) usa, por padrão, p = 0,001 (de 0 a 1), limiar 0,05, fator de suavidade log λ = 4 (típico de 2 a 9) e 10 iterações. Esses valores servem de ponto de partida, não de verdade: a suavidade depende do número de pontos e da escala do espectro, então o app mostra a linha de base ao vivo e o spike F2-6 mede a robustez em espectros reais de IV e DRX contra a linha de base manual. SNIP (clipping iterativo de picos), muito usado em DRX, entra como segunda opção se o spike indicar (citação a conferir).

### IV: picos, atribuição e figura

- **Picos.** A detecção segue o HTML (limiar em % da faixa, distância mínima, platôs; mínimos em transmitância e máximos em absorbância, pelo passo Tipo de sinal) e acrescenta a proeminência. O centro é refinado por ajuste local (parábola ou pseudo-Voigt) com a incerteza do ajuste.
- **Tabela de picos.** Número de onda, intensidade, largura a meia altura, área (integrada sobre a linha de base ou do ajuste), atribuição (texto livre ou da régua) e observação. É uma tabela comum: dá para plotar, copiar e exportar (seção 11).
- **Régua de grupos funcionais.** Uma tabela própria em JSON, com faixa (cm⁻¹), grupo e modo de vibração, intensidade típica e fonte citada em cada linha. Não se copiam tabelas de livros: cada linha nasce de uma fonte citada e é conferida por um pesquisador da área antes de entrar. Ao clicar num pico, o app lista as faixas que o contêm e deixa o usuário escolher; nunca atribui sozinho.
- **Química de coordenação.** Um assistente de carboxilatos calcula Δν = ν\_as(COO⁻) − ν\_s(COO⁻) entre dois picos escolhidos e o compara com o Δν do sal iônico do mesmo ligante, informado pelo usuário, segundo o critério de Deacon e Phillips (Coordination Chemistry Reviews, 1980; a conferir). É regra empírica, não prova, e o app diz isso ao lado do resultado.
- **Padrão de comprimento de onda.** O perfil do equipamento pode guardar a verificação com filme de poliestireno (há material certificado do NIST; a confirmar a referência do material e os valores de banda certificados).
- **Figura.** Eixo de número de onda invertido (4000 a 400 cm⁻¹ por padrão), rótulo “Transmitância (%)” ou “Absorbância (u.a.)” pelo tipo de sinal, espectros empilhados com deslocamento, picos rotulados com número de onda e atribuição, regiões sombreadas, quebra de eixo para saltar uma faixa sem interesse e insert da região de impressão digital (seções 8 e 26).
- **Biblioteca do usuário (marco 2.3).** Espectros de referência do próprio usuário, comparados por correlação depois de recorte e normalização; sem biblioteca comercial. Bibliotecas abertas entram só com a licença verificada.

### TG-DTA: leitores por fabricante

A Shimadzu já está validada no HTML. Para os demais fabricantes, as fontes consultadas mostram o que esperar, mas só uma amostra real fecha o perfil de instrumento (seção 7).

| Fabricante e software | Formatos | O que as fontes dizem | Situação inicial |
| --- | --- | --- | --- |
| Shimadzu (TA-60, DTG-60 e DTG-60H) | .tad binário e .txt com \[Data\] | Validados no HTML, o .tad contra o .txt do mesmo ensaio | Validado |
| NETZSCH (Proteus) | Binários .ngb-ss3 (amostra), .ngb-bs3 (linha de base) e .ngb-ds3 (amostra com correção); texto exportado | O [pyngb](https://pypi.org/project/pyngb) lê os três binários (licença MIT, não oficial, estágio Alpha, versão 0.6.1) com um tokenizador de gramática de registros e exporta Parquet, CSV e JSON. Para o texto exportado, o [pyTGA](https://pytga.readthedocs.io/en/latest/notebooks/parsing.html) descreve cabeçalho de chave e valor (34 linhas a saltar), separador ponto e vírgula, ponto decimal, etapas vindas das entradas Segment e apenas massa relativa, com a absoluta calculada pela massa da amostra | Sem amostra (texto); experimental (binário, se o spike F2-2 aprovar) |
| TA Instruments (TRIOS e Q500) | Excel (.xls, com a aba Details), texto do TRIOS e do Q500 | pyTGA | Sem amostra |
| Mettler Toledo (STARe) | Texto exportado | pyTGA: o arquivo não traz método nem calibração, e as etapas são manuais | Sem amostra |
| PerkinElmer (Pyris) | Texto exportado, em seções (método, calibração, registro e perfil) | pyTGA: as etapas vêm das seções | Sem amostra |
| Setaram e outros | Conforme o software | O [pkynetics](https://pkynetics.readthedocs.io/en/latest/modules/data_import/tga_importer.html) lista importadores de TA, Mettler, Netzsch e Setaram, com saída em K, min, mg e % de massa | Sem amostra |
| Texto genérico | Três colunas ou mais (tempo, temperatura e sinal) | O Kinetics Neo aceita ASCII do usuário com pelo menos 3 colunas e 50 linhas, um arquivo por taxa de aquecimento, e exige que as unidades combinem com as da janela ([NETZSCH](https://kinetics.netzsch.com/en/learn/import-of-user-defined-data)) | Assistente de formato |

O pyngb e o pyTGA são em Python e servem de referência e de oráculo, não de dependência: o app não leva Python. A licença MIT do pyngb permite portar a lógica com atribuição. Como o pyngb não é oficial e está em estágio Alpha, o leitor do .ngb nasce como experimental, com fuzzing (seção 19) e a versão do leitor gravada em cada conjunto de dados.

### TG-DTA: massa, branco e programa de temperatura

- **Massa de referência.** Vale a prioridade do HTML: Sample Weight do cabeçalho, depois o primeiro ponto de TG, depois o valor digitado. O desktop acrescenta a massa em uma temperatura escolhida (por exemplo, depois da secagem, para tirar o solvente adsorvido da conta) e avisa quando a massa do cabeçalho e a do primeiro ponto diferem mais que um limite (sugestão inicial de 1 %, a calibrar). Toda tabela de resultados diz a qual massa as porcentagens se referem.
- **Branco e empuxo.** O empuxo e o atrito do fluxo de gás distorcem a curva de TG, e a correção padrão é uma corrida em branco, com cadinhos vazios e as mesmas condições, subtraída da corrida da amostra; a NETZSCH oferece ainda uma linha de base calculada, a [BeFlat](https://analyzing-testing.netzsch.com/en/application-literature/beflat-what-is-it) (a partir do Proteus 7.0, em alguns modelos). O passo Subtrair branco escolhe o conjunto de dados do branco, interpola-o na grade da amostra e confere o programa (taxa, gás, vazão e cadinho); se diferirem, avisa e não recusa. Em arquivos .ngb o app registra qual correção o fabricante aplicou (a confirmar com amostras).
- **Programa de temperatura.** Os segmentos vêm do arquivo quando existem (a NETZSCH os traz) e, senão, são detectados pela inclinação de T(t): ajuste linear por janela, com isoterma quando a inclinação fica abaixo de um limite. A tabela de segmentos tem tipo (dinâmico ou isotérmico), temperaturas inicial e final, taxa β com a incerteza do ajuste, duração e atmosfera.
- **Atraso térmico.** A temperatura registrada é a do termopar do equipamento, e em taxas altas a da amostra difere; as temperaturas de etapa dependem de β. Por isso toda tabela de etapas leva β, e o app compara a β medida com a nominal do arquivo.
- **Atmosfera e cadinho.** Ficam nos metadados da medição e alimentam o parágrafo de Métodos (seção 5).

### TG-DTA: DTG, etapas e interpretação

**DTG.** O conjunto de dados guarda duas colunas, a do instrumento (DrTGA) e a calculada, e o gráfico diz qual desenha. A derivada calculada usa três pontos em malha não uniforme, que é a derivada da parábola que passa por eles e dá o valor exato em qualquer polinômio de grau 2; o caso da auditoria (x = 0, 1 e 3, y = x²) tem de dar 2 no ponto central, e a secante antiga dava 3. Lacunas e tempos repetidos viram NaN com aviso, nunca zero silencioso. Para suavizar, o app reamostra em grade uniforme de temperatura (passo gravado) e aplica Savitzky–Golay com a janela em °C, o que torna comparáveis corridas de taxas diferentes. As unidades são mg/min, %/min (padrão para etapas) e %/°C, e o rótulo do eixo diz qual.

**Etapas de perda de massa.** O app propõe candidatos pelos picos da DTG com proeminência acima de um limiar (sugestão inicial: três vezes o desvio do ruído medido fora das etapas, ajustável) e o usuário arrasta os limites no gráfico, objetos com id (seção 8). Cada etapa recebe as grandezas abaixo, e o resultado diz qual definição de onset foi usada.

| Grandeza | Definição | Fonte |
| --- | --- | --- |
| Onset extrapolado | Interseção da linha de base na massa de início da etapa com a tangente no ponto de maior inclinação (o máximo da DTG) | ISO 11358-1, segundo o [glossário da NETZSCH](https://analyzing-testing.netzsch.com/en/know-how/glossary/thermal-stability) |
| Onset do primeiro desvio | Primeira temperatura em que a curva se afasta da linha de base antes do evento, olhando a faixa de 1 a 2 % de massa | ASTM E2550 ([ASTM](https://store.astm.org/e2550-17.html)); o app pede o limite de desvio (por exemplo, 0,1 % ou três vezes o ruído) e o grava |
| Temperatura de pico da DTG | Máximo do módulo de dm/dt na etapa | Convenção comum |
| Endset extrapolado | Interseção da tangente no ponto de maior inclinação com a linha de base final | Espelho do onset (a conferir) |
| Temperatura em x % de perda | Temperatura em que a massa perdeu x % (por exemplo, 5 % ou 10 %), em relação à massa de referência | Convenção comum; depende da massa de referência |
| Δm da etapa | Diferença entre platôs horizontais (padrão) ou entre tangentes, em mg e em % | O resultado diz qual |
| Resíduo | Massa na temperatura final escolhida, em mg e em % | — |

O escopo da ASTM E2550 é a temperatura em que o material começa a se decompor ou reagir, do ambiente até 800 °C, em qualquer atmosfera, e a norma não serve sozinha para fixar uma temperatura segura de operação; a NETZSCH lembra que o método de estabilidade térmica não vale para sublimação nem evaporação. O app repete essas ressalvas junto da tabela.

**Interpretação estequiométrica, nunca automática.** O usuário escolhe um fragmento candidato (H₂O, CO, CO₂, NH₃, HCl ou uma fórmula digitada) e o app calcula, a partir da massa molar da amostra (fórmula na seção 5), quantos mols do fragmento saem por mol do composto:

```text
n = Δm(%) · M / (100 · M_fragmento)
resíduo esperado (%) = 100 · ν · M_produto / M
```

O app mostra n ao lado do inteiro ou meio inteiro mais próximo e avisa quando a distância é grande. A incerteza de Δm vem da dispersão dos platôs escolhidos, e a da massa molar e a da calibração da balança não se propagam sozinhas (regra da seção 9). A atribuição é sempre do usuário.

O teste de referência é o oxalato de cálcio monoidratado, o exemplo clássico de TG, que se decompõe em três etapas. Os valores abaixo foram calculados para o plano com M(CaC₂O₄·H₂O) = 146,111 g/mol e as massas atômicas Ca 40,078, C 12,011, O 15,999 e H 1,008 (a conferir com a tabela da IUPAC); as faixas de temperatura dependem de atmosfera e taxa e não entram no teste.

| Etapa | Fragmento perdido | M do fragmento (g/mol) | Perda esperada (% da massa inicial) | Resíduo depois da etapa (%) |
| --- | --- | --- | --- | --- |
| 1 | H₂O | 18,015 | 12,33 | 87,67 (CaC₂O₄) |
| 2 | CO | 28,010 | 19,17 | 68,50 (CaCO₃) |
| 3 | CO₂ | 44,009 | 30,12 | 38,38 (CaO) |

### TG-DTA: eventos de DTA e calibração

**O que o DTA mede.** O DTA registra a diferença de temperatura entre amostra e referência (no DTG-60, em µV), não o fluxo de calor; por isso a área de um pico é uma grandeza em µV·s, e só uma calibração a converte em joules. Quando o arquivo já traz fluxo de calor (mW ou mW/mg), a área dá J/g com a calibração do próprio fabricante, e o perfil de instrumento marca isso.

**Eventos de DTA.** Cada evento tem linha de base (reta ou spline entre pontos antes e depois), temperatura de onset extrapolado (a convenção usual para fusão de substâncias puras; a conferir contra a ASTM E794), temperatura do pico, temperatura final, altura e área por massa. O sentido exotérmico (para cima ou para baixo) varia entre equipamentos: o perfil o guarda (a confirmar com a amostra da Shimadzu), a figura mostra “exo ↑” ou “exo ↓” e o app nunca inverte em silêncio. O app também destaca, sem rotular, eventos de DTA sem etapa de TG na mesma faixa (candidatos a fusão ou transição de fase) e etapas de TG sem evento de DTA.

**Calibração.** A estrutura de dados entra no marco 2.1 e o fluxo completo no 2.3.

- **Temperatura.** O usuário mede o onset de pelo menos três padrões que cobrem a faixa de uso, com a mesma taxa, o mesmo gás e o mesmo cadinho das amostras. O app ajusta uma correção (linear ou quadrática) T verdadeira = f(T medida) e a guarda no perfil do equipamento, com data e condições. O passo Correção de temperatura a aplica.
- **Sensibilidade do DTA.** K(T) = ΔH de referência × massa ÷ área medida (J por µV·s), com um valor por padrão e interpolação entre eles.
- **Sem calibração, sem joules.** A temperatura sai como medida e a entalpia não é calculada; o app mostra µV·s/mg com o rótulo “sem calibração”.
- **Validade.** O perfil guarda a data, e o app avisa quando a calibração é mais antiga que o intervalo definido pelo laboratório (sugestão inicial de 12 meses).
- **TG.** Calibração de massa com massas certificadas e de temperatura com padrões de ponto de Curie (por exemplo, a ASTM E1582, a conferir).

Os padrões de fusão abaixo vêm da nota técnica [TN-11 da TA Instruments](https://www.tainstruments.com/pdf/literature/TN11.pdf), que lista ainda Te, Sb, Mg, KBr, NaCl, Ag, Cu, Ni, Co, Fe e Pd. Servem de exemplo e de dado de teste; antes de entrar no app, cada valor é conferido com o certificado do padrão que o laboratório tem em mãos.

| Padrão | Fusão (°C) | ΔH de fusão (J/g) | Observação |
| --- | --- | --- | --- |
| Índio | 156,5985 | 28,57 ± 0,17 | — |
| Estanho | 231,928 | 60,6 ± 0,2 | — |
| Zinco | 419,527 | 108 ± 0,6 | Segundo a nota, não aquecer acima de cerca de 430 °C em cadinho de alumínio, por formação de liga |
| Alumínio | 660,325 | 400,1 ± 4,7 | — |
| Ouro | 1064,18 | 63,72 ± 2,1 | — |

### TG-DTA: cinética e figuras

**Cinética isoconversional (marco 2.3).** O usuário agrupa as corridas da mesma amostra em taxas diferentes, um conjunto de dados por taxa, num conjunto de corridas, como faz o [Kinetics Neo](https://kinetics.netzsch.com/en/features/model-free-analysis).

- **Conversão.** α = (m₀ − m)/(m₀ − m\_f) numa janela de etapa escolhida, para cada corrida.
- **Métodos sem modelo.** Friedman (diferencial), Ozawa–Flynn–Wall e Kissinger–Akahira–Sunose (integrais) e, depois, Vyazovkin (avançado). Os métodos de valor único (Kissinger pelo pico, ASTM E698 e E1641) entram em seguida.
- **Pressupostos à vista.** Uma única equação cinética a cada conversão constante; reações paralelas dão uma energia de ativação média; a ASTM E1641-23 presume decomposição de primeira ordem, normalmente entre 400 e 1300 K, em materiais com perda de massa suave e contínua e um único máximo de taxa ([ASTM](https://store.astm.org/e1641-23.html)). As recomendações do comitê de cinética da ICTAC (Vyazovkin e colegas, Thermochimica Acta, 2011; volume e páginas a confirmar) orientam o número de taxas (pelo menos três, a conferir) e as ressalvas.
- **Saída.** Ea(α) com o intervalo da regressão, R² por α e o aviso de que a variação de Ea com α indica processo de várias etapas, não um mecanismo.
- **Oráculo.** Dados sintéticos de primeira ordem, gerados por integração numérica com A e Ea conhecidos em quatro taxas; os três métodos precisam recuperar Ea dentro de uma tolerância a definir.

**Figuras de TG-DTA:**

- **Painéis.** TG (% ou mg) com a DTG no eixo secundário e o DTA em um painel abaixo, com o mesmo eixo de temperatura; eixo em °C, K ou tempo.
- **Etapas.** Rótulos de Δm, linhas de onset e de linha de base como objetos com id (seção 8), e um insert para a faixa de 1 a 2 % usada no onset da ASTM E2550.
- **Corridas.** Várias taxas sobrepostas, com traço e marcador diferentes, e a legenda “DTG calculada” ou “DTG do instrumento”.
- **Sentido do DTA.** A seta “exo ↑” ou “exo ↓” faz parte da figura e passa no preflight.

### DRX: leitores, metadados e eixos

O HTML lê apenas texto. O desktop acrescenta os formatos dos fabricantes em camadas, cada uma com a sua situação (seção 7).

| Camada | Formatos | Plano |
| --- | --- | --- |
| 1. Texto | .xy, .xye, .csv, .dat, .txt, .scn, .tsv e o .hkl do Mercury | Perfil declarativo e assistente de formato (seção 7); passa a ler a λ da primeira linha do .xye quando existir |
| 2. Binários e XML dos fabricantes | Bruker (.raw, .uxd e .brml), Rigaku (.ras e .rasx), Malvern Panalytical (.xrdml), Philips (.rd e .udf), GSAS (.gsas, .gsa, .fxye, .gda), FIT2D (.chi) e CIF de pó | Primeira camada sobre o geddes, se o spike F2-1 aprovar; xylib e Profex como referência |
| 3. Referências de desenvolvimento | xylib, GSAS-II, xrayutilities | Só para comparar saídas; nenhum código é copiado |

**geddes.** É uma biblioteca em Rust, com ligações para Python e Node, sob licença MIT, na versão 1.0.1 (24/10/2026) e de um único mantenedor. Lê texto genérico (.xy, .xye, .csv, .dat, .txt), GSAS (.gsas, .gsa, .fxye, .gda, .raw), Bruker (.raw, .uxd, .brml), Rigaku (.ras, .rasx), Malvern Panalytical (.xrdml), FIT2D (.chi) e CIF de pó, a partir de um caminho ou de bytes ([PyPI](https://pypi.org/project/geddes/), [docs.rs](https://docs.rs/crate/geddes/0.2.0), versão 0.2.0 da documentação). As páginas consultadas não trazem validação nem limites e não citam WebAssembly. Como os leitores binários rodam em TypeScript ou WebAssembly (seção 7), o spike F2-1 decide se o geddes entra como dependência (compilada para WebAssembly ou como processo auxiliar nativo), se é bifurcado ou se o app escreve os leitores próprios com ele como referência. Em qualquer caso, um formato só fica validado com arquivo do fabricante e comparação ponto a ponto com a exportação do software.

**xylib.** Biblioteca em C++11 sob LGPL (2.1 ou posterior; a conferir), versão 1.6 de 08/09/2020, que lê pdCIF, UXD e RAW (versões 1 a 4) da Siemens e da Bruker, UDF e RD da Philips, XRDML da PANalytical, DAT da Rigaku, CPI da Sietronics e outros ([GitHub](https://github.com/wojdyr/xylib)). Pela LGPL, fica só como oráculo de desenvolvimento, fora do que se distribui.

**Metadados que o leitor procura:**

| Metadado | Por que importa | Cuidado |
| --- | --- | --- |
| Comprimento de onda (Kα1, Kα2 e razão, ou feixe monocromático) | Base de d e Q, de Kα2 e do padrão calculado | Vem do arquivo; sem ele, o usuário escolhe numa tabela que registra a edição usada |
| Passo e tempo por passo | Incerteza de contagem (σ = √N) e conversão para contagens por segundo | Se faltar, o app pergunta |
| Fendas fixas ou variáveis | Fendas variáveis mudam as intensidades relativas com o ângulo | O app avisa antes de comparar com padrão calculado e oferece a conversão (a fórmula vem da documentação do fabricante, a conferir) |
| Geometria (Bragg–Brentano, feixe paralelo, capilar, transmissão) e detector | Absorção, polarização e largura instrumental | Guardada no perfil do equipamento |
| Temperatura e atmosfera da câmara | Séries in situ | Vira coluna da série |
| Data, operador, nome da amostra e giro | Rastreio | — |

**Comprimentos de onda.** Os valores do cobre, segundo o [manual do USGS](https://pubs.usgs.gov/of/2001/of01-041/htmldocs/methods/2theta2d.htm), são Kα1 1,540562 Å, Kα2 1,544390 Å e média ponderada 1,541838 Å. O NIST tem uma medida mais recente e de maior precisão para o Cu Kα, então o app guarda a edição da tabela usada em cada conversão e a mostra no comando “Origem”. Sem λ, o eixo fica em 2θ e as conversões para d e Q ficam bloqueadas até o usuário informá-la; o app nunca presume Cu em silêncio, como o HTML já faz.

**Eixos.** d = λ/(2·sen θ) (lei de Bragg, primeira ordem), Q = 4π·sen θ/λ = 2π/d e 1/d. O eixo superior calculado (seção 11) mostra d ou Q ao lado de 2θ. Em Q, padrões medidos com λ diferentes (um difratômetro de laboratório e um síncrotron, por exemplo) se sobrepõem no mesmo eixo.

### DRX: processamento e ajuste de perfil

| Passo | O que faz | Parâmetros gravados | Cuidados |
| --- | --- | --- | --- |
| Recorte e reamostragem | Limita a faixa de 2θ e, quando outro passo exige, interpola para passo uniforme | Faixa e passo | A reamostragem fica registrada e nunca altera o dado medido |
| Contagens e cps | Converte contagens em contagens por segundo pelo tempo por passo | Tempo | Mantém a incerteza de contagem |
| Fundo | Polinômio de Chebyshev, ALS, SNIP ou pontos manuais | Método e parâmetros | O app mostra o fundo sobre o dado; a banda larga de vidro ou de porta-amostra amorfo não é “linha de base” e pode ser ajustada à parte |
| Remoção de Kα2 | Método de Rachinger (1948, a conferir): subtrai uma cópia deslocada e reduzida do padrão | λ1, λ2 e a razão de intensidades (típica 0,5, a conferir no equipamento) | Serve para ver e comparar; para medir largura, o app ajusta o dubleto em vez de removê-lo |
| Suavização | Savitzky–Golay | Janela e grau | Só para exibição por padrão; o ajuste de perfil usa o dado sem suavizar |
| Zero e deslocamento da amostra | Estima o erro de zero e o de altura da amostra num padrão interno ou externo | Zero, deslocamento e raio do goniômetro | O erro de altura da amostra desloca as linhas em proporção a cos θ (a conferir); a correção é um passo registrado |
| Normalização | Pelo máximo, pela área ou por um pico de referência | Método e fator | O fator fica na tabela |
| Conversão de eixo | 2θ, d, Q e 1/d | λ e edição da tabela | Bloqueada sem λ |

Para o zero e o deslocamento, o laboratório mede um padrão de posição de linha (silício, SRM 640f, ou LaB₆, SRM 660, do NIST; edições a confirmar no site do NIST, e os valores certificados não entram neste plano). As posições certificadas viram o oráculo desse passo.

**Ajuste de perfil.**

- **Funções.** Pseudo-Voigt (a relação de largura entre as componentes é a de Thompson, Cox e Hastings, 1987, a conferir), Pearson VII, gaussiana e lorentziana; a pseudo-Voigt assimétrica (split) fica para picos de baixo ângulo.
- **Dubleto Kα1 e Kα2.** Uma reflexão vira dois picos com a mesma forma, posições ligadas pela lei de Bragg e razão de intensidades fixa ou livre. Os vínculos são igualdades por reparametrização exata (seção 9).
- **Escolha dos picos.** A detecção do HTML sugere; o usuário confere, arrasta centro e largura, e o ajuste usa janelas locais com fundo polinomial ou o fundo já subtraído.
- **Saída.** 2θ, d, largura a meia altura, largura integral, área, fração Lorentziana, altura e incertezas do ajuste, mais a indexação hkl quando houver. O contrato é o da seção 9, com os mesmos avisos de identificabilidade e a comparação de modelos por AIC, AICc e BIC (Fase 2).
- **Largura instrumental.** Uma função de Caglioti, FWHM² = U·tan²θ + V·tanθ + W (Caglioti, Paoletti e Ricci, 1958, a conferir), ajustada a um padrão de LaB₆ ou silício, fica no perfil do equipamento com a data e a configuração (fendas e monocromador).

### DRX: tamanho de cristalito, microdeformação e rede

**Scherrer.** D = K·λ/(β·cos θ), com β a largura em radianos. O padrão é K = 0,94 para a largura a meia altura (cristalitos esféricos de simetria cúbica), valor que o [Match!](https://crystalimpact.com/match/v3_help/idh_crystallite_size.htm) também adota; para a largura integral usa-se cerca de 0,89, e as notas do [MIT e do Jade](https://www.eng.uc.edu/~beaucag/Classes/Properties%20of%20Materials/MITCrystalSizeAnalysis.pdf) registram K entre 0,62 e 2,08 conforme a forma. O trabalho de revisão é o de Langford e Wilson, J. Appl. Cryst. 11 (1978) 102–113 (páginas a conferir). As regras do app:

- **Largura instrumental.** O app subtrai a largura do padrão: em quadratura para componente gaussiana (β² = β\_obs² − β\_inst²) e linearmente para lorentziana (β = β\_obs − β\_inst), e grava a escolha. O Match! faz subtração parecida, pede um padrão com cristalitos acima de 500 nm e partículas abaixo de 10 µm e sinaliza os picos cuja largura não excede a instrumental, que é o limite do método; o app faz o mesmo aviso.
- **Rótulo honesto.** O resultado se chama “tamanho aparente do domínio coerente”, não tamanho de partícula, e vem por pico, com média e dispersão sobre os picos escolhidos (o Match! seleciona de 30° a 50° de 2θ por padrão). A tabela traz K, λ, tipo de largura e a correção usada.
- **Alcance.** Os cristalitos grandes (da ordem de centenas de nanômetros em diante, a conferir) saem da faixa em que a largura da amostra supera a do instrumento; o app avisa.

**Williamson–Hall.** β·cos θ = K·λ/D + 4·ε·sen θ (forma das notas do MIT e do Jade). O gráfico traz β·cos θ contra 4·sen θ, a regressão linear dá D pelo intercepto e ε pela inclinação, ambos com incerteza, e o app avisa quando há poucos picos (menos de quatro), anisotropia entre famílias hkl, picos sobrepostos ou inclinação negativa ou sem significância, caso em que não relata deformação.

**Parâmetros de rede.** Mínimos quadrados sobre as posições de pico indexadas: dado o sistema cristalino e os hkl, o app minimiza a soma dos quadrados de 2θ observado menos calculado, com 1/d² como forma quadrática dos parâmetros (tensor métrico recíproco), vínculos de simetria como igualdades por reparametrização e incertezas pela covariância (seção 9). A lista de hkl vem de um CIF ou de um .hkl, com emparelhamento por tolerância. A indexação sem estrutura prévia (programas como TREOR e DICVOL, a conferir) fica fora do módulo.

### DRX: padrão calculado, bancos e comparação

**Padrão calculado de um CIF.** Hoje o usuário exporta o .hkl pelo Mercury e o HTML desenha as barras. O desktop passa a aceitar o próprio CIF:

1. **Leitura e simetria.** O [gemmi](https://gemmi.readthedocs.io/en/stable/) lê o CIF, trata grupos espaciais e traz as tabelas de fatores de espalhamento de raios X, de elétrons e de nêutrons; é de código aberto (licença MPL 2.0 ou, à escolha, LGPL 3.0, segundo a página do PyPI, lida em 29/11/2026; apêndice H.3), em C++14 com ligações para Python, e a documentação diz que roda no navegador por WebAssembly.
2. **Fatores de estrutura.** F(hkl) = Σ f\_j(sen θ/λ) · ocupação\_j · T\_j · exp\[2πi(hx + ky + lz)\], com fatores de temperatura do CIF (Uiso, Biso ou Uaniso), dispersão anômala, multiplicidade e fator de Lorentz-polarização. O gemmi fornece simetria e tabelas, mas não calcula padrões de pó, então o motor de pó é próprio e testado.
3. **Perfil.** Pseudo-Voigt com as larguras de Caglioti do equipamento (ou uma largura fixa) e dubleto Kα1 e Kα2 opcional. Orientação preferencial fica para depois.
4. **Comparação com o experimento.** Fator de escala por mínimos quadrados e curva-diferença (observado menos calculado), sem pretensão de refinamento de Rietveld. Uma tabela de picos sem correspondência lista as reflexões experimentais sem reflexão calculada dentro da tolerância de 2θ, candidatas a fase de impureza; o app não identifica a fase sozinho.
5. **Avisos específicos.** Estruturas de monocristal são medidas, em geral, a baixa temperatura, e o pó a temperatura ambiente: as posições diferem pela expansão térmica, e o app oferece um fator de escala de cela, aplicado e registrado. Perda de solvente em estruturas porosas e hidratadas também muda o padrão, e o app só lembra esse risco, sem tentar corrigi-lo.

A validação compara o motor com o .hkl do Mercury (d, F² e multiplicidade) em dez ou mais estruturas variadas (orgânica, inorgânica, com desordem, em posição especial, em grupos e ajustes diferentes, com Z′ maior que 1). A meta inicial é a mesma lista de reflexões, posições idênticas e F² com diferença relativa menor que 1×10⁻³ nas reflexões fortes; é meta do plano, e o spike F2-5 mede e pode revisá-la.

**Bancos de estruturas.**

- **COD.** Base aberta cujos dados, segundo a [política do COD](https://www.crystallography.net/archives/2024/talks/NOBUGS-Talk/slides2-policy.pdf), estão sob CC0 (a reconferir no momento do download). Um pacote de referência, distribuído como módulo de dados sem código, traz padrões calculados pelo mesmo motor para fases comuns; o tamanho e o tempo de geração saem do spike F2-7.
- **CSD, ICSD e PDF.** Bases licenciadas: o usuário traz os arquivos que a instituição licencia, e o PlotFast não os redistribui.

**Comparação com padrões.** Dado um padrão experimental e uma lista de candidatos, o app ordena por uma figura de mérito (fração das reflexões de referência encontradas dentro da tolerância de 2θ, ponderada pela intensidade calculada), tolerante a um deslocamento de zero dentro de um limite. Mostra por que cada candidato pontua (reflexões achadas e faltantes), nunca rotula sozinho e avisa dos limites: orientação preferencial, misturas, material amorfo e fendas variáveis.

**Rietveld, LeBail e Pawley.** Ficam fora do módulo. O app exporta dados e metadados em .xy, .xye e CSV para o [GSAS-II](https://github.com/Kvieta1990/GSAS-II) (repositório consultado; distribuído como código aberto, com licença própria, a GSAS-II Open Source License, cujo texto li em 29/11/2026; apêndice H.5), que faz Rietveld, LeBail e Pawley e tem API de scripts, e para o Profex, que usa o BGMN por baixo (a licença do Profex é GPL v2 ou posterior, segundo a seção 3; a do BGMN não foi consultada).

### DRX: séries, figuras e o que fica de fora

- **Séries in situ (marco 2.3).** Vários padrões de uma mesma amostra viram um mapa de calor de 2θ por temperatura ou tempo, com contornos (seção 11), rastreamento de pico, parâmetro de rede contra temperatura e expansão térmica.
- **Figuras.** Intensidade em unidades arbitrárias, com opção de ocultar os valores do eixo y, comum em artigos; empilhamento com deslocamento e normalização; barras de referência abaixo, com hkl ou nome da fase; curva-diferença; eixo superior em d ou Q; rótulos de pico com hkl; insert da região de baixo ângulo; quebra de eixo no y para o pico muito alto, com o valor cortado escrito na figura (seção 26); paleta Okabe–Ito por padrão (seção 10) e passagem pelo preflight (seção 8).
- **Fora do escopo.** Rietveld, LeBail e Pawley (exportação, acima), indexação sem estrutura prévia, função de distribuição de pares, textura, tensão residual, refletometria e imagens de área em duas dimensões (o formato .chi do FIT2D recebe dados já integrados). Qualquer um deles pode voltar como módulo próprio, com a mesma regra de oráculo.

### Pedido de amostras por técnica

A tabela geral de pedidos está na seção 7 e o modelo de e-mail, na seção 25; quem contata o fabricante é o usuário. Estes são os acréscimos de cada técnica.

| Técnica | O que pedir, além da lista geral | Para quê |
| --- | --- | --- |
| IV | Arquivo nativo (.sp, .spa, .0 ou outro) de um filme de poliestireno e o mesmo ensaio em texto (.asc ou CSV) e em JCAMP-DX; um espectro em ATR e outro em transmissão; um com fundo separado e várias varreduras; arquivos de versões diferentes do software | Leitor e teste dourado; checar o que o arquivo guarda (fundo, varreduras, acessório); verificar o comprimento de onda |
| TG-DTA | Amostra, branco e corrida corrigida do mesmo ensaio (no caso da NETZSCH, .ngb-ss3, .ngb-bs3 e .ngb-ds3), em binário e em texto; oxalato de cálcio monoidratado e padrões de fusão (índio, estanho, zinco) em duas taxas; uma corrida com segmento isotérmico; o documento do fabricante sobre sinal e unidades do DTA (exo para cima ou para baixo) | Leitor, teste das etapas, calibração e sentido do DTA |
| DRX | O mesmo padrão em formato nativo e em .xy ou .xye; com Kα1 e Kα2 e monocromático; fendas fixas e variáveis; padrões de silício (SRM 640f) e LaB₆ (SRM 660) medidos no equipamento do laboratório; uma série in situ; um CIF de estrutura conhecida com o padrão experimental do mesmo composto e o .hkl do Mercury | Leitor, Kα2, largura instrumental, zero e deslocamento, padrão calculado |

### O que muda no catálogo da seção 7

As fontes desta seção acrescentam linhas ao catálogo de equipamentos. Os formatos abaixo entram na coluna Formatos da seção 7, e a coluna Situação só muda quando a amostra do fabricante chegar.

| Linha da seção 7 | O que diz agora | Fonte |
| --- | --- | --- |
| TG-DTA, NETZSCH | .ngb-ss3, .ngb-bs3 e .ngb-ds3 (binário) e texto exportado com cabeçalho de chave e valor; a confirmar com amostra | pyngb, pyTGA |
| TG-DTA, TA Instruments | Excel (.xls, aba Details) e texto do TRIOS e do Q500; a confirmar com amostra | pyTGA |
| TG-DTA, Mettler Toledo | Texto exportado, sem método nem calibração; a confirmar com amostra | pyTGA |
| TG-DTA, PerkinElmer, Setaram e Hitachi | PerkinElmer: texto exportado com seções; Setaram: importador do pkynetics; Hitachi segue a confirmar | pyTGA, pkynetics |
| DRX, Bruker | .raw (versões 1 a 4), .brml e .uxd; o geddes também lê .raw, .uxd e .brml | geddes, xylib |
| DRX, Rigaku | BIN, DAT, RIG, DIF, RAW e, pelo geddes, .ras e .rasx | Profex, geddes |
| DRX, Malvern Panalytical e Philips | .xrdml (também no geddes), .rd e .udf | xylib, geddes |
| DRX, outros | GSAS (.gsas, .gsa, .fxye, .gda), FIT2D (.chi) e CIF de pó, pelo geddes | geddes |

### Ordem de entrega da Fase 2

1. **Leitores e núcleo de espectros.** .sp estruturado, .asc, JCAMP-DX completo, texto de DRX e .hkl, .tad e .txt da Shimadzu, com relatório de leitura e fuzzing. Pronto quando o .sp bate com o .asc em todos os pares disponíveis, o JCAMP lê o corpus e se escreve de volta idêntico, e os arquivos do laboratório viram figura em menos de 10 s.
2. **IV completo.** Passos (tipo de sinal, linha de base, normalização, Savitzky–Golay, subtração, ATR simples), picos e tabela, régua de grupos funcionais e figura. Pronto quando a bateria de espectros sintéticos recupera posição, largura e área nas tolerâncias e um novato vai do arquivo à tabela de picos em menos de 3 minutos.
3. **TG-DTA com etapas.** DTG calculada, massa de referência, programa de temperatura, etapas (definições ISO e ASTM), estequiometria e eventos de DTA. Pronto quando o caso x = 0, 1 e 3 dá 2, o oxalato de cálcio devolve as perdas esperadas e onset e Δm batem com o software da Shimadzu na tolerância do spike F2-8.
4. **DRX de perfil.** Eixos d e Q, Kα2, fundo, perfil, largura instrumental, Scherrer, Williamson–Hall e parâmetros de rede. Pronto quando Scherrer e Williamson–Hall sintéticos devolvem D e ε e o dubleto sintético é resolvido.
5. **Padrão calculado de CIF e comparação com padrões.** Pronto quando o spike F2-5 passa.
6. **Comparação de modelos e perda robusta** (seção 9, Fase 2), ligadas aos ajustes de pico e de banda.
7. **Marco 2.3.** Leitores restantes (na ordem em que as amostras chegarem), calibração, cinética, séries in situ, pacote de referências do COD e biblioteca do usuário.

### Spikes da Fase 2

As metas abaixo são do plano e ainda não foram medidas; um spike pode revisá-las com justificativa.

| # | Pergunta | Aprovado quando |
| --- | --- | --- |
| F2-1 | O geddes serve ao DRX do PlotFast? | Lê uma coleção de teste (Bruker .raw, .brml e .uxd, Rigaku .ras e .rasx, Panalytical .xrdml, GSAS e .xye) com os mesmos números do software do fabricante; falha com mensagem em arquivo truncado; compila e roda nos três sistemas, em WebAssembly ou como processo auxiliar; o resultado decide entre adotar, bifurcar e escrever os leitores |
| F2-2 | Os leitores da NETZSCH (.ngb) e dos textos exportados batem com o software? | Valores iguais aos da exportação para ao menos um arquivo de cada tipo (.ngb-ss3, .ngb-bs3 e .ngb-ds3); sem amostra, o spike fecha como “sem amostra” e o leitor não é anunciado |
| F2-3 | O analisador estruturado do .sp lê todos os arquivos? | Iguais ao .asc em todos os pares disponíveis (na precisão impressa), inclusive arquivos do Spectrum 10 com blocos finais, sem heurística |
| F2-4 | O JCAMP-DX próprio lê todas as compressões? | Um corpus com AFFN, PAC, SQZ, DIF e DUP lido igual a um oráculo local; ciclo escrever e ler idêntico |
| F2-5 | O padrão calculado de CIF reproduz o Mercury? | Dez ou mais estruturas variadas: mesma lista de reflexões, posições idênticas e F² com diferença relativa menor que 1×10⁻³ nas fortes; um padrão em menos de 1 s |
| F2-6 | A linha de base (ALS e SNIP) é robusta em espectros reais? | Em espectros de IV e DRX do laboratório, posição e área dos picos ficam a menos de 0,1 passo e 5 % do resultado com linha de base manual em 90 % dos picos |
| F2-7 | O pacote de referências do COD cabe no app? | Tamanho e tempo de geração medidos para cerca de mil fases comuns; formato de pacote decidido |
| F2-8 | Onset e Δm batem com o software do fabricante? | Para as corridas do laboratório, onset e Δm dentro de 1 °C e 0,1 % de massa do resultado do software da Shimadzu, ou com a diferença explicada pela definição usada |

### Critérios de aceite da Fase 2

| Critério | Como verificar |
| --- | --- |
| Leitores iguais ao fabricante | .sp contra .asc, .tad contra .txt, binários de DRX contra a exportação do software e JCAMP em ciclo; arquivos corrompidos ou truncados não travam (fuzzing, seção 19) |
| Passos reprodutíveis | Mesmos parâmetros, mesmo resultado (hash do conjunto processado); cada passo é desfazível (seção 2) |
| Picos e áreas verificados | Bateria sintética (gaussiana, lorentziana e pseudo-Voigt sobre linha de base conhecida, com ruído): posição, largura e área dentro de tolerâncias por caso, a fixar no spike F2-6 |
| Derivada e etapas de TG | y = x² em x = 0, 1 e 3 dá 2; uma sigmoide sintética devolve onset, endset e Δm analíticos; o oxalato de cálcio devolve 12,33, 19,17, 30,12 e 38,38 % |
| Calibração e entalpia | Sem calibração não há joules; com padrões sintéticos da TN-11, a correção devolve o valor de referência |
| DRX quantitativo | Scherrer e Williamson–Hall sintéticos devolvem D e ε; o dubleto Kα1 e Kα2 sintético é removido; o padrão de CIF concorda com o Mercury (F2-5) |
| Figura de artigo | Passa no preflight (seção 8), com eixo invertido no IV, painéis de TG, DTG e DTA e barras de referência e quebra de eixo no DRX (seção 26) |
| Desempenho | Espectro de 100 mil pontos recalcula um passo e redesenha em menos de 1 s (meta a medir, ligada ao spike F1-4 da seção 11) |
| Novato em menos de 3 minutos | Cinco alunos, do arquivo à tabela de picos (IV e DRX) ou de etapas (TG), sem ajuda |

### Oráculos e testes

| Oráculo | O que compara | Observação |
| --- | --- | --- |
| Fórmula A = 2 − log10(%T) | Conversão entre transmitância e absorbância | 50 %T dá 0,301; 10 %T, 1; 1 %T, 2 |
| Derivada em malha não uniforme | x = 0, 1 e 3 com y = x² dá 2 no ponto central; exata em qualquer parábola | Caso da auditoria de 08/10/2026 |
| Espectros e difratogramas sintéticos | Soma de picos sobre linha de base conhecida, com ruído | Recuperação de posição, largura e área; é a bateria que a auditoria pediu |
| Oxalato de cálcio monoidratado | Etapas e resíduo (12,33, 19,17, 30,12 e 38,38 %) | Sintético com patamares; depois, as corridas reais do laboratório |
| Sigmoide com tangentes analíticas | Onset extrapolado e endset | Sintético |
| Padrões de fusão da TN-11 | Correção de temperatura e sensibilidade | Sintético, com os valores da seção acima |
| Cinética sintética | Ea por Friedman, Ozawa–Flynn–Wall e Kissinger–Akahira–Sunose | Integração numérica de primeira ordem |
| Scherrer e Williamson–Hall sintéticos | D e ε recuperados | Gera os picos a partir de D e ε; verifica a implementação, não a física |
| Dubleto Kα1 e Kα2 sintético | Rachinger e ajuste do dubleto | Razão e posições conhecidas |
| Software do fabricante | Exportação do mesmo ensaio | .sp e .asc, .tad e .txt, nativo e .xy |
| Mercury | .hkl de estruturas conhecidas | CIF para padrão |
| jcampconverter, pyngb, geddes, xylib e specio | Leitura dos mesmos arquivos | Só como oráculo local de desenvolvimento, por causa das licenças (não comercial, LGPL) |
| SciPy | Ajuste de perfil, Savitzky–Golay e detecção de picos | Pela mesma bateria da seção 9 |

### Do HTML para o desktop

- **Código que migra.** Os leitores de .asc, JCAMP simples, .tad, .txt e texto de DRX viram módulos TypeScript com os mesmos testes. Os cenários de IV, TG-DTA e DRX do tests/plotly4.cjs (24 cenários no total, com o magnetismo) viram casos de regressão visual (seção 19).
- **Leitor .sp heurístico.** Fica como oráculo de transição: o analisador estruturado e o heurístico leem os mesmos arquivos, e qualquer divergência abre um aviso nos testes até o heurístico sair.
- **Reforço de picos.** Vira o realce descrito acima.
- **Paletas.** As paletas atuais de IV e DRX continuam como “PlotFast clássico” para projetos importados; a nova paleta padrão é a Okabe–Ito (seção 10).
- **Dados do usuário.** Sem sessão reimportável no HTML, o usuário reabre os arquivos brutos; o app reconhece o equipamento e refaz o gráfico em segundos.

### Riscos específicos desta seção

| Risco | Mitigação |
| --- | --- |
| Formato sem amostra do fabricante (OMNIC, OPUS, NETZSCH, TA, Mettler, Bruker, Rigaku) | Situação “sem amostra” e nada anunciado como suportado; plano B da seção 7; engenharia reversa só com arquivos do usuário e consulta jurídica (seção 23) |
| Armadilhas de licença (jcampconverter CC BY-NC-SA, xylib e brukeropusreader LGPL, xrayutilities e ccfit2 GPL) | Analisadores próprios a partir das normas; referências só como oráculo local; verificação de licenças na integração contínua (seção 19) e consulta jurídica (seção 23) |
| Dependência de um único mantenedor (geddes e pyngb) | Versão fixada, bifurcação se preciso, testes próprios e leitor experimental até validar (spikes F2-1 e F2-2) |
| Leitura errada do significado (Scherrer como tamanho de partícula, onset sem definição, joules sem calibração, sentido exo e endo) | Rótulos, avisos e bloqueios descritos acima; o método vai sempre na tabela de resultados |
| Linha de base e suavização distorcem a quantificação | Mostrar sempre a linha de base, gravar os parâmetros, bateria sintética, spike F2-6 e realce separado do processado |
| Convenções que divergem entre normas e softwares (onset, Δm, K de Scherrer) | Oferecer as definições nomeadas, registrar a usada e comparar com o software do fabricante (F2-8) |
| Séries grandes (in situ, mapas) deixam a interface lenta | Decimação só visual (seção 8), cálculo em Worker e medição no spike F1-4 |
| Calibração antiga aplicada em silêncio | Data no perfil do equipamento, aviso de validade e passo de correção sempre explícito |
| O escopo cresce (Rietveld, ATR avançado, cinética por modelo) | Fora do escopo declarado; cada item entra como versão ou módulo próprio, com oráculo |

**Pendências de conferência desta seção:** páginas e volume da recomendação da ICTAC; edições dos materiais de referência do NIST; ASTM E794 e E1582; fator de Lorentz-polarização com monocromador; fórmulas de ATR na fonte de Harrick; licença do BGMN (as do specio, do gemmi e do GSAS-II estão no apêndice H); comportamento real do geddes e do pyngb com arquivos do laboratório; citações clássicas (Savitzky e Golay, Rachinger, Caglioti, Thompson, Cox e Hastings, Kauppinen, Deacon e Phillips).

## 13. Módulo Magnetismo DC e AC

**Recomendo tratar o Magnetismo como o módulo de maior rigor científico do PlotFast Desktop e entregá-lo em três marcos: primeiro migrar o que o HTML já faz sem refazer a ciência (o núcleo C++ e as baterias de teste viram a base do módulo); depois acrescentar o ajuste do DC por Hamiltoniano de spin, no espírito do Kahn, com um construtor de Hamiltonianos que faz para χMT(T) e M(H) o que o ccfit2 faz para o AC; por fim, ampliar com clusters maiores, cadeias, lantanídeos, waveform e a propagação da etapa Raman.** É o módulo em que o HTML está mais avançado e também o que tem mais pendências registradas, então a ordem protege o que já foi conferido.

O módulo é a Fase 3 do plano (seção 22) e depende de lib.fit, lib.spin e engine.native; a leitura de waveform do marco 3.3 acrescenta a lib.fft (a linha do módulo na seção 6 passa a listá-la). As fórmulas do DC desta seção foram conferidas para o plano por diagonalização exata, em Python com NumPy e SciPy, e o que não pôde ser conferido está marcado “a conferir”. Nada aqui declara o módulo validado: o plano define os testes que vão permitir dizê-lo.

A seção segue esta ordem: o que o HTML já tem, as regras que valem em todo o módulo, unidades e correções, as análises clássicas do DC, os modelos de Kahn, o AC e a relaxação, a interface, o pedido de amostras, a entrega por marcos, os spikes, os testes, o mapa do HTML para o desktop e os riscos.

### O que o HTML já faz e o que muda

| Área | Hoje no PlotFast.html | Limites conhecidos | No desktop |
| --- | --- | --- | --- |
| Importação | Quantum Design (.dat do MultiVu, DC e ACMS) e Cryogenic (.res, com o momento em A·m² ou emu à escolha do usuário); colagem de tabela; o roteador só trata o arquivo como AC quando há observações AC completas; massa e massa molar manuais por arquivo; relatório com a contagem e o motivo de cada linha rejeitada; sequências de frequência viram aquisições e rampas térmicas ficam à parte | O cabeçalho do .res não informa a unidade do momento; Lake Shore, MicroSense e outros VSM sem amostra; 28 arquivos reais testados (21 ACMS e 7 Cryogenic) | Os mesmos leitores em TypeScript, escolhidos pelo instrumento no upload (seção 7), com o mesmo relatório de leitura; formatos novos entram conforme as amostras chegarem |
| DC clássico | χpara·T (com o χdia informado), M molar, M/Nβ, M contra H/T, decaimento M(t) com KWW (t0 fixo e rastreável), Curie–Weiss por regressão centrada com covariância e erros propagados, leitura de histerese | O resultado do Curie–Weiss depende da faixa escolhida; χdia é entrada manual; não há modelo molecular nem ajuste de M(H) | Tudo migra; acrescentam-se a calculadora de Pascal, o fundo do porta-amostras, a janela deslizante no Curie–Weiss, o Brillouin e os modelos de Kahn (abaixo) |
| Espectros AC | Seis modelos (Debye ideal, Debye generalizado ou Cole–Cole, Cole–Davidson, Havriliak–Negami, Debye duplo e duplo com α comum e contribuições iguais), com “Debye estendido” do artigo como nome de exibição do generalizado; seleção manual reversível; resíduos de χ′ e χ″; Cole–Cole; barras de erro local ou de largura | Nenhum filtro automático, só avisos; espectros com variação grande de temperatura pedem leitura caso a caso; sem waveform | Migra com os mesmos critérios; a leitura de waveform entra no marco 3.3 |
| τ(T) e mecanismos | Orbach, Raman, direto, QTM e o termo F/Tᵇ, etapa Raman em duas etapas e cinco políticas de pesos. A cópia de desenvolvimento de 22/10/2026 acrescenta Raman-I por par de fônons, três variantes de bottleneck e fatores Brons–Van Vleck | A cópia ainda não está no PlotFast.html estável; o teto 0,1 ≤ n ≤ 9 do Raman é decisão do PlotFast, e o ccfit2 aceita n ≥ 0 sem teto | A base é o código-fonte (src/) com a cópia integrada, e as equações já auditadas entram com as regressões sintéticas |
| Campo ótimo e τ(H) | CO-0 a CO-6: χ(H) por frequência, tempos, mecanismos de campo com termos selecionáveis, Hopt, bootstrap condicional, propagação espectral até Hopt e perfis (os gerais, exploratórios); τ(H) colado ou importado à mão | Intervalo de 95% só quando todas as réplicas são regulares; protocolo com material confirmado e aceitação em navegador real pendentes | Vira o fluxo “Campo ótimo” sobre o contrato genérico de ajuste da seção 9, com os mesmos métodos e a mesma calibração de cobertura |
| Análise conjunta H e T | QTM(H), Raman-I(T), HˣTʸ e Orbach(T) no núcleo JavaScript; comparada com o SciPy em três grades sintéticas (diferença máxima de parâmetro livre de 1,37×10⁻⁶), não com o ccfit2 | Sem equivalência demonstrada com o ccfit2; erros padrão locais e condicionais | Roda no motor nativo e entra na comparação com o ccfit2 do spike F3-7 |
| Simulador | Soma de taxas com os termos térmicos (na cópia, também Raman-I e bottleneck), em três representações, só no ambiente AC | Não alimenta o ajuste nem produz erro ou R² | Migra sem mudança |
| Motor | Ceres 2.1.0 e Eigen 3.4.0 em WebAssembly (Emscripten 6.0.11, binary64, sem fast-math), em Worker, para os seis modelos AC e τ(T); JavaScript explícito como alternativa; o kernel de campo (modelo 7) é um bundle à parte, com JavaScript como inicial | O DC clássico, o M(t) e a etapa Raman linear rodam em JavaScript | O mesmo código C++ em duas formas, nativa e WebAssembly, e os três motores falam o contrato da seção 9; sem troca silenciosa |
| Exportação | JSON científico (schema plotfast-analysis-3, com dados, decisões, inícios, limites, covariância, motor e hash), CSV e SVG, PNG e JPEG por figura | O JSON não reabre o projeto | A análise vira registro do projeto (seção 5) e o JSON continua como exportação versionada |

### Regras que valem em todo o módulo

Vêm das decisões registradas do projeto e da auditoria científica; o desktop as trata como requisitos, não como preferências.

- **Massa e massa molar são do usuário.** Entram por arquivo e só valem depois de confirmadas. O app nunca as lê do nome do arquivo nem dos campos m, mg e mf do cabeçalho. A fórmula química pode sugerir uma massa molar (abaixo), mas o valor aceito grava a origem: digitado ou calculado da fórmula.
- **Nenhum filtro automático de qualidade.** Sinal de χ″, pico fora da janela, R², convergência e identificabilidade geram avisos; excluir ponto ou série é sempre manual, reversível e registrado.
- **A barra de erro diz o que é.** Erro padrão local (covariância do ajuste) e largura da distribuição de ln τ são coisas diferentes; resíduo nunca vira barra; erro ausente é “desconhecido”, nunca zero; os limites em τ e em taxa (exp(μ ± s) e seu inverso) são assimétricos.
- **Pesos explícitos.** Para τ(T) e τ(H) há cinco políticas: envelope documentado do ccfit2 (padrão), reprodução literal da versão 5.14.0, erro local, largura e pesos iguais. Se falta σ, o ajuste é bloqueado, salvo quando o usuário escolhe pesos iguais para todos.
- **Medido por ponto, agrupado por política.** Campo, temperatura e amplitude medidos ficam em cada ponto. Os grupos nominais (amplitude máxima de 1 Oe para campo e de 0,1 K para as isotermas de τ(H)) são políticas de agrupamento, não prova de estabilidade.
- **O executor é o PlotFast; ccfit2, PHI e MAGPACK são referências.** Servem de fonte das equações e de oráculo nos testes, sem copiar código (o ccfit2 é GPL-3.0; o PHI é GPL versão 3 ou posterior e a licença do MAGPACK não foi encontrada, segundo o apêndice H.5).
- **Sem troca silenciosa de motor e sem alegar equivalência geral** com outro programa (seção 9).

### Unidades e constantes

| Grandeza | Expressão | Observação |
| --- | --- | --- |
| Susceptibilidade molar (cgs) | χM = M·MM/(m·H), em cm³ mol⁻¹, com M em emu, m em g, MM em g mol⁻¹ e H em Oe | No AC usam-se M′ e M″ e a amplitude HAC da própria linha, nunca o campo DC |
| Produto χMT | em cm³ K mol⁻¹ | Curva padrão do DC molecular |
| Momento efetivo | μef = √(8 χMT) μB ≈ 2,828 √(χMT) | Com as constantes das duas edições da CODATA o coeficiente é 2,8279 (apêndice F.4); o HTML usa √8 = 2,8284, 0,02% maior; o app calcula com as constantes e mostra 2,828 só como atalho |
| Constante de Curie | C = N g² μB² S(S+1)/(3 kB) = 0,12505 g² S(S+1) cm³ K mol⁻¹ | Conferida aqui: 0,125049. Para S = 1/2 e g = 2, C = 0,3751 |
| Magnetização em Nβ | M/Nβ = M (emu mol⁻¹) / 5584,94 | N μB = 5584,94 cm³ Oe mol⁻¹ (5585 arredondado). Kahn e o HTML escrevem β para o magneton de Bohr |
| Sistema SI | χM (m³ mol⁻¹) = 4π×10⁻⁶ × χM (cm³ mol⁻¹) | Mudança só de unidade; a tela deixa escolher |
| Campo | 1 T = 10⁴ Oe | No vácuo, μ0H em tesla vale H (Oe)/10⁴; a indução B dentro da amostra é outra grandeza |
| Energia dos modelos | 1 cm⁻¹ = 1,438777 K = 0,123984 meV = 11,9627 J mol⁻¹ | Conferido contra as constantes exatas do SI, iguais nas duas edições da CODATA (apêndice F.3). Os parâmetros ficam gravados em K (J/kB) e são mostrados na unidade escolhida |

As constantes vêm de uma tabela versionada, com as edições CODATA 2018 e 2022 (apêndice F.1, seção 25), e cada resultado grava a edição usada. Os números desta seção que dependem das constantes saem iguais, nos algarismos mostrados, com as duas edições (apêndice F.4). Trocar de edição é uma mudança de versão registrada, não uma correção silenciosa.

### Fórmula e massa molar

O usuário pode escrever a fórmula da amostra, por exemplo \[Cu2(OAc)4(H2O)2\] ou Co(NO3)2·6H2O. O app interpreta parênteses, coeficientes, hidratos e contra-íons, soma as massas atômicas padrão (tabela da CIAAW, com a edição gravada; elementos de massa em intervalo usam o valor convencional, a conferir) e mostra a decomposição por elemento. O resultado é uma **sugestão**: o usuário aceita, edita ou ignora, e só o valor aceito entra nas conversões. A mesma fórmula alimenta a calculadora de Pascal. O HTML tem 100 g/mol como valor de exemplo do formulário e já avisa que um valor errado muda a escala vertical inteira; no desktop a massa molar de exemplo deixa de existir, e sem valor confirmado o app mostra a curva em emu/Oe, identificada como não molar.

### Correções do DC

| Correção | O que faz | Regra no app |
| --- | --- | --- |
| Fundo do porta-amostras | Subtrai o momento do porta-amostras vazio (cápsula, fita ou canudo) medido nas mesmas temperaturas e campos | Novo. O arquivo do fundo é um conjunto de dados do projeto; o passo guarda qual foi usado e interpola nas T e H da amostra. Sem dado de fundo, o app não corrige e não finge ter corrigido |
| Diamagnetismo de Pascal | Soma constantes atômicas e correções constitutivas por tipo de ligação para estimar χdia | Calculadora a partir da fórmula, com a tabulação de [Bain e Berry](https://doi.org/10.1021/ed085p532) (J. Chem. Educ. 2008, 85, 532; as constantes originais são de Pascal, Ann. Chim. Phys. 1910, 19, 5, a conferir). A tabela é transcrita e conferida em teste (spike F3-8); o valor entra como passo com origem (calculado ou digitado) e o app mostra a sensibilidade de χMT ao χdia |
| Termo constante χ0 | Absorve diamagnetismo residual, TIP e impurezas no Curie–Weiss e nos modelos | Parâmetro livre opcional; correlaciona-se com C e θ, e o app avisa quando isso aparece na matriz de correlação |
| Paramagnetismo independente da temperatura (TIP) | Contribuição de segunda ordem de íons como Cu(II) e Co(II) | Parâmetro opcional dos modelos, fixo ou livre |
| Impureza paramagnética | Fração ρ de uma espécie de spin S (S = 1/2 por padrão) com o mesmo g | Parâmetro opcional com ρ entre 0 e 0,2 (hipótese de limite); o app avisa quando ρ e J se compensam |
| Campo molecular zJ′ | Interações entre moléculas, em aproximação de campo médio | Parâmetro opcional dos modelos (seção de Kahn, abaixo) |
| Amostra em óleo ou em eicosano | O óleo imobiliza os cristalitos e contribui com diamagnetismo | A massa que vale é a da amostra. O HTML já avisa que a massa tirada do nome do arquivo precisa de conferência com óleo mineral; o desktop pede a massa da amostra e a do óleo, e a subtração do óleo é um passo de fundo |
| Impureza ferromagnética | Termo saturado em campos altos que simula paramagnetismo | Correção de Honda e Owen a partir de M(H) em campo alto: candidata do marco 3.3, a confirmar na fonte |

### Análises clássicas do DC

| Análise | O que entrega | Origem | Marco |
| --- | --- | --- | --- |
| Curie–Weiss | C, θ e μef com erros propagados da covariância; 1/χ e χMT contra T; novo: janela deslizante (C e θ contra a temperatura mínima da faixa, para mostrar o quanto o resultado depende da faixa) e termo χ0 opcional | HTML (regressão centrada); janela e χ0 novos | 3.1 e 3.2 |
| M(H) e M contra H/T | M/Nβ, curvas reduzidas e saturação; novo: Brillouin (S, g, θ) ajustado a uma isoterma, e o teste de sobreposição (as curvas de temperaturas diferentes colapsam?), cuja falha vira aviso de ZFS ou anisotropia | HTML (curvas); Brillouin novo | 3.2 |
| Histerese | Campo coercivo, remanência e saturação; novo: área do laço e saltos em dM/dH, com o método de interpolação declarado | HTML (leitura) | 3.1 e 3.3 |
| M(t) | Decaimento KWW com t0 rastreável (fixo hoje), τ\* e τ geométrico (correção A1) e covariância de τ\* e β propagada; t0 livre fica para depois | HTML | 3.1; t0 livre em 3.3 |
| FC e ZFC | Temperatura de bloqueio (máximo da curva ZFC) e de irreversibilidade | Novo | 3.3 |
| Arrott e Arrott–Noakes | Temperatura de Curie a partir de isotermas de M² contra H/M | Novo | 3.3 |
| Magnetocalórico | −ΔSM pela relação de Maxwell, ΔSM = ∫(∂M/∂T)H dH, e poder de refrigeração relativo, com o passo de temperatura das isotermas declarado como fonte de erro | Novo | 3.3 |

### Modelos de Kahn: ajuste do DC por Hamiltoniano de spin

**Recomendo construir o ajuste do DC em duas camadas: um catálogo de modelos prontos, com fórmula fechada quando ela existe, e um construtor de Hamiltoniano de spin que diagonaliza exatamente qualquer topologia pequena.** O catálogo atende o caso comum em poucos minutos e serve de oráculo; o construtor cobre o que não tem fórmula. O equivalente mais próximo já existente para o DC é o [PHI](https://researchportalplus.anu.edu.au/en/publications/phi-a-powerful-new-program-for-the-analysis-of-anisotropic-monome/) (Chilton e colaboradores, J. Comput. Chem. 34, 1164, 2013; seção 3); o grupo de Chilton também mantém o ccfit2. O MAGPACK ([Borrás-Almenar, Clemente-Juan, Coronado e Tsukerblat, J. Comput. Chem. 22, 985, 2001](https://producciocientifica.uv.es/documentos/5eb2cae829995223401a7d39?lang=en)) cobre clusters de alta nuclearidade. O PlotFast não precisa superá-los em generalidade; entrega o que falta no fluxo, do arquivo do magnetômetro à figura e ao parágrafo de Métodos, no mesmo programa.

**O que significa “baseado no Kahn”.** O livro (Kahn, O., Molecular Magnetism, Nova York: VCH, 1993; [registro de biblioteca](https://find.library.upatras.gr/Record/121836?lng=en)) segue um caminho: Hamiltoniano de spin, níveis de energia, estatística de Boltzmann e equação de Van Vleck, até chegar a χ(T) e M(H). O plano adota esse caminho e não depende de capítulo nem de número de equação. **O livro não foi consultado para este plano:** as equações abaixo são deduzidas ou conferidas numericamente aqui, e a correspondência com as do livro entra no spike F3-3, com o exemplar na mão.

**“Metais como cobre e cobalto.”** Entendi como íons metálicos em complexos, que é o assunto do livro: Cu(II), Co(II) e também Ni(II), Mn(II), Fe(III), Gd(III) e outros. Metais em estado sólido, como Cu e Co metálicos, pedem outros modelos (paramagnetismo de Pauli e diamagnetismo de Landau no cobre, ferromagnetismo itinerante no cobalto); entram só como a linha opcional “Sólidos e metais” do catálogo, se o usuário confirmar (seção 24).

#### Hamiltoniano, convenções e unidades

```text
H = − Σ(i<j) Jij Si·Sj + Σi [ Di (Siz² − Si(Si+1)/3) + Ei (Six² − Siy²) ] + μB B·Σi gi·Si
```

J positivo é ferromagnético. Para um par, H = −J SA·SB deixa o intervalo entre o singleto e o tripleto igual a J (conferido por diagonalização, abaixo), que é como o Kahn costuma apresentar o acoplamento; a convenção do livro fica a conferir no spike F3-3. D e E são os parâmetros de desdobramento em campo nulo (ZFS) de cada íon, e g pode ser isotrópico, axial (g∥ e g⊥) ou rômbico. Troca anisotrópica e antissimétrica (Dzyaloshinskii–Moriya) ficam para o marco 3.3.

- **A convenção do Hamiltoniano é a fonte mais comum de erro de fator 2.** Estão em uso H = −J S1·S2 (a desta seção), H = −2J S1·S2 (frequente em química de coordenação) e H = +J S1·S2 (comum em física). O app mostra o Hamiltoniano completo ao lado da tabela de parâmetros, converte entre as convenções (o J de −2J é a metade do J de −J; o J de +J é o oposto do J de −J), grava a convenção no resultado e no texto de Métodos e avisa quando uma tabela mistura valores de convenções diferentes.
- **Energias em K.** Os parâmetros ficam gravados em K (J/kB) e são mostrados em K, cm⁻¹, meV ou kJ mol⁻¹ (tabela de unidades).
- **Pó e cristal.** Para amostra em pó, a susceptibilidade em campo baixo é a média (χxx + χyy + χzz)/3; para um íon de S = 1/2 isso equivale a usar g² = (g∥² + 2g⊥²)/3. Para M(H) em campo finito, a média sobre orientações é numérica, por quadratura de Lebedev ou outra grade esférica com teste de convergência (spike F3-4). Monocristal, com a direção do campo informada, fica para o marco 3.3.

#### Equação de Van Vleck, em forma geral

```text
χαα = N Σ(n,m) |⟨n|μα|m⟩|² · (pn − pm) / (Em − En),    pn = exp(−En/kT) / Z,    μα = −∂H/∂Bα
quando Em = En, o fator vale pn/(kT).     M(H) = N Σn pn ⟨n|μ|n⟩   (Hellmann–Feynman)
```

Esta forma reproduz a equação de Van Vleck, com o termo de primeira ordem em 1/kT e o de segunda ordem, sem separá-los, e por isso trata níveis degenerados sem cuidado especial. A segunda linha dá M(H) em qualquer campo. **Conferido aqui:** para S = 3/2 com D = −5 K e E = 1 K, em 1,5, 8 e 80 K, a forma geral coincide com a derivada numérica de M(H) com diferença relativa de até 6,1×10⁻⁹. Duas consequências de projeto: com o Hamiltoniano sem campo, todas as temperaturas de χ(T) saem dos mesmos autovalores e autovetores (uma diagonalização por conjunto de parâmetros); M(H) pede uma diagonalização por campo e, no pó, por orientação, e é aí que o custo cresce.

#### Catálogo de modelos

| Família | Modelo e parâmetros | Hamiltoniano ou equação | Cálculo | Marco |
| --- | --- | --- | --- | --- |
| Paramagnetos | Curie, Curie–Weiss e Brillouin; S, g, θ, χ0 | χ = C/(T − θ) + χ0, com C = 0,12505 g² S(S+1); M = N g μB S BS(x), x = g μB S H/(kT) | Fechada | 3.1 (Curie e Curie–Weiss); 3.2 (Brillouin) |
| Monômero com ZFS | S de 1 a 7/2; D, E, g∥, g⊥, TIP, ρ | H = D\[Sz² − S(S+1)/3\] + E(Sx² − Sy²) + μB B·g·S | Diagonalização de uma matriz (2S+1) por (2S+1), com média em pó; fórmula fechada para S = 1 (abaixo) | 3.2 |
| Co(II) octaédrico | λ (acoplamento spin–órbita), κ (redução orbital), Δ (distorção axial), A, g, TIP | Termo 4T1g tratado como L = 1 efetivo com S = 3/2 (12 estados): H = −Aκλ L·S + Δ(Lz² − 2/3) + μB B·(−Aκ L + 2S), com A entre 1 e 3/2 | Diagonalização 12 por 12, com média em pó. **Forma a conferir** em Kahn, em Figgis e Hitchman e em Lines (1963) | 3.2 |
| Dímero de S = 1/2 | J, g, TIP, ρ, zJ′ | H = −J S1·S2; χM = (2N g² μB²/kT) / (3 + e^(−J/kT)) | Fechada, conferida contra a diagonalização | 3.2 |
| Dímeros homo e heterospin | J, g, SA e SB | E(Stot) = −J\[Stot(Stot+1) − SA(SA+1) − SB(SB+1)\]/2; χM = (N g² μB²/3kT) Σ Stot(Stot+1)(2Stot+1) e^(−E/kT) / Σ (2Stot+1) e^(−E/kT) | Fechada por acoplamento vetorial (Kambe) quando g é igual nos dois sítios; diagonalização com ZFS, anisotropia ou g diferentes | 3.2 |
| Trímeros | Triângulo equilátero (J), isósceles (J e J′) e linear (J1 e J2), de S = 1/2 ou maior | H = −J(S1·S2 + S2·S3 + S3·S1) no equilátero | Fechada só no equilátero de S = 1/2 (abaixo); diagonalização nos demais | 3.2 |
| Clusters | Tetrâmeros (quadrado, cubano), anéis e topologias desenhadas pelo usuário | Hamiltoniano geral | Diagonalização por blocos de MS ou de Stot; limites na tabela de tamanhos | 3.2 até o limite do motor; 3.3 além |
| Cadeias | S = 1/2 antiferromagnética (Bonner–Fisher), ferromagnética, alternada, clássica para S grande | Expressões empíricas (abaixo), com anéis finitos exatos como oráculo; o polinômio clássico fica a até cerca de 2% do limite de cadeia (tabela de validação) | Fechadas | 3.3 |
| Correções comuns | zJ′, ρ, TIP, χ0 e χdia | χ = χM/(1 − λ χM), com λ = zJ′/(N g² μB²) para H = −J′ Σ Si·Sj | Fechada | 3.2 |
| Lantanídeos | Curie do multiplete (gJ, J), campo cristalino (parâmetros de Stevens), acoplamento Ln–Ln e Ln–radical | H = Σ Bkq Okq + μB gJ B·J, na base de J e MJ | Diagonalização | 3.3 |
| Transição de spin | ΔH, ΔS, Γ e os χMT dos estados de spin alto e baixo | Solução regular de Slichter e Drickamer (1972, a conferir): ln\[(1 − γ)/γ\] = \[ΔH + Γ(1 − 2γ)\]/RT − ΔS/R | Fechada, com γ(T) por solução numérica | 3.3 |
| Sólidos e metais | Pauli e Landau (cobre), Langevin e Brillouin, magnetização de Bloch (cobalto) | A definir com o usuário | Fechadas | Só se confirmado (seção 24) |

```text
Trímero equilátero de S = 1/2, H = −J(S1·S2 + S2·S3 + S3·S1):
  χM = (N g² μB² / 4kT) · (1 + 5 e^(3J/2kT)) / (1 + e^(3J/2kT))

Monômero de S = 1, H = D[Sz² − 2/3]  (D > 0: o nível M = 0 é o mais baixo); D e kT na mesma unidade:
  χ∥ = (2N g² μB² / kT) · e^(−D/kT) / (1 + 2 e^(−D/kT))
  χ⊥ = (2N g² μB² / D)  · (1 − e^(−D/kT)) / (1 + 2 e^(−D/kT))
  χpó = (χ∥ + 2 χ⊥) / 3

Cadeia de S = 1/2 antiferromagnética, H = −J Σ Si·Si+1 (J < 0), x = |J| / (2kT):
  χM = (N g² μB² / kT) · (0,25 + 0,14995 x + 0,30094 x²) / (1 + 1,9862 x + 0,68854 x² + 6,0626 x³)
```

Os seis coeficientes da cadeia são os da expressão empírica de Estes e colaboradores (Inorg. Chem. 17, 1415, 1978, a conferir), ajustada aos resultados numéricos de Bonner e Fisher (Phys. Rev. 135, A640, 1964, a conferir). Foram escritos de memória e comparados aqui com anéis exatos: o polinômio fica entre −1,1% e +1,8% do anel de 12 spins para kT/abs(J) de 0,64 a 100 (tabela de validação). Isso não diz se o desvio é do polinômio ou de um coeficiente trocado na memória; só a fonte primária decide, e até lá o modelo não entra na biblioteca. Quando o ajuste pedir precisão melhor que 2%, as alternativas são o anel finito exato extrapolado em N e uma parametrização moderna da cadeia uniforme e da alternada (Johnston e colaboradores, Phys. Rev. B 61, 9558, 2000; referência a conferir).

#### Construtor de Hamiltoniano de spin

É o equivalente, para o DC, do ajuste de espectros do AC: o usuário descreve o sistema e o app calcula.

- **Desenho.** Uma tela com sítios e ligações. Cada sítio tem o rótulo do íon, S, g (isotrópico ou axial) e, se for o caso, D e E; cada ligação tem J. Atalhos de topologia: dímero, trímero triangular, trímero linear, tetrâmero quadrado, cubano, anel de N sítios e cadeia finita.
- **Parâmetros nomeados e vínculos.** Ligações equivalentes por simetria usam o mesmo parâmetro (J1, J2 e assim por diante). Cada parâmetro é livre, fixo ou vinculado, e a igualdade é exata, por reparametrização, e não por penalidade (seção 9).
- **Hamiltoniano legível.** O app escreve o Hamiltoniano em texto e em LaTeX, com a convenção de J, para o parágrafo de Métodos.
- **Níveis de energia.** Diagrama dos níveis contra o campo (diagrama de Zeeman) e, nos Hamiltonianos isotrópicos, a escada de spin, com cada nível rotulado pelo spin total. É a conferência visual de que o modelo faz sentido, por exemplo se o estado fundamental é o esperado.
- **Prévia ao vivo.** Ao mover um controle, χMT(T) é recalculada sobre os dados (a diagonalização de modelos pequenos leva microssegundos), e o botão Ajustar parte dali.
- **Salvo como modelo.** O sistema desenhado vira um modelo do usuário na biblioteca (seção 9), com versão, reutilizável em outros arquivos e projetos.
- **Limites avisados antes de rodar.** O app calcula o número de estados e o maior bloco e, acima do limite do motor escolhido, diz o que fazer (simetria, bloco, motor nativo) em vez de travar.

#### Tamanho do problema

| Sistema | Estados | Maior bloco de MS | Leitura |
| --- | --- | --- | --- |
| Íon único (S de 1/2 a 7/2) ou Ln(III) com J = 15/2 | 2 a 16 | 1 | Imediato |
| Dímero de S = 1/2 | 4 | 2 | Imediato |
| Trímero de S = 1/2 | 8 | 3 | Imediato |
| Anel de 6 spins 1/2 | 64 | 20 | Imediato |
| Anel ou cadeia de 12 spins 1/2 | 4 096 | 924 | Cerca de 0,15 s para o maior bloco, neste ambiente |
| Dímero de S = 5/2 | 36 | 6 | Imediato |
| Cu(II) e Gd(III) (S = 1/2 e 7/2) | 16 | 2 | Imediato |
| Gd₂ (2 íons de S = 7/2) | 64 | 8 | Imediato |
| 4 íons de S = 2 | 625 | 85 | Blocos pequenos |
| 4 íons de S = 5/2 | 1 296 | 146 | Blocos pequenos; a matriz inteira leva cerca de 0,4 s (interpolação dos tempos medidos) |
| 8 íons de S = 5/2 | 1 679 616 | 135 954 | Fora do alcance da diagonalização densa |

Os blocos de MS valem quando o Hamiltoniano conserva Sz: troca isotrópica, g isotrópico, ZFS axial e campo ao longo de z. Com E diferente de zero, troca anisotrópica ou média em pó de M(H), usa-se a matriz inteira. Os tempos medidos aqui (NumPy e LAPACK, matriz simétrica densa em dupla precisão, ambiente de nuvem, só indicativos) foram cerca de 0,2 s para 1 000, 1,3 s para 2 000 e 4 s para 3 000 (duas execuções, com variação de cerca de 10%). O Eigen 3.4.0, que o motor já usa, traz um solucionador de autovalores para matrizes autoadjuntas; acima de algumas centenas de dimensões, LAPACK ou OpenBLAS pode ser bem mais rápido, o que pesa na licença e na distribuição. Onde cada motor assume a tarefa é o spike F3-2.

#### Como o ajuste é feito

- **Variável e pesos.** O padrão é χMT contra T; χM e M/Nβ contra H/T são opções. Pesos iguais ou relativos (1/y²); o desvio padrão do momento que vem no arquivo não vira peso (regra herdada, seção 9). O app mostra R² e RSS e também o fator de concordância R = Σ(χMT obs − χMT calc)² / Σ(χMT obs)², de uso comum em artigos de magnetismo molecular; é informação, não critério de aceite.
- **Ajuste global.** χMT(T) a um campo e M(H) a várias temperaturas entram como blocos de um só problema, com parâmetros compartilhados (g, J, D) e peso declarado por bloco (seção 9, Fase 3).
- **Derivadas por diferenças centrais.** Autovetores de níveis degenerados não são únicos, e derivar por esse caminho é instável (seção 9). A Jacobiana vem de diferenças centrais com passo relativo escolhido por teste; a hipótese de partida é 10⁻⁶ (spike F3-5).
- **Parametrização.** J e D sem restrição de sinal; g em intervalo físico; ρ e zJ′ com limites declarados; grandezas positivas em logaritmo. Todo limite fica gravado no modelo.
- **Vários inícios com os dois sinais.** χMT em pó costuma ter mínimos de custo parecido para J positivo e negativo e para D positivo e negativo. O app inicia com ambos os sinais, lista todos os mínimos encontrados com seus custos e oferece o mapa de custo em duas dimensões (por exemplo J contra g).
- **Chutes tirados dos dados.** g e S pela constante de Curie do patamar de alta temperatura; o spin total do estado fundamental pelo patamar de baixa temperatura (χMT tende a 0,12505 g² Stot(Stot+1)); o sinal de J pela inclinação de χMT em baixa temperatura.
- **Identificabilidade antes da interpretação.** Valem posto, condição, matriz de correlação e parâmetros em limite (seção 9). São esperados avisos como “g e χ0 se compensam”, “J e zJ′ se compensam” e “o sinal de D não se determina só com χMT em pó; ajuste M(H) em vários campos”; o app os detecta pela Jacobiana, não por regra fixa.
- **Incerteza em degraus.** Erro padrão local por padrão e perfil de verossimilhança de J e de D como recomendação para artigos; bootstrap quando o perfil for caro (seção 9). Comparar topologias é com AIC, AICc e BIC, só com os mesmos pontos e pesos, e sem vencedor automático.
- **g vindo do EPR.** Quando o projeto tem o EPR da mesma amostra, o valor de g entra como parâmetro fixo, com a origem “EPR da amostra X” gravada (integração entre módulos; o EPR é a Fase 5).
- **Lote.** O mesmo modelo aplicado a vários arquivos ou compostos, com uma tabela-resumo (J, g e D por amostra, com os erros) exportável para o artigo. O modelo, as correções e os pesos juntos formam uma receita reaplicável (.plotfast-recipe.json, seção 5).

#### Validação do bloco de Kahn

Os números da coluna “Medido neste plano” foram medidos em Python com NumPy e SciPy, com g = 2,1 e as constantes da CODATA 2018. São diferenças entre duas contas que usam as mesmas constantes, e não as refiz com as de 2022 (dedução minha: a edição não muda a ordem de grandeza delas).

| Oráculo | Casos | Medido neste plano | Meta no desktop |
| --- | --- | --- | --- |
| Dímero de S = 1/2, fórmula fechada contra diagonalização | J = +50, −300 e 0 K; T = 5, 50 e 300 K | Diferença relativa de até 2,2×10⁻¹⁶ (nove casos) | Até 10⁻¹² nos três motores |
| Trímero equilátero de S = 1/2 | J = +40 e −120 K; T = 4, 60 e 300 K | Até 2,2×10⁻¹⁶ (seis casos) | Até 10⁻¹² |
| Dímero de S = 5/2 pela energia de Kambe | J = −20 K; T = 5, 50 e 300 K | Até 8,4×10⁻¹⁵ | Até 10⁻¹² |
| S = 1 com D = 7 K, χ∥ e χ⊥ fechadas contra M/H numérico | T = 2, 10 e 100 K | Até 6×10⁻⁸, limitada pelo passo de campo da derivada numérica | Até 10⁻⁶ pela derivada numérica e até 10⁻¹² pela forma de Van Vleck |
| Van Vleck geral contra M/H numérico, S = 3/2, D = −5 K, E = 1 K | T = 1,5, 8 e 80 K | Até 6,1×10⁻⁹ | Até 10⁻⁷ |
| Anel de S = 1/2 contra o polinômio de Estes (escrito de memória) | N = 8, 10 e 12; kT/abs(J) de 0,3 a 100, com H = −2J Σ Si·Si+1 | Anel menos polinômio, em relação ao polinômio, para N = 12: −1,1% em 0,64; +0,05% em 1; −0,06% em 1,5; +0,8% em 4; +1,5% em 6; +1,8% em 10; +1,3% em 20; +0,7% em 50; +0,4% em 100. De 4 em diante o resultado é o mesmo para N = 8, 10 e 12 (limite de cadeia); abaixo de 0,64 o tamanho finito domina (−3,2% em 0,5 e −23% em 0,3) | Dois testes: o modelo reproduz a expressão da fonte primária (a conferir) até 10⁻¹²; e o anel extrapolado em N (com N = 14) passa a ser o oráculo, com o desvio do polinômio documentado no modelo (hoje até 1,8%) |
| Campo molecular, limite de alta temperatura | Anel de 10 spins de S = 1/2, H = −J′ Σ Si·Sj com J′ = 1 K; T = 100 e 200 K | θ da diagonalização 0,5% e 0,25% abaixo do previsto zJ′ S(S+1)/(3k) = 0,5 K | 1% para kT a partir de 100 J′ |
| PHI e MAGPACK como referência local | Pelo menos 8 modelos: dímero, trímero, S = 1 e S = 3/2 com ZFS, Co(II), Cu–Gd, anel de 6 e cubano | Não executado | 10⁻⁶ relativo (hipótese), só depois de consultar as licenças |
| Dados experimentais | Composto de J conhecido na literatura (o acetato de cobre(II) monoidratado é o dímero clássico; o valor a conferir) e dados do laboratório | Não executado | Sem dados reais, o módulo não é declarado validado |

#### Saídas do ajuste de DC

Tabela de parâmetros com erro padrão local, intervalo (perfil ou bootstrap, quando pedido) e marca de fixo, vinculado ou em limite; matriz de correlação; χMT observada e calculada, com resíduos e resíduos padronizados; diagrama de níveis do modelo ajustado; contribuições separadas (impureza, TIP, χdia); e a tabela-resumo do lote. O registro “Origem” (seção 5) guarda modelo e versão, convenção do Hamiltoniano, constantes e edição, motor, versão e SHA-256, pesos, pontos incluídos e excluídos e as correções com suas origens. O rascunho de Métodos sai assim, com os campos entre colchetes preenchidos pelo resultado (texto ilustrativo):

> Os dados de susceptibilidade DC (\[campo\] kOe, \[faixa\] K) foram corrigidos do diamagnetismo (constantes de Pascal, χdia = \[valor\] × 10⁻⁶ cm³ mol⁻¹) e ajustados ao Hamiltoniano H = −J S1·S2 de um dímero de S = 1/2, com g, J, ρ e TIP livres, por mínimos quadrados não lineares com pesos \[iguais\] (PlotFast Desktop \[versão\]; núcleo \[versão\], SHA-256 \[hash\]). Os erros padrão vêm da covariância local da Jacobiana, calculada por diferenças centrais, e o intervalo de J vem do perfil de verossimilhança. Resultado: J = \[valor\] ± \[erro\] cm⁻¹ e g = \[valor\] ± \[erro\].

### AC, relaxação e campo ótimo

**Recomendo migrar o fluxo AC com as mesmas regras, o mesmo motor e as mesmas baterias de teste do HTML, e só depois ampliá-lo.** É o trecho mais conferido do projeto, e essas conferências viram a bateria de paridade do marco 3.1 (spike F3-1). No desktop muda o entorno: o resultado vive num projeto que reabre, a invalidação em cascata segue o grafo de dependências da seção 5 e o motor nativo roda os mesmos modelos fora do limite do navegador.

#### Regras que o desktop herda do HTML

- **Sem filtro automático de qualidade.** Sinal de χ″, pico fora da janela, R², convergência e identificabilidade geram avisos, nunca exclusões. Quem exclui é o usuário, por série ou por ponto, de forma reversível, com justificativa e histórico (curadoria A4); a exclusão vale para todas as vistas e invalida o que dependia dela. Ficam como requisitos operacionais só dados finitos, ao menos quatro frequências distintas e solução finita.
- **Massa e massa molar à mão, por arquivo (decisão do usuário).** Nada é inferido de m, mg e mf do cabeçalho nem do nome do arquivo; enquanto faltarem, o arquivo espera, e o app não calcula com um valor padrão despercebido. A conversão é χ = (M / HAC) · (Mmolar / m), com a amplitude HAC de cada linha (não o campo DC), massa em g, massa molar em g mol⁻¹ e resultado em cm³ mol⁻¹, sem fator 2, √2 ou 4π, porque os arquivos já trazem componentes demoduladas.
- **O desvio padrão do momento do DC nunca vira incerteza do AC.** Pesos AC só com erros completos e explícitos; sem eles, o ajuste espectral é sem peso e a covariância local vem do comportamento dos resíduos, sob as hipóteses do modelo (incerteza do ajuste, não desvio de repetições).
- **Valores medidos intactos.** χ″ negativo permanece, sem módulo, truncamento ou logaritmo; campo e temperatura medidos ficam separados dos nominais; nenhum zero vira ε para caber na escala log (o ponto some só da vista log, com aviso).
- **Três ideias diferentes de erro.** Erro padrão local (covariância do ajuste), largura da distribuição de ln τ (propriedade do modelo, ligada à não exponencialidade) e resíduo. Ausência de erro não vira zero, e parâmetro fixo não recebe erro padrão zero. As barras em τ e Γ são assimétricas, exp(μ ± s) e os inversos, com a definição de s gravada na figura.
- **Unidades canônicas.** K, Hz, Oe e s por dentro; kOe, ms, τ⁻¹ e ln(τ/s) só na apresentação, e trocar a unidade ou a grandeza do eixo não refaz o ajuste.
- **Taxas somam; tempos não.** Γ = ΣΓi com cada Γi > 0, somadas em escala logarítmica por estabilidade, e os resíduos são ln Γobs − ln Γcalc. Em vistas de tempo, cada contribuição é desenhada como 1/Γi.
- **Limite do Raman.** O expoente livre fica em 0,1 ≤ n ≤ 9, decisão do PlotFast (o ccfit2 aceita n ≥ 0 sem teto); o limite ativo é destacado e nunca recebe covariância como se fosse um ótimo interior.
- **Motor explícito.** C++/Ceres (nativo ou WebAssembly) e TypeScript são escolhas visíveis, sem troca silenciosa; o resultado grava motor, versão e SHA-256 do núcleo, e respostas de tarefas cujos dados ou seleção já mudaram são descartadas.

#### Modelos espectrais

| Modelo | Parâmetros | Observação |
| --- | --- | --- |
| Debye ideal | χS, χT, τ | Caso α = 0; largura zero é válida |
| Debye generalizado (Cole–Cole) | χS, χT, τ, α | O “Debye estendido” do artigo é o mesmo modelo e fica como nome de exibição |
| Cole–Davidson | χS, χT, τ, β | Assimétrico; o tempo comparável entre modelos é exp⟨ln τ⟩, não o parâmetro τ |
| Havriliak–Negami | χS, χT, τ, α, β | β limitado a 1 |
| Debye duplo | Dois τ, duas contribuições e α por ramo | O ramo é escolhido à mão (ordenados por tempo, sem rastreamento físico); o app avisa troca de ramo e degeneração |
| Duplo com α comum e contribuições iguais | Dois τ e um α | Versão com menos parâmetros do duplo |

```text
χ*(ω) = χS + (χT − χS) / [1 + (iωτ)^(1−α)],     ω = 2πf,   0 ≤ α < 1,   τ > 0
largura da distribuição de ln τ = √{ [1/(1−α)² − 1] · π²/3 }
```

O tempo que segue para τ(T) e τ(H) é a média logarítmica exp⟨ln τ⟩, e a incerteza propaga a covariância local até ln τ. Os seis modelos rodam no kernel C++ e, como alternativa explícita, em TypeScript.

#### Mecanismos térmicos de τ(T)

```text
Γ(T) = 1/τ = ΓQTM + A·T + C·T^n + τ0⁻¹·exp(−Ueff/T) + F/T^b
```

Cada termo é selecionável, com parâmetros livres, fixos ou vinculados e limites declarados. A tabela separa o que está no HTML estável do que só existe na cópia de desenvolvimento de 22/10/2026, auditada em separado.

| Termo | Forma | Observação | No HTML |
| --- | --- | --- | --- |
| Orbach | τ0⁻¹ e^(−Ueff/T) | Erro de energia também em cm⁻¹ | Estável |
| Raman | C·Tⁿ | 0,1 ≤ n ≤ 9 quando livre | Estável |
| Direto | A·T | Termo linear em T | Estável |
| QTM | ΓQTM, constante em T |  | Estável |
| RTB | F/Tᵇ, com b fixo em 1 ou livre | Termo do artigo de Tb e Gd | Estável |
| Raman-I por par de fônons | C·e^(ω/T) / (e^(ω/T) − 1)² | Igual à forma do ccfit2 com C = 10^R; avaliada de modo estável para ω/T grande | Cópia de 22/10 |
| Bottleneck Raman-I | 1 / \[1/(C·Tⁿ) + β·T^(−m)\] | Equivale a 1/(τ spin–rede + τ banho) | Cópia de 22/10 |
| Bottleneck Raman-I + QTM | 1 / \[1/(C·Tⁿ + ΓQTM) + β·T^(−m)\] | Chutes iniciais corrigidos na auditoria | Cópia de 22/10 |
| Bottleneck Direto | 1 / \[1/(A·T) + β·T^(−m)\] | Com m = 1, A e β não se separam (ambos variam como T⁻¹); o app avisa e sugere m = 2. O n não participa, e o app recusa ajustá-lo | Cópia de 22/10 |

Os termos da cópia entram no marco 3.1 só depois de passarem pela mesma regressão sintética da auditoria (recuperação exata dos parâmetros em curvas geradas pelas fórmulas do ccfit2, aviso estrutural, rejeição de n inativo, bloqueio de combinações Brons–Van Vleck que dividiriam parâmetros). A comparação experimental disponível é o bottleneck Raman + QTM do Tbedpa a 1000 Oe, com n = 7 fixo: com os 61 espectros do PlotFast o ajuste é ruim e os parâmetros não são identificáveis; nos 46 espectros que o ccfit2 aceita (2,0 a 12,5 K), os motores térmicos concordam, e m = 2 dá R² = 0,886 contra R² = 0,969 com m livre (0,565 ± 0,047) e posto completo. A seleção continua manual.

**Procedimento Raman em duas etapas.** Na primeira, uma regressão linear de ln Γ contra ln T, sem pesos e numa faixa escolhida pelo usuário, estima C e n; na segunda, C e n entram fixos no ajuste dos demais termos (F e b, por exemplo). Hoje os erros da segunda etapa são condicionais e não carregam a incerteza da primeira. No marco 3.3, o desktop propaga a primeira etapa por Monte Carlo paramétrico com a covariância da regressão, repetindo a segunda a cada réplica e contando as falhas (spike F3-10).

**Pesos e covariância.** Cinco políticas, escolhidas à mão: o envelope documentado do ccfit2 (padrão da interface), a reprodução literal da versão 5.14.0 (`from_ac_dc`, com as particularidades preservadas e sem aceitar modelos duplos), o erro padrão local, a largura da distribuição e pesos iguais. Sem σ, o app bloqueia por padrão, ou usa pesos iguais para todos se o usuário escolher. A covariância pode ser reescalada de forma relativa, RSS/(N − k), padrão compatível com o ccfit2 5.14.0, ou com σ absolutos. A tabela de pesos efetivos por ponto entra no resultado.

#### Decaimento DC e KWW

O ajuste da exponencial esticada (KWW) de M(t) devolve τ\* e β; a passagem para os mecanismos usa o tempo geométrico, não τ\*:

```text
⟨ln τ⟩ = ln τ* + γE · (1 − 1/β),    τgeom = exp⟨ln τ⟩,    largura de ln τ = √[(β⁻² − 1) · π²/6]
erro padrão local de ⟨ln τ⟩ = gᵀ · Cov · g,   com gτ = 1/τ* e gβ = γE/β²   (γE: constante de Euler–Mascheroni)
```

Com τ\* = 10 s e β = 0,5, o tempo geométrico vale 5,6145948357 s (caso do teste do HTML, reconferido aqui em Python). Cada ponto enviado carrega dados de origem, temperatura, campo, amostra, τ\*, β, τgeom, largura e erro propagado; covariância indisponível fica como erro desconhecido, nunca zero. O t0 é fixo e rastreável hoje; o t0 livre e a propagação dos erros de t0, T e H entram no marco 3.3. Alterar ou remover pontos DC invalida tudo o que deriva deles. Os grupos por amostra e campo (amplitude máxima de 1 Oe) e por temperatura em τ(H) (0,1 K) são ordenados, sem encadeamento de vizinhos e com os valores originais preservados; no desktop viram preferências do projeto, com esses padrões.

#### Campo ótimo e τ(H)

```text
Γ(H) = 10^(−Q) / (1 + 10^(−QH) · H^p) + 10^C · H^m + 10^Ct        (H em Oe)
Hopt = arg máx τ(H) = arg mín Γ(H), em [Hmín, Hmáx], por amostra, temperatura, ramo e intervalo
```

Os termos de QTM, potência e constante são selecionáveis; o padrão é só a constante, e os expoentes p e m podem ficar fixos. Campo negativo exige ramo ou hipótese par explícita; H = 0 é válido e some só da vista log. O app mostra dois resultados rotulados, o maior τ entre os campos medidos aceitos e o Hopt estimado pelo modelo, e não confunde o máximo de χ″(H) com o Hopt. A potência crescente tem nome neutro, porque uma única isoterma não separa Raman-II de processo direto. A tabela de parâmetros traz as conversões para B1 = 10^(−Q), B2 = 10^(−QH), B3 = 10^C/2 e B4 = 10^Ct, com erros propagados em primeira ordem quando os erros locais são confiáveis. Os tempos vêm dos mesmos ajustes espectrais da seção anterior ou de um τ(H) colado ou importado à mão (que não recebe diagnóstico espectral). A incerteza do Hopt sobe em degraus:

| Método | O que faz | Quando dá intervalo | Estado no HTML |
| --- | --- | --- | --- |
| Bootstrap paramétrico condicional | Gera ruído normal em ln Γ com H fixo e refaz ajuste e busca a cada réplica (B de 200 a 10 000, 2 000 sugerido; semente reproduzível) | Percentil aproximado de 95% só se todas as réplicas forem interiores e confiáveis; senão, percentis exploratórios rotulados | Entregue; cobertura medida em dois cenários (46 de 50 em cada), sem validar de forma geral |
| Propagação espectral | Regera os espectros em torno de cada ajuste, refaz tempos, mecanismos e busca | Só com todas as réplicas regulares | Entregue; contra SciPy com funções do ccfit2, 90 espectros e 10 campos, diferença máxima de Hopt de 5,05×10⁻¹⁰ Oe |
| Perfil restrito | Restrição estacionária exata e reotimização (QTM + potência, com ou sem constante, expoentes fixos 0 < p ≤ m) | Intervalo assintótico só em caso regular e fechado, limiar χ²₁ = 3,841 | Entregue |
| Perfil geral | Expoentes livres, p > m e bordas, por COBYLA com verificação de todos os extremos | Nenhum: sempre exploratório | Entregue |
| Calibração de cobertura | Bootstrap sob a hipótese de Hopt em 9 cenários × 100 experimentos × 199 réplicas | Ainda não libera intervalo geral | Auditoria: cobertura de 93% a 100% (Clopper–Pearson); 100% nas bordas pode indicar teste conservador |

Falhas e réplicas irregulares ficam registradas, sem descarte para melhorar a cobertura. O que falta antes de liberar um intervalo geral é mais experimentos, sementes e proximidade progressiva das bordas, QH e constante livres, empates e identificação fraca, além do protocolo de material confirmado pelo usuário.

**Janela de frequência antes do τ(H).** O diagnóstico do arquivo YbPhox mostrou que, em 28 de 31 campos, o máximo de χ″ cai na borda de 10 kHz e só 4 de 31 picos modelados ficam dentro da janela; os tempos desses ajustes vêm de extrapolação e não sustentam Hopt nem mecanismo. O desktop passa a mostrar, por espectro, onde o pico modelado cai (dentro, na borda ou fora, por qual fator) e, por série, quantos caem dentro, antes de qualquer τ(H) ser interpretado. É um aviso, não um filtro.

#### Análise conjunta H e T

```text
Γ(H,T) = 10^(−Q) / (1 + 10^(−QH) · H^p) + 10^R · T^n + 10^g · H^x · T^y + 10^(−A) · exp(−U/T)
```

O usuário marca as fontes da mesma amostra, exclui pares individualmente, escolhe pesos e limites e fixa parâmetros; o ajuste minimiza resíduos em ln Γ com multistart e diagnóstico da Jacobiana, e exige dois campos, duas temperaturas e N > k pares independentes. Espectros sem τ atual bloqueiam o ajuste. A saída é uma cena 3D (medido e calculado nos mesmos H e T) e resíduos 2D em ln Γ contra T, coloridos por H. O HTML a compara com o SciPy (TRF) em três grades sintéticas, com diferença máxima de parâmetro livre de 1,37×10⁻⁶ e custos concordantes; não foi comparada com o ccfit2 nem validada com dados reais. No desktop roda no motor nativo e entra no spike F3-7.

#### Waveform e simulador

O ccfit2 tem um fluxo de waveform separado, que aplica FFT (`numpy.fft.fft` e `fftfreq`) aos sinais temporais de campo e de momento antes de montar o experimento AC. O HTML não o implementa e, corretamente, não aplica FFT a espectros em frequência já demodulados (os arquivos do ACMS trazem M′ e M″). No marco 3.3 o desktop lê waveform com a lib.fft: remoção do nível médio, janela declarada (retangular quando o número de períodos é inteiro; outra, registrada, quando não é), FFT, escolha da fundamental e de harmônicos e cálculo de χ′ e χ″ pela fase relativa ao campo, entrando depois no mesmo fluxo de espectros. O contrato de teste é sintético: senóides de amplitude e fase conhecidas devolvem χ′ e χ″ exatos até a tolerância, inclusive com número fracionário de períodos e com ruído (spike F3-9). O formato do arquivo de waveform do magnetômetro ainda não foi visto; sem amostra, só o núcleo FFT é construído e testado.

O simulador teórico (soma de taxas dos termos térmicos em escala logarítmica, três representações, cópia para o experimental, CSV, JSON e SVG) migra sem mudança, fica visível só no AC, não alimenta o ajuste e não produz erro nem R².

#### O que já foi comparado com o ccfit2

| Evidência | Resultado | Limite |
| --- | --- | --- |
| C++ contra SciPy, custo de 102 casos (93 AC e 9 de τ(T)) e de 18 casos novos | 102 de 102 e 18 de 18 dentro de 10⁻¹⁰ + 10⁻⁴·abs(RSS); maiores diferenças absolutas 2,634×10⁻⁷ e 3,349×10⁻¹³ | 28 casos com limites ativos sem covariância; o caso Nd é fisicamente mal ajustado |
| ccfit2 nativo nos mesmos casos | 96 chamadas com 63 custos finitos; nos 18 casos novos, 11 finitos | Resultado ausente não conta como concordância |
| JavaScript contra SciPy em 17 casos AC (sintéticos e reais) | Diferença relativa máxima de 3,917×10⁻⁶ nos parâmetros e 9,254×10⁻⁷ nos erros padrão | Referência do motor JS, não do C++ |
| 47 espectros de campo ótimo (Dy, Er e Yb) com o ccfit2 nativo | 45 de 47 convergem; diferença máxima de ln τ alinhado de 5,71×10⁻⁷; erros locais concordantes | Duas falhas de Dy preservadas |
| Mecanismos de campo, nove ajustes experimentais | Nove custos concordantes; maior diferença de ln Γ ≈ 2,62×10⁻⁷ | Três modelos de soma com posto 3 de 4, Hopt bloqueado |
| Análise H e T contra SciPy (TRF) | Três grades sintéticas, 1,37×10⁻⁶ | Não é o ccfit2 |

**Nada disso demonstra equivalência global com o ccfit2.** Falta um protocolo único (mesmos dados, seleção, pesos, limites e inícios, relatório de divergências por modelo) e esse é o spike F3-7. O ccfit2 (GPL-3.0) serve de referência de fórmulas e de oráculo nos testes; nenhum código dele entra no produto.

### Interface do módulo

**Recomendo que o Magnetismo use a casca comum da seção 10 sem exceções, e que a especificidade fique na trilha da técnica, nas vistas e no inspetor.** O mockup mostra o módulo com o ajuste de um dímero de Cu(II) (dados simulados) nos temas claro e escuro.

| Região (seção 10) | No Magnetismo |
| --- | --- |
| Explorador | Amostra, com as medições DC e AC e os resultados (ajustes, τ(T), campo ótimo) como filhos |
| Trilha da técnica | DC: Dados, Correções, Análise, Modelo, Ajuste, Figura. AC: Dados, Espectros, Curadoria, τ(T), Campo ótimo, Figura. Cada passo é registrado na receita e pode ser pulado |
| Área de trabalho | Abas Gráfico, Tabela (planilha com seleção em lote), Análise e Relatório (Origem e Métodos) |
| Inspetor | Contextual: ficha da amostra, correções, modelo, parâmetros (livre, fixo, vinculado, limites, início e erro), pesos e motor; “Avançado” recolhido |
| Painel inferior | Passos, Resultados (parâmetros com erro padrão e R²), Resíduos e Registro (origem e avisos) |
| Barra de estado | Motor (nativo, WebAssembly ou TypeScript), tarefas com progresso e cancelar |

- **Duas áreas, um só estado.** DC e AC são duas áreas do mesmo módulo e compartilham a ficha da amostra (massa, massa molar, fórmula, preparo em pó, cristal ou óleo). O AC se divide em Espectros, Relaxação com temperatura, Campo ótimo e Análise H e T; o Construtor de Hamiltonianos e o Simulador são ferramentas à parte.
- **Vistas do DC.** χMT contra T, χ⁻¹ contra T, M contra H, M/Nβ contra H/T, M(t), FC e ZFC, Arrott e magnetocalórico, com a janela deslizante do Curie–Weiss e o resultado do ajuste de Kahn sobreposto.
- **Vistas do AC.** χ′ e χ″ contra f e Cole–Cole, um campo por vez, com seletor de campo e barra térmica contínua; trajetória por temperatura; τ contra 1/T (também ln τ e taxa); τ(H); 3D de τ(H,T). Trocar de campo não exclui dados da análise.
- **Matriz de estado por série.** Para conjuntos grandes (47 espectros no campo ótimo, 128 séries de temperatura nos arquivos do ACMS), uma grade de temperatura por campo mostra cada espectro como ajustado, com aviso, excluído ou bloqueado, e um clique abre o ajuste dele com resíduos. Substitui a rolagem de uma lista longa.
- **Resíduos e erros ao lado da figura.** Resíduos de χ′ e χ″ empilhados, absolutos ou divididos por σ, com média, RMSE, MAE, RSS, R² por componente e χ² reduzido quando definido; escolha das barras (erro local, largura ou nenhuma) com a ajuda curta que explica a diferença.
- **Predefinições de figura para artigo.** “χMT com ajuste e M(H) em destaque”, “Cole–Cole com barra térmica”, “Arrhenius com contribuições” e “τ(H) com contribuições e Hopt”, cada uma um preset .plotfast-preset.json (seção 8).
- **Avisos em linguagem do usuário.** Uma frase, a causa e o que fazer (“O pico de χ″ está na borda da janela; τ vem de extrapolação”, “Posto 3 de 4: A e β não se separam com m = 1”), sempre com o atalho para a vista que mostra o problema.
- **Encaminhamentos.** Do ajuste espectral para τ(T), do M(t) para τ(T) e do τ(T) para os mecanismos, com a origem e a invalidação em cascata visíveis no Explorador.

### Pedido de amostras e dados de teste

**Recomendo pedir poucos arquivos bem escolhidos, acompanhados das perguntas certas, em vez de uma coleção grande sem explicação.** Quem contata os fabricantes é o usuário; o plano só prepara o pedido, e o modelo de e-mail fica na seção 25.

| O que pedir | Para quê | Prioridade |
| --- | --- | --- |
| Um arquivo de cada família de magnetômetro da Quantum Design (SQUID, VSM e AC, em PPMS e MPMS), com cabeçalho completo; nomes e extensões a confirmar com o fabricante | Estender o leitor além dos 21 arquivos do ACMS já testados e conferir que o roteador separa DC de AC | Alta |
| Arquivo do Cryogenic (modelo do laboratório) com a documentação do cabeçalho do .res | A unidade do momento, que o cabeçalho não informa (hoje o usuário escolhe A·m² ou emu) | Alta |
| Lake Shore, MicroSense e outros VSM | Não há importador hoje | Média |
| Um arquivo de waveform, com a descrição de cada coluna, frequência, amplitude, taxa de amostragem e número de períodos | Spike F3-9 | Média (marco 3.3) |
| Porta-amostras vazio, nas mesmas temperaturas e campos de uma amostra | Passo de fundo (marco 3.1) | Alta, com o laboratório |
| De 3 a 5 compostos de estrutura e J conhecidos (dímero de Cu(II), trímero, Co(II) com ZFS, par Cu–Gd), com χMT(T), M(H) e a referência do valor publicado | Validação experimental dos modelos de Kahn (marco 3.2) | Alta, com o laboratório |
| Medidas AC em vários campos e temperaturas, com material e protocolo confirmados | Protocolo experimental ainda pendente do campo ótimo, calibração de cobertura e spike F3-7 | Média |

Perguntas para cada fabricante: a unidade do momento; se M′, M″ e a amplitude AC são de pico ou eficazes (RMS); o sinal e a convenção de fase de χ″; o significado de m, mg, mf, de “M-Std.Dev.” e dos códigos de estado; se a temperatura é da amostra ou do sistema nas rampas; como o arquivo marca varreduras de campo, rampas e pausas; se existe documentação oficial do formato e se o arquivo pode ser citado e usado como dado de teste. **Arquivos do laboratório com dados ainda não publicados não vão para o repositório público**: as fixtures públicas são sintéticas ou liberadas por escrito, e as demais ficam num repositório privado de testes.

### Entrega por marcos

#### Marco 3.1 — Paridade e base

**Entra.**

- Ficha da amostra (massa, massa molar, fórmula, sem valor padrão) e importação do ACMS, do DC da Quantum Design, do Cryogenic e da colagem, com o relatório de linhas lidas e rejeitadas.
- DC clássico migrado (χpara·T, M molar, M/Nβ, M contra H/T, M(t) com KWW e t0 rastreável, Curie–Weiss centrado, histerese) e novo: calculadora de Pascal (spike F3-8), fundo do porta-amostras, janela deslizante do Curie–Weiss, Curie e Curie–Weiss do catálogo.
- AC migrado: seis modelos, curadoria, τ(T) com os termos estáveis e, se o usuário confirmar (decisão 4 abaixo), os da cópia de 22/10 depois da regressão; etapa Raman, pesos, transferência do KWW pelo tempo geométrico, campo ótimo de CO-0 a CO-6 com Hopt (bootstrap, propagação espectral e perfis), análise H e T e simulador; novo: indicador da janela de frequência.
- Motor: o kernel C++ em duas formas (nativa e WebAssembly) e TypeScript, no contrato da seção 9, com núcleo e SHA-256 gravados.
- Projeto: análises que reabrem, invalidação em cascata, leitor do JSON plotfast-analysis-3 do HTML, exportação por figura e parágrafo de Métodos com a Origem.

**Pronto quando.**

1. O spike F3-1 passa: todas as baterias herdadas, com as tolerâncias do HTML.
2. Os 28 arquivos reais (21 ACMS e 7 DC do Cryogenic) importam com as mesmas contagens do HTML (18.401 pontos AC, cópias incluídas, e 942 pontos DC) e o mesmo relatório de rejeições; os três DAT do campo ótimo dão 423 pontos, 47 espectros e 2 linhas incompletas.
3. O caminho arquivo, τ(T), figura e Métodos roda sem sair do módulo, e o projeto salvo reabre com os mesmos resultados (mesmo hash de resultado).
4. Nenhuma regra herdada foi afrouxada, com um teste por regra: massa manual, nenhum filtro automático, nenhum σ vindo do DC, erro ausente diferente de zero, fixo sem erro padrão.
5. O usuário aceita o módulo com pelo menos dois conjuntos próprios.

#### Marco 3.2 — Modelos de Kahn

**Entra.** O catálogo de 3.2 (monômero com ZFS, Co(II) quando a forma for conferida, dímeros, trímeros, tetrâmeros pequenos, zJ′, ρ, TIP e χ0, este também opcional no Curie–Weiss), o Brillouin ajustado a uma isoterma com o teste de sobreposição de M contra H/T, o construtor com níveis de energia, o motor de Van Vleck geral (nativo e WebAssembly, TypeScript para sistemas pequenos), a média em pó, o ajuste global χMT(T) e M(H), a partida com os dois sinais, a identificabilidade, o perfil de verossimilhança de J e de D, o lote, o conversor de convenções e o rascunho de Métodos.

**Pronto quando.**

1. Os oráculos da tabela de validação cumprem as metas da coluna “Meta no desktop” (10⁻¹² nas fórmulas fechadas; de 10⁻⁷ a 10⁻⁶ contra a derivada numérica de M/H).
2. Os spikes F3-2, F3-4 e F3-5 estão decididos, e o F3-3 conferiu cada equação do catálogo; modelo sem a marca “conferida” fica fora da biblioteca.
3. Pelo menos três compostos reais reproduzem o J publicado dentro das incertezas declaradas, ou a diferença é explicada (convenção, correção, faixa).
4. Os avisos de identificabilidade aparecem nos casos de teste (g e χ0, J e zJ′, sinal de D com χMT em pó).
5. O F3-6 está concluído, se as licenças permitirem.

#### Marco 3.3 — Ampliação

**Entra.** Clusters até o limite do motor com simetria; cadeias (polinômio de Estes depois do F3-3, anel extrapolado e cadeia alternada); lantanídeos com campo cristalino; transição de spin; troca anisotrópica e Dzyaloshinskii–Moriya; monocristal; FC e ZFC, Arrott e Arrott–Noakes, magnetocalórico, área do laço e saltos em dM/dH na histerese e Honda–Owen; waveform; t0 livre; propagação da etapa Raman; bootstrap e perfis dos mecanismos térmicos; relatório de equivalência com o ccfit2; “Sólidos e metais”, se confirmado. O ajuste simultâneo de χMT(T), M(H) e EPR é a meta funcional do módulo e depende da Fase 5.

**Pronto quando.** Cada item tem o seu oráculo: nos lantanídeos, o limite de Curie do multiplete (χT de 14,17, 11,82, 7,88, 11,48, 14,07 e 2,57 cm³ K mol⁻¹ para Dy, Tb, Gd, Er, Ho e Yb, conferidos aqui por 0,12505 gJ² J(J+1)); na waveform, o F3-9; na etapa Raman, o F3-10; nos clusters, a comparação com a diagonalização densa nos tamanhos que cabem nela; e o relatório do F3-7 publicado, com cada alegação de equivalência do app limitada ao que ele permite.

### Spikes da Fase 3

| Spike | Pergunta e método | Pronto quando |
| --- | --- | --- |
| F3-1 | Os motores do desktop reproduzem as baterias do HTML? Portar os 102 mais 18 casos de custo contra o SciPy, os 17 casos AC, a regressão dos mecanismos térmicos e as de campo, KWW e H e T, nos três motores | Todos passam com as tolerâncias herdadas (10⁻¹⁰ + 10⁻⁴·abs(RSS) no custo); diferenças por caso listadas; nenhuma tolerância afrouxada sem registro de decisão |
| F3-2 | Qual motor diagonaliza o quê? Eigen (nativo e WebAssembly), LAPACK ou OpenBLAS (nativo) e TypeScript, nos tamanhos da tabela de tamanhos; tempo, memória, licença e tamanho do instalador | Tabela de decisão por tamanho de bloco; limites do TypeScript e do WebAssembly declarados; licenças conferidas |
| F3-3 | As equações do plano batem com as fontes? Com o exemplar do Kahn e as fontes primárias (Bleaney e Bowers 1952, Kambe 1950, Van Vleck, Lines 1963, Figgis e Hitchman, Estes e colaboradores 1978, Bonner e Fisher 1964, Slichter e Drickamer 1972; todas a conferir) | Tabela “equação do plano contra equação da fonte”, com a convenção de cada uma; cada modelo do catálogo recebe a marca “conferida” ou fica fora |
| F3-4 | Quantos pontos de média em pó bastam? Lebedev e outras grades, M(H) de S = 3/2 com ZFS e de Co(II), de 0,1 a 7 T | Menor número de pontos com erro relativo de até 10⁻⁶ contra uma grade densa; custo medido; critério de convergência automático no app |
| F3-5 | Qual o passo das diferenças centrais? Passos relativos de 10⁻⁸ a 10⁻³ contra a derivada de Hellmann–Feynman onde ela existe e contra precisão estendida | Passo e escala dos parâmetros que dão erros padrão com concordância de 10⁻⁶ relativo, inclusive com níveis degenerados |
| F3-6 | PHI e MAGPACK concordam? Consultar as licenças e rodar localmente os pelo menos oito modelos da linha “PHI e MAGPACK” da tabela de validação, com as mesmas convenções e correções | Concordância de 10⁻⁶ relativo (hipótese) ou diferença explicada por convenção; nenhum código ou dado deles no repositório |
| F3-7 | O ccfit2 e o PlotFast concordam sob as mesmas condições? Protocolo único (dados, seleção, pesos, limites e inícios) para os modelos AC, τ(T), τ(H) e H e T; resultado ausente conta como ausente | Relatório publicado com as divergências por modelo e a causa; o app só diz que concorda onde o relatório permite |
| F3-8 | A tabela de Pascal está correta? Transcrever a tabulação de Bain e Berry e conferir em cinco ou mais compostos com χdia publicado | Cada linha transcrita testada; as somas por fórmula reproduzem os valores publicados dentro do arredondamento da fonte |
| F3-9 | A FFT do waveform devolve χ′ e χ″ corretos? Sinais sintéticos (amplitude, fase, número fracionário de períodos, ruído, harmônicos) e, com amostra, o arquivo real | Erro dentro da tolerância declarada em todos os casos e concordância com o módulo de waveform do ccfit2 nas mesmas entradas |
| F3-10 | A propagação da etapa Raman cobre? Dados sintéticos de duas etapas com C e n conhecidos; Monte Carlo com a covariância da regressão contra o bootstrap dos dois estágios e contra o ajuste simultâneo | Cobertura do intervalo de F e b próxima de 95% num ensaio de 100 experimentos × 199 réplicas, como na auditoria do Hopt, com as falhas contadas |

### Testes e critérios de aceite do módulo

- **Fórmulas e constantes.** 0,12505, 5584,94, 2,8279 e 1,438777 K por cm⁻¹ com a tabela de constantes versionada; leitor de fórmula; Pascal.
- **Oráculos numéricos.** A tabela de validação de Kahn, o ccfit2 e o SciPy, e casos sintéticos com resposta conhecida (recuperação dos parâmetros com ruído e cobertura).
- **Propriedades.** Sem TIP nem χ0, χMT em alta temperatura tende a 0,12505 Σ gi² Si(Si+1) em qualquer topologia, convenção de J ou ordem dos sítios; com J = 0 e D = 0, o resultado é a soma de Curie dos íons; converter a convenção do Hamiltoniano e os J devolve o mesmo χ; permutar sítios equivalentes e inverter o campo não mudam χ; com g igual nos sítios, M(H) tende em campo alto à saturação N g μB Σ Si e dM/dH tende a χ em campo baixo; o pó coincide com (χ∥ + 2χ⊥)/3 do cálculo orientado; trocar de motor não muda o resultado além da tolerância.
- **Arquivos reais.** Os 28 arquivos, os três DAT do campo ótimo e o arquivo YbPhox, com hash e sem rede; só o que tem autorização entra no repositório público.
- **Regressão visual.** As quatro predefinições de figura para artigo do módulo, exportadas e comparadas com as imagens de referência (seção 19).
- **O que não vale como aceite.** R² alto, concordância em um único arquivo, resultado de outro programa sem as mesmas correções e convenções, ou “passou nos testes” sem os oráculos.

### Mapa do HTML para o desktop

| No HTML | No desktop |
| --- | --- |
| `src/ac-workspace.js`, `ac-curation.js` e `scientific-flow.js` | Módulo `magnetism`: seleção, curadoria, resíduos e as correções A1 e A2, em TypeScript; a interface é refeita em React sobre a casca da seção 10 |
| `src/relaxation-weights-numerics.js`, `relaxation-weights-ui.js` e `mechanism-uncertainty.js` | `lib.fit` (pesos, covariância e erros), com os mesmos testes |
| `src/optimal-field-*.js`, `field-mechanisms*.js`, `field-bootstrap*.js` e `field-profile*.js` | `magnetism/field`: dados, tempos, mecanismos, Hopt, bootstrap, propagação e perfis; o COBYLA (jcobyla, MIT) entra no apêndice de licenças |
| `src/joint-relaxation.js` e `relaxation-simulator.js` | `magnetism/joint` e `magnetism/simulator` |
| `src/classical-analysis.js` | `magnetism/dc` (Curie–Weiss, histerese e M(t)) |
| Kernel C++ (Ceres 2.1.0 e Eigen 3.4.0) e kernel de campo (modelo 7) | `engine.native` e a mesma fonte em WebAssembly; o kernel de campo deixa de ser um bundle à parte |
| `src/graph-export.js`, `axis-typography.js` e `colecole-import.js` | Exportador e tipografia compartilhados (seção 8); o Cole–Cole teórico vira leitor do módulo |
| JSON `plotfast-analysis-3` | Leitor de importação; no desktop a análise é um registro do projeto e o JSON fica como exportação versionada |
| `tests/*.cjs` e fixtures | Casos `golden/*.json` e fixtures versionados; a fixture do Tb2500, que faltava na revisão de 13/10 e impediu a suíte ampla `numerics.cjs` de completar (conferir se ainda falta), se resolve antes da migração |

### Riscos do módulo

| Risco | Mitigação |
| --- | --- |
| Convenção de J, D ou g trocada, com erro de fator 2 | Hamiltoniano sempre visível, conversor de convenções, convenção gravada no resultado e teste de propriedade |
| Modelo do Co(II) ou polinômio de cadeia com forma errada de memória | Marca “a conferir” até o F3-3; modelo sem fonte conferida não entra na biblioteca |
| Mínimos locais e parâmetros não identificáveis (sinal de J e de D) | Partida com os dois sinais, perfis, mapa de custo, avisos pela Jacobiana, M(H) em vários campos |
| Custo de diagonalização em clusters grandes | Limites avisados antes de rodar, blocos de MS, motor nativo, decisão no F3-2 |
| Regressão da paridade AC por diferenças entre WebAssembly, nativo e TypeScript | F3-1, tolerâncias herdadas e três motores sempre testados juntos |
| Alegação de equivalência com o ccfit2 maior que a evidência | Texto do app preso ao relatório do F3-7; regra de redação da seção 19 |
| Conclusão de mecanismo a partir de ajustes mal identificáveis (caso YbPhox) | Indicador da janela de frequência, bloqueio de intervalo sem regularidade, “R² alto não valida mecanismo” no guia |
| Licenças (ccfit2 GPL-3.0, PHI, MAGPACK, OpenBLAS) | Uso só como referência, sem copiar código; licenças consultadas antes dos spikes F3-2 e F3-6 |
| Erro de transcrição na tabela de Pascal | Teste por linha e conferência em compostos publicados (F3-8) |
| Mecanismos da cópia de 22/10 sem integração no estável | Entram no marco 3.1 só depois da regressão sintética e da comparação experimental |
| Expectativa de “metais” como Cu e Co sólidos | Decisão do usuário na seção 24; o catálogo traz a linha “Sólidos e metais” só se confirmada |

**Pendências de conferência desta seção:** o livro do Kahn e as fontes primárias do spike F3-3 (Bleaney e Bowers, Kambe, Van Vleck, Lines, Figgis e Hitchman, Estes, Bonner e Fisher, Johnston e colaboradores, Slichter e Drickamer, Pascal, Honda e Owen); os coeficientes do polinômio de cadeia; a forma do Hamiltoniano do Co(II); o valor de J do acetato de cobre(II) monoidratado; as licenças do MAGPACK, do LAPACK e do OpenBLAS (a do PHI está no apêndice H.5) e a da biblioteca de quadratura de Lebedev; os formatos dos demais magnetômetros e do waveform; os valores das constantes das duas edições da CODATA nas páginas do NIST (apêndice F.2).

**Decisões do usuário que alimentam a seção 24:** (1) “metais” como íons em complexos, com ou sem a linha de Cu e Co em estado sólido; (2) a convenção padrão do Hamiltoniano (H = −J S1·S2 proposta); (3) quais três a cinco compostos reais servem de validação e quem os fornece; (4) integrar ao produto os mecanismos de 22/10 (par de fônons, bottleneck e Brons–Van Vleck) no marco 3.1; (5) a ordem dentro do marco 3.2, se a prioridade é o monômero com ZFS e o Co(II) ou os dímeros e trímeros; (6) quem pede os arquivos de outros magnetômetros e de waveform aos fabricantes.

## 14. Módulo RMN

**Recomendo construir o módulo de RMN em torno de uma trilha de oito etapas que o usuário vê e edita (FID, janela e transformada, fase, linha de base, referência, picos e integrais, multipletos, figura), em que cada etapa grava seus parâmetros como um passo reproduzível; os seis pedidos do usuário entram como etapas ou ferramentas dessa trilha, e o primeiro marco já leva um espectro de 1H da pasta da Bruker até a figura de artigo, sem passar por outro programa.** O processamento do 1D roda em TypeScript, em Web Workers (lib.fft e lib.curves); o 2D, a simulação de spins e os ajustes pesados ficam no motor nativo, em marcos posteriores.

O módulo é a Fase 4 do plano (seção 22). A lib.fft que a seção 9 prometeu é definida aqui, com contrato e testes; a lib.spin é a mesma do Magnetismo e do EPR e só entra no marco 4.3. As contas desta seção foram conferidas para o plano com sinais sintéticos (Python com NumPy) e com fontes públicas; o que não pôde ser conferido está marcado “a conferir”. Nada aqui declara o módulo validado: o plano define os testes que permitirão dizê-lo.

A seção segue esta ordem: os seis pedidos e onde entram, o posicionamento diante de TopSpin, MestReNova e NMRium, a trilha de oito etapas, as contas do FID ao espectro, a leitura dos arquivos da Bruker, a lib.fft e seus testes, a fase e a linha de base, a referência (TMS, solvente e Ξ), os picos e as integrais, os multipletos e o J, a atribuição e a comparação com o teórico, a figura para artigo, os passos e as receitas, os formatos, as séries e o 2D, a simulação, o método de Evans e o qNMR, a interface, os testes, a entrega por marcos, os spikes, as amostras, os riscos e as decisões.

### Os seis pedidos e onde entram

| Pedido | Como entra | Marco |
| --- | --- | --- |
| 1. Tem TMS ou não? Ajustar em 0 e acertar as escalas | Etapa Referência: o app sugere (pico perto de 0 ppm; solvente do cabeçalho) e o usuário confirma; o valor do solvente vem de uma tabela com fonte e versão; a escala pode ser vista em ppm, em Hz ou relativa a um pico; outros núcleos usam o solvente ou, depois, a referência indireta por Ξ | 4.1 (1H e 13C, por TMS ou solvente); 4.2 (Ξ e outros núcleos) |
| 2. J é a distância entre os picos vezes alguma coisa | O fator é a frequência do espectrômetro: J (Hz) = Δδ (ppm) × SF (MHz). Régua de J entre duas linhas e, depois, análise de multipleto que ajusta as linhas | 4.1 (régua); 4.2 (análise) |
| 3. Comparar teórico e real e assinalar os picos óbvios | Atribuição em três níveis: contagem de H pelas integrais, pares de linhas com o mesmo J e espectro teórico montado de uma tabela do usuário; a predição de deslocamentos só entra se o spike F4-6 liberar as licenças | 4.2 (níveis 1 e 2, teórico da tabela); 4.3 (predição) |
| 4. Figura para artigo, com zoom por caixa de seleção | A caixa cria um inset da FigureSpec (seção 8), com régua de J, máscara de solvente e integrais em degraus; predefinição “RMN de 1H para artigo” | 4.1 (figura simples); 4.2 (insets e régua) |
| 5. Salvar as etapas | Cada operação é um passo gravado no projeto (seção 5); receitas reaplicam a sequência a outros espectros; o parágrafo de Métodos sai dos passos | 4.1 |
| 6. Sinal por tempo, Fourier, frequência | Etapas FID e Janela e FT, com uma vista que mostra o FID, a janela e o espectro lado a lado e explica a relação entre eles | 4.1 |

**O que o módulo acrescenta ao pedido.**

- Assistente de LB com S/N e largura ao vivo, e aviso quando o alargamento passa a esconder o J que o usuário quer medir.
- Referência com proveniência: valor, fonte e versão da tabela ficam no passo e no parágrafo de Métodos.
- Reprodutibilidade: o FID do arquivo bruto nunca é alterado; o espectro é sempre recalculado dos passos, e alterar um passo invalida em cascata os seguintes (regra da seção 5).
- Séries (temperatura variável, cinética, titulação) como matriz de espectros (seção 7), com a mesma receita aplicada a todos.
- Ponte com o Magnetismo: o método de Evans (susceptibilidade em solução) alimenta o módulo de Magnetismo, e o qNMR calcula a pureza com a incerteza declarada.
- Marcação opcional de impurezas e solventes comuns (água, graxa, acetato de etila e outros) a partir de tabelas publicadas, só como anotação que o usuário aceita ou ignora.
- Exportação para NMReDATA e JCAMP-DX, para que a análise saia do PlotFast sem perder as atribuições.

### Posicionamento diante de TopSpin, MestReNova e NMRium

| Referência | Papel | O que o PlotFast adota | O que faz de outro modo |
| --- | --- | --- | --- |
| TopSpin (Bruker) | Software do fabricante para aquisição e processamento, com comandos de texto e parâmetros como LB, GB, SI, PHC0 e PHC1 | Nomes e parâmetros dos comandos como apelidos na paleta de comandos (seção 10); os arquivos de processamento (`pdata`) como oráculo de paridade | Nenhum comando altera o dado no lugar: cada um vira um passo reversível; a interface é uma trilha de etapas, não uma linha de comando |
| MestReNova (Mestrelab) | Programa comercial muito usado para processar e analisar espectros, com leitura de formatos de vários fabricantes (lista na página de suporte da Mestrelab, a conferir na versão atual) | O fluxo de referência, picos, integrais e multipletos numa vista só, e o relatório de texto no estilo de periódico | Passos gravados e reaplicáveis, referência com fonte, figura de artigo com inset e régua de J, formatos documentados e integração com os outros módulos |
| NMRium (Zakodium, MIT) | Aplicativo web aberto de processamento e análise; o pacote nmr-processing (MIT, versão 13.0.2 quando consultado) traz processamento de 1D | Licença compatível: serve de referência e, se o spike F4-2 aprovar, de biblioteca | Projeto local, em arquivo, com histórico, séries e ponte com o Magnetismo |

Recomendo escrever a lib.fft própria (pequena e testável) e avaliar o nmr-processing apenas para a fase automática, a linha de base e a detecção de picos (spike F4-2), depois de comparar o comportamento com os espectros de teste.

### A trilha em oito etapas

O FID do arquivo bruto é imutável; o espectro é uma saída dos passos. Cada etapa abaixo é um passo (seção 5) com seus parâmetros gravados, ligável e desligável. Os apelidos de TopSpin seguem a seção 10 e a lista final sai do spike F4-1.

| Etapa | O que faz | O que o passo grava | Apelido | Marco |
| --- | --- | --- | --- | --- |
| 1. FID | Mostra o sinal no tempo (real, imaginário e módulo); remove o filtro digital da Bruker; opcionalmente remove o deslocamento DC e corta pontos finais | Origem e valor do atraso do filtro, DC (liga ou desliga), pontos usados | n/a | 4.1 |
| 2. Janela e FT | Multiplica por uma janela, aplica o fator 0,5 do primeiro ponto, preenche com zeros e transforma | Tipo e parâmetros da janela, fator do primeiro ponto, SI | lb, gb, efp | 4.1 |
| 3. Fase | φ0, φ1 e pivô, manual ou automática (sempre mostrada ao usuário antes de valer) | φ0, φ1, pivô (ppm), método | apk, ph0, ph1 | 4.1 |
| 4. Linha de base | Polinômio ou ALS em regiões sem picos, que o usuário vê e edita | Método, ordem ou parâmetros, regiões | abs, basl | 4.1 |
| 5. Referência | TMS, solvente ou Ξ (seção “Referência”) | Pico, valor atribuído, método, solvente, versão da tabela | `.cal` | 4.1 |
| 6. Picos e integrais | Detecção por limiar do ruído; integrais por região com normalização | Limiar (em múltiplos de σ), regiões, referência da integral | ppf, pps, `.int` | 4.1 |
| 7. Multipletos | Classifica o multipleto e mede o J | Linhas, classe, J e incerteza, método | mana | 4.2 |
| 8. Figura | Monta a FigureSpec com insets, régua de J, máscara de solvente e predefinição | A própria FigureSpec | n/a | 4.1 e 4.2 |

### Do FID ao espectro: as contas

Os números abaixo valem para o exemplo usado nos testes: 1H a 400,13 MHz, `SW_h` de 8000 Hz e TD de 65.536 (32.768 pontos complexos).

```text
Δt = 1 / SW_h                       por ponto complexo (o DW da Bruker é metade disso: TD conta real e imaginário)
AQ = (TD / 2) · Δt                  4,096 s no exemplo
resolução sem zero-fill = 1 / AQ    0,2441 Hz = 6,1×10⁻⁴ ppm
passo após zero-fill = SW_h / SI    SI = 65.536: 0,1221 Hz = 3,05×10⁻⁴ ppm
largura do espectro = SW_h / SF     19,99 ppm
```

A janela multiplica o FID antes da transformada e vale só no tempo adquirido, não nos zeros acrescentados:

```text
exponencial      w(t) = exp(−π · LB · t)                              LB em Hz
gaussiana        w(t) = exp(−(π · b · t)² / (4 ln 2))                 FWHM de b Hz
Lorentz→Gauss    w(t) = exp(+π · a · t − (π · b · t)² / (4 ln 2))     a = 1/(π T2*) cancela o decaimento
seno deslocado   w(t) = sin(φ + (π − φ) · t / AQ)                     φ = 0 seno; φ = π/2 cosseno; ao quadrado = qsine
primeiro ponto   x[0] ← 0,5 · x[0]
espectro         S = FFT( x · w ), com zero-fill até SI = 2^m ≥ TD/2
```

O mapa entre estas formas e os parâmetros do TopSpin (WDW, LB, GB, SSB) é conferido no spike F4-1; a relação entre SSB e φ (φ = π/SSB) está “a conferir”. O fator 0,5 do primeiro ponto vem do uso corrente do TopSpin (parâmetro FCOR, “a conferir”). A ordem das operações segue a do exemplo de 1D da Bruker no nmrglue (remover o filtro, zero-fill, transformar, fase, descartar o imaginário e inverter o eixo).

```text
f(k) = (k − N/2) · SW_h / N                    deslocamento em Hz em relação à portadora (SFO1), k = 0 … N−1
δ(k) = [(SFO1 − ν0) / ν0] · 10⁶ + f(k) / ν0    em ppm, com ν0 em MHz a frequência de 0 ppm
R(ν) = Re{ S(ν) · exp[ i · (φ0 + φ1 · (ν − νp) / SW_h) ] }
atraso de k pontos complexos  ⇒  φ1 = 360 · k graus em todo o SW
filtro digital: k = GRPDLY (≈ 67,98 no exemplo)  ⇒  φ1 ≈ 24.473°
```

O eixo é desenhado com δ decrescente da esquerda para a direita; o sinal de f(k) depende da convenção do arquivo e é fixado em cada leitor (F4-1 e F4-5), e o sinal de φ1 pela comparação com o `1r` do TopSpin.

**Medido para o plano** (sinais sintéticos de 65.536 pontos, `SW_h` de 8000 Hz, passo digital de 0,122 Hz):

- a largura a meia altura da absorção é 1/(π `T2*`) + LB, com diferença máxima de 1,1×10⁻² Hz em seis casos (`T2*` de 0,1 e 0,5 s, LB de 0 a 3 Hz); a janela gaussiana pura dá FWHM igual a b, com diferença de no máximo 2×10⁻³ Hz (b de 0,5, 1 e 3 Hz);
- um atraso de 67 pontos corrigido por φ1 = 360 · 67° restaura o espectro com erro relativo de 2,7×10⁻¹¹; com 67,9862 pontos, de 2,6×10⁻⁵. O sinal é sintético e causal, sem precursor: o teste prova que a conta está certa, não que o filtro real se comporta assim, o que o F4-1 decide com arquivos reais;
- o fator 0,5 reduz o deslocamento da linha de base de 1,3×10⁻⁴ para 1,7×10⁻⁸ da altura do pico (`T2*` de 0,5 s) e de 1,25×10⁻³ para 1,6×10⁻⁶ (`T2*` de 0,05 s).

**Assistente de LB.** Para uma linha única com `T2*` de 0,5 s, AQ de 4,096 s e ruído branco, o S/N do pico e a largura variam com o LB assim (modelo simples; o assistente mede nos dados reais, com o σ do ruído por MAD):

| LB (Hz) | 0 | 0,3 | 0,64 | 1,0 | 2,0 | 5,0 |
| --- | --- | --- | --- | --- | --- | --- |
| S/N relativo | 1,00 | 1,89 | 2,02 | 1,97 | 1,73 | 1,28 |
| Largura a meia altura (Hz) | 0,64 | 0,94 | 1,27 | 1,64 | 2,64 | 5,64 |

O máximo de S/N ocorre com LB = 1/(π `T2*`) (o filtro casado), à custa do dobro da largura. O assistente mostra as duas curvas, marca o LB do filtro casado e avisa quando o LB passa de metade da menor distância entre as linhas do multipleto selecionado; esse limite é uma hipótese a calibrar no F4-4.

**Vista “Entender a transformada”** (marco 4.1). Três painéis ligados: o FID com a janela sobreposta, o espectro e uma legenda interativa que liga o que se vê a cada grandeza: a frequência é a oscilação, a largura vem da taxa de decaimento (1/(π `T2*`)) e a área, da amplitude inicial. Um segundo exemplo mostra um dupleto: o envelope do FID oscila com período 1/J, que para J = 7,1 Hz é 0,141 s, e a vista liga a distância entre as linhas (J, em Hz) ao período desse batimento. O efeito do preenchimento com zeros também aparece: não cria informação, só interpola o desenho do pico (tabela da lib.fft, ao fim da seção).

### Leitura dos arquivos da Bruker

**Como o usuário entrega os dados.** Arrasta a pasta do experimento (ou a da amostra, com vários experimentos, ou um zip) depois de escolher o instrumento no upload (seção 7). O leitor lista os experimentos (número, núcleo, programa de pulsos, título) e o usuário marca quais abrir; o 2D aparece na lista, mas só abre no marco 4.3.

| Arquivo | Conteúdo | Como o PlotFast usa |
| --- | --- | --- |
| `fid` (1D) ou `ser` (2D) | Pontos reais e imaginários intercalados: inteiros de 32 bits (DTYPA = 0) ou doubles de 64 bits (DTYPA = 2), com a ordem dos bytes em BYTORDA | Lê com DataView; TD/2 pontos complexos; tipo e ordem dos bytes vêm do `acqus`, nunca por palpite (o significado dos valores de BYTORDA e o preenchimento das linhas do `ser` ficam “a conferir” no F4-1) |
| `acqus` (e `acqu2s` para 2D) | Parâmetros de aquisição em texto no estilo JCAMP-DX: TD, `SW_h`, SW, SFO1, BF1, O1, NUC1, DECIM, DSPFVS, GRPDLY, PULPROG, NS, solvente, temperatura | Preenche a Medição e o relatório de leitura; nomes e unidades conferidos no F4-1 |
| `pdata/1/procs` | Parâmetros do processamento salvo no TopSpin: SI, SF, OFFSET, PHC0, PHC1, WDW, LB, GB, SSB | Só informação: o app não os aplica sem pedido; a opção “Reproduzir o TopSpin” usa janela, fase e SI do `procs` e mostra a diferença para o `1r` |
| `pdata/1/1r` e `1i` | Espectro processado pelo TopSpin, inteiros de 32 bits em escala `NC_proc` | Oráculo do teste de paridade; também abre como espectro quando não há FID |
| `title` e `pulseprogram` | Texto | Guardados como metadado do Arquivo bruto, sem interpretação |

**Filtro digital.** Os espectrômetros Bruker modernos filtram o sinal digitalmente; o início do FID traz o precursor do filtro e, se nada for feito, o espectro sai com uma fase de primeira ordem enorme. DECIM e DSPFVS identificam o filtro e GRPDLY dá o atraso de grupo em pontos, às vezes fracionário. O módulo usa o GRPDLY quando existe e é positivo; sem ele, usa a tabela por DECIM e DSPFVS, como a função `rm_dig_filter` do nmrglue (licença BSD), que serve de oráculo, com código próprio. O atraso k é compensado deslocando o FID em k pontos (a parte inteira no tempo, a fracionária como fase de primeira ordem de 360 · k° na transformada) e descartando os pontos do precursor que sobram no fim, como faz o nmrglue (a opção exata fica “a conferir” no F4-1). O passo FID grava o atraso usado e a origem (GRPDLY, tabela ou manual); arquivos sem a informação (outros fabricantes) seguem sem filtro, com a fase ajustada pelo usuário. A comparação com o `1r` do TopSpin em arquivos reais decide se o resultado é aceitável; a meta inicial, a calibrar no F4-1, é diferença máxima de 10⁻⁴ da altura do maior pico.

### lib.fft: contrato e testes

| Função | Contrato |
| --- | --- |
| `fft`, `ifft` | Vetores Float64 (re, im) de comprimento qualquer: radix-2 e Bluestein para N não potência de 2 (a leitura de waveform do Magnetismo usa N exato). Sem fator na direta e 1/N na inversa, documentado |
| `window` | Tipo e parâmetros, devolve o vetor (as quatro janelas acima) |
| `zeroFill`, `reverse`, `shiftAxis` | Preenchimento com zeros até SI, inversão do eixo e eixo em Hz e ppm |
| `phase` | φ0, φ1 e pivô, em graus |
| `peakInterp` | Posição do pico por três pontos (parábola em y ou em 1/y) |
| `fft2` | Linhas e colunas, no marco 4.3 (o nativo assume os tamanhos grandes) |

Todas rodam em Worker, sem alocar no laço interno, e devolvem o mesmo resultado para a mesma entrada na mesma plataforma; entre plataformas, diferenças de 1 ulp nos fatores trigonométricos são esperadas, por isso as comparações usam tolerância relativa de 10⁻¹², não igualdade de bits. A meta de desempenho (FT de 64 k pontos complexos e interação de fase fluida) é medida no spike F4-10.

| Teste | Meta | Medido para o plano |
| --- | --- | --- |
| DFT direta, N de 8 a 1024 e N primo (1009) | Erro relativo ≤ 10⁻¹² | A implementar |
| Parseval e linearidade | ≤ 10⁻¹² | A implementar |
| Largura lorentziana 1/(π `T2*`) + LB | Diferença ≤ 0,02 Hz com passo de 0,122 Hz | 1,1×10⁻² Hz no pior de seis casos |
| Largura gaussiana = b | ≤ 0,005 Hz | 2×10⁻³ Hz |
| Atraso de k pontos | ≤ 10⁻⁹ (k inteiro); ≤ 10⁻⁴ (fracionário) | 2,7×10⁻¹¹ (k = 67); 2,6×10⁻⁵ (k = 67,9862) |
| Primeiro ponto | Redução do deslocamento por fator ≥ 10² | 7,6×10³ (`T2*` de 0,5 s); 7,6×10² (0,05 s) |
| Paridade com o `1r` do TopSpin | Meta inicial 10⁻⁴ da altura do maior pico | Spike F4-1 |

**Posição do pico por interpolação** (sinal de 4096 pontos, `SW_h` de 8000 Hz, `T2*` de 0,05 s, fase ideal, três linhas em 1234,5, 1500,37 e 1777,77 Hz; erro máximo em Hz):

| Zero-fill | Passo (Hz) | Máximo da grade | Parábola em y | Parábola em 1/y |
| --- | --- | --- | --- | --- |
| ×1 | 1,953 | 0,43 | 0,098 | 7×10⁻⁵ |
| ×2 | 0,977 | 0,43 | 0,014 | 1,3×10⁻⁴ |
| ×8 | 0,244 | 0,12 | 3×10⁻⁴ | 1×10⁻⁵ |

A parábola em 1/y é exata para uma linha lorentziana ideal, porque 1/y é uma parábola em f; com ruído, fase residual e multipletos, o erro real é dominado pelo S/N, e o spike F4-4 o mede em espectros reais. O zero-fill não acrescenta informação: melhora o desenho do pico e a interpolação.

### Fase e linha de base

São as duas etapas em que o espectro mais depende do olho do usuário, por isso o ajuste automático de cada uma **propõe e o usuário aceita**: nenhum passo automático vale sozinho, e todos mostram o antes e o depois.

**Fase manual.** Dois controles (φ0 e φ1, em graus) e um pivô em ppm, escolhido por clique no pico que deve ficar parado enquanto φ1 varia; também se pode arrastar na área do espectro. A parte imaginária aparece como guia opcional. Durante o arrasto o espectro é desenhado em vista decimada por mínimo e máximo (seção 9) e volta à resolução cheia ao soltar. φ1 aceita valores grandes, porque o filtro digital da Bruker produz milhares de graus (ver Leitura dos arquivos da Bruker).

**Fase automática.** O método proposto minimiza a entropia da derivada da parte real, com uma penalidade para pontos negativos (algoritmo ACME, de Chen e colaboradores, J. Magn. Reson. 158, 164, 2002; a comparação de algoritmos de de Brouwer, J. Magn. Reson. 201, 230, 2009; citações a conferir antes de publicar):

```text
R′(i) = R(i+1) − R(i)                        derivada discreta da parte real
p(i)  = |R′(i)| / Σ |R′(j)|
H     = − Σ p(i) · ln p(i)                   menor quando os picos são de absorção e a base é plana
P     = γ · Σ R(i)²   para R(i) < 0          penalidade de pontos negativos
(φ0, φ1) = argmin (H + P)                    Nelder–Mead a partir de uma grade grossa
```

O peso γ é calibrado no spike F4-3. O usuário escolhe a região do cálculo e pode mascarar o solvente, cujo pico grande domina a entropia; o app mostra H antes e depois e a fração da área negativa, e não decide sozinho se o resultado está bom. Espectros com poucas linhas, bandas largas (paramagnéticos), base muito distorcida e picos dispersivos de solvente são os casos de falha esperados; o F4-3 mede a taxa de falha em espectros reais e define o aviso. O nmrglue (BSD) traz implementações de referência (`autops`, com os métodos acme e peak\_minima; a conferir na versão) e serve de oráculo.

**Linha de base.** O padrão é um polinômio com recorte iterativo (ajusta, descarta os pontos acima do ajuste por mais de 2σ do ruído e repete), que dispensa marcar regiões; o usuário pode marcar regiões de base à mão, escolher o ALS (mínimos quadrados assimétricos, Eilers e Boelens, 2005, a conferir) ou marcar pontos para uma spline monotônica (PCHIP, sem oscilação entre os pontos):

```text
z = argmin  Σ w(i) · (y(i) − z(i))²  +  λ · Σ (z(i+2) − 2 z(i+1) + z(i))²
w(i) = p  se y(i) > z(i);   w(i) = 1 − p  caso contrário      (cerca de 10 iterações)
```

**Medido para o plano.** Espectro sintético de 32.768 pontos (0 a 10 ppm; passo de 0,122 Hz a 400,13 MHz), dez linhas lorentzianas de 1,5 Hz de largura, ruído σ de 0,2% da altura do maior pico e base de até 1,1% dessa altura (um cosseno lento, um morro largo e uma inclinação). O erro é o RMS da diferença entre a base estimada e a verdadeira nos pontos a mais de 20 larguras de qualquer linha:

| Método | Erro RMS da base (em σ) |
| --- | --- |
| Sem correção (a própria base) | 9,5 |
| Polinômio de ordem 3 com recorte | 1,4 |
| Polinômio de ordem 5 com recorte | 1,1 |
| Polinômio de ordem 8 com recorte | 0,3 |
| ALS, λ = 10⁵ e p = 0,001 | 2,4 |
| ALS, λ = 10⁷ e p = 0,001 | 2,4 |
| ALS, λ = 10⁹ e p = 0,001 | 2,2 |
| ALS, λ = 10⁷ e p = 0,01 | 1,8 |

Erro relativo da área em janela de ±20 larguras, com a mesma base:

| Linha | Sem correção | Polinômio de ordem 5 | ALS (λ = 10⁷, p = 0,001) |
| --- | --- | --- | --- |
| 5,30 ppm (altura 0,6; S/N 300) | −23,8% | +16,0% | +8,6% |
| 4,12 ppm (altura 1,0; S/N 500) | −42,2% | +1,3% | +2,3% |

Dois fatos saem daí. Nesta base suave o polinômio ganhou do ALS, e o ALS é a opção para bases que não são polinomiais; por isso o app oferece os dois e não escolhe sozinho. E, pelo cálculo, uma base errada por 1σ ao longo de ±20 larguras muda a área de uma linha com S/N de 300 em 0,002 × 40 / (π/2 × 0,6) = 8,5%: com janela larga, a linha de base domina o erro da integral (seção Picos e integrais). O passo mostra a diferença das integrais com e sem correção, para o usuário ver quanto a base pesa. Os tempos nos testes (de 27 a 294 ms em NumPy e SciPy) não são meta; o desempenho do ALS com solucionador pentadiagonal é medido no F4-10.

### Referência: TMS, solvente e Ξ

A referência fixa onde está o 0 ppm e é a etapa que o usuário descreveu primeiro. O fluxo do passo:

1. O app lê o solvente e o núcleo do cabeçalho (quando constam) e mostra o que leu.
2. Pergunta se a amostra tem TMS (ou DSS). Se sim, procura o pico mais alto numa janela de ±0,3 ppm em torno do 0 atual e propõe marcá-lo como 0,00 ppm; o usuário confirma ou clica outro pico.
3. Se não, propõe o sinal residual do solvente, com valor, fonte e versão da tabela; o usuário clica o pico (o app sugere o mais próximo do valor esperado, em ±0,5 ppm) e confirma. Também é possível digitar um valor para um pico clicado (padrão interno, literatura).
4. O eixo se desloca; o passo grava o pico, o valor atribuído, o método e a tabela; o painel mostra antes e depois em ppm e em Hz; desligar o passo desfaz.

A conta é uma fórmula fechada, porque δ é definido em relação a ν0 (a frequência de 0 ppm):

```text
δ = (ν − ν0) / ν0 · 10⁶                       ν e ν0 em MHz
ν0(novo) = νp / (1 + δ(atribuído) · 10⁻⁶)     νp = frequência absoluta do pico clicado
SR (Hz) = (ν0(novo) − ν0(antigo)) · 10⁶       deslocamento aplicado ao eixo
```

Exemplo conferido: ν0 = 400,130000 MHz e o CDCl3 aparecendo em 7,31 ppm (νp = 400,132925 MHz). Atribuindo 7,26, o novo ν0 é 400,130020 MHz, o deslocamento é 20,006 Hz (0,05 ppm × 400,13) e o pico passa a 7,260000 ppm. A escala pode ser vista em ppm, em Hz relativos ao 0 ou relativos a um pico (útil para medir J). Sem referência, o eixo mostra Hz em relação à portadora, com a faixa “sem referência” visível na figura e no relatório.

**Solventes.** Tabela própria e versionada (arquivo de dados com fonte e versão), digitada e conferida duas vezes a partir de Fulmer e colaboradores (Organometallics 2010, 29, 2176; DOI 10.1021/om100106e) e Gottlieb, Kotlyar e Nudelman (J. Org. Chem. 1997, 62, 7512); os valores abaixo são do 1H residual e do 13C do solvente, em ppm:

| Solvente | 1H residual | 13C |
| --- | --- | --- |
| CDCl3 | 7,26 | 77,16 |
| (CD3)2SO (DMSO-d6) | 2,50 | 39,52 |
| CD3OD | 3,31 | 49,00 |
| (CD3)2CO (acetona-d6) | 2,05 | 29,84 e 206,26 |
| C6D6 | 7,16 | 128,06 |
| CD3CN | 1,94 | 1,32 e 118,26 |
| CD2Cl2 | 5,32 | 53,84 |
| D2O (HDO) | 4,79 | não se aplica (sem carbono) |

No acetona-d6, no DMSO-d6 e no CD3CN o resíduo CHD2 é um quinteto, e o valor da tabela vale para o centro do multipleto (nota da tabela de 1997); o app sugere o centro, não a linha mais alta. O HDO depende da temperatura (4,79 ppm a cerca de 24 °C; a equação de dependência fica a conferir) e do soluto, e em D2O a referência interna é o DSS (recomendado para soluções aquosas, a conferir) ou o TSP, cujo deslocamento varia com o pH (a conferir). Os valores dependem de temperatura, concentração e soluto, com variações possíveis de alguns centésimos de ppm; a tabela de Babij e colaboradores (2016) para solventes de processo pode entrar depois (a conferir). O parágrafo de Métodos cita a fonte do valor usado, por exemplo: referenciado ao sinal residual do CDCl3 (7,26 ppm; Fulmer et al., 2010).

**Outros núcleos (marco 4.2).** Depois de o 1H da amostra estar referenciado, os demais núcleos usam a razão Ξ da IUPAC, que fixa a frequência de 0 ppm do núcleo X em relação à do 1H do TMS:

```text
ν0(X) = (Ξ(X) / 100) · ν0(1H, TMS)             MHz
```

| Núcleo (referência) | Ξ (%) | 0 ppm com ν0(1H) = 400,130000 MHz |
| --- | --- | --- |
| 13C (Me4Si) | 25,145020 | 100,612769 MHz |
| 15N (MeNO2) | 10,136767 | 40,560246 MHz |
| 19F (CCl3F) | 94,094011 | 376,498366 MHz |
| 29Si (Me4Si) | 19,867187 | 79,494575 MHz |
| 31P (H3PO4) | 40,480742 | 161,975593 MHz |
| 11B (BF3·Et2O) | 32,083974 | 128,377605 MHz |

Os valores são os da IUPAC de 2001 (Harris e colaboradores, Pure Appl. Chem. 73, 1795), conferidos numa cópia das tabelas; a atualização de 2008 fica a conferir. O 15N tem duas escalas (MeNO2 e NH3) que diferem em cerca de 380,50 ppm, e o passo grava qual foi usada. O arquivo de Ξ é versionado como o dos solventes. A referência indireta só vale se o 1H e o núcleo X foram medidos na mesma amostra e no mesmo campo; o app liga os dois experimentos pela Amostra (seção 5), pede confirmação e não a aplica sozinho.

### Picos e integrais

**Ruído.** O σ do ruído do espectro vem do MAD, σ = MAD / 0,6745, numa região de ruído (sugerida: a janela de 0,5 ppm de menor MAD fora de picos; o usuário pode arrastá-la, e ela fica gravada no passo). Em ruído gaussiano de σ = 2,0 e 100.000 pontos, o estimador deu 1,986.

**Picos.** Máximos locais acima de k·σ (padrão k = 5, que o usuário muda), separados por pelo menos meia largura. A posição vem da parábola em 1/y (lib.fft), a altura é interpolada e a largura vem do cruzamento da meia altura. A lista traz δ (ppm), ν (Hz), altura, S/N e largura (Hz), e mais tarde a classe do multipleto e a integral. Picos podem ser acrescentados e removidos à mão (marcados como manuais), e regiões de solvente e de TMS podem ser mascaradas sem apagar nada. A deconvolução global do nmr-processing (GSD) é avaliada nos spikes F4-2 e F4-4 para linhas sobrepostas, e o limiar k é calibrado com espectros reais no F4-4.

**Marcação de impurezas (opcional).** Para cada pico, o app lista as impurezas e solventes comuns da tabela publicada (a mesma fonte da referência, no solvente da medida) cujo deslocamento cai dentro de uma tolerância escolhida pelo usuário (padrão de 0,03 ppm, a calibrar). É anotação, “pode ser água”, que o usuário aceita ou ignora; nada é removido do espectro.

**Integrais.** Regiões sugeridas a partir de grupos de picos separados por trechos em que o sinal fica abaixo de 3σ, com bordas que o usuário arrasta. A integral é a soma na região, normalizada por uma região de referência:

```text
A = Δν · Σ R(i)                         soma na região (regra do trapézio nas bordas); Δν = passo em Hz
nH = A / A(ref) · n(ref)                n(ref) núcleos atribuídos à região de referência
```

A unidade de A (intensidade vezes Hz) não importa para nH, que é uma razão. O app mostra nH com a incerteza e duas casas, e o inteiro mais próximo apenas como sugestão em cinza; nada é arredondado sozinho. No marco 4.2 a referência também pode ser o total de H da fórmula, distribuído entre as regiões.

**O que limita a integral.** Três coisas, cada uma mostrada ao usuário no painel da região, nenhuma aplicada sozinha:

1. **Caudas.** A lorentziana tem caudas longas: a fração da área dentro de ±w larguras é (2/π) · arctan(2w), e a perda é cerca de 1/(π w) quando w é grande. Linhas de mesma largura, integradas com a mesma janela, perdem a mesma fração e a razão entre elas se preserva; larguras diferentes ou linhas sobrepostas não.

| ±w larguras | 1 | 2 | 5 | 10 | 20 | 50 |
| --- | --- | --- | --- | --- | --- | --- |
| Área recuperada | 70,48% | 84,40% | 93,65% | 96,82% | 98,41% | 99,36% |

2. **Linha de base.** Um erro de base ε em uma janela de 2w larguras muda a área, em fração, por (2/π) · (ε/h) · 2w, com h a altura da linha. Um erro de 0,5% da altura em ±10 larguras (20 no total) dá 6,4%; em ±20 larguras, 12,7%. Janela larga reduz a perda de cauda e aumenta o efeito da base; o painel mostra os dois lados e a diferença com e sem correção de base (seção Fase e linha de base).
3. **Ruído.** Com o σ do FID e a janela w(n) usada, a incerteza da integral de uma região é exata para ruído branco:

```text
σ(A)² = σx² · Σ w(n)² · |G(n)|²          G(n) = Δν · Σ exp(−i 2π k n / SI), soma nos pontos k da região
σx = σpt / √( Σ w(n)² )                  σpt: desvio-padrão do ruído no espectro (MAD)
sem janela e com SI ≥ TD:   σ(A) = σpt · √( W / (2 · AQ) )         W = largura da região em Hz
```

Monte Carlo (4.000 realizações de ruído branco, FID de 4096 pontos complexos, AQ de 0,512 s, região de 40 Hz, janela exponencial com o LB indicado): a fórmula exata concordou com a simulação nos nove casos testados (LB de 0, 2 e 8 Hz; zero-fill ×1, ×2 e ×4), com razão entre 0,991 e 1,009. A conta ingênua σpt · Δν · √M, que trata os pontos como independentes, só acerta sem janela e sem zero-fill; a tabela vale para preenchimento ×4:

| LB (Hz) | Exata ÷ Monte Carlo | Ingênua ÷ Monte Carlo |
| --- | --- | --- |
| 0 | 1,001 | 0,72 |
| 2 | 1,010 | 0,30 |
| 8 | 1,001 | 0,17 |

O caso especial sem janela, com o σpt medido em cada simulação, ficou dentro de 2% do Monte Carlo (zero-fill ×2 e ×4). A incerteza declarada cobre o ruído térmico branco; ruído correlacionado de espectrômetros reais, erro de base, de fase e perda de cauda aparecem à parte, e o spike F4-7 confere o conjunto com a pureza do qNMR.

**Integral por ajuste (marco 4.2).** A área da lorentziana ajustada, (π/2) · h · Γ (h a altura, Γ a largura a meia altura), somada sobre as linhas do multipleto; é a opção para linhas sobrepostas e dispensa a janela de integração. O app mostra as duas integrais lado a lado.

### Multipletos e J

**Régua de J (marco 4.1).** O usuário clica duas linhas (ou arrasta entre elas) e a régua mostra a distância em ppm e em Hz. A conversão é exata, porque δ é definido em relação a ν0: Δν (Hz) = Δδ (ppm) × ν0 (MHz).

| Frequência do espectrômetro (MHz) | 400,13 | 500,13 | 600,13 |
| --- | --- | --- | --- |
| J de 7,1 Hz em ppm | 0,01774 | 0,01420 | 0,01183 |
| 0,0200 ppm em Hz | 8,00 | 10,00 | 12,00 |

Sem ajuste das linhas, a régua mostra o J com a resolução digital (0,122 Hz no exemplo) e a nota “incerteza não estimada”, nunca zero; com o ajuste do marco 4.2, mostra o erro padrão.

**Classificação (marco 4.2).**

| Classe | Linhas | Intensidades relativas | Quando |
| --- | --- | --- | --- |
| s | 1 | 1 | Sem acoplamento resolvido |
| d | 2 | 1:1 | Um vizinho |
| t | 3 | 1:2:1 | Dois vizinhos equivalentes |
| q | 4 | 1:3:3:1 | Três |
| quint | 5 | 1:4:6:4:1 | Quatro |
| sext | 6 | 1:5:10:10:5:1 | Cinco |
| sept | 7 | 1:6:15:20:15:6:1 | Seis |
| dd, dt, td, ddd e outros | Produto | Produto das séries | J diferentes |
| m | n/a | n/a | Nenhum padrão cabe na tolerância |

O algoritmo: (1) as linhas são os picos da região; (2) os candidatos a J são as distâncias entre pares de linhas, agrupadas; (3) para cada hipótese (classe e J) gera as linhas teóricas, ajusta δ e J por mínimos quadrados às posições (em Hz) e compara as intensidades; (4) fica a hipótese de menos parâmetros cujo desvio máximo de posição e de intensidade cabe na tolerância; se nenhuma cabe, a classe é m e o app relata a faixa de δ. O centro de um multipleto simétrico é o ponto médio das linhas externas. Tolerância inicial: posição de 3 erros padrão, com piso de meio passo digital, e intensidade de 25% (hipóteses a calibrar no F4-4 com espectros simulados e reais).

**Primeira ordem e segunda ordem.** Ler J como a distância entre linhas só vale quando a diferença de deslocamento Δν entre os spins acoplados é grande perto de J. O sistema AB, o caso mais simples, tem solução exata:

```text
D = √(Δν² + J²)
linhas, relativas ao centro:    ±(D + J)/2    e    ±(D − J)/2
interna / externa = (1 + J/D) / (1 − J/D)
J = f1 − f2 = f3 − f4         Δν = √[(f1 − f4)(f2 − f3)]          com f1 > f2 > f3 > f4
o ponto médio das duas linhas de cada dupleto se afasta do δ verdadeiro por (D − Δν)/2 ≈ J² / (4 Δν), para longe do parceiro
```

Conferido por diagonalização exata de 4×4 (J = 7 Hz): as fórmulas devolvem J = 7,000000 e Δν de 14 a 140 Hz sem erro (Δν/J de 2 a 20), e a razão interna/externa coincide com a fórmula.

| Δν/J | Interna / externa | Afastamento do ponto médio (Hz) | Em ppm a 400,13 MHz |
| --- | --- | --- | --- |
| 3 | 1,925 | 0,568 | 0,00142 |
| 5 | 1,488 | 0,347 | 0,00087 |
| 10 | 1,221 | 0,175 | 0,00044 |
| 20 | 1,105 | 0,087 | 0,00022 |
| 50 | 1,041 | 0,035 | 0,00009 |
| 100 | 1,020 | 0,0175 | 0,00004 |

O app reconhece o padrão AB (quatro linhas, dois pares com o mesmo espaçamento, razão interna/externa maior que 1), oferece J e Δν pelas fórmulas exatas e marca os dois dupletos como acoplados. Como regra prática, a primeira ordem pede Δν/J acima de cerca de 10 (a conferir); abaixo disso o app avisa que a leitura é aproximada e, para ABX e AA′BB′, remete à simulação de spins do marco 4.3. O limiar do aviso é uma hipótese a calibrar no F4-4.

**Ajuste das linhas (marco 4.2).** Soma de lorentzianas (posição, largura, altura) na região, por Levenberg–Marquardt (lib.fit), sobre a parte real e com pesos iguais (ruído branco), com largura comum opcional dentro do multipleto. A saída traz os parâmetros com erro padrão (covariância), o resíduo e a correlação entre parâmetros; o J tem incerteza composta das posições das duas linhas, com a covariância. A forma de linha é lorentziana (padrão) ou pseudo-Voigt (mistura η), quando a linha não é lorentziana por causa da homogeneidade do campo; a forma fica gravada no passo. O ajuste pressupõe absorção pura: fase residual distorce larguras e posições, e o resíduo mostra isso.

**Pares de J e “picos óbvios” (marco 4.2).** Dois multipletos de primeira ordem formam um par candidato quando os J coincidem dentro da tolerância (padrão: 2 vezes a incerteza combinada, com piso de 0,3 Hz; hipótese a calibrar no F4-4). O par é fechado, e o app o chama de provável, quando as duas contagens fecham:

```text
linhas(A) − 1 = nH(B)      e      linhas(B) − 1 = nH(A)
```

Exemplos: etila, com um tripleto de 3H e um quarteto de 2H de mesmo J (7,1 Hz no teste), e isopropila, com um dupleto de 6H e um septeto de 1H. Sobreposição, prótons diastereotópicos, acoplamentos a longa distância, segunda ordem e prótons trocáveis quebram a regra, e o app avisa quando a região tem sinais desse tipo. O app nunca confirma uma atribuição: o par aparece como provável e a decisão é do usuário (seção Atribuição e comparação com o teórico). Ao lado de cada J, uma etiqueta de ordem de grandeza ajuda a ler o tipo de acoplamento (3J em cadeia alquílica livre de 6 a 8 Hz; aromático orto de 7 a 9 e meta de 1 a 3; vinílico cis de 6 a 12 e trans de 12 a 18), com valores de livro-texto a conferir; a etiqueta é dica, não critério.

### Atribuição e comparação com o teórico

**A atribuição é do usuário; o app ajuda a conferir.** Cada linha da tabela de atribuição tem um estado (sem atribuição, provável, confirmada) e nenhuma muda de estado sozinha: a regra que sugere fica registrada como origem da sugestão.

| Coluna | Conteúdo |
| --- | --- |
| δ | Centro ou faixa, em ppm |
| Multipleto | Classe e J com incerteza (seção Multipletos e J) |
| nH medido | Da integral, com incerteza |
| H esperado | Da fórmula ou da estrutura |
| Atribuição | Grupo ou átomo (texto livre ou número do átomo do MOL) |
| Estado | Sem atribuição, provável ou confirmada |
| Origem da sugestão | Contagem, par de J, tabela do usuário ou literatura |

**Três níveis de ajuda (marco 4.2).**

1. **Contagem.** A fórmula molecular digitada (por exemplo C4H8O2) dá o total de H; o app compara com a soma das integrais normalizada ao total e mostra a diferença. Regiões com nH perto de inteiro viram sugestões de grupo (3 para CH3, 2 para CH2, 1 para CH).
2. **Pares de J.** Os pares prováveis da seção Multipletos e J, com a mesma regra de nunca confirmar.
3. **Teórico montado de uma tabela.** O usuário digita ou cola a tabela (δ, classe, J, nH) ou uma linha da literatura, e o app a compara com o espectro medido.

**Linha da literatura.** O texto de um artigo vira a tabela teórica por esta gramática:

```text
linha   := [núcleo “NMR”] “(” freq “MHz” (“,” | “;”) solvente “)” [“δ”] item (“,” item)*
item    := valor | faixa, seguido de “(” campos “)”        campos em qualquer ordem, separados por vírgula
campos  := classe | “J” [“=”] número (“,” número)* [“Hz”] | número “H” | texto livre (atribuição)
classe  := [br] [app] (sequência das letras s d t q p) | quint | sext | sept | m
```

Um protótipo desta gramática (expressões regulares, em Python) leu 8 de 8 linhas de teste nos estilos ACS e RSC, com faixa, marcas br e app, J múltiplo e uma classe fora da lista (tt), que o app marca como não reconhecida em vez de adivinhar. O conjunto de teste definitivo usa linhas de artigos reais (spike F4-5).

**Comparação.** Para cada multipleto teórico o app procura o observado de classe compatível mais próximo e mostra Δδ, ΔJ e ΔnH; o teórico sem observado aparece como ausente e o observado sem teórico, como extra. Tolerâncias iniciais, hipóteses a calibrar no F4-4: |Δδ| de até 0,03 ppm, |ΔJ| de até 0,5 Hz e |ΔnH| de até 0,3. O espectro teórico de primeira ordem é desenhado sobre o medido, tracejado: posições de δ e dos J, intensidades da série da seção Multipletos e J, área proporcional a nH, com a mesma largura de linha (mediana dos singletos isolados) e a mesma área por H do experimento; o traço de resíduo (medido menos teórico) fica abaixo. O teórico exato de segunda ordem vem da simulação de spins do marco 4.3.

**Estrutura e predição (marco 4.3).** O MOL ou SDF entra só para a fórmula e a contagem de H por átomo, e o desktop não terá editor de estruturas na Fase 4; a visualização da estrutura usa uma biblioteca de licença permissiva, a escolher no spike F4-6. A predição de deslocamentos (por códigos HOSE ou aprendizado de máquina) depende desse spike: bases abertas (o nmrshiftdb2, por exemplo; licença dos dados e do código a conferir) entram se a licença permitir, e serviços de rede, que enviariam a estrutura a terceiros, só entram com consentimento explícito a cada uso, porque a estrutura pode ser inédita. O marco 4.2 não depende de predição.

**Relatório de texto no estilo de periódico.** Gerado da tabela, com os sinais (δ, classe, J, nH), por exemplo: `1H NMR (400 MHz, CDCl3) δ 4.12 (q, J = 7.1 Hz, 2H), 2.05 (s, 3H), 1.26 (t, J = 7.1 Hz, 3H).` A frequência vem de SFO1 do núcleo, arredondada para MHz inteiro por padrão (o usuário escolhe), o solvente da tabela de referência, δ com duas casas no 1H, uma no 13C, J com uma casa e nH inteiro ou com duas casas, à escolha. O ponto decimal internacional é o padrão do relatório, mesmo com a interface em português. Os estilos (ACS, RSC, Wiley, Elsevier e outros) são arquivos de predefinição versionados, porque diferem na ordem dos campos (o RSC põe o nH antes da classe), no prefixo δ e na notação de J; as regras de cada periódico são conferidas nas instruções atuais antes de entrar. A atribuição em texto só aparece nos estilos que a pedem e só para linhas confirmadas.

### Figura para artigo

A figura de RMN usa a mesma FigureSpec e o mesmo exportador da seção 8 (os tamanhos de coluna dos periódicos vêm da tabela dessa seção); o módulo acrescenta os elementos próprios do espectro.

| Elemento | O que faz | Marco |
| --- | --- | --- |
| Eixo | δ decrescente, rótulo δ (ppm), sem eixo vertical por padrão; marcas principais em passos redondos (1; 0,5; 0,2 ou 0,1 ppm, conforme a faixa) | 4.1 |
| Rótulos de pico | δ ao lado do pico, verticais ou inclinados, sem colisão (varredura com linhas-guia), só dos picos escolhidos | 4.1 |
| Integrais | Curvas em degraus acima do espectro, com nH sob a curva e uma única escala | 4.1 |
| Marcadores de solvente e impureza | Símbolos (\*, # e outros) com legenda automática, por exemplo \* para CDCl3 e # para H2O, a partir da tabela de referência | 4.1 (solvente); 4.2 (impureza) |
| Multipletos e J | Classe sobre o multipleto e colchete com o J em Hz, ligado à régua de J | 4.2 |
| Quebra de eixo | Omite uma faixa sem sinais, com a marca de quebra; o app não deixa quebrar o eixo x sobre um pico detectado (seção 26) | 4.2 |
| Inset por caixa de seleção | Ver abaixo | 4.2 |
| Séries | Espectros empilhados com deslocamento vertical fixo ou sobrepostos, com rótulos de temperatura, tempo ou concentração, na mesma referência e na mesma escala vertical | 4.2 |
| Painel múltiplo | 1H e 13C na mesma figura, com eixos próprios e estilo comum | 4.2 |

**Inset por caixa de seleção (o zoom que o usuário pediu).**

1. No modo Figura, o usuário arrasta uma caixa sobre o espectro; a caixa tem alças.
2. O app cria um inset com o intervalo de δ da caixa (eixo próprio, em ppm) e liga a caixa ao inset por duas linhas.
3. A posição inicial do inset é o maior retângulo vazio da figura, que o usuário arrasta.
4. A escala vertical é automática (a maior altura na caixa ocupa 90% do inset) ou fixa. **O fator aparece sempre no inset (×8, por exemplo) e não pode ser ocultado**; se o zoom for só horizontal, o rótulo é ×1. Integrais só aparecem no inset com o mesmo fator e o rótulo.
5. Até três insets por figura (hipótese a validar com usuários).

A FigureSpec do inset guarda a caixa em coordenadas de dados (δ mínimo e máximo, intensidade mínima e máxima), a posição na figura, o fator vertical (automático ou número), os conectores e o rótulo do fator.

**Exportação.** O SVG sai com texto como texto, fonte embutida e o espectro decimado por mínimo e máximo por coluna de pixel na resolução de exportação (seção 9): um painel de 8,3 cm a 600 dpi tem cerca de 1.960 colunas e leva cerca de 3.900 pontos por traço (cálculo), enquanto o projeto guarda os 65.536 pontos completos. A figura é sempre regenerável do projeto, porque a FigureSpec aponta a variante de processamento e o hash dos passos. As predefinições de RMN (1H para artigo em uma coluna, 1H com insets em duas colunas, 13C e série de temperatura variável) e as figuras de referência com insets e série entram na regressão visual da seção 19. Cores: preto por padrão e a paleta Okabe–Ito (seção 8) nas sobreposições.

### Passos e receitas

O passo é a unidade do histórico (seção 5): `{id, tipo, parametros, entrada, saida, versaoModulo, ligado, nota}`, com os hashes da entrada e da saída e as versões do módulo e das bibliotecas. A ordem segue a trilha; cada passo liga e desliga, e alterar um parâmetro invalida os seguintes em cascata, recalculados em Worker.

- **Variantes de processamento.** Uma variante é uma lista própria de passos sobre o mesmo arquivo bruto (“para o artigo”, “LB de 1,0”). Duas variantes podem ser sobrepostas para comparar, a figura aponta uma delas e trocar de variante não apaga a outra.
- **Receitas** (`.plotfast-recipe.json`). Guardam os passos como regras: parâmetros fixos (LB, SI, ordem do polinômio) e, para o que depende do dado, uma regra (referência: achar o TMS em ±0,3 ppm ou usar o solvente X; picos: limiar de k·σ; integrais: regiões por regra de 3σ). Fase automática e referência exigem revisão em qualquer receita, porque o app só propõe.
- **Lote.** A receita roda sobre uma pasta ou uma série; o resultado é uma tabela (arquivo, estado de cada passo, aviso) e uma fila de revisão com miniaturas, em que o usuário aceita ou edita as propostas de fase e referência. Nada vale sem aceite, e a falha de um espectro não interrompe o lote.
- **Parágrafo de Métodos.** Gerado dos passos, em português e inglês, com revisão do usuário, por exemplo: os FIDs foram processados no PlotFast Desktop 0.5.0 (módulo RMN 0.3.1): remoção do filtro digital (atraso de grupo de 67,98 pontos, do cabeçalho), apodização exponencial (LB = 0,30 Hz), preenchimento com zeros até 64 k pontos, transformada de Fourier, correção de fase (φ0 e φ1 informados), linha de base por polinômio de ordem 5 e referência ao TMS (0,00 ppm).
- **Roteiro em texto** (marco 4.2). A lista dos passos com os apelidos do TopSpin e os parâmetros (por exemplo, em com LB = 0,3, depois ft, apk e abs), para o caderno de laboratório. É uma aproximação, rotulada como tal, e não garante o mesmo resultado em outro programa.
- **Rastreabilidade.** O projeto grava o hash do arquivo bruto, o dos passos e as versões; reabrir reproduz o espectro dentro da tolerância relativa de 10⁻¹². Se uma versão nova da lib.fft mudar o resultado além dessa tolerância, o app avisa ao abrir e aponta as notas da versão.

### Formatos de entrada e saída

| Formato | Entrada | Saída | Observações | Marco |
| --- | --- | --- | --- | --- |
| Bruker (pasta ou zip) | Sim | Não | `fid`, `acqus`, `pdata`; o `ser` do 2D no marco 4.3; o app não reescreve pastas do TopSpin | 4.1 |
| JCAMP-DX (RMN, IUPAC 1993) | Sim | Sim | Ver abaixo | 4.1 (FID e espectro); 4.2 (tabelas de picos e atribuições) |
| CSV, TXT e colagem | Sim | Sim | Duas colunas (ppm ou Hz, intensidade) com prévia e escolha da unidade do eixo | 4.1 |
| JEOL Delta (`.jdf`) | Sim | Não | Depende de amostra e de documentação (F4-5) | 4.2, a confirmar |
| Agilent e Varian (`fid` e `procpar`) | Sim | Não | Idem | 4.2, a confirmar |
| MestReNova (`.mnova`) | Não | Não | Formato próprio do programa; o usuário exporta JCAMP-DX ou CSV | n/a |
| NMReDATA | Sim (para comparar) | Sim | Ver abaixo | 4.2, a conferir no F4-5 |
| Figuras, receita, projeto | n/a | SVG, PDF e PNG (seção 8); `.plotfast-recipe.json`; `.plotfast` | Relatório de texto em `.txt` | 4.1 |

**JCAMP-DX de RMN.** Conferido na especificação da IUPAC de 1993: o tipo (`##DATA TYPE=`) é obrigatório e vale NMR FID, NMR SPECTRUM, NMR PEAK TABLE ou NMR PEAK ASSIGNMENTS; `##.OBSERVE FREQUENCY=` (em MHz) e `##.OBSERVE NUCLEUS=` são obrigatórios; `##.SOLVENT REFERENCE=` traz o sinal de lock em ppm quando não há TMS; para FID acrescentam-se `##.ACQUISITION MODE=` e `##.DELAY=` (atrasos de pré-aquisição, em µs). O espectro tem `##XUNITS=` em HZ e o FID, em SECONDS; `##FIRSTX=`, `##LASTX=`, `##NPOINTS=`, `##XFACTOR=` e `##YFACTOR=` são obrigatórios para `##XYDATA=`, e o espaçamento real é (LASTX − FIRSTX)/(NPOINTS − 1), não o `##DELTAX=`. Não há rótulo próprio para o nome do solvente (a especificação o põe em `##CONCENTRATIONS=`). Compressões permitidas: PACKED, SQUEEZED, AFFN e DIFFERENCE (esta recomendada), além de ASDF. O leitor converte Hz em ppm pela frequência de observação e confere o resultado com o solvente; a escrita grava os rótulos obrigatórios. Arquivos de outros fabricantes variam, e o F4-5 testa leitura e escrita com amostras de pelo menos três origens.

**NMReDATA.** Formato SDF (estrutura em MOL mais etiquetas) para atribuições, deslocamentos, acoplamentos, correlações 2D e ligações para os espectros; apoiado pela Bruker, pela ACD/Labs e pela revista Magnetic Resonance in Chemistry, que publicou a especificação (Pupier e colaboradores, 2018). O analisador cheminfo/nmredata (MIT) lê um zip com o SDF e os espectros em JCAMP-DX. A lista completa de etiquetas e os níveis de detalhe não foram conferidos para o plano (a página nmredata.org/format e o artigo são a fonte); o marco 4.2 grava o conteúdo mínimo (atribuições, deslocamentos e J) depois de o F4-5 conferir a especificação. As linhas acima entram no catálogo de formatos da seção 7.

### Séries e 2D

**Séries (marco 4.2).** Vários espectros 1D da mesma amostra (temperatura variável, cinética, titulação) formam uma matriz (seção 7) e recebem a mesma receita: o app reprocessa cada FID com os passos gravados, o usuário corrige a fase e a linha de base de um espectro-chave e propaga a correção aos demais, e qualquer exceção por espectro fica marcada. A matriz tem três vistas (empilhada com deslocamento vertical, mapa de calor e curvas de uma grandeza por espectro, como altura, área, δ ou largura de um sinal), e as curvas seguem para o ajuste da lib.fit:

| Série | Eixo | Grandeza | Modelo |
| --- | --- | --- | --- |
| Cinética | Tempo | Integral de um sinal | Primeira ordem, I(t) = I∞ + (I0 − I∞) · exp(−k · t), com erro padrão de k |
| Titulação | Concentração do titulante | δ de um sinal | Isoterma 1:1 (abaixo) |
| Temperatura variável | T | δ e largura | Tendência em T; barreira de troca só como estimativa (abaixo) |

O `ser` de um experimento pseudo-2D da Bruker (T1 por inversão-recuperação, T2 por CPMG, difusão) tem a forma de uma série, com o eixo indireto vindo de uma lista de atrasos ou de gradientes. O leitor o reconhece e o abre como matriz no marco 4.2; os ajustes de T1, T2 e difusão ficam como extras depois do marco 4.3 (seção 22).

**Titulação 1:1.** O modelo, para o δ de um sinal contra a concentração do titulante:

```text
b    = [H]0 + [G]0 + Kd
[HG] = ( b − √(b² − 4 · [H]0 · [G]0) ) / 2
δobs = δH + Δδ · [HG] / [H]0              δH, Δδ e Kd ajustados; [H]0 e [G]0 digitadas pelo usuário
c    = [H]0 / Kd
```

**Medido para o plano** (simulação com \[H\]0 = 1 mM, Δδ = 0,30 ppm, ruído de 0,002 ppm, 12 pontos em escala logarítmica de 0,1 · \[H\]0 até o máximo da tabela, mais o ponto sem titulante, 300 repetições por linha; ajuste de três parâmetros por mínimos quadrados não lineares no SciPy, que serve de oráculo para a lib.fit; o máximo de \[G\]0 foi escolhido para cerca de 80% de saturação):

| c = \[H\]0 / Kd | \[G\]0 máximo / \[H\]0 | Erro padrão relativo mediano de Kd | Erro real mediano | Cobertura de um erro padrão |
| --- | --- | --- | --- | --- |
| 0,1 | 40 | 3,6% | 2,2% | 69% |
| 1 | 6 | 4,5% | 3,6% | 61% |
| 10 | 2 | 12,2% | 7,9% | 66% |
| 100 | 2 | 24,0% | 17,2% | 63% |

A cobertura esperada para um erro padrão é de 68%, e ficou entre 61% e 69% nas 300 repetições de cada linha. O erro cresce com c porque, em ligação forte, a curva é quase uma quebra em \[G\]0 = \[H\]0 e só os poucos pontos perto dela informam o Kd. Por isso o app mostra c, avisa quando c passa de 10 (hipótese; Thordarson, Chem. Soc. Rev. 2011, 40, 1305, a conferir) e sugere uma faixa de \[G\]0. As concentrações são entradas do usuário e nunca vêm do arquivo; o erro de concentração não entra no erro padrão do ajuste, e o relatório diz isso. Estequiometrias 1:2, competição e dimerização ficam fora deste plano.

**Troca dinâmica (estimativa).** Em temperatura variável, a coalescência de dois sinais de populações iguais dá uma estimativa de barreira, com k = π · Δν / √2 na coalescência e a equação de Eyring:

```text
k(Tc)  = π · Δν / √2  ≈ 2.22 · Δν
ΔG‡    = R · Tc · [ 22.96 + ln(Tc / Δν) ]          R = 8.31446 J/(mol·K); Δν em Hz; Tc em K
```

A constante 22,96 é ln\[kB / (h · 2,22)\], com kB e h as constantes de Boltzmann e de Planck (22,962, conferida numericamente); as fórmulas são de livro-texto e ficam “a conferir” na fonte. Para Tc = 330 K e Δν = 100 Hz, ΔG‡ = 66,3 kJ/mol. É estimativa de um ponto, apresentada como tal; o ajuste da forma de linha de troca fica fora do plano.

**2D (marco 4.3).** O 2D abre pela mesma pasta do experimento: o `ser`, o `acqu2s` (com o modo de aquisição do eixo indireto, FnMODE) e, quando existir, o `proc2s`. Todo o processamento roda no motor nativo, porque a matriz é grande demais para o Worker; a interface recebe só o que desenha. O espectro processado tem quatro quadrantes (RR, RI, IR e II, em que R e I são a parte real e a imaginária em F2 e em F1), e a memória cresce depressa:

| Experimento típico (F2 × F1 após o zero-fill) | Float32, quatro quadrantes | Float64, quatro quadrantes |
| --- | --- | --- |
| HSQC, 2048 × 1024 | 34 MB | 67 MB |
| COSY, 2048 × 2048 | 67 MB | 134 MB |
| 4096 × 4096 | 268 MB | 537 MB |
| 8192 × 4096 | 537 MB | 1,07 GB |

O padrão é Float32 e, depois da fase, só o quadrante real fica na memória. A interface nunca recebe a matriz: o motor envia blocos reduzidos pelo máximo de |valor| (a decimação por mínimo e máximo da seção 9, em duas dimensões) e as curvas de nível calculadas na janela visível.

A cadeia do 2D, em ordem (cada item é um passo da receita):

1. **F2.** Filtro digital linha a linha, janela, fator 0,5 do primeiro ponto, transformada; ficam as partes real e imaginária.
2. **Montagem de F1.** O sinal do eixo indireto se monta pelo modo de aquisição (tabela abaixo).
3. **F1.** Janela, zero-fill e transformada. A janela do 2D (em geral seno quadrático) e o preenchimento são parâmetros do passo.
4. **Fase 2D.** Ângulos φ0 e φ1 em cada eixo, ajustados em traços (linhas e colunas escolhidas sobre picos isolados) e aplicados ao plano todo, com a combinação dos quatro quadrantes abaixo; o modo de magnitude e o de potência são alternativas sem fase.
5. **Referência por eixo.** O 1H–1H usa a referência do 1D da mesma amostra; o HSQC e o HMBC usam a razão Ξ do 13C (seção Referência: TMS, solvente e Ξ), ligada pela Amostra e confirmada pelo usuário.
6. **Simetrização (opcional, desligada).** Passo explícito para COSY, com aviso de que pode criar picos de cruzamento falsos.
7. **Picos 2D.** Máximos locais acima de k · σ numa vizinhança de oito pontos, posição por interpolação em 1/y nos dois eixos, volume por soma na caixa; projeções (soma e máximo) e traços nas margens; curvas de nível em níveis geométricos, k · σ · f^j, com f escolhido pelo usuário (padrão 1,5, hipótese de projeto), positivos e negativos em cores distintas.

| Modo de F1 (FnMODE) | Como o sinal se monta | Uso típico |
| --- | --- | --- |
| QF | Módulo depois da transformada, sem fase | COSY de magnitude |
| States | O par (cos, sin) vira um sinal complexo; o espectro sai em fase sensível | Muitos 2D de fase sensível |
| States-TPPI | Como o States, com inversão de sinal alternada em t1 | Move o centro do eixo F1 |
| TPPI | Pontos reais alternados | Aquisições antigas |
| Echo-Antiecho | Os sinais N e P viram (cos, sin) por soma e diferença | HSQC com gradientes |

Os números de FnMODE (QF = 1, QSEQ = 2, TPPI = 3, States = 4, States-TPPI = 5, Echo-Antiecho = 6), a ordem dos pares e o significado do sinal em cada modo ficam “a conferir” no spike F4-8; o leitor nunca adivinha o modo, lê do `acqu2s` e pede ao usuário quando não consegue. A fase usa os quatro quadrantes, com ZR = RR + i · IR e ZI = RI + i · II:

```text
Z(F1, F2) = exp(i · φ1) · [ cos φ2 · ZR − sin φ2 · ZI ]          espectro = Re Z
```

**Medido para o plano** (2D sintético de um pico, 1024 × 512 pontos complexos, `SW_h` de 2000 Hz em F2 e 1000 Hz em F1, `T2*` de 0,05 s nos dois eixos, passo de 1,953 Hz):

- com o pico fora da grade (−140 e 310 Hz), o máximo da grade cai a 0,63 e 0,55 Hz dele, menos de meio passo (0,98 Hz); por isso a interpolação em 2D entra no F4-8;
- com o pico na grade, o corte em cada eixo difere da lorentziana em no máximo 3,3×10⁻⁵ da altura (F1) e 8,2×10⁻⁶ (F2), sem lóbulos negativos (mínimo do corte de +2×10⁻⁵ e +1×10⁻⁴), e o volume é (π/2)² · h · Γ1 · Γ2, com razão 1,0000 para o cálculo;
- trocar o sinal da combinação (cos + i sin por cos − i sin) leva o pico a +140,6 Hz em vez de −140,6 Hz, o espelho que o teste precisa pegar; trocar os sinais N e P no echo-antiecho faz o mesmo;
- erros de fase de 25° em F2 e de −40° em F1 reduzem o pico a 0,873 da altura, e a correção com os quatro quadrantes devolve o espectro com erro de 2,7×10⁻¹⁵ (relativo à altura);
- o echo-antiecho convertido para States coincide com o States a 1,9×10⁻¹⁶; é o caso ideal, sem fatores de sensibilidade nem a convenção de sinal dos gradientes da Bruker, que o F4-8 confere com arquivos reais.

### Simulação de spins

**Recomendo que a simulação de spins use a lib.spin do Magnetismo e do EPR, com spins 1/2, deslocamentos e J isotrópicos na RMN, e que entre só no marco 4.3**: o 1D de primeira ordem cobre o uso diário, e a simulação serve ao que a primeira ordem não explica (AB, ABX, AA′BB′, multipletos com Δν/J pequeno). O método é a diagonalização exata do Hamiltoniano em blocos de M, a soma dos mz, que o Hamiltoniano conserva:

```text
H = Σ ν(i) · Iz(i) + Σ J(i,j) · I(i)·I(j)                 ν e J em Hz, i < j
bloco k: estados com k spins para cima; um bloco por M
linha entre o bloco k−1 e o k:  frequência = E(f) − E(i);   intensidade = |⟨f| F+ |i⟩|²,  F+ = Σ I+(i)
linhas no máximo: C(2n, n+1)
```

Os testes da lib.spin (todos conferidos para o plano em NumPy, com sistemas aleatórios de 2 a 8 spins, ν entre −300 e 300 Hz e metade dos pares acoplados com J entre −15 e 15 Hz):

- **Regra de soma.** A soma das intensidades é n · 2^(n−1): 4, 12, 32, 80, 192, 448 e 1024 para n de 2 a 8, iguais até a nona casa decimal.
- **Centro de gravidade.** A média das frequências ponderada pela intensidade é a média dos ν, qualquer que seja o J (diferença máxima de 1,4×10⁻¹⁴ Hz).
- **Spins equivalentes.** Três spins com o mesmo ν e J de 9 Hz entre todos dão uma só linha, de intensidade 12 = 3 · 2²; com J = 0, três singletos de intensidade 4 = 2^(n−1) cada.
- **AB.** Com J = 7 Hz e Δν de 100, 70 e 20 Hz, as quatro linhas coincidem com as fórmulas fechadas (seção Multipletos e J) até a sexta casa decimal.

| n (spins) | Dimensão 2^n | Maior bloco | Linhas no máximo | Tempo em NumPy (referência) |
| --- | --- | --- | --- | --- |
| 4 | 16 | 6 | 56 | menos de 0,01 s |
| 6 | 64 | 20 | 792 | menos de 0,01 s |
| 8 | 256 | 70 | 11.440 | menos de 0,01 s |
| 10 | 1.024 | 252 | 167.960 | 0,03 s |
| 12 | 4.096 | 924 | 2.496.144 | 0,60 s |

Os tempos não são meta (incluem a montagem do Hamiltoniano em Python e a diagonalização em LAPACK); a meta inicial é n até 8 em Worker (TypeScript ou WebAssembly) e até 12 no motor nativo, a medir nos spikes F4-9 e F4-10. Com n = 12 são 2,5 milhões de linhas: o app filtra pela intensidade e agrupa linhas a menos de uma fração da largura antes de desenhar.

**Etila simulado** (A3X2, J = 7,1 Hz, linha lorentziana de 1,0 Hz, picos lidos como o app os leria; em primeira ordem, o tripleto tem central/externa = 2 e o quarteto, interna/externa = 3):

| Δν/J | Δν a 400,13 MHz | Tripleto do CH3 | Quarteto do CH2 |
| --- | --- | --- | --- |
| 161 | 2,86 ppm | 3 picos; razão 1,99; J = 7,10 Hz | 4 picos; razão 2,96; J = 7,10 Hz |
| 50 | 0,89 ppm | 3 picos; 2,02; 7,10 Hz | 4 picos; 2,96; 7,10 Hz |
| 20 | 0,36 ppm | 3 picos; 2,09; 7,07 Hz | 4 picos; 3,05; 7,08 Hz |
| 10 | 0,18 ppm | 3 picos; 2,01; 7,00 Hz | 7 picos (não é mais um quarteto) |
| 5 | 0,09 ppm | 7 picos | 10 picos |
| 3 | 0,05 ppm | 9 picos | 12 picos |

Com Δν/J de 20 ou mais, a leitura de primeira ordem acerta o J em 0,5% e as razões de intensidade em 5%; com 10, o quarteto já se desfaz. Daí duas decisões, ambas hipóteses a calibrar no F4-4: o aviso de segunda ordem usa Δν/J abaixo de 20 como limiar padrão para multipletos com três ou mais parceiros, e 10 só para pares AB (isso refina o valor de cerca de 10 da seção Multipletos e J). Com linha de 0,3 Hz, o mesmo sistema a Δν/J = 20 já mostra 8 picos em cada multipleto: a estrutura fina de segunda ordem é real e aparece quando a resolução deixa, então a classe de um multipleto depende da resolução, e o app diz isso ao lado da classe.

**Três usos.** (1) Entender: uma vista que varia Δν/J e mostra o etila virar multipleto. (2) Conferir: simular o sistema montado pelo usuário (δ e J da tabela de atribuição) e sobrepô-lo ao espectro. (3) Ajustar: ajustar δ e J do modelo às posições e intensidades das linhas, com a lib.fit, se o F4-9 aprovar; o resíduo sai por linha e com a covariância.

### Evans e qNMR

**Recomendo que o método de Evans seja uma calculadora com a conta toda à vista, que lê a separação entre duas linhas do espectro (pela régua de J) e envia o resultado ao Magnetismo como um ponto único de χMT, sem esconder nenhum termo de correção.** O sinal de referência (por exemplo, o do próprio solvente) aparece duas vezes: uma no tubo com o soluto paramagnético e outra num capilar ou tubo coaxial só com solvente. A separação Δf entre as duas linhas mede a susceptibilidade do soluto:

```text
Δχv = 3 · Δf / (4π · f)                                    ímã supercondutor, tubo paralelo ao campo (cgs-emu)
Δχv = χg · m + χ0 · (ds − m) − χ0 · d0                     volume da solução menos o do solvente puro
χg  = 3 · Δf / (4π · f · m) + χ0 + χ0 · (d0 − ds) / m      cm³/g, do soluto
χM(medido) = χg · M          χM(para) = χM(medido) − χdia          cm³/mol
μeff = 2,8279 · √( χM(para) · T )                          μB, com χM em cm³/mol e T em K
```

Δf é a frequência da linha da solução menos a do solvente puro (positiva para soluto paramagnético, a conferir), f é a frequência do espectrômetro, m é a massa de soluto por cm³ de solução, ds e d0 são as densidades da solução e do solvente, χ0 é a susceptibilidade mássica do solvente e M, a massa molar. A segunda linha é o balanço de volume do qual sai a terceira (dedução minha, conferida por álgebra). A primeira e a forma final são as da literatura clássica (Evans, J. Chem. Soc. 1959, 2003; Schubert, J. Chem. Educ. 1992, 69, 62; Piguet, J. Chem. Educ. 1997, 74, 815), a conferir nas três, inclusive o fator 3/(4π) e o sinal de Δf. Para eletroímã de ferro, com tubo perpendicular ao campo, o fator de forma é outro e fica fora do plano.

**Entradas do usuário, nunca inferidas.** Massa de soluto e volume da solução (de onde vem m), massa molar M, temperatura T da sonda (a calibração pelo deslocamento do metanol ou do etilenoglicol fica a conferir), solvente (para χ0 e d0, de uma tabela com fonte, a conferir) e χdia (da calculadora de Pascal da seção 13, spike F3-8). A frequência f vem do cabeçalho e pode ser editada; Δf vem da régua, com a incerteza da posição das duas linhas. O app mostra cada termo de χg (o de Δf, o do solvente e o da densidade) e a sensibilidade do resultado a cada entrada.

**Medido para o plano** (cálculo em Python com o coeficiente 2,8279 da seção 13 (2,82787 sem arredondar); M = 500 g/mol, m = 0,0100 g/cm³ (10 mg por mL), T = 298,15 K, f = 400,13 MHz, χdia = −250×10⁻⁶ cm³/mol, solvente com χ0 = −0,5×10⁻⁶ cm³/g e d0 = 1,50 g/cm³, volume específico parcial do soluto de 0,6 cm³/g; todos valores de exemplo e não de tabela; incertezas de ± 0,5 Hz em Δf, ± 1% em m, ± 1 K em T e ± 20% em χdia; Monte Carlo de 200.000 amostras):

| Caso (só spin) | Δf | Termo de Δf em χg (cm³/g) | Termo do solvente (cm³/g) | Termo da densidade (cm³/g) | Incerteza de μeff |
| --- | --- | --- | --- | --- | --- |
| S = 5/2, μ = 5,916 μB | 491,2 Hz | 2,931×10⁻⁵ | −5,0×10⁻⁷ | +5,0×10⁻⁸ | 0,56% |
| S = 1/2, μ = 1,732 μB | 41,3 Hz | 2,467×10⁻⁶ | −5,0×10⁻⁷ | +5,0×10⁻⁸ | 2,13% |

| Fonte da incerteza | S = 5/2 | S = 1/2 |
| --- | --- | --- |
| Δf (± 0,5 Hz) | 0,05% | 0,59% |
| m (± 1%) | 0,50% | 0,49% |
| T (± 1 K) | 0,17% | 0,17% |
| χdia (± 20%) | 0,17% | 1,99% |
| Total (Monte Carlo) | 0,56% | 2,13% |

A conta de ida e volta (de μeff a Δf e de Δf a μeff) devolve o valor com erro de 2×10⁻¹⁶ μB, e os dois casos viram valores de referência dos testes. O que decide a incerteza não é o espectrômetro: com S = 5/2 é a concentração; com S = 1/2 é o diamagnetismo de Pascal, que com 20% de incerteza já dá 2%, e melhorar Δf para ± 0,1 Hz e m para ± 0,1% deixa o total em 2,0%. O termo do solvente chega a 20% do termo de Δf no caso S = 1/2, por isso a calculadora nunca o omite, e o termo da densidade (2% nesse caso) só sai da conta quando o usuário o desliga de propósito.

**Ponte com o Magnetismo.** O resultado entra no módulo da seção 13 como uma Medição de ponto único (T, χMT e incerteza) da mesma Amostra, do tipo “Evans (RMN)”, que aparece no gráfico de χMT contra T junto da curva do magnetômetro, sem entrar em ajuste a menos que o usuário peça. Evans em temperatura variável (uma linha por T) gera a curva χMT(T) em solução, e a série de RMN do início da seção a organiza. Massa e massa molar continuam entradas manuais, como em todo o plano.

**qNMR (marco 4.3).** A pureza do analito por razão com um padrão interno de pureza conhecida:

```text
Pa = (Ia / Is) · (Ns / Na) · (Ma / Ms) · (ms / ma) · Ps
u(Pa)² / Pa² = (u(Ia)/Ia)² + (u(Is)/Is)² + (u(ma)/ma)² + (u(ms)/ms)² + (u(Ps)/Ps)²     termos de M, se houver
```

I é a integral do sinal escolhido, N o número de núcleos desse sinal, M a massa molar, m a massa pesada e P a pureza; a equação é a usual de qNMR (a conferir em diretrizes e artigos, como Malz e Jancke, J. Pharm. Biomed. Anal. 2005, 38, 813). As pesagens, as massas molares, os N e a pureza do padrão (com a incerteza do certificado) são entradas do usuário; as integrais vêm do passo de integração, com a incerteza de ruído da seção Picos e integrais. O app não escolhe o padrão e não calcula pureza sem pesagens digitadas. Ele confere, sem bloquear, o que consegue ler do cabeçalho: o atraso de reciclagem D1 contra o T1 mais longo informado pelo usuário, o ângulo do pulso, o número de varreduras e o S/N. A recuperação da magnetização depois de D1 é 1 − exp(−D1/T1):

| D1 / T1 | 1 | 3 | 5 | 7 | 10 |
| --- | --- | --- | --- | --- | --- |
| Recuperação | 63,2% | 95,0% | 99,3% | 99,9% | 99,995% |

**Exemplo conferido.** Analito de 300,0 g/mol com sinal de 2 H, padrão de 116,07 g/mol com sinal de 2 H e pureza de 0,9990, 10,00 mg de analito e 5,00 mg de padrão: a razão de integrais de 0,76296 dá Pa = 98,50%. Com incertezas relativas de 0,5% em cada integral e 0,1% em cada massa e na pureza do padrão, a incerteza combinada é de 0,73%, isto é, ± 0,72 ponto percentual. Só pelo ruído branco (região de 40 larguras, linha de 1 Hz, AQ de 4,096 s, sem apodização), σ(A)/A é de 1,41% com S/N 100, de 0,56% com S/N 250 e de 0,14% com S/N 1000 (S/N = altura/σ). Valores de S/N de 150 a 250 costumam ser citados para qNMR, a conferir na literatura; o cálculo acima é compatível com eles. O spike F4-7 confere o conjunto (ruído, base, fase e cauda) com a pureza certificada de um padrão pesado pelo usuário. Se a pureza passar de 100% dentro da incerteza, o app mostra a razão e as causas prováveis (pesagem, sobreposição, T1, impureza do padrão) e não trunca o valor.

### Interface do módulo

O módulo usa a casca comum da seção 10 sem exceções; a especificidade fica na trilha, nas vistas e no inspetor.

| Região (seção 10) | No RMN |
| --- | --- |
| Explorador | Amostra, com os experimentos (1H, 13C, 2D, séries) como filhos e os resultados (picos, integrais, multipletos, atribuição, Evans, qNMR) sob cada um; as matrizes têm ícone próprio |
| Trilha da técnica | 1D: FID, Janela e FT, Fase, Linha de base, Referência, Picos e integrais, Multipletos, Figura. 2D: FID, Janela e FT (F2 e F1), Fase, Referência, Picos 2D, Figura. Série: FID, Janela e FT, Espectro-chave (fase e base, propagadas), Referência, Picos e integrais, Curvas, Figura. Cada passo é registrado na receita e pode ser pulado |
| Área de trabalho | Abas Gráfico, Tabela (picos, integrais, multipletos), Análise (atribuição, Evans, qNMR, titulação) e Relatório (Origem e Métodos, linha de periódico); a vista “Entender a transformada” abre como aba extra ao lado do Gráfico |
| Inspetor | Contextual: parâmetros do passo, valores ao vivo (σ do ruído, LB, S/N, φ0 e φ1, largura), picos selecionados; “Avançado” recolhido (SI, janela exata, tolerâncias) |
| Painel inferior | Passos (a receita), Resultados (picos com δ, ν, altura, S/N e largura; integrais com nH e incerteza; multipletos com classe, J e incerteza), Resíduos (ajuste das linhas) e Registro (leitura do arquivo, avisos, versões das tabelas) |
| Barra de estado | Motor (TypeScript, WebAssembly ou nativo), núcleo, SF, SI, referência atual (por exemplo, “CDCl3 7,26”), σ do ruído, tarefas |

**Ferramentas do gráfico.** Uma barra com ícones e dicas, uma tecla de uma letra para cada (configurável) e os apelidos do TopSpin na paleta de comandos: Zoom (padrão: arrastar desenha a caixa, com “Criar inset”), Mão, Fase (arrastar na vertical muda φ0 e, com Shift, φ1; um clique define o pivô), Integral (arrastar cria a região, e as bordas se arrastam), Pico (clicar marca; Alt e clique remove), Régua de J (clicar em duas linhas) e Referência (clicar no pico e digitar o valor). Espectros de outras medições da mesma Amostra ou de outra podem ser sobrepostos, com cor por espectro, deslocamento vertical e a referência de cada um à vista.

**Primeira abertura.** Arrastar a pasta mostra o espectro processado com padrões visíveis: janela exponencial com LB de 0,3 Hz no 1H e de 1 Hz no 13C (valores usuais, a calibrar no F4-1), fase automática proposta e marcada como “não aceita”, sem correção de base, eixo em ppm com a faixa “sem referência” até o usuário confirmar. A faixa de ações sugeridas oferece Referenciar, Corrigir fase, Marcar picos, Integrar e Montar figura. Nada vale sem o usuário ter visto o antes e o depois.

**Metas de desempenho** (hipóteses a medir no F4-10, na máquina de referência da seção 19):

| Operação | Meta inicial |
| --- | --- |
| FT de 64 k pontos complexos em Worker | Menos de 50 ms |
| Arrasto de fase com 64 k pontos | 30 quadros por segundo ou mais, com desenho decimado |
| Reprocessar a receita de um 1D (oito passos) | Menos de 300 ms |
| ALS com 64 k pontos e solucionador pentadiagonal | Menos de 500 ms |
| Série de 64 espectros de 32 k pontos reprocessada | Menos de 5 s |
| Abrir um HSQC de 2048 × 1024 até a primeira imagem | Menos de 3 s |

**Acessibilidade.** O eixo invertido (ppm decrescente) tem rótulo e opção de inverter; as cores seguem a paleta Okabe–Ito e nenhum significado depende só da cor (integrais, multipletos e picos manuais têm forma e rótulo); setas do teclado percorrem os picos selecionados, e a tabela de resultados é navegável por teclado.

### Testes e critérios de aceite

Os testes do módulo seguem a pirâmide da seção 19 e a regra de oráculo do plano: cada número de teste vem de uma conta independente (fórmula fechada, NumPy, SciPy ou nmrglue) ou de um arquivo real com resultado conhecido, e nenhum limiar é afrouxado para um teste passar sem registro de decisão (ADR, seção 20). Nada abaixo declara o módulo validado; a coluna de critério diz o que será medido e a meta inicial, que o spike correspondente calibra.

| Família | O que testa | Oráculo | Critério (meta inicial) |
| --- | --- | --- | --- |
| Leitura | `fid`, `ser`, `acqus`, JCAMP-DX, CSV | Pastas reais (F4-1), pastas sintéticas escritas pelo próprio teste e o nmrglue (BSD) como segunda leitura | Pontos e parâmetros idênticos aos do nmrglue; arquivo truncado ou corrompido dá erro legível, sem travar (fuzzing, seção 19) |
| Transformada | lib.fft, janelas, filtro digital | DFT direta, fórmulas fechadas de largura, `rm_dig_filter` do nmrglue | A tabela da seção lib.fft: contrato e testes |
| Paridade com o TopSpin | Espectro do PlotFast contra `pdata/1/1r` | O próprio arquivo da pasta | Diferença máxima de 10⁻⁴ da altura do maior pico (F4-1) |
| Fase e linha de base | Fase manual e automática; polinômio e ALS | Espectros sintéticos (dez linhas, base e fase conhecidas) e reais rotulados à mão | Erro RMS da base de até 1,5σ no espectro de referência (a ordem 5 mediu 1,1σ); erro de φ0 de até 1° no sintético; taxa de falha em reais medida no F4-3 |
| Picos e integrais | Posição, altura, área, σ(A) | Sinais simulados e Monte Carlo (fórmula exata contra simulação) | Razão exata ÷ Monte Carlo entre 0,96 e 1,04 com 4.000 realizações (medido: 0,991 a 1,009 em nove casos; a janela de 0,98 a 1,02 pediria cerca de 11.300, seção 19); área de lorentziana isolada dentro da perda de cauda prevista |
| Multipletos e J | Classe, J, pares de J, AB | Multipletos da lib.spin, fórmulas do AB e 20 multipletos reais rotulados | J a menos de 0,1 Hz e classe correta com Δν/J de 20 ou mais (a 20, a simulação deu 7,07 e 7,08 Hz para 7,10 Hz); acerto acima de 90% nos reais (hipótese) |
| Referência e tabelas | δ novo, solventes, Ξ | Exemplos conferidos à mão (7,31 → 7,26 com 20,006 Hz; ν0 do 13C de 100,612769 MHz) e tabelas digitadas duas vezes | Aritmética exata (10⁻¹²); cada linha das tabelas conferida contra a fonte por duas pessoas |
| Simulação de spins | lib.spin | Regra de soma, centro de gravidade, spins equivalentes, AB | Soma das intensidades a 10⁻⁹; centro de gravidade a 10⁻⁹ Hz; AB a 10⁻⁶ Hz |
| 2D | fft2, quatro quadrantes, States, Echo-Antiecho | Sinais sintéticos de um pico e, com arquivos, o `2rr` do TopSpin | 10⁻¹² relativo; o teste do espelho detecta a troca de N e P; paridade com o `2rr` a calibrar no F4-8 |
| Evans e qNMR | Fórmulas, ida e volta | Os dois casos de Evans e o caso de qNMR desta seção | 10⁻¹² relativo |
| Propriedades | Invariantes com entradas aleatórias | Teorema do deslocamento, Parseval, J em ppm e em Hz, simetria da FFT | 1.000 casos por propriedade |
| Reprodutibilidade | Receita → espectro | Hash do vetor de saída | Idêntico na mesma plataforma; 10⁻¹² entre plataformas |
| Visual | Figuras de referência | SVG de referência | Método e tolerância definidos na seção 19 |
| Desempenho | Metas da seção Interface do módulo | Benchmark na máquina de referência | Tabela de metas (F4-10) |

**Figuras de referência.** A seção 19 testa as quatro predefinições de figura da seção 8; o RMN acrescenta cinco figuras de referência, todas sintéticas e geradas pelo próprio teste (nenhum dado de terceiros no repositório):

1. 1H do acetato de etila em CDCl3 a 400,13 MHz (a mesma do mockup da seção 10), com integrais em degraus e a predefinição “RMN de 1H para artigo”.
2. 13C{1H} com os sinais do solvente mascarados e a referência marcada em 77,16 ppm.
3. 1H com inset (caixa de zoom de 4,0 a 4,3 ppm) e régua de J sobre o quarteto.
4. Série de temperatura variável empilhada, com deslocamento vertical e legenda de T.
5. HSQC (marco 4.3), com curvas de nível positivas e negativas e projeções.

**Regra de redação.** O texto do app sobre paridade com o TopSpin, sobre a taxa de falha da fase automática e sobre qualquer alegação de equivalência fica preso aos relatórios dos spikes F4-1, F4-3 e F4-7, como o texto do Magnetismo fica preso ao relatório do F3-7 (regra de redação da seção 19): sem relatório publicado, o app diz “não verificado”.

### Entrega por marcos

A Fase 4 entrega em três marcos; cada um fecha com os spikes que o alimentam (seção seguinte) e vira uma versão do módulo `plotfast.nmr` (versionamento por módulo, seção 20).

#### Marco 4.1 — O 1D até a figura

**Entra.**

- Leitores: pasta da Bruker (`fid`, `acqus`, `pdata`), JCAMP-DX (FID e espectro) e CSV de espectro, com relatório de leitura (o que foi lido, o que foi ignorado, avisos) e fuzzing.
- Etapas FID, Janela e FT, Fase (manual, com a automática proposta), Linha de base (polinômio com recorte, ALS e pontos), Referência (TMS e solvente, com fonte e versão), Picos e integrais (σ do ruído por MAD e incerteza exata) e régua de J, para 1H e 13C.
- Figura simples com a predefinição “RMN de 1H para artigo”, passos e receitas, parágrafo de Métodos, vista “Entender a transformada” e a opção “Reproduzir o TopSpin”.
- lib.fft e as janelas, com a tabela de testes; tabelas de solventes e de Ξ versionadas.

**Pronto quando.**

- Uma pasta de 1H da Bruker vira figura de artigo em SVG e PDF sem passar por outro programa, e um usuário que nunca viu o módulo faz isso em até 10 minutos, observado em três pessoas (hipótese).
- A paridade com o `1r` fica em 10⁻⁴ da altura do maior pico em pelo menos cinco pastas reais, de pelo menos duas versões do TopSpin, ou a diferença é explicada e registrada (F4-1).
- A tabela da lib.fft passa, e a receita reaplicada a cinco espectros dá figuras com a mesma formatação.
- O parágrafo de Métodos cita a referência (valor, fonte e versão da tabela) e a versão do app.
- As metas de FT e de arrasto de fase do F4-10 são atendidas, e as figuras de referência 1 e 2 passam na regressão visual.

#### Marco 4.2 — Multipletos, J e atribuição

**Entra.**

- Etapa Multipletos: classificação, ajuste de linhas (lib.fit), J com incerteza, padrão AB, pares de J e “picos óbvios”.
- Atribuição de nível 1 (contagem de H) e de nível 2 (pares), espectro teórico montado da tabela do usuário e da linha de literatura, comparação e relatório de texto no estilo de periódico.
- Figura com insets, régua de J, quebra de eixo, séries sobrepostas e multipainel; marcação opcional de impurezas; integral por ajuste.
- Ξ e outros núcleos (13C por 1H, 19F, 31P, 15N, 29Si e 11B) e referência indireta confirmada pelo usuário.
- Séries básicas (matriz, cinética e titulação 1:1) e pseudo-2D lido como matriz.
- Formatos: JCAMP-DX de picos, NMReDATA de saída e script de texto; JEOL e Varian/Agilent se houver amostras (F4-5).

**Pronto quando.**

- A classificação e o J recuperam os multipletos simulados com Δν/J de 20 ou mais (J a menos de 0,1 Hz) e acertam ao menos 90% dos 20 multipletos reais rotulados (hipótese, F4-4).
- A linha de literatura gerada reproduz a de cinco artigos escolhidos pelo usuário, a menos de arredondamento.
- O NMReDATA exportado é lido por pelo menos um programa externo (F4-5).
- Os avisos de Δν/J, de LB e de sobreposição aparecem nos casos de teste, e as figuras de referência 3 e 4 passam na regressão visual.

#### Marco 4.3 — 2D, simulação, Evans e qNMR

**Entra.**

- 2D no motor nativo: COSY, HSQC, HMBC e NOESY, com os modos de F1, fase 2D por traços, picos 2D, curvas de nível e projeções.
- lib.spin para RMN (spins 1/2), com ABX e AA′BB′, e a vista que varia Δν/J.
- Calculadora de Evans com a ponte para o Magnetismo e qNMR com orçamento de incerteza.
- Predição de deslocamentos e visualizador de estrutura, só se o F4-6 liberar licenças e dados; comparação com a literatura estendida.

**Pronto quando.**

- Um HSQC de teste abre em menos de 3 s, o 2D sintético passa nos testes da seção (espelho, fase e Echo-Antiecho) e, com arquivos reais, a paridade com o `2rr` fica dentro do critério fixado no F4-8.
- A simulação passa nas regras de soma, no AB e nos exemplos publicados de ABX e AA′BB′ (F4-9).
- Evans e qNMR passam os casos de referência, e o qNMR confere a pureza certificada de um padrão pesado pelo usuário dentro da incerteza (F4-7).
- A figura de referência 5 passa na regressão visual.

### Spikes da Fase 4

| Spike | Pergunta e método | Pronto quando |
| --- | --- | --- |
| F4-1 | O pipeline do PlotFast reproduz o TopSpin? Ler pastas reais (`fid`, `acqus`, `pdata`), remover o filtro digital, mapear WDW, LB, GB, SSB, FCOR e BYTORDA, processar com os parâmetros do `procs`, comparar com o `1r` e fechar a lista de apelidos | Diferença máxima de 10⁻⁴ da altura do maior pico em pelo menos cinco pastas, ou diferença explicada; tabela de mapeamento de parâmetros; sentido de BYTORDA e preenchimento das linhas do `ser` confirmados; lista final de apelidos |
| F4-2 | Adotar o nmr-processing (MIT) ou escrever o nosso? Comparar nos mesmos espectros o GSD, a fase e a linha de base automáticas e os picos; tempo, tamanho do pacote e manutenção | Tabela por função com “adotar”, “adotar com adaptação” ou “escrever”; licenças e versões registradas |
| F4-3 | Quanto falham a fase automática e a linha de base? Pelo menos 30 espectros de 1H de pelo menos três origens (fase aceita contra manual; base contra a integral de referência), com o peso γ e o limiar do aviso | Taxa de falha e limiar do aviso publicados; γ calibrado; casos de falha catalogados (banda larga, poucas linhas, solvente dominante) |
| F4-4 | Os limiares de picos, multipletos e J estão certos? Espectros simulados (lib.spin) e pelo menos 20 multipletos reais rotulados: k do limiar de picos, tolerâncias de posição e de intensidade, limiar de Δν/J (20 e 10), aviso de LB, tolerância dos pares de J (piso de 0,3 Hz) e tolerâncias de comparação de δ, J e nH | Valores calibrados, com acerto e falso positivo por limiar; o plano é atualizado onde uma hipótese cair |
| F4-5 | Os formatos ficam fiéis? Ler e escrever JCAMP-DX de pelo menos três origens; JEOL e Varian/Agilent se houver amostras; lista de tags e níveis do NMReDATA; analisador de linha de literatura em linhas reais de artigos | Leitura idêntica à de um segundo programa; escrita lida por um programa externo; tags do NMReDATA conferidas na especificação; analisador acerta as linhas de teste ou falha com mensagem |
| F4-6 | A predição de deslocamentos é viável e licenciada? Consultar licença e dados do nmrshiftdb2 (a conferir) e de alternativas; biblioteca de visualização de estrutura (licença e tamanho) | Decisão por escrito: incluir, incluir só com rede e consentimento, ou deixar de fora; nenhum dado sem licença no repositório |
| F4-7 | Evans e qNMR dão números certos com incerteza honesta? Conferir as equações nas fontes; medir três réplicas de um padrão de pureza certificada pesado pelo usuário; comparar a incerteza declarada com o desvio observado; Evans com um complexo de μeff conhecido | Fórmulas com a marca “conferida” ou fora do app; pureza dentro da incerteza declarada em ao menos duas das três réplicas (hipótese); μeff do complexo conhecido dentro da incerteza |
| F4-8 | O 2D no motor nativo fecha? FnMODE e ordem dos pares, States, TPPI, Echo-Antiecho, fase 2D, interpolação de picos, paridade com o `2rr`, memória e tempo | Paridade com o `2rr` dentro do critério fixado no spike; mapeamento de FnMODE conferido; HSQC de 2048 × 1024 em menos de 3 s |
| F4-9 | A simulação de spins é confiável até onde o app oferece? lib.spin: AB, ABX e AA′BB′ contra exemplos publicados (e contra um simulador de referência, se houver), limite de n em Worker e no nativo, ajuste de δ e J | Regras de soma e AB passam; ABX e AA′BB′ batem; limites de n declarados; decisão sobre o ajuste |
| F4-10 | As metas de desempenho valem? FT de 64 k, arrasto de fase, ALS pentadiagonal, série de 64 espectros e 2D, na máquina de referência | Tabela de metas medida; o que não bater vira meta revisada ou otimização |

Cada spike termina com um relatório curto (pergunta, método, dados, resultado, decisão) em `docs/spikes/F4-x.md` e, quando muda o plano, com um ADR (seção 20). A ordem: o F4-1 antes de todos; o F4-2 e o F4-3 antes do marco 4.1; o F4-4 e o F4-5 antes do 4.2; do F4-6 ao F4-9 antes do 4.3; o F4-10 corre ao longo da fase.

### Amostras a pedir

As amostras alimentam do F4-1 ao F4-9. Quem contacta fabricantes e colegas é o usuário; o plano só prepara os pedidos (modelo de e-mail no apêndice, seção 25) e não contacta ninguém sem instrução. Dados não publicados ficam num repositório privado de dados (seção 19), e só dados com licença ou autorização escrita entram no repositório aberto. Os dados de exemplo que acompanham o TopSpin podem servir nos testes locais; a licença para redistribuí-los fica a conferir e, sem ela, ficam fora do repositório.

| Amostra | Para quê | Spike | Quem fornece |
| --- | --- | --- | --- |
| Pastas Bruker de 1H em CDCl3 com TMS, de pelo menos duas versões do TopSpin, com `fid`, `acqus` e `pdata/1` completo (`procs`, `1r`, `1i`), de um composto conhecido (acetato de etila ou semelhante) | Paridade, filtro digital, mapeamento de WDW, LB, GB, SSB, FCOR e BYTORDA | F4-1 | O usuário e colegas |
| 1H sem TMS (sinal residual) em CDCl3, DMSO-d6 e D2O | Referência por solvente, HDO, DSS | F4-1, F4-3 | O usuário |
| 13C{1H} de amostra conhecida e, se possível, 19F e 31P | 13C e referência indireta por Ξ | F4-1 | O usuário |
| Pasta de amostra com vários experimentos (1H, 13C, 2D) | Lista de experimentos e ligação pela Amostra | F4-1, F4-8 | O usuário |
| Cerca de 30 espectros de 1H de rotina, de qualidade variada (fase ruim, base torta, banda larga, solvente dominante) | Fase e linha de base automáticas | F4-3 | O usuário e colegas |
| Pelo menos 20 multipletos conhecidos e rotulados (etila, isopropila, AB, aromático para-substituído, dd e ddd) | Classificação, J, limiares | F4-4, F4-9 | O usuário (rótulos conferidos à mão) |
| JEOL (formato Delta) e Varian ou Agilent, um 1H de cada | Leitores opcionais | F4-5 | Colegas ou fabricantes |
| JCAMP-DX de FID e de espectro, de pelo menos três origens | Leitura e escrita | F4-5 | O usuário e colegas |
| Vinte linhas de caracterização de artigos de acesso aberto | Analisador da linha de literatura | F4-5 | Escolha do usuário |
| Série de temperatura variável (oito temperaturas ou mais), cinética (dez pontos ou mais) e titulação 1:1 (dez pontos ou mais) | Séries do marco 4.2 | F4-10 | O usuário |
| COSY, HSQC, HMBC e NOESY da mesma amostra, com `ser`, `acqu2s` e `pdata` (`2rr`) | 2D e paridade | F4-8 | O usuário |
| Complexo paramagnético de μeff conhecido, com os dois tubos do Evans | Evans | F4-7 | O usuário |
| Padrão de qNMR de pureza certificada (por exemplo, ácido maleico), três réplicas pesadas | qNMR | F4-7 | O usuário |

### Riscos e pendências de conferência

| Risco | Efeito | Mitigação |
| --- | --- | --- |
| A paridade com o TopSpin não fecha em arquivos reais (filtro digital, FCOR, janelas) | Espectros diferentes, perda de confiança | F4-1 antes de tudo; a diferença é mostrada; opção “Reproduzir o TopSpin”; texto preso ao relatório |
| Variantes de arquivo da Bruker (versões, DTYPA, BYTORDA, preenchimento do `ser`) | Falha de leitura | Leitor guiado pelos parâmetros, nunca por palpite; relatório de leitura; fuzzing; pastas de várias versões |
| Fase automática errada aceita sem olhar | Integrais e J errados | O app propõe e o usuário aceita; antes e depois; taxa de falha publicada (F4-3) |
| Segunda ordem lida como primeira | J e classe errados | Aviso por Δν/J (20 e 10); a classe depende da resolução e o app diz isso; simulação no marco 4.3 |
| Incerteza subestimada (integral, J, Kd, μeff) | Conclusão errada | Fórmula exata de σ(A); orçamento visível; o que não entra (base, fase, cauda, concentração) é dito; F4-7 |
| Atribuição automática tomada como confirmada | Erro em publicação | Só “provável”; a decisão é do usuário; sem predição sem licença (F4-6) |
| Licença de código e de dados (nmr-processing, nmrshiftdb2, tabelas) | Impedir a distribuição | F4-2 e F4-6; nada copiado de GPL; tabelas de solvente e de Ξ digitadas da literatura, com fonte e versão |
| 2D grande demais para a webview | Travamento | Motor nativo, blocos decimados, Float32; metas no F4-10 |
| Escopo: um módulo de RMN completo é enorme | Atraso | Três marcos usáveis; extras fora do plano declarados (T1, T2 e difusão, forma de linha de troca, estequiometrias 1:2) |
| Formatos de fabricantes sem amostra | Leitor errado | Só entram com amostra; JCAMP-DX como caminho aberto |
| Fórmula de livro-texto com erro (Evans, qNMR, Eyring) | Número errado | Marca “a conferir” até o F4-7; ida e volta; casos de referência |
| Tabelas desatualizadas (solventes, Ξ) | Referência errada | Versão, fonte e data em cada tabela; teste de soma de verificação; atualização por versão do módulo |

**Pendências de conferência** (tudo o que a seção marcou “a conferir”, com o lugar onde se resolve):

- No F4-1: o sentido dos valores de BYTORDA, o preenchimento das linhas do `ser`, o FCOR, a relação entre SSB e φ (φ = π/SSB), o sinal de φ1 contra o `1r` e a opção exata de descarte dos pontos do filtro digital.
- No F4-3: as opções `acme` e `peak_minima` do `autops` do nmrglue na versão usada.
- No F4-4: os limiares de Δν/J (20 e 10), de LB, de pares de J e as tolerâncias de comparação; as faixas de 3J de livro-texto.
- No F4-5: a lista de tags e níveis do NMReDATA, o estilo de linha de periódico e as regras de cada periódico.
- No F4-6: a licença do nmrshiftdb2 e a das alternativas.
- No F4-7: as equações de Evans e de qNMR, o sinal de Δf, a calibração de temperatura da sonda (metanol ou etilenoglicol), as tabelas de χ0 e de densidade dos solventes e a faixa de S/N citada para qNMR.
- No F4-8: os valores de FnMODE e a ordem dos pares.
- Na tabela de referência: a equação do HDO contra a temperatura, o DSS e o TSP contra o pH, a atualização de 2008 da IUPAC para Ξ e a tabela de solventes de processo (Babij e colaboradores, 2016).
- Citações a verificar antes de qualquer publicação: Chen e colaboradores (2002), de Brouwer (2009), Eilers e Boelens (2005), Harris e colaboradores (2001), Thordarson (2011), Malz e Jancke (2005), Evans (1959), Schubert (1992) e Piguet (1997).

### Decisões do usuário

| Nº | Decisão | Minha recomendação | Quando |
| --- | --- | --- | --- |
| 1 | Interface própria sobre a trilha ou embutir o NMRium (MIT) | Interface própria, pela consistência com os outros módulos; o nmr-processing só entra se o F4-2 aprovar | Depois do F4-2 |
| 2 | Formatos de outros fabricantes: quais espectrômetros o laboratório e os colaboradores usam, e quem fornece uma amostra de cada | JEOL e Varian ou Agilent só com amostra; começar pela Bruker e pelo JCAMP-DX | Antes do marco 4.2 |
| 3 | Predição de deslocamentos: base local licenciada ou serviço de rede | Fora do marco 4.3 até o F4-6; se entrar, base local com licença conferida e nenhum envio de estrutura sem consentimento por uso | No F4-6 |
| 4 | Periódicos-alvo para a linha de literatura e para a figura | Começar por um estilo genérico com campos editáveis e acrescentar predefinições para dois ou três periódicos que o usuário indicar | Antes do marco 4.2 |
| 5 | Marcação de impurezas: ligada ou desligada, e tolerância | Desligada por padrão, com tolerância de 0,03 ppm (a calibrar) | No F4-4 |
| 6 | Dados de teste: privados ou públicos, e quem gera os pares `fid` e `1r` (acesso a um TopSpin) | Privados por padrão; públicos só com autorização escrita; o usuário ou um colega com TopSpin gera os pares | Antes do F4-1 |
| 7 | Prioridade do marco 4.3 diante do EPR (Fase 5) | Fazer o 4.1 e o 4.2 antes do EPR e da Luminescência; o 4.3 fica por último na Fase 4 e pode ser adiado sem bloquear a Fase 5 | No fim do 4.2 |

As decisões 1 a 7 entram na seção 24, com as dos outros módulos. A seção 14 termina aqui.

## 15. Módulo EPR

**Recomendo construir o módulo EPR em quatro marcos: o espectro até a figura, com g e incerteza (5.1); a quantificação, com integral, contagem relativa de spins, saturação por potência e séries de temperatura e de ângulo (5.2); a simulação e o ajuste de S = 1/2 com núcleos (5.3); e S > 1/2 com D e E, pares acoplados e ajuste em várias bandas (5.4). O motor de Hamiltoniano de spin é o lib.spin do Magnetismo, e o diferencial do módulo não é ter mais botões que os programas de fabricante: é cada número (g, área, número de spins, D) sair com incerteza e com aviso quando a medição não o sustenta.** As contas desta seção foram feitas por mim em NumPy e SciPy, com as constantes da CODATA 2018 (com as de 2022, os números que dependem delas saem iguais nos algarismos mostrados, apêndice F.4), e cada tabela diz o que foi medido; o que depende de documentação ou de literatura que não consegui conferir fica marcado “a conferir” e entra na lista de pendências no fim da seção.

### Escopo e referências

O módulo cobre o EPR de onda contínua (CW), em qualquer banda, com o espectro registrado em derivada pela modulação de campo. A tabela diz o que entra e o que fica de fora.

| Tema | Entra | Fica fora ou depois |
| --- | --- | --- |
| Experimento | CW nas bandas L, S, X, Q e W; espectro 1D; séries de potência, de temperatura, de ângulo e de tempo | EPR pulsado (eco, ESEEM, HYSCORE, DEER), ENDOR e imagem por EPR |
| Análise | g e ΔBpp (a distância entre o máximo e o mínimo da derivada), integral simples e dupla, contagem relativa de spins, saturação por potência, Curie e Curie–Weiss, tensor g² por rotação | Contagem absoluta sem amostra de referência; dosimetria |
| Simulação | S = 1/2 com g e A, em pó e em monocristal (5.3); S > 1/2 com D e E, pares acoplados e ajuste em várias bandas (5.4) | Movimento lento e forma de linha dinâmica (nitróxidos em solução viscosa); mais de três spins eletrônicos |

Fora do plano não quer dizer nunca: os itens da terceira coluna vão para o backlog da seção 22, com a razão (o EPR pulsado e o movimento lento têm modelos e dados que quase não aproveitam o restante do módulo).

**Referências.** O Xepr, da Bruker, é a referência de uso e de formato. O EasySpin, toolbox de MATLAB, é a referência de simulação e de leitura de arquivos: a página do projeto no GitHub indica licença MIT (conferida em 04/11/2026; o `LICENSE.md` deve ser lido antes de qualquer reaproveitamento), e o eprload lê os formatos do catálogo da seção 7. Leitores em Python (epyr e pyepri) mostram como o BES3T é decodificado. Nada disso é copiado: o PlotFast escreve o próprio código a partir da estrutura dos formatos e das fórmulas, e usa o EasySpin só como régua de comparação nos spikes, nos laboratórios que tiverem MATLAB.

### Formatos de arquivo e leitura

O catálogo da seção 7 lista os formatos de EPR; aqui fica o que o leitor de cada um precisa e em que marco entra. O usuário escolhe o espectrômetro no envio, e o leitor é guiado pelos parâmetros do arquivo, nunca por palpite.

| Formato | Arquivos | Marco | Observação |
| --- | --- | --- | --- |
| Bruker BES3T | `.DSC` (parâmetros, em texto) e `.DTA` (dados, binário), mais `.XGF`, `.YGF` e `.ZGF` quando o eixo não é linear | 5.1 | Formato do Xepr; ainda sem amostra (F5-1) |
| Bruker ESP e WinEPR | `.par` (parâmetros) e `.spc` (dados) | 5.1, se houver amostra | Programas e espectrômetros mais antigos (a conferir no F5-1) |
| Texto de duas colunas ou matriz | `.txt`, `.csv` e `.dat` | 5.1 | Importador do Plot genérico (seção 11); campo e frequência informados pelo usuário |
| Magnettech | `.spe` (binário) e `.xml` | F5-8 | Só com amostra |
| JEOL, Adani, Active Spectrum e SpecMan | Extensão variável, `.dat` e `.json`, `.ESR`, `.d01` e `.exp` | F5-8 | Só com amostra e a pedido do usuário |

**O que o leitor de BES3T lê do `.DSC`.** Conferi as chaves no código do leitor do epyr (a documentação da Bruker fica a conferir no F5-1): `IKKF` (real ou complexo); `XPTS`, `YPTS` e `ZPTS` (número de pontos); `BSEQ` (ordem dos bytes, `BIG` ou `LIT`); `IRFMT` e `IIFMT` (formato numérico: `C`, `S`, `I`, `F` e `D` para inteiros de 8, 16 e 32 bits e ponto flutuante de 32 e 64 bits); `XTYP`, `YTYP` e `ZTYP` (`IDX` para eixo linear de `XMIN` até `XMIN` + `XWID`, `IGD` para eixo não linear lido de `.XGF`, `.YGF` e `.ZGF`, e `NTUP` para tuplas); e as chaves usadas na escala, `AVGS` (varreduras), `RCAG` (ganho do receptor, em dB), `SPTP` (tempo de conversão), `MWPW` (potência) e `STMP` (temperatura).

**Regras do leitor.**

- Se `BSEQ`, `IRFMT` ou `IKKF` faltarem, o leitor para e diz qual chave falta; não assume ordem de bytes nem tipo de dado (o epyr assume big-endian e dado real, com aviso; o PlotFast prefere parar).
- O tamanho do `.DTA` precisa bater com `XPTS` × `YPTS` × `ZPTS` × bytes do tipo × 2, se complexo; se não bater, erro legível, com teste de fuzzing (seção 19).
- Dados em ASCII (`IRFMT` igual a `A`) não são lidos pelo EasySpin nem pelo epyr; o PlotFast mostra “`.DTA` em texto: reexporte em binário ou use o importador de texto” (a conferir no F5-1).
- `IKKF` com mais de um valor por ponto (vários canais) vira séries separadas, com aviso (o epyr lê só o primeiro valor; a conferir no F5-1); eixos `NTUP` ficam sem suporte no marco 5.1, com mensagem.
- O eixo de campo pode vir em G ou em mT: o leitor lê a unidade do arquivo (chave `XUNI`, a conferir) e guarda mT (1 G = 0,1 mT, exato). A frequência vem de `MWFQ` (a conferir); se faltar, o app pergunta ao usuário e marca “informada pelo usuário”.

**Normalização explícita.** A escala por varreduras, ganho, tempo de conversão, potência e temperatura é uma opção por fator, desligada por padrão no desenho do espectro; ligada, cada fator aparece na legenda e na receita. O ganho em dB vira fator de amplitude 10^(`RCAG`/20) (a conferir). Se o arquivo guarda soma ou média das varreduras, o leitor lê o indicador `SctNorm` e nunca supõe (a conferir no F5-1). Campo ausente fica “desconhecido”, nunca zero, e uma conta que precisa de um fator desconhecido não roda: o app diz qual falta.

**Metadados guardados na Medição.** Frequência, amplitude e frequência de modulação, potência e atenuação, ganho, número de varreduras, tempo de conversão e constante de tempo, temperatura, ressonador e tubo. As chaves de modulação (`ModAmp`, `ModFreq`) e de atenuação (`PowerAtten`) são nomes que espero encontrar no `.DSC` (a conferir no F5-1).

### Valor de g, unidades e marcadores

```text
g = (h/μB) · ν / B = 71,447735 · ν(GHz) / B(mT)

σ(g)/g = √[ (σ(ν)/ν)² + (σ(B)/B)² ]
```

O fator h/μB = 71,447735 mT/GHz sai das constantes da CODATA 2018 (h = 6,62607015×10⁻³⁴ J·s e μB = 9,2740100783×10⁻²⁴ J/T). Com a CODATA 2022 (μB = 9,2740100657×10⁻²⁴ J/T) o fator tem os mesmos algarismos, 1,4×10⁻⁹ maior em valor relativo, e trocar de edição muda g em 2,7×10⁻⁹ para g = 2,0023, de 590 a 16.500 vezes menos que a incerteza estatística de g medida em “Incerteza de g”, abaixo (apêndice F.4). As constantes são versionadas (apêndice F.1). A tabela dá o campo de g = ge (2,0023193) em cada banda, com frequências nominais; o app usa a frequência medida, registrada no arquivo.

| Banda | Frequência nominal (GHz) | Campo de g = ge (mT) |
| --- | --- | --- |
| L | 1,1 | 39,25 |
| S | 3,5 | 124,89 |
| X | 9,5 | 338,98 |
| Q | 34,0 | 1.213,20 |
| W | 94,0 | 3.354,15 |

**Incerteza de g.** No campo de 339 mT (banda X), um erro de 0,05 mT no eixo de campo dá erro de 0,0003 em g; 0,10 mT dá 0,0006 e 0,50 mT dá 0,0030. A frequência vem do arquivo com resolução de kHz ou melhor (a conferir), então o campo domina. Já a incerteza estatística do ajuste é bem menor. Ajustei uma derivada lorentziana (amplitude, B0, ΔBpp e deslocamento; 1.024 pontos em ±5 ΔBpp; 300 repetições com ruído gaussiano) e medi:

| S/N | σ(B0)/ΔBpp | σ(ΔBpp)/ΔBpp | σ(g) com ΔBpp = 1 mT em 339 mT |
| --- | --- | --- | --- |
| 10 | 0,0075 | 0,018 | 4,5×10⁻⁵ |
| 30 | 0,0025 | 0,0051 | 1,5×10⁻⁵ |
| 100 | 0,0008 | 0,0017 | 4,8×10⁻⁶ |
| 300 | 0,0003 | 0,0006 | 1,6×10⁻⁶ |

Aqui S/N é a amplitude pico a pico dividida pelo desvio padrão do ruído, não pelo ruído pico a pico. A incerteza tirada da covariância do ajuste, (JᵀJ)⁻¹ vezes a variância residual, coincidiu com a do Monte Carlo (0,0078, 0,0026, 0,0008 e 0,0003 ΔBpp para B0), então o serviço de ajuste da seção 9 dá a incerteza estatística certa para linha única. Com S/N = 30 o ruído contribui com 1,5×10⁻⁵ em g, vinte vezes menos que os 3×10⁻⁴ de um erro de 0,05 mT no campo: a incerteza de g vem da calibração do campo, e o app mostra os dois termos separados. A incerteza de calibração é um campo que o usuário preenche; em branco, o g sai com o rótulo “sem calibração de campo” e só com a parte estatística.

**Marcador de g.** O usuário marca a linha do padrão no mesmo espectro e informa o g de referência. Com um marcador, o app corrige só o deslocamento do eixo; com dois, ajusta deslocamento e escala (B verdadeiro = a · B lido + b). Padrões usuais: DPPH (g = 2,0036, valor citado sem incerteza na fonte que consultei, então a incerteza fica a conferir), Mn²⁺ em MgO (sexteto, g próximo de 2,001) e o padrão de pitch (g próximo de 2,003); a tabela com valor, fonte e versão entra no F5-2, e o app só oferece um padrão cujo valor tenha sido conferido. A correção aplicada aparece na figura, na legenda e na receita.

**g de pó: leitura aparente.** Em um pó axial (g∥ = 2,250 e g⊥ = 2,050 em 9,5 GHz, derivada gaussiana, intensidade por orientação como na seção Simulação), o cruzamento por zero perto da borda de alto campo (B⊥ = 331,099 mT) cai sempre 0,38 ΔBpp abaixo do campo real da borda, e o primeiro máximo da derivada, na borda de baixo campo (B∥ = 301,668 mT), fica a menos de 0,015 ΔBpp dela:

| ΔBpp (mT) | g⊥ lido no cruzamento | Erro em g⊥ | Erro em g∥ (primeiro máximo) |
| --- | --- | --- | --- |
| 0,25 | 2,0506 | +0,0006 | −0,0000 |
| 0,50 | 2,0512 | +0,0012 | −0,0000 |
| 1,00 | 2,0524 | +0,0024 | −0,0000 |
| 2,00 | 2,0548 | +0,0048 | −0,0001 |
| 4,00 | 2,0596 | +0,0096 | −0,0005 |

Com ΔBpp = 1 mT o erro em g⊥ é oito vezes o de 0,05 mT no campo. Com g⊥ maior que g∥ a divergência passa para o baixo campo e o viés muda de sinal (dedução minha, por simetria). Por isso, no marco 5.1, o app mostra o cruzamento como “g aparente” e diz que, em pó, g vem do ajuste da simulação (marco 5.3).

**Conversões de unidades.** D, A e J aparecem em MHz, cm⁻¹, mT ou K conforme a preferência do usuário; a tabela traz as conversões que o app usa (CODATA 2018; com a de 2022 os algarismos mostrados são os mesmos, apêndice F.4).

| De | Para | Valor |
| --- | --- | --- |
| 1 mT (g = ge) | MHz | 28,0250 |
| 1 mT (g = 2) | MHz | 27,9925 |
| 1 cm⁻¹ | MHz | 29.979,2458 |
| 1 cm⁻¹ | K | 1,438777 |
| 0,1 cm⁻¹ | MHz, mT (g = ge) e K | 2.997,92; 106,97 e 0,1439 |
| 1 G | mT | 0,1 |
| 1,5 mT (A do ¹⁴N de nitróxido) | MHz | 42,04 |
| 500 MHz (A do ⁶³Cu) | mT (g = ge) e G | 17,84 e 178,4 |

Campo e frequência só se convertem com um g: o app pede o g, ou usa ge e avisa na figura.

### Modulação de campo

A modulação alarga e achata a linha, mas não muda a área. Calculei o primeiro harmônico exato, S1(B) = (1/π) ∫ A(B + Bm cos φ) cos φ dφ, para linhas lorentziana e gaussiana de ΔBpp = 1, em que Bm é a amplitude de pico da modulação, B(t) = B0 + Bm cos ωt (a amplitude da tabela é relativa ao limite de modulação pequena, Bm vezes a amplitude pico a pico da derivada verdadeira).

| Bm/ΔBpp | Lorentz: ΔBpp lido | Lorentz: amplitude | Gauss: ΔBpp lido | Gauss: amplitude |
| --- | --- | --- | --- | --- |
| 0,10 | 1,010 | 0,993 | 1,006 | 0,990 |
| 0,25 | 1,062 | 0,956 | 1,032 | 0,940 |
| 0,33 | 1,108 | 0,925 | 1,058 | 0,898 |
| 0,50 | 1,236 | 0,849 | 1,138 | 0,791 |
| 1,00 | 1,828 | 0,613 | 1,664 | 0,473 |
| 2,00 | 3,472 | 0,332 | 3,432 | 0,203 |

A dupla integral dividida por Bm deu 1,000000 para Bm/ΔBpp de 0,25, 1 e 2 (gaussiana): a área é conservada, então comparar áreas é seguro e comparar alturas não é. A regra usual de modulação de um terço da largura ainda deixa 6% (gaussiana) a 11% (lorentziana) de alargamento aparente; para 1%, Bm/ΔBpp precisa ser de 0,1. Atenção ao fator 2: se o arquivo trouxer a modulação pico a pico, como espero do Xepr (a conferir no F5-2), Bm é a metade do valor lido.

O app lê a modulação do arquivo, calcula Bm/ΔBpp depois do ajuste e avisa em amarelo acima de 0,1 e em vermelho acima de 0,33. A simulação (marcos 5.3 e 5.4) aplica a modulação do arquivo com a mesma integral do teste, então o ajuste compara linhas de mesma largura aparente, sem “desalargar” os dados.

### Linha de base, integração e contagem de spins

A dupla integral da derivada é a área da absorção e, no regime linear, é proporcional ao número de spins; é também uma etapa sujeita a erros grandes e silenciosos. Medi três fontes de erro com linhas de área conhecida (derivadas de uma lorentziana e de uma gaussiana de área 1 e ΔBpp = 1, integração por trapézios acumulada a partir da borda esquerda).

**Deslocamento e inclinação da linha de base.** Numa gaussiana, um deslocamento constante c da derivada soma c·L²/2 à dupla integral (L é a janela total), então o erro cresce com o quadrado da janela:

```text
erro relativo ≈ 0,97 · f · (L/ΔBpp)²     (gaussiana; f = deslocamento / amplitude pico a pico)
```

| Janela (±n ΔBpp) | Deslocamento de 0,1% | Deslocamento de 1% | Inclinação de 1% ao longo da janela |
| --- | --- | --- | --- |
| 3 | +3,5% | +34,8% | −5,8% |
| 5 | +9,7% | +96,8% | −16,1% |
| 10 | +38,7% | +387% | −64,5% |

Janelas largas pioram o problema quando a base não é corrigida. Comparei quatro correções (a base é estimada nos 10% de cada borda), com janela de ±5 ΔBpp:

| Linha e defeito | Sem correção | Fechamento | Borda constante | Borda em reta |
| --- | --- | --- | --- | --- |
| Gaussiana, deslocamento de 1% | +96,8% | 0,0% | 0,0% | 0,0% |
| Gaussiana, inclinação de 1% | −16,1% | −16,1% | −16,1% | 0,0% |
| Lorentziana, sem defeito | −21,6% | −21,6% | −21,6% | −32,1% |
| Lorentziana, deslocamento de 1% | +5,9% | −21,6% | −21,6% | −32,1% |
| Lorentziana, inclinação de 1% | −26,2% | −26,2% | −26,2% | −32,1% |

O fechamento (valor final da primeira integral dividido pelo máximo da absorção) e a borda constante tiram o deslocamento; só a reta nas bordas tira a inclinação, e em linha lorentziana a reta piora o erro (de −21,6% para −32,1%), porque a cauda da derivada, que vale 0,75% da amplitude pico a pico em ±5 ΔBpp e 0,10% em ±10 ΔBpp, é confundida com inclinação. Na linha lorentziana, o +5,9% do deslocamento sem correção é um acaso em que dois erros se compensam.

**Perda de cauda lorentziana.** Mesmo sem defeito de base, a integração numérica de uma lorentziana perde área, e o fechamento não vê, porque numa linha simétrica as duas caudas se cancelam e a primeira integral fecha em zero:

| Janela (±n ΔBpp) | Lorentziana | Gaussiana |
| --- | --- | --- |
| 3 | −34,9% | 0,0% |
| 5 | −21,6% | 0,0% |
| 10 | −11,0% | 0,0% |
| 20 | −5,5% | 0,0% |
| 50 | −2,2% | 0,0% |

O erro da lorentziana segue −1,10/n (dedução minha: 4Γ/(πL), com Γ = √3 ΔBpp; coincide com a tabela a partir de n = 10 e dá 22,1% em vez de 21,6% em n = 5), o que dá 1% só com ±110 ΔBpp. É o dobro da área que fica fora da janela (5,5% em ±10 ΔBpp), porque a integração acumulada também desloca a base da absorção pelo valor da cauda. A regra vale para lorentziana pura; em linhas reais (Voigt) a perda é menor, e o quanto diminui fica para o F5-4. Por isso o app mostra sempre duas áreas lado a lado, a numérica (com a base corrigida pelo grau escolhido) e a do modelo ajustado (lorentziana, gaussiana ou Voigt, integrada de −∞ a +∞), e avisa quando a janela total é menor que 20 ΔBpp (±10), onde a perda passa de 11% numa lorentziana pura, em linhas com fração lorentziana relevante.

**Incerteza de base.** O app calcula a dupla integral com base de grau 0, 1 e 2 e com bordas de 5% e de 10%, e usa a dispersão entre as seis como incerteza de linha de base; ela é pequena quando a base é boa e grande quando a janela é curta ou a base é torta, que é o que se quer ver (hipótese a calibrar no F5-4 com espectros de área conhecida).

**Contagem relativa de spins.** A razão entre o número de spins da amostra X e o de uma referência R de número conhecido sai da razão das duas integrais duplas, com cada diferença de condição corrigida por um fator:

```text
N_x / N_r = (DI_x / DI_r) · (G_r · n_r · Bm_r · √P_r) / (G_x · n_x · Bm_x · √P_x)
            · (T_x / T_r) · (g2_r · S_r(S_r+1)) / (g2_x · S_x(S_x+1))
```

G é o fator de amplitude do ganho, n o número de varreduras somadas (1 se o arquivo já traz a média), Bm a amplitude de modulação, P a potência, T a temperatura, g2 a média dos quadrados dos três valores principais de g e S o spin. A dedução é minha, e os expoentes e fatores ficam a conferir em Weil e Bolton e em Eaton e Eaton (F5-4): a dupla integral é proporcional à susceptibilidade estática, χ0 = N · g2 · μB² · S(S+1)/(3kT) (lei de Curie), vezes Bm (conferido acima), vezes a amplitude do campo de micro-ondas, que cresce com √P enquanto não há saturação, vezes ganho e varreduras. A fórmula vale só no regime linear e com o mesmo ressonador, o mesmo tubo e a mesma posição na cavidade; fora disso o fator de qualidade e o enchimento mudam e a razão perde o sentido. No fórum do EasySpin, uma resposta diz que o programa não dá intensidades absolutas e que o caminho é uma amostra de número conhecido, medida nas mesmas condições e integrada duas vezes; a fórmula acima só acrescenta as correções para quando as condições diferem.

O que o app faz:

- Compara os metadados das duas medições e lista cada diferença (ganho, varreduras, Bm, P, T, frequência, ressonador) com o fator que ela produz.
- Um fator desconhecido bloqueia a conta, com a mensagem “falta a potência da referência”; nenhum fator é preenchido por padrão.
- A referência é uma Amostra do projeto com N\_r, preparada por pesagem (massa e massa molar digitadas, nunca lidas de nome de arquivo, como no resto do plano), com o padrão usado e o certificado anotados.
- O resultado sai com um orçamento de incerteza: DI de X e de R (ruído, linha de base, cauda), as razões de G, n, Bm, P e T, e N\_r (pesagem e pureza), combinados em soma quadrática, σ/valor = √Σ(σi/xi)², com o maior termo destacado. Sem valores típicos inventados: o orçamento soma o que foi informado e diz o que ficou de fora (fator de qualidade, posição da amostra, tubo).
- A conta não roda se P passa do limite de linearidade (seção Saturação por potência), e a contagem absoluta, sem referência, fica fora do plano (decisão 3).

### Saturação por potência

A amplitude pico a pico em função da potência segue, num modelo usual (Eaton e Eaton, a conferir):

```text
Y(P) = K · √P / (1 + P/P½)^(b/2)          b = 1 (linha inomogênea) a 3 (homogênea)
Pmáx = P½ / (b − 1)                        (b > 1; para b = 1 não há máximo)
```

Conferi numericamente que Pmáx = P½/(b − 1): para b = 1,5, 2 e 3 o máximo da curva caiu em 2,0000, 1,0000 e 0,5000 P½; para b = 1 a curva tende a um patamar, √2 vezes o valor em P = P½. O que importa para contar spins é o desvio do regime linear, 1 − (1 + P/P½)^(−b/2):

| b | Linha | P para desvio de 1% | P para desvio de 5% |
| --- | --- | --- | --- |
| 1 | Inomogênea | 0,0203 P½ | 0,108 P½ |
| 2 | Intermediária | 0,0101 P½ | 0,0526 P½ |
| 3 | Homogênea | 0,0067 P½ | 0,0348 P½ |

No máximo da curva o sinal já está bem abaixo do linear: com b = 1,5, 2 e 3 ele vale 44%, 50% e 54% do que seria sem saturação. Por isso o app não aconselha a potência do máximo para quantificar: a contagem exige P abaixo do limite de 1% calculado com o b ajustado, e o ajuste de (K, P½, b), por mínimos quadrados não lineares, pede pelo menos oito potências em três décadas (30 dB; hipótese a calibrar no F5-5), com incerteza pela covariância. Se os dados não passam de P½, o app diz que P½ é só um limite inferior. O gráfico ΔBpp contra √P acompanha: largura que cresce com a potência indica linha homogênea.

A potência vem de `MWPW` (em watts, a conferir) ou da atenuação em dB sobre a potência máxima do aparelho; o app mostra as duas e usa a que o arquivo traz, nunca a nominal. P½ depende da temperatura: o tempo de relaxação cresce quando a amostra esfria, então P½ cai (hipótese, a conferir com dados do F5-5), e uma série de temperatura precisa da curva de saturação na menor temperatura; o app avisa quando a potência usada passa de 0,01 P½ dessa curva.

### Séries de temperatura e de ângulo

**Temperatura.** A série é uma matriz de espectros por temperatura (seção 5). O app aplica a mesma receita a todos, calcula a dupla integral de cada um, corrige ganho, varreduras, Bm e P pela razão e mostra DI × T contra T (constante para um paramagneto de Curie) e 1/DI contra T (reta para Curie–Weiss, com θ no intercepto). O ajuste usa o serviço da seção 9:

```text
DI = C / (T − θ)          1/DI = (T − θ) / C
```

DI × T é a versão em EPR de χT; a ponte para o Magnetismo vem mais adiante nesta seção.

**Ângulo.** Em monocristal, g² varia com o ângulo θ de rotação em torno de um eixo do laboratório:

```text
g²(θ) = α + β·cos 2θ + γ·sin 2θ
g² principais = α ± √(β² + γ²)          ângulo do eixo: θ0 = ½·atan2(γ, β)
```

O modelo é linear em (α, β, γ), então o ajuste é de mínimos quadrados lineares, sem chute inicial. Três planos ortogonais dão o tensor g² simétrico (seis elementos, com os diagonais repetidos entre planos); o app ajusta os três planos juntos, com os elementos compartilhados, e diagonaliza: valores principais e eixos no referencial do laboratório. A relação com os eixos do cristal depende da montagem, que o usuário informa; sem ela o app não afirma nada sobre eixos do cristal.

Fiz um Monte Carlo (20.000 repetições com 19 ângulos e 8.000 com os demais; g de 2,050 a 2,250, eixo em 25°, ruído de 0,0005 em cada g, ângulos de 0° a 180°) para saber quantos ângulos valem a pena:

| Ângulos por plano | σ(g máx.) | σ(g mín.) | σ(ângulo do eixo) |
| --- | --- | --- | --- |
| 7 | 0,00031 | 0,00036 | 0,077° |
| 13 | 0,00023 | 0,00025 | 0,056° |
| 19 (de 10° em 10°) | 0,00019 | 0,00021 | 0,046° |
| 37 | 0,00014 | 0,00015 | 0,033° |

A incerteza cai com 1/√N: de 19 para 37 ângulos ela vai de 0,00019 para 0,00014, então mais pontos compram pouco. O que mais pesa é a calibração do campo, que desloca todos os valores de g do mesmo jeito (a mesma de “Incerteza de g”) e não aparece nas diferenças entre eixos.

**Tempo.** Em séries cinéticas (decaimento de radical, formação de espécie), o app reduz cada espectro à dupla integral e ajusta a curva com o serviço da seção 9; o tempo de cada ponto é o intervalo da varredura, e o app o marca como intervalo, não como instante.

### Simulação

O lib.spin é a mesma biblioteca do Magnetismo (seção 13) e da RMN (seção 14), e o EPR exige dois caminhos nela: blocos por M total, quando a Hamiltoniana conserva M (RMN e troca isotrópica), e matriz cheia, quando há termos anisotrópicos. O EPR usa quase sempre o segundo, com dimensão d = (2S+1) · Π(2Ik+1). A Hamiltoniana do módulo, com D e E na convenção única do lib.spin (a mesma do Magnetismo):

```text
H = μB·B·g·S + D·[Sz² − S(S+1)/3] + E·(Sx² − Sy²) + Σk S·Ak·Ik − Σk gn,k·μN·B·Ik
```

O termo quadrupolar nuclear fica de fora do marco 5.3 e entra no 5.4 se algum caso real precisar (decisão no F5-6). O método é o dos campos de ressonância: para cada orientação do campo no referencial da molécula, achar os B com Ef(B) − Ei(B) = hν e a intensidade de cada transição; somar sobre as orientações (pó, com peso sen θ) e alargar com a forma de linha. A tabela diz qual caminho cada caso usa:

| Caso | Método | Custo |
| --- | --- | --- |
| S = 1/2, só g | Fórmula fechada (abaixo) | Sem diagonalização |
| S = 1/2, núcleos com A pequeno | Perturbação de 1ª e 2ª ordem, como chute inicial e como teste | Fórmula fechada |
| Caso geral com d ≤ 16 | Matriz cheia e busca de raiz em B | Cerca de 3 µs por diagonalização com d = 8 |
| d > 16 | Híbrido: matriz para o elétron e o núcleo principal, perturbação de 2ª ordem para os demais (a conferir no F5-6) | A medir no F5-3 |

**S = 1/2 com g rômbico.** O campo de ressonância e a intensidade de cada orientação n (vetor unitário) saem de fórmulas fechadas, em que g² é a matriz g·g e W é a probabilidade de transição para B1 perpendicular a B, em média sobre o plano:

```text
B(n) = (h/μB) · ν / G              G² = n·g²·n
W(n) = (1/8) · [ Tr(g²) − G² − ( |g²n|² − G⁴ ) / G² ]
```

No caso isotrópico, W = g²/4. A dedução é minha (a forma de Aasa e Vänngård, 1975, fica a conferir), e conferi W contra a matriz de spin: a diferença máxima foi 1,8×10⁻¹⁵ em 3.000 orientações aleatórias, com g = 2,00, 2,05 e 2,25.

**Hiperfina: exato contra perturbação.** Para S = 1/2, um núcleo de I = 3/2, a = 300 MHz (10,705 mT) e 9,5 GHz, comparei a diagonalização exata com a 1ª ordem, B = B0 − a·m, e com a 2ª ordem, B = B0 − a·m − (a²/2B0)·\[I(I+1) − m²\], todas em mT:

| m | Exato | 1ª ordem | 2ª ordem | Exato − 1ª | Exato − 2ª |
| --- | --- | --- | --- | --- | --- |
| −3/2 | 354,7912 | 355,0408 | 354,7872 | −0,2496 | 0,0039 |
| −1/2 | 343,7451 | 344,3360 | 343,7444 | −0,5909 | 0,0007 |
| +1/2 | 333,0377 | 333,6313 | 333,0397 | −0,5936 | −0,0020 |
| +3/2 | 322,6689 | 322,9265 | 322,6730 | −0,2576 | −0,0041 |

Os espaçamentos exatos são 10,369, 10,707 e 11,046 mT, contra 10,705 mT na 1ª ordem. O erro de 1ª ordem escala com a², então com A = 500 MHz (17,84 mT) chega a cerca de 1,6 mT (extrapolação minha), maior que a largura de muitas linhas de Cu(II); a 2ª ordem fica em 0,004 mT neste caso. Por isso a 1ª ordem serve só de chute inicial e de teste.

**Testes de S > 1/2.** Com S = 1, D = 0,1 cm⁻¹ (2.997,92 MHz), g = ge, B ao longo de z e 9,5 GHz, as ressonâncias saem em (hν − D)/(gμB) e (hν + D)/(gμB), 232,010 e 445,957 mT, e a diagonalização deu os mesmos valores. Com S = 5/2, D = 30 GHz e campo fraco (1 mT, g = 2,0000), medi o g efetivo de cada dubleto de Kramers:

| E/D | Dubleto | gx | gy | gz |
| --- | --- | --- | --- | --- |
| 1/3 | Baixo | 0,857 | 9,678 | 0,607 |
| 1/3 | Meio | 4,286 | 4,286 | 4,286 |
| 1/3 | Alto | 0,857 | 0,607 | 9,678 |
| 0 | Baixo (±1/2) | 6,000 | 6,000 | 2,000 |
| 0 | Meio (±3/2) | 0,000 | 0,000 | 6,000 |
| 0 | Alto (±5/2) | 0,000 | 0,000 | 10,000 |

O 4,286 é 30/7. Esses valores, que pelo que sei coincidem com os de livro-texto (a conferir na literatura, F5-7), são o teste que o motor precisa reproduzir. Quando D é muito maior que hν, só as transições dentro de cada dubleto de Kramers (spin semi-inteiro) caem na banda, e um spin inteiro pode ficar sem sinal nela (a conferir); quando D é da ordem de hν, as transições “proibidas” aparecem sozinhas na matriz, e o app mostra o limiar de intensidade usado.

**Média de pó.** A grade é um octante (θ e φ de 0 a 90°, com pesos sen θ e W), que vale para simetria ortorrômbica com os eixos de g, A e D alinhados; com eixos desalinhados a grade cobre a semiesfera ou a esfera. Medi o erro em função do número de pontos por eixo, Nt, para S = 1/2 rômbico (g = 2,00, 2,05 e 2,25, 9,5 GHz, derivada gaussiana de ΔBpp = 1 mT), contra uma referência de Nt = 1.600 (2.560.000 orientações), em relação à amplitude pico a pico da referência:

| Nt | Orientações | Erro RMS | Erro máximo |
| --- | --- | --- | --- |
| 20 | 400 | 1,35×10⁻¹ | 5,10×10⁻¹ |
| 40 | 1.600 | 2,12×10⁻² | 8,42×10⁻² |
| 80 | 6.400 | 2,92×10⁻⁴ | 1,14×10⁻³ |
| 160 | 25.600 | 1,04×10⁻⁴ | 4,81×10⁻⁴ |
| 320 | 102.400 | 7,77×10⁻⁵ | 4,59×10⁻⁴ |
| 640 | 409.600 | 3,81×10⁻⁵ | 1,91×10⁻⁴ |

O erro despenca entre 40 e 80 pontos: a faixa de campo é de 37,7 mT, então Nt = 80 dá cerca de dois pontos por ΔBpp. A regra provisória é Nt ≥ 2 × (faixa de campo)/ΔBpp (hipótese, a calibrar no F5-3); linhas mais estreitas pedem mais pontos. A interpolação dos campos de ressonância em triângulos sobre a esfera (Alderman e colaboradores, 1986, a conferir) reduz o número necessário e é uma opção do F5-3.

**Custo.** Medi a diagonalização em lote com NumPy neste ambiente de teste (CPU de nuvem; serve de ordem de grandeza, não de meta):

| d | Real (µs por matriz) | Complexa (µs por matriz) |
| --- | --- | --- |
| 2 | 0,21 | 0,40 |
| 4 | 1,01 | 1,48 |
| 8 | 3,03 | 4,04 |
| 16 | 10,99 | 16,42 |
| 32 | 49,95 | 62,47 |

Para S = 1/2 e um núcleo de I = 3/2 (d = 8), com 80 × 80 orientações, 4 linhas e 10 diagonalizações por linha e orientação (hipótese), são 256.000 diagonalizações, cerca de 0,8 a 1,0 s. Com mais dois núcleos de ¹⁴N (d = 72, 36 linhas), o custo por diagonalização extrapolado por d³ a partir de d = 32 passa de 0,5 ms, e o total fica da ordem de 1.300 s (extrapolação minha): fora do alcance de um Worker e a razão do caminho híbrido. A meta é simulação interativa de até 2 s no Worker e, acima disso, o motor nativo com progresso e cancelamento.

**Forma de linha.** Lorentz, Gauss e Voigt, com a largura dada em ΔBpp ou em largura a meia altura, FWHM = √3 ΔBpp (Lorentz) e √(2 ln 2) ΔBpp = 1,1774 ΔBpp (Gauss). O alargamento por distribuição de g e de A (strain) depende da orientação e fica a definir no F5-6. A modulação é aplicada pela integral exata da seção Modulação de campo. Para radicais em solução, com g isotrópico, o motor usa o padrão fechado: n núcleos equivalentes de I = 1/2 dão n + 1 linhas binomiais, e o nitróxido (¹⁴N, I = 1) dá três linhas 1:1:1 separadas por A(¹⁴N), por exemplo 1,5 mT (42,04 MHz); a contagem de linhas e as razões de intensidade são testes do F5-3.

### Ajuste

O ajuste usa o serviço da seção 9 e o motor nativo para pó. Os parâmetros são g (1 ou 3 valores), A por núcleo, D e E, larguras e fração lorentziana, amplitude e linha de base. Amplitude e base são lineares: o app as elimina por mínimos quadrados lineares a cada avaliação (variável projetada, Golub e Pereyra, a conferir), o que reduz o número de parâmetros não lineares e melhora a convergência; se o serviço da seção 9 ainda não tiver isso, entra no F5-6. O algoritmo é Levenberg–Marquardt (Ceres) com várias partidas aleatórias dentro dos limites, e o app mostra a melhor e as demais que ficaram perto, como mapa de mínimos locais.

A incerteza vem da covariância, (JᵀJ)⁻¹ vezes a variância residual, como no ajuste de linha única da seção Valor de g; em Cu(II) g e A são correlacionados, então o app mostra a matriz de correlação ao lado dos valores. A covariância pressupõe o modelo certo: se o resíduo tem estrutura, o app avisa “resíduo estruturado” e não apresenta a incerteza como confiável (avisos da seção 9). No marco 5.4, o ajuste global em várias bandas (por exemplo, X e Q) usa um só conjunto de parâmetros de spin (g, A, D, E), com larguras e amplitudes próprias por banda; o efeito de g escala com a frequência e o de A não, então duas bandas separam os dois (hipótese física, a medir no F5-6). A frequência de cada espectro vem do arquivo. Em três casos do F5-6, os resultados são comparados com o EasySpin, nos laboratórios que tiverem MATLAB.

### Ponte com o Magnetismo

O lib.spin, as constantes e as convenções (H = −J S1·S2 nos pares e a definição de D e E) ficam num só lugar, usado pelos dois módulos. A ligação funciona em três níveis:

- **g do EPR no ajuste de χT e M(H).** O g medido entra no Magnetismo como informação a priori com a incerteza que o EPR deu, não como valor fixo; o ajuste pode confirmar ou contradizer. Usar o g fixo esconderia a incerteza.
- **DI × T e χT.** A série de DI × T vira uma Medição “EPR (Curie)” da Amostra, em escala arbitrária; só ganha unidades absolutas com uma referência (contagem relativa). O usuário pode normalizar um ponto, e o app rotula a escala como arbitrária.
- **Ajuste simultâneo.** É a meta funcional do Magnetismo DC (seção 3): uma função de custo que soma os resíduos de χT(T), de M(H) e dos espectros de EPR, cada conjunto ponderado por 1/σ² com o ruído medido, sem normalizar pelo número de pontos (que daria mais peso ao conjunto com mais pontos). Entra no marco 5.4, depois do F5-7, e é o que a seção 13 declara depender da Fase 5; o termo de EPR usa a simulação de pó do marco 5.3.

### Interface do módulo

O módulo usa a casca comum da seção 10 sem exceções.

| Região (seção 10) | No EPR |
| --- | --- |
| Explorador | Amostra, com as Medições de EPR (espectro CW, e séries de potência, temperatura, ângulo e tempo como matrizes) e os resultados (g, integrais, contagem, saturação, tensor g, simulações e ajustes) sob cada uma; ícone de banda (L, S, X, Q, W) |
| Trilha da técnica | Leitura, Eixo e marcador (campo, frequência, g), Normalização (fatores, desligados), Base, Integração (simples e dupla, com fechamento), Linhas (ΔBpp, g, área), Contagem, Saturação, Série, Simulação, Ajuste e Figura; cada passo é registrado na receita e pode ser pulado |
| Área de trabalho | Abas Gráfico (derivada e, com um clique, a absorção integrada num painel abaixo, com o mesmo eixo), Tabela, Análise (contagem, saturação, séries, tensor g), Simulação (parâmetros e espectro simulado sobre o medido) e Relatório (Métodos) |
| Inspetor | Contextual: parâmetros do passo, valores ao vivo (g, ΔBpp, S/N, fechamento, Bm/ΔBpp, P/P½) e o campo de incerteza de calibração do eixo |
| Painel inferior | Passos (a receita), Resultados (g, ΔBpp, DI e N com incerteza; parâmetros do ajuste com incerteza e correlação), Resíduos e Registro (leitura do arquivo, avisos, versões das constantes) |
| Barra de estado | Motor (TypeScript, WebAssembly ou nativo), banda e frequência, campo central e varredura, Bm, P, T e tarefas |

**Ferramentas do gráfico.** Zoom, Mão, Cursor de g (mostra B, g e ν), Marcador de g (clicar na linha do padrão e digitar o g de referência), Régua de ΔBpp (clicar no máximo e no mínimo), Integral (marcar as regiões de base e a janela) e Simulação (arrastar g ou A e ver o espectro simulado mudar; para S = 1/2 só com g é a fórmula fechada). Os apelidos de comando seguem a paleta de comandos da seção 10, e as ferramentas entram na barra de ferramentas do gráfico, como ferramentas do módulo (seção 26).

**Primeira abertura.** Arrastar os arquivos mostra a derivada com eixo em mT e em g, normalização desligada e sem correção de base; o g sai com o rótulo “sem calibração de campo”, e em pó a marca “g aparente”. A faixa de ações sugeridas oferece Marcar g, Corrigir base, Integrar e Montar figura. Nada vale sem o usuário ter visto o antes e o depois.

**Metas de desempenho** (hipóteses a medir nos F5-3 e F5-6, na máquina de referência da seção 19):

| Operação | Meta inicial |
| --- | --- |
| Abrir um `.DTA` de 4.096 pontos até o gráfico | Menos de 200 ms |
| Ajuste de linha única (1.024 pontos) | Menos de 100 ms |
| Simulação de S = 1/2 só com g, pó 80 × 80, ao arrastar um parâmetro | Menos de 33 ms (30 quadros por segundo) |
| S = 1/2 com um núcleo de I = 3/2, pó 80 × 80, motor nativo | Menos de 2 s |
| Ajuste de pó com quatro parâmetros não lineares e 20 partidas, motor nativo | Menos de 5 min, com progresso e cancelamento |
| Série de 64 espectros reduzida à dupla integral | Menos de 1 s |

**Acessibilidade.** O eixo duplo (mT e g) tem rótulos nos dois; a paleta é a Okabe–Ito; o espectro simulado usa traço diferente do medido, não só outra cor, e as faixas de aviso da modulação e da saturação (amarelo e vermelho) trazem texto e ícone.

### Testes e critérios de aceite

Os testes do módulo seguem a pirâmide da seção 19 e a regra de oráculo do plano: cada número de teste vem de uma conta independente (fórmula fechada, NumPy ou SciPy) ou de um arquivo real com resultado conhecido, e nenhum limiar é afrouxado para um teste passar sem registro de decisão (ADR, seção 20). Nada abaixo declara o módulo validado: a coluna de critério diz o que será medido e a meta inicial, que o spike correspondente calibra. Para incertezas o critério é de cobertura: em 1.000 repetições sintéticas com ruído, o valor verdadeiro cai dentro de 3σ declarado em pelo menos 98% dos casos (hipótese, a calibrar).

| Família | O que testa | Oráculo | Critério (meta inicial) |
| --- | --- | --- | --- |
| Leitura | `.DSC` e `.DTA`, ESP e WinEPR, texto | Pares reais (F5-1), pares sintéticos escritos pelo próprio teste e um segundo leitor (epyr; eprload nos laboratórios com MATLAB) | Pontos, eixo e parâmetros idênticos aos do segundo leitor; arquivo truncado, `.DTA` de tamanho errado ou chave ausente dá erro legível, sem travar (fuzzing, seção 19) |
| g e ΔBpp | Ajuste de linha única, marcador, g aparente de pó | Derivadas sintéticas (lorentziana, gaussiana e Voigt) com g, ΔBpp e ruído conhecidos; Monte Carlo | Razão covariância ÷ Monte Carlo entre 0,9 e 1,1 com 300 repetições (medido: 1,00 a 1,04); cobertura de 3σ; g aparente de pó da tabela reproduzido a 10⁻⁴; marcador com aritmética exata (10⁻¹²) |
| Modulação | Primeiro harmônico e avisos | Integral exata de S1 e dupla integral dividida por Bm | Tabela reproduzida a 10⁻³; DI/Bm igual a 1 a 10⁻⁶; aviso amarelo acima de 0,1 e vermelho acima de 0,33 |
| Integração | Base, janela, fechamento e as duas áreas | Lorentziana e gaussiana de área 1 e ΔBpp = 1, em grade de 400.001 pontos | Tabelas de deslocamento, de inclinação e de perda de cauda reproduzidas até a casa impressa; gaussiana sem defeito a 10⁻⁶; aviso de janela menor que 20 ΔBpp nos casos de teste |
| Contagem de spins | Contabilidade dos fatores, bloqueio e orçamento | Ida e volta com sintéticos e, para a física, amostras pesadas (F5-4) | Ida e volta a 10⁻¹²; fator desconhecido sempre bloqueia; razão de duas amostras reais dentro da incerteza declarada em pelo menos duas de três duplas (hipótese) |
| Saturação | Ajuste de K, P½ e b; limites de linearidade | Curvas sintéticas e fórmulas fechadas | Pmáx = P½/(b − 1) a 10⁻⁴; limiares de 1% e de 5% da tabela a 10⁻⁴; cobertura de 3σ para P½ e b com oito potências em três décadas |
| lib.spin | B(n), W(n), hiperfina, S > 1/2, pó e radicais | Matriz de spin, fórmulas fechadas e as tabelas desta seção | W fechada contra a matriz a 10⁻¹²; S = 1 em 232,010 e 445,957 mT a 10⁻⁶ mT; S = 5/2 com o g efetivo da tabela (incluindo 30/7) a 10⁻³; 2ª ordem a 0,005 mT do exato (a = 300 MHz); pó com Nt = 80 com erro RMS de até 5×10⁻⁴ e máximo de até 2×10⁻³ da amplitude pico a pico (medido: 2,9×10⁻⁴ e 1,1×10⁻³); linhas e razões binomiais e 1:1:1 exatas |
| Séries | DI × T, Curie–Weiss, tensor g² e cinética | Sintéticos com C, θ, g² e constantes de tempo conhecidos | Cobertura de 3σ; desvios da rotação entre 0,9 e 1,1 vez os da tabela de Monte Carlo |
| Propriedades | Invariantes com entradas aleatórias | Troca de unidade (G e mT), escala e deslocamento do espectro | 1.000 casos por propriedade: g não muda com a unidade; multiplicar a derivada por k multiplica DI por k e não muda g nem ΔBpp; deslocar o eixo por δ desloca B0 por δ |
| Reprodutibilidade | Receita → valores e espectro | Hash do vetor de saída | Idêntico na mesma plataforma; 10⁻¹² relativo entre plataformas nos passos de processamento e 10⁻⁹ no espectro simulado (a medir no F5-3) |
| Visual | Figuras de referência | SVG de referência | Método e tolerância definidos na seção 19 |
| Desempenho | Metas da seção Interface do módulo | Benchmark na máquina de referência | Tabela de metas (F5-3 e F5-6) |

**Figuras de referência.** A seção 19 testa as quatro predefinições de figura da seção 8; o EPR acrescenta três figuras de referência, todas sintéticas e geradas pelo próprio teste (nenhum dado de terceiros no repositório):

1. Derivada de um nitróxido em banda X (9,5 GHz, três linhas 1:1:1 separadas por 1,5 mT), com eixo duplo (mT e g), marcador de g com valor e incerteza e, no painel abaixo, a absorção integrada com o mesmo eixo (predefinição “EPR em banda X com eixo duplo”).
2. Espectro de pó de S = 1/2 axial (g∥ = 2,250 e g⊥ = 2,050, com A∥ = 500 MHz e A⊥ = 50 MHz de um núcleo de I = 3/2, valores de teste), com ruído (S/N = 100), a simulação sobreposta em traço diferente e o resíduo no painel abaixo (predefinição “EPR de pó com simulação e resíduo”).
3. Curva de saturação por potência (b = 2, 12 potências em três décadas, com ruído), com o ajuste, P½ marcado e a faixa de desvio de 1% sombreada (predefinição “Saturação por potência com faixa linear”).

**Regra de redação.** O texto do app sobre a leitura de arquivos de fabricante, sobre a exatidão da contagem relativa de spins e sobre qualquer alegação de equivalência com o EasySpin no ajuste e na simulação fica preso aos relatórios dos spikes F5-1, F5-4, F5-6 e F5-7, como o texto do Magnetismo fica preso ao relatório do F3-7 e o do RMN aos relatórios dos F4-1, F4-3 e F4-7 (regra de redação da seção 19): sem relatório publicado, o app diz “não verificado”.

### Entrega por marcos

A Fase 5 entrega em quatro marcos; cada um fecha com os spikes que o alimentam (subseção seguinte) e vira uma versão do módulo `plotfast.epr` (versionamento por módulo, seção 20). Os marcos 5.1 a 5.3 formam o módulo usável. O 5.4 pode ser adiado sem bloquear a Fase 6 (decisão 6), com um efeito que a decisão registra: o ajuste simultâneo do Magnetismo acompanha o 5.4.

#### Marco 5.1 — O espectro até a figura

**Entra.**

- Leitores: Bruker BES3T (`.DSC` e `.DTA`, mais `.XGF`, `.YGF` e `.ZGF` quando o eixo não é linear) e texto de duas colunas; ESP e WinEPR se houver amostra. Relatório de leitura (chaves lidas, ignoradas e ausentes, avisos) e fuzzing.
- Etapas Leitura, Eixo e marcador (mT, G e g, eixo duplo, incerteza de calibração), Normalização (fatores, desligados por padrão), Base e Linhas (ΔBpp, g e S/N, com a incerteza do ajuste), com Cursor de g, Marcador de g (um e dois padrões) e Régua de ΔBpp.
- Avisos de Bm/ΔBpp e os rótulos “sem calibração de campo” e “g aparente” (pó).
- Constantes versionadas (CODATA 2018 e 2022, apêndice F) e tabela de padrões de g conferida (F5-2).
- Figura com a predefinição “EPR em banda X com eixo duplo”, passos e receitas e parágrafo de Métodos.

**Pronto quando.**

- Um par `.DSC` e `.DTA` vira figura de artigo em SVG e PDF, com g e as duas incertezas (estatística e de calibração) mostradas separadas, sem passar por outro programa, e um usuário que nunca viu o módulo faz isso em até 10 minutos, observado em três pessoas (hipótese).
- A leitura fica idêntica à de um segundo leitor em pelo menos cinco pares reais, ou a diferença é explicada e registrada (F5-1).
- As tabelas de g, de precisão do ajuste e de g aparente de pó passam nos testes, e o marcador devolve o g de referência.
- O parágrafo de Métodos cita frequência, constantes (versão), correções aplicadas e a versão do app.
- As metas de abertura (200 ms) e de ajuste de linha única (100 ms) são atendidas, e a figura de referência 1 passa na regressão visual.

#### Marco 5.2 — Quantificação e séries

**Entra.**

- Base de grau 0 a 2, integração simples e dupla com fechamento, as duas áreas lado a lado (numérica e do modelo ajustado), incerteza de base pelas seis combinações e aviso de janela menor que 20 ΔBpp.
- Contagem relativa de spins: comparação dos metadados, bloqueio por fator desconhecido, limite de linearidade e orçamento de incerteza, com a referência como Amostra do projeto (massa e massa molar digitadas pelo usuário).
- Saturação por potência (K, P½ e b, com covariância) e o gráfico ΔBpp contra √P, com os avisos de P/P½.
- Séries de temperatura (DI × T e Curie–Weiss), de ângulo (tensor g² dos três planos) e de tempo (cinética).
- A ponte com o Magnetismo: g como informação a priori e DI × T como Medição “EPR (Curie)”.

**Pronto quando.**

- As tabelas de deslocamento, de inclinação e de perda de cauda lorentziana são reproduzidas, e o aviso de janela aparece nos casos de teste.
- A razão de duas amostras pesadas pelo usuário, medidas no mesmo tubo e na mesma posição, fica dentro da incerteza declarada em pelo menos duas de três duplas (hipótese, F5-4); sem esse resultado, o texto do app diz “não verificado”.
- O ajuste de saturação recupera P½ e b dos sintéticos e, com a série real de potência, dá P½ com incerteza e o limite de linearidade (F5-5).
- A série de rotação reproduz a tabela de Monte Carlo (entre 0,9 e 1,1 vez), e o DI × T de um padrão de Curie fica constante dentro da incerteza (F5-5).
- A série de 64 espectros reduz-se à dupla integral em menos de 1 s, e a figura de referência 3 passa na regressão visual.

#### Marco 5.3 — Simulação e ajuste de S = 1/2

**Entra.**

- lib.spin com o caminho de matriz cheia, as fórmulas fechadas de S = 1/2 (B(n) e W(n)), a perturbação de 1ª e de 2ª ordem (chute inicial e teste), pó e monocristal, formas de linha (Lorentz, Gauss e Voigt), modulação pela integral exata e os padrões de radicais em solução.
- Aba Simulação (arrastar g ou A) e simulação nativa, com progresso e cancelamento, para os casos pesados; regra de Nt e interpolação em triângulos conforme o F5-3.
- Ajuste com variável projetada, Levenberg–Marquardt com várias partidas, mapa de mínimos locais, incerteza com matriz de correlação e aviso de “resíduo estruturado”.
- Figura com a predefinição “EPR de pó com simulação e resíduo”.

**Pronto quando.**

- W fechada passa contra a matriz, a hiperfina de 2ª ordem fica a 0,005 mT do exato (a = 300 MHz), a tabela de Nt é reproduzida, e a regra de Nt é confirmada ou trocada por outra de erro medido (F5-3).
- O ajuste recupera os parâmetros de espectros sintéticos dentro de 3σ e, com um espectro real de Cu(II) ou de radical, chega ao mesmo mínimo a partir de chutes diferentes (F5-6).
- Em pelo menos dois dos três casos do F5-6, o ajuste e o EasySpin concordam em g e A dentro das incertezas; sem MATLAB, o app marca “não verificado” e o critério fica em aberto.
- As metas de simulação (33 ms só com g; 2 s com um núcleo no motor nativo) e de ajuste de pó (5 min) são atendidas, e a figura de referência 2 passa na regressão visual.

#### Marco 5.4 — S > 1/2, pares e várias bandas

**Entra.**

- D e E para S = 1, 3/2 e 5/2, transições “proibidas” com o limiar de intensidade mostrado, aviso de spin inteiro sem sinal na banda e g efetivo dos dubletos de Kramers.
- Pares acoplados por J (convenção H = −J S1·S2 do Magnetismo) e, se o F5-7 mostrar custo aceitável, trímeros.
- Ajuste global em várias bandas (por exemplo, X e Q) com um só conjunto de g, A, D e E.
- Ajuste simultâneo de χT(T), M(H) e espectros de EPR, que a seção 13 declara depender da Fase 5.
- Conforme o F5-6 e o F5-3: termo quadrupolar nuclear e caminho híbrido para d > 16. Leitores de outros fabricantes, com amostra (F5-8).

**Pronto quando.**

- S = 1 (232,010 e 445,957 mT) e S = 5/2 (g efetivo da tabela, com 30/7) passam, e a tabela é conferida contra a literatura (F5-7).
- Compostos de teste de Mn(II), Fe(III) ou tripleto são ajustados, com D e E dentro da faixa da fonte citada (F5-7).
- O ajuste de duas bandas separa g e A com incerteza menor que a de cada banda sozinha, ou o app diz que não houve ganho (F5-6).
- O ajuste simultâneo recupera, dentro de 3σ, os parâmetros de um conjunto sintético de χT, M(H) e espectro gerado com os mesmos J, g e D (F5-7).

### Spikes da Fase 5

| Spike | Pergunta e método | Pronto quando |
| --- | --- | --- |
| F5-1 | O leitor lê o que o Xepr grava? Ler pares `.DSC` e `.DTA` reais de pelo menos duas versões do Xepr, conferir cada chave contra a documentação da Bruker, comparar com o epyr (e com o eprload, onde houver MATLAB) e decidir o tratamento de ASCII, de vários canais, de eixo não linear, da unidade do eixo e do `SctNorm` | Leitura idêntica à de um segundo leitor em pelo menos cinco pares; tabela de chaves (nome, tipo, unidade, fonte) sem “a conferir”; comportamento definido e testado para ASCII, multicanal, `NTUP` e tamanho errado; licença de cada leitor de teste anotada |
| F5-2 | As constantes, os padrões e a convenção de modulação estão certos? Conferir as constantes (CODATA 2018 e 2022) contra as páginas do NIST (apêndice F.2) e o g e a incerteza de DPPH, Mn²⁺ em MgO e pitch na fonte primária; medir um mesmo espectro em duas amplitudes de modulação para fixar se o arquivo traz a amplitude de pico ou a pico a pico; refazer as tabelas de g, de incerteza e de modulação com um segundo cálculo | Tabela de padrões com valor, incerteza, fonte e versão; convenção de modulação confirmada por medida; diferença entre as duas CODATA registrada no apêndice F.4 (2,7×10⁻⁹ em g) e abaixo da incerteza de g; tabelas da seção reproduzidas pelo segundo cálculo |
| F5-3 | O motor de S = 1/2 é exato e rápido o bastante? Implementar B(n), W(n) e o caminho de matriz cheia; reproduzir as tabelas de hiperfina, de pó e de custo; testar a regra de Nt e a interpolação em triângulos; medir Worker e nativo; conferir a contagem de linhas e as razões dos radicais; comparar com o EasySpin onde houver MATLAB | W fechada contra a matriz a 10⁻¹²; regra de Nt confirmada ou trocada, com erro medido; limite de d no Worker e no nativo; decisão sobre a interpolação; linhas e razões dos radicais corretas |
| F5-4 | Dá para confiar na integral e na contagem? Reproduzir as tabelas de integração; medir a perda de cauda em Voigt (fração lorentziana de 0 a 1); calibrar a incerteza de base (as seis combinações) com espectros de área conhecida; conferir a fórmula de contagem e seus expoentes em Weil e Bolton e em Eaton e Eaton; medir três duplas de amostras pesadas, na mesma posição e em regime linear | Perda de cauda em Voigt tabelada contra a fração lorentziana; incerteza de base calibrada; fórmula conferida ou retirada; razão medida dentro da incerteza declarada em pelo menos duas de três duplas (hipótese); texto do app preso ao relatório |
| F5-5 | A saturação e as séries funcionam em dados reais? Curvas de saturação de pelo menos dois sistemas (um radical estável e um íon de metal de transição) com oito potências ou mais em três décadas; ajuste de K, P½ e b; P½ em duas ou mais temperaturas; série de temperatura de um padrão de Curie; rotação de um monocristal; unidade e conversão de `MWPW` | Incerteza de P½ e de b comparada com repetições; dependência de P½ com T registrada (hipótese confirmada ou descartada); DI × T constante dentro da incerteza no padrão; rotação entre 0,9 e 1,1 vez a tabela; unidade de potência confirmada |
| F5-6 | O ajuste é robusto e honesto? Ajustar sintéticos (parâmetros conhecidos, ruído) e espectros reais de Cu(II) e de radical, em banda X e, se houver, em Q; variável projetada contra ajuste completo; número de partidas; correlação entre g e A; ajuste global em duas bandas; modelo de strain; caminho híbrido para d > 16; termo quadrupolar; comparação com o EasySpin em três casos | Parâmetros sintéticos dentro de 3σ; partidas necessárias por caso; correlação mostrada; concordância com o EasySpin em pelo menos dois de três casos (ou “não verificado” sem MATLAB); decisões sobre strain, híbrido e quadrupolar; ganho do ajuste em duas bandas medido |
| F5-7 | S > 1/2 sai certo? Reproduzir S = 1 e S = 5/2; conferir o g efetivo na literatura; testar S = 3/2; transições “proibidas” e o limiar de intensidade; spin inteiro com D muito maior que hν; ajustar compostos de teste de Mn(II), Fe(III) ou tripleto; simular em duas bandas; ajuste simultâneo com um conjunto sintético | Tabela de g efetivo conferida; S = 1, 3/2 e 5/2 reproduzidos; silêncio de spin inteiro confirmado ou corrigido; D e E de composto de teste dentro da faixa da literatura; ajuste simultâneo recupera o conjunto sintético |
| F5-8 | Outros fabricantes valem o esforço? Para cada fabricante que o laboratório ou os colaboradores usem (Magnettech, JEOL, Adani, Active Spectrum, SpecMan), obter um arquivo, conferir o formato e a licença da documentação, escrever o leitor guiado por parâmetros e comparar com um segundo leitor | Leitor com testes e relatório por formato com amostra; formatos sem amostra seguem na lista, com a razão; texto ou CSV como caminho aberto |

Cada spike termina com um relatório curto (pergunta, método, dados, resultado, decisão) em `docs/spikes/F5-x.md` e, quando muda o plano, com um ADR (seção 20). A ordem: o F5-1 e o F5-2 antes do marco 5.1; o F5-4 e o F5-5 antes do 5.2; o F5-3 antes do 5.3, com o F5-6 fechando os casos de S = 1/2 até o fim do 5.3; o F5-7 e o restante do F5-6 (duas bandas, híbrido e quadrupolar) antes do 5.4; o F5-8 a pedido do usuário, depois do F5-1.

### Amostras a pedir

As amostras alimentam do F5-1 ao F5-8. Quem contacta fabricantes e colegas é o usuário; o plano só prepara os pedidos (modelo de e-mail no apêndice, seção 25) e não contacta ninguém sem instrução. Dados não publicados ficam no repositório privado de dados (seção 19), e só dados com licença ou autorização escrita entram no repositório aberto. Massa e massa molar das amostras de referência são digitadas pelo usuário, nunca lidas do nome do arquivo nem do cabeçalho. Arquivos de exemplo distribuídos com programas de terceiros, se houver, só entram nos testes locais, com a licença conferida no F5-1.

| Amostra | Para quê | Spike | Quem fornece |
| --- | --- | --- | --- |
| Pares `.DSC` e `.DTA` de um radical estável (DPPH ou um nitróxido) em banda X, de pelo menos duas versões do Xepr, com o `.DSC` completo | Chaves, unidades, escala, `SctNorm` e comparação com um segundo leitor | F5-1 | O usuário e colegas |
| Um espectro em `.par` e `.spc` (ESP ou WinEPR) e um `.DTA` em ASCII, se existirem | Leitores opcionais e o caso de dados em texto | F5-1 | Colegas |
| Um espectro de DPPH (ou de Mn²⁺ em MgO) e o mesmo padrão com a amostra no tubo, ou medido em seguida | Marcador de g e calibração do campo | F5-2 | O usuário |
| Um mesmo radical medido em duas ou três amplitudes de modulação | Convenção de modulação (pico ou pico a pico) | F5-2 | O usuário |
| Pó de Cu(II) em banda X e, se possível, em Q (mesmo composto) | Simulação, ajuste e duas bandas | F5-3, F5-6 | O usuário |
| Três duplas de amostras de número de spins conhecido (pesadas), no mesmo tubo e na mesma posição, com o padrão de contagem que o laboratório já usa | Contagem relativa e orçamento de incerteza | F5-4 | O usuário |
| Espectros de uma solução de concentração conhecida, com janelas de varredura de 10 a 100 ΔBpp | Perda de cauda e incerteza de base | F5-4 | O usuário |
| Curva de saturação (oito potências ou mais, em três décadas) de um radical e de um complexo de metal de transição, e a do complexo na menor temperatura | P½, b e dependência com a temperatura | F5-5 | O usuário |
| Série de temperatura (oito temperaturas ou mais) de um padrão de Curie | DI × T e Curie–Weiss | F5-5 | O usuário |
| Rotação de um monocristal em três planos (19 ângulos por plano, de 10° em 10°) | Tensor g² | F5-5 | O usuário e colaboradores |
| Compostos conhecidos de Mn(II), de Fe(III) de alto spin e de um tripleto, em X e, se possível, em Q | S > 1/2, D e E | F5-7 | O usuário e colegas |
| Um arquivo de cada outro fabricante usado por colaboradores | Leitores opcionais | F5-8 | Colegas ou fabricantes |

### Riscos e pendências de conferência

| Risco | Efeito | Mitigação |
| --- | --- | --- |
| Chaves ou variantes do `.DSC` (versões do Xepr, vários canais, ASCII, unidade do eixo) diferentes do esperado | Falha de leitura ou escala errada | Leitor guiado por parâmetros, que para na chave que falta; relatório de leitura; fuzzing; pares de várias versões (F5-1) |
| g com incerteza subestimada (calibração do campo ignorada, cruzamento por zero em pó) | g publicado errado | Incertezas de calibração e estatística separadas; marcador de g; rótulos “sem calibração de campo” e “g aparente” |
| Dupla integral com erro silencioso (janela curta, base torta, cauda lorentziana) | Contagem de spins errada em dezenas de por cento | Duas áreas lado a lado; incerteza de base; aviso para janela menor que 20 ΔBpp; as tabelas da seção viram testes |
| Contagem relativa fora do regime linear ou com ressonador e posição diferentes | Razão sem sentido | Bloqueio por fator desconhecido e por P acima do limite; mesmas condições exigidas; contagem absoluta fora do plano; texto preso ao F5-4 |
| Fórmula de contagem com expoente ou fator errado (dedução minha) | Número errado | Marca “a conferir” até o F5-4; ida e volta; padrão pesado |
| Convenção trocada (modulação, D e E, J) | Valores errados por um fator | Convenção única do lib.spin, documentada; testes de S = 1 e de S = 5/2; o F5-2 mede a modulação |
| Simulação de d grande lenta demais | Espera longa ou travamento | Motor nativo com progresso e cancelamento; caminho híbrido; limite de d declarado (F5-3) |
| Ajuste em mínimo local ou com g e A correlacionados | Parâmetros errados com ar de confiáveis | Várias partidas e mapa de mínimos; matriz de correlação; aviso de “resíduo estruturado”; comparação com o EasySpin (F5-6) |
| Spin inteiro sem sinal ou transições “proibidas” mal interpretadas | O app mostra “sem sinal” onde há, ou o contrário | Limiar de intensidade mostrado; F5-7 |
| Licença do EasySpin, do epyr e do pyepri | Impedir o reaproveitamento | Nada copiado; EasySpin só como régua; ler o `LICENSE.md` antes de qualquer reaproveitamento; licença de cada leitor de teste anotada no F5-1 |
| Formatos de outros fabricantes sem amostra | Leitor errado | Só entram com amostra; texto como caminho aberto (F5-8) |
| Escopo: o EPR completo é enorme (pulsado, ENDOR, movimento lento) | Atraso | Quatro marcos usáveis; extras no backlog da seção 22; o 5.4 pode ser adiado |
| Constantes e tabelas de padrões desatualizadas ou digitadas errado | g deslocado | Versão e fonte em cada tabela; duas conferências; F5-2 |

**Pendências de conferência** (tudo o que a seção marcou “a conferir”, com o lugar onde se resolve):

- No F5-1: a documentação da Bruker para as chaves do `.DSC`; o tratamento de `IRFMT` em ASCII; `IKKF` com vários canais; as chaves `XUNI` e `MWFQ`; `ModAmp`, `ModFreq` e `PowerAtten`; o fator 10^(`RCAG`/20); o indicador `SctNorm`; a resolução em kHz da frequência; o suporte a ESP e WinEPR; e a licença de cada leitor de teste.
- No F5-2: o valor e a incerteza de g de DPPH, de Mn²⁺ em MgO e do pitch; a convenção de pico ou pico a pico da modulação; os valores das constantes de 2018 e de 2022 nas páginas do NIST (apêndice F.2).
- No F5-3: a regra Nt ≥ 2 × faixa/ΔBpp; a interpolação de Alderman e colaboradores (1986); as 10 diagonalizações por linha e orientação.
- No F5-4: os expoentes e fatores da contagem (Weil e Bolton; Eaton e Eaton); a perda de cauda em Voigt; a calibração da incerteza de base pelas seis combinações; os padrões de contagem que a literatura recomenda.
- No F5-5: o modelo de saturação e o intervalo de b (Eaton e Eaton); a unidade de `MWPW`; a queda de P½ com a temperatura; as oito potências em três décadas.
- No F5-6: a variável projetada (Golub e Pereyra) no serviço da seção 9; o strain; o caminho híbrido para d > 16; o termo quadrupolar; a física do ajuste em duas bandas.
- No F5-7: o g efetivo de S = 5/2 contra a literatura; o silêncio de spin inteiro com D muito maior que hν; os valores de D e E dos compostos de teste.
- Nos F5-3 e F5-6: as metas de desempenho da seção Interface do módulo. Em todos os marcos: as hipóteses de aceite (10 minutos, duas de três duplas, cobertura de 98%).
- Deduções minhas, sem fonte externa e com teste numérico: a lei de perda de −1,10/n da lorentziana; a fórmula de contagem; a forma fechada de W(n) (a forma de Aasa e Vänngård, 1975, fica a conferir); o sinal do viés de g em pó quando g⊥ é maior que g∥.
- Citações a verificar antes de qualquer publicação: Aasa e Vänngård (1975), Alderman e colaboradores (1986), Golub e Pereyra, Weil e Bolton e Eaton e Eaton.

### Decisões do usuário

| Nº | Decisão | Minha recomendação | Quando |
| --- | --- | --- | --- |
| 1 | Espectrômetros e bandas do laboratório e dos colaboradores, e quem fornece os pares `.DSC` e `.DTA` e as amostras | Começar pela Bruker (BES3T) em banda X e pelo texto de duas colunas; outras bandas entram com amostra | Antes do F5-1 |
| 2 | Formatos de outros fabricantes (Magnettech, JEOL, Adani, Active Spectrum, SpecMan): quais valem o esforço | Só com amostra e a pedido do usuário; o texto de duas colunas é o caminho aberto | Antes do marco 5.2 |
| 3 | Contagem de spins: só relativa ou também absoluta | Só relativa, com uma referência pesada; a absoluta depende de calibrar o ressonador e fica fora do plano | Antes do marco 5.2 |
| 4 | Padrão de referência da contagem | O que o laboratório já usa, preparado por pesagem pelo usuário, com pureza ou certificado anotados; o app não traz valores de fábrica (quais padrões a literatura recomenda fica a conferir no F5-4) | Antes do F5-4 |
| 5 | Sistemas-alvo da simulação | Cu(II) e radicais primeiro (marco 5.3); Mn(II), Fe(III) e tripletos no 5.4, na ordem de uso do laboratório | Antes do marco 5.3 |
| 6 | Prioridade do 5.4 diante da Luminescência (Fase 6) | Fazer o 5.1, o 5.2 e o 5.3 antes da Luminescência; o 5.4 fica por último na Fase 5 e pode ser adiado sem bloquear a Fase 6, e o ajuste simultâneo do Magnetismo (seção 13) é adiado junto | No fim do 5.3 |
| 7 | Dados de teste: privados ou públicos, e quem fornece os pares | Privados por padrão; públicos só com autorização escrita; o repositório aberto só com dados sintéticos | Antes do F5-1 |
| 8 | EPR pulsado, ENDOR, imagem, movimento lento, dosimetria e mais de três spins eletrônicos fora do plano | Confirmar a exclusão; vão para o backlog da seção 22, com a razão, e voltam a ser avaliados depois da Fase 6, conforme o uso no laboratório | Na aprovação do plano |

As decisões 1 a 8 entram na seção 24, com as dos outros módulos. A seção 15 termina aqui.

## 16. Módulo Luminescência

**Recomendo construir a Luminescência em três marcos, nesta ordem: espectros de emissão e de excitação com correções explícitas e cor CIE 1931 até a figura final (6.1); decaimentos e rendimento quântico (6.2); emissão por temperatura, termometria e níveis de Stark, com ponte para o Magnetismo (6.3).** O módulo `plotfast.lum` reaproveita a leitura, a linha de base e a busca de picos da lib.curves, o ajuste da lib.fit e as séries do Plot genérico. O que ele traz de próprio é o cuidado com o eixo e com a unidade (nm, cm⁻¹, eV), as correções instrumentais, a cor e os modelos de decaimento.

Os números desta seção vêm de simulações que rodei antes de escrever, com ruído de Poisson ou gaussiano, de 60 a 600 repetições por caso e sementes fixas. Eles descrevem o melhor caso (modelo exato, sem lâmpada instável nem erro sistemático) e por isso servem de piso, não de promessa: os critérios de aceite do fim da seção partem deles. Onde um valor depende de norma ou de artigo que não abri, escrevi “a conferir”; as deduções que são minhas, sem fonte publicada, levam o rótulo “dedução minha”. A ordem da seção segue os marcos: escopo, formatos, eixos e correções (esta parte), bandas e cor (6.1), decaimentos e rendimento (6.2), temperatura e níveis (6.3) e, por fim, interface, testes, entrega e decisões.

### Escopo e referências

O módulo cobre seis frentes. A tabela diz o que o PlotFast faz em cada uma e com o que comparar o resultado. A coluna de comparação descreve o que li nas páginas dos fabricantes e das bibliotecas; não testei esses programas.

| Frente | O que o PlotFast faz | Referência ou ligação |
| --- | --- | --- |
| Emissão e excitação | Leitura, correções opcionais, normalização, razões entre janelas, picos e bandas, séries por temperatura ou concentração | FluorEssence (Horiba), que combina a aquisição com as ferramentas do Origin e lista correção de emissão e de excitação, subtração de branco, normalização e ajuste a gaussianas e lorentzianas; Fluoracle (Edinburgh), a conferir |
| Cor | Coordenadas x, y e u′, v′ (CIE 1931 de 2°), CCT, Duv, comprimento de onda dominante, diagrama de cromaticidade para a figura | colour-science (código aberto; licença BSD de 3 cláusulas, lida em 29/11/2026: apêndice H.5) como verificação independente nos testes, mais as cromaticidades do corpo negro publicadas na literatura |
| Decaimentos | Mono, bi e triexponencial, exponencial estirada, subida e decaimento, reconvolução com a IRF, estimador de Poisson | EasyTau e SymPhoTime 64 (PicoQuant); DAS6, EasyLife e DecayFit, a conferir. O manual do FluoFit está na pasta de descontinuados do site da PicoQuant |
| Rendimento quântico | Absoluto com esfera integradora (três medidas) e orçamento de incerteza; relativo a um padrão; eficiências próprias dos lantanídeos | Assistente de PLQY do FluorEssence (usado com o acessório Quanta-Phi, segundo a página do fabricante); de Mello, Wittmann e Friend (1997), a conferir |
| Temperatura | I(T), τ(T), energia de ativação, T50, termometria por razão de intensidades (FIR) com sensibilidade e incerteza | Revisões de termometria luminescente, a conferir (autores e anos entram na lista de fontes) |
| Níveis de Stark e Magnetismo | Régua de transições, energias dos níveis a partir do espectro, sobreposição à escada de Orbach do módulo Magnetismo | Seção 13 do plano (Ueff e Orbach) |

### Formatos de arquivo e leitura

A tabela da seção 7 já lista os espectrofluorímetros de estado estacionário (Horiba, Edinburgh, PerkinElmer, JASCO e CCD), todos “Sem amostra”. A regra da seção 7 vale aqui: nenhum leitor binário é escrito sem arquivo real, e o texto exportado pelo próprio programa do equipamento é o primeiro caminho. A seção 7 ainda não traz os formatos de decaimento; proponho acrescentar as linhas abaixo.

| Fabricante e linha | Formatos | Situação |
| --- | --- | --- |
| PicoQuant (PicoHarp, HydraHarp, MultiHarp e TimeHarp) | `.ptu` (marcas de tempo, TTTR) e `.phu` (histograma), com especificação e programas de demonstração no GitHub da PicoQuant; a licença desse repositório não aparece na página, a conferir; a PicoQuant avisa que equipamentos diferentes gravam formatos internos diferentes | Sem amostra |
| PicoQuant (EasyTau e SymPhoTime 64) | Dados exportados para formatos padrão, segundo a PicoQuant | Sem amostra |
| Becker e Hickl (cartões SPC) | `.sdt` e texto exportado; a confirmar com amostra | Sem amostra |
| Edinburgh Instruments (TCSPC e MCS) | `.fs` e texto exportado; a confirmar se o `.fs` guarda decaimentos | Sem amostra |
| Horiba (DataStation e DAS6) | Texto exportado; a confirmar | Sem amostra |
| Qualquer equipamento | Texto de duas colunas (tempo e contagens) ou de três (com incerteza), com a IRF em arquivo separado | Leitor genérico, sem amostra necessária |

O leitor da Luminescência registra os campos abaixo para cada espectro ou decaimento e nunca os infere em silêncio. O que faltar fica como “desconhecido” e aparece assim na ficha da medição.

- **Tipo de medida.** Emissão (excitação fixa), excitação (emissão fixa), matriz de emissão e excitação, decaimento (tempo ou canal) ou varredura de temperatura.
- **Excitação e varredura.** Comprimento de onda de excitação, faixa, passo e direção da varredura.
- **Fendas e integração.** Largura de banda de cada monocromador (nm), tempo de integração, número de acumulações e, em CCD, o tempo de exposição.
- **Detector e unidade.** Detector (fotomultiplicadora, CCD, InGaAs), unidade do sinal (contagens, contagens por segundo, fótons por segundo ou energia por segundo) e se o arquivo já traz correção espectral e de lâmpada (“corrigido” ou “bruto”).
- **Eixo.** Unidade (nm, cm⁻¹ ou eV) e, quando o arquivo disser, se o comprimento de onda é no ar ou no vácuo.
- **Decaimentos.** Largura do canal, número de canais, janela total, taxa de repetição do laser ou do flash, polaridade e a IRF associada, quando houver.

Na leitura, o PlotFast confere se o eixo é monótono (inverte e avisa se vier decrescente), se há canais repetidos e se a faixa bate com o cabeçalho. Avisa, sem corrigir nem filtrar, quando muitos canais repetem o valor máximo da escala, indício de saturação (o limite de cada detector fica a conferir). Séries de espectros (temperatura, concentração, atraso) entram no modelo de dados como matriz, com a variável da série numa coluna própria e nunca deduzida do nome do arquivo.

### Eixos, unidades e a conversão de nm para cm⁻¹

Um espectro é uma densidade: contagens por nanômetro não são contagens por cm⁻¹. Converter só o eixo, sem o Jacobiano, muda a área e desloca o máximo. É o erro mais comum em figuras de luminescência e custa pouco evitá-lo.

```text
ν̃ (cm⁻¹) = 10⁷ / λ (nm)
E (eV)    = 1239,84198 / λ (nm)
S(ν̃) = S(λ) · λ² / 10⁷           com λ em nm e ν̃ em cm⁻¹
S(E) = S(λ) · λ² / 1239,84198    com λ em nm e E em eV
1 eV = 8065,5439 cm⁻¹ = 11604,518 K     1 cm⁻¹ = 1,239842 × 10⁻⁴ eV = 1,438777 K
```

Nas contas desta seção que achei só entram constantes exatas do SI (h, c, e, kB e c₂), iguais na CODATA 2018 e na de 2022 (apêndice F.3 e F.4), e a edição fica registrada no projeto. Medi o efeito numa banda gaussiana em 500 nm com largura de 50 nm: a área vale 53,22 em nm e 53,22 em cm⁻¹ com o Jacobiano, e 2.140,6 sem ele, cerca de 40 vezes mais, que é o fator 10⁷/λ² = 40 cm⁻¹ por nm em 500 nm. O máximo, lido em cm⁻¹ depois do Jacobiano, não coincide com 10⁷/λ₀ do máximo em nm. A tabela mostra o deslocamento.

| Largura da banda (FWHM, nm) | Deslocamento do máximo em cm⁻¹ (λ₀ = 500 nm) | Deslocamento do máximo em cm⁻¹ (λ₀ = 615 nm) |
| --- | --- | --- |
| 5 | −0,7 cm⁻¹ (0,02 nm) | −0,4 cm⁻¹ (0,01 nm) |
| 20 | −11,5 cm⁻¹ (0,29 nm) | −6,2 cm⁻¹ (0,23 nm) |
| 50 | −71,6 cm⁻¹ (1,80 nm) | −38,6 cm⁻¹ (1,46 nm) |
| 100 | −280,5 cm⁻¹ (7,11 nm) | −152,2 cm⁻¹ (5,81 nm) |

Cada célula dá o deslocamento do máximo em relação a 10⁷/λ₀, com o mesmo valor em nm (para o vermelho) entre parênteses. Para as linhas finas dos lantanídeos (largura até 5 nm) o efeito é de até 0,7 cm⁻¹, bem abaixo do que uma fenda de 1 nm resolve (40 cm⁻¹ em 500 nm). Para bandas largas (50 a 100 nm, como Ce³⁺, Eu²⁺ e muitos corantes orgânicos), o máximo muda de 70 a 280 cm⁻¹ conforme o eixo em que é lido, e a figura deve dizer qual eixo foi usado.

O segundo cuidado é a grandeza. Um espectro corrigido pode estar em fótons ou em energia por intervalo. Passar de fótons para energia multiplica por 1/λ, e o contrário multiplica por λ, o que desloca o máximo. A tabela mostra o deslocamento, em nm, do máximo de uma banda gaussiana quando o espectro dado em fótons é lido como energia.

| Largura da banda (FWHM, nm) | Deslocamento do máximo (λ₀ = 500 nm) | Deslocamento do máximo (λ₀ = 615 nm) |
| --- | --- | --- |
| 5 | −0,009 nm | −0,007 nm |
| 20 | −0,144 nm | −0,117 nm |
| 50 | −0,903 nm | −0,734 nm |
| 100 | −3,634 nm | −2,946 nm |

O valor negativo significa deslocamento para o azul. O espectro guarda a grandeza no cabeçalho. Sem essa informação o campo fica “desconhecido”, e as ferramentas que dependem dele (cor, rendimento, razões entre bandas distantes) pedem a escolha do usuário em vez de supor.

A largura de fenda também muda de unidade com o comprimento de onda. A conversão é Δν̃ = Δλ · 10⁷ / λ², e os valores abaixo são os cm⁻¹ que correspondem a 1 nm.

```text
λ (nm)    400    450    493    550    615    700    800    980   1064   1530
cm⁻¹/nm   62,50  49,38  41,14  33,06  26,44  20,41  15,62  10,41  8,83   4,27
```

Uma fenda de 1 nm de largura de banda vale 26 cm⁻¹ em 615 nm e 4,3 cm⁻¹ em 1.530 nm. Por isso a largura de banda de cada monocromador é registrada em nm e mostrada também em cm⁻¹ ao lado das larguras de linha ajustadas (ver Níveis de Stark, mais adiante).

Há ainda a diferença entre ar e vácuo. A maioria dos espectrômetros informa o comprimento de onda no ar, e as energias dos níveis são números de onda no vácuo. Pela fórmula de Edlén de 1966 para o ar padrão (a conferir), 10⁷/λ no ar excede o número de onda no vácuo em 7,1 cm⁻¹ em 400 nm, 5,6 cm⁻¹ em 500 nm, 4,6 cm⁻¹ em 600 nm, 3,4 cm⁻¹ em 800 nm e 1,8 cm⁻¹ em 1.550 nm. Entre dois níveis separados por 100 cm⁻¹ a diferença é de 0,03 cm⁻¹ e pode ser ignorada. Ao comparar a energia absoluta de um nível com valores tabelados, não. O PlotFast guarda “ar” ou “vácuo” como campo do eixo, só assume “ar” se o usuário confirmar e converte quando pedido.

O dado original nunca é alterado. A conversão gera uma vista derivada, registrada como passo do histórico (“eixo para cm⁻¹, com Jacobiano”). Na figura de artigo, o padrão é manter o eixo do arquivo e acrescentar um eixo superior na outra unidade, com marcas calculadas pela função e sem converter os dados.

### Correções

Todas as correções ficam desligadas por padrão. Cada uma vira um passo do histórico, e os arquivos de referência (fator de resposta, escuro, branco, espectro da lâmpada) são anexados ao projeto, não apenas apontados. O PlotFast não decide por conta própria se um espectro já veio corrigido: lê o campo do cabeçalho e, na falta dele, pergunta.

| Correção | Quando é necessária | Como o PlotFast aplica | Armadilha |
| --- | --- | --- | --- |
| Escuro e fundo | CCD e fotomultiplicadora têm corrente de escuro; luz ambiente | Subtrai um espectro de escuro medido com o mesmo tempo de integração, ou uma constante estimada numa janela escolhida pelo usuário | Com tempo de integração diferente, o escuro escala com o tempo e a luz parasita pode não escalar |
| Branco do solvente | Soluções diluídas, em que o Raman do solvente compete com a banda | Subtrai o branco medido nas mesmas condições (excitação, fendas, tempo); a ferramenta Raman marca as posições esperadas (tabela abaixo) | Subtrair sem medir o branco pode criar bandas falsas, e o Raman anda com a excitação |
| Segunda ordem | Monocromadores de rede mostram a luz de excitação também em 2λ do Rayleigh | Marca a posição e, se o usuário quiser, mascara a janela; o dado bruto permanece | Excitar em 350 nm produz um pico em 700 nm, onde também emitem o Eu³⁺ (⁵D₀→⁷F₄) e o Cr³⁺ (a conferir) |
| Resposta espectral da emissão | Comparar espectros entre equipamentos; razões entre bandas distantes; cor; rendimento | Multiplica por um fator de correção (comprimento de onda e fator), dado pelo usuário em arquivo ou calculado com lâmpada de referência; interpola e anexa o arquivo | Corrigir duas vezes (muitos programas já gravam o espectro corrigido); razões entre bandas próximas dependem pouco, FIR e cor dependem muito |
| Referência de excitação | Espectros de excitação | Divide pelo sinal do detector de referência ou pelo espectro da lâmpada, em arquivo | Sem referência, a estrutura da lâmpada de xenônio aparece no espectro (a conferir) |
| Filtro interno e reabsorção | Absorbância acima de cerca de 0,1 (regra usual, a conferir) na excitação ou na emissão | `F_corr = F_obs · 10^((A_ex + A_em)/2)` | Fórmula aproximada, para cubeta de 1 cm em geometria de 90° e absorbâncias baixas; o limite de validade fica a conferir (Lakowicz); prefira diluir |
| Linha de base e suavização | Ruído e deriva | lib.curves; o ajuste usa sempre o dado sem suavizar | Suavizar antes de ajustar alarga as bandas e distorce as larguras |

A ferramenta Raman calcula a posição do espalhamento do solvente e marca também a segunda ordem do Rayleigh. Para a água o deslocamento é de 3.400 cm⁻¹ (banda larga do O–H, valor típico a conferir). Os deslocamentos de outros solventes entram numa tabela editável, com valores a conferir.

```text
λ (Raman, nm) = 10⁷ / (10⁷ / λ (excitação, nm) − deslocamento (cm⁻¹))
segunda ordem do Rayleigh: 2 · λ (excitação)
```

| Excitação (nm) | Raman da água (nm) | Segunda ordem (nm) |
| --- | --- | --- |
| 254 | 278,0 | 508 |
| 266 | 292,4 | 532 |
| 280 | 309,5 | 560 |
| 325 | 365,4 | 650 |
| 350 | 397,3 | 700 |
| 365 | 416,7 | 730 |
| 394 | 454,9 | 788 |
| 405 | 469,7 | 810 |
| 450 | 531,3 | 900 |
| 532 | 649,5 | 1.064 |

### Bandas, picos e razões

A busca de picos e o ajuste de bandas usam o serviço de ajuste comum (motores, covariância e “avisos”). A luminescência acrescenta três cuidados, todos medidos em simulação de melhor caso (modelo exato, ruído conhecido).

- **O modelo vive no eixo físico e o dado fica no eixo nativo.** Bandas largas de emissão costumam ser ajustadas em energia (cm⁻¹ ou eV) e não em comprimento de onda (prática usual, a conferir). Em vez de converter o dado e transformar o ruído, o PlotFast escreve o modelo em cm⁻¹ e o leva ao eixo do dado multiplicando por 10⁷/λ², de modo que o ruído de cada ponto continua o medido (dedução minha). A área da banda vem nas unidades do eixo do modelo e só se compara com outra área que use o mesmo eixo.
- **A incerteza vem da covariância.** No melhor caso, a incerteza que o ajuste informa pela matriz de covariância bate com a dispersão de 600 ajustes simulados (razão de 0,92 a 1,04 para a posição). Com erro de modelo ou ruído que não é gaussiano ela é maior, e o aviso diz isso. Sem desvio do ruído conhecido, a incerteza sai do resíduo e leva o rótulo “estimada do resíduo”.
- **Janelas e razões guardam o que as definiu.** A integral numa janela é a soma trapezoidal no eixo escolhido, com linha de base local (lib.curves). O resultado de uma razão guarda as janelas, o eixo e a grandeza (fótons ou energia).

No espectro sintético de Eu³⁺ dos testes, a razão R = I(⁵D₀→⁷F₂) / I(⁵D₀→⁷F₁), com janelas de 585 a 605 nm e de 605 a 640 nm, vale 3,875 em fótons, 3,875 em cm⁻¹ com o Jacobiano (a área é conservada) e 3,746 em energia, 3,3% menos. Por isso a grandeza é um campo do resultado. A transição ⁷F₁ é de dipolo magnético e pouco sensível ao ambiente, e a ⁷F₂ é de dipolo elétrico hipersensível, de modo que R informa, de forma relativa, a assimetria do sítio (a conferir). As janelas iniciais vêm da régua mais adiante e o usuário as ajusta.

A tabela mostra a precisão de uma banda gaussiana com largura de 5 passos, janela de ±3 larguras, quatro parâmetros livres (altura, posição, largura e base) e 600 repetições. S/N é a altura da banda dividida pelo desvio do ruído por ponto.

| S/N | σ da posição / FWHM | σ da largura / FWHM | σ da altura / altura | Covariância / simulação (posição) |
| --- | --- | --- | --- | --- |
| 10 | 0,0297 | 0,0823 | 0,0629 | 1,04 |
| 30 | 0,0109 | 0,0271 | 0,0210 | 0,92 |
| 100 | 0,00305 | 0,0078 | 0,0065 | 1,01 |
| 300 | 0,00097 | 0,0027 | 0,0022 | 1,04 |

Na prática, σ(posição) ≈ 0,3 · FWHM / (S/N), σ(largura) ≈ 0,8 · FWHM / (S/N) e σ(altura)/altura ≈ 0,65 / (S/N). Com mais pontos por largura as incertezas caem aproximadamente com a raiz do número de pontos (dedução minha, não medida).

Dois picos próximos (um dubleto de Stark, duas componentes do ⁷F₁) têm outro limite: o erro do modelo pesa mais que o ruído. Simulei duas gaussianas de mesma largura w, com S/N 100 no pico mais forte e 5 pontos por largura, em três situações. Em (A) o modelo é o certo e a largura é comum; em (B) as larguras são livres e as amplitudes valem 1 e 0,3; em (C) os dados são pseudo-Voigt com 30% de lorentziana, ajustados com gaussianas.

| Separação d / w | (A) σ(d) / w | (B) σ(d) / w | (C) d medida / d |
| --- | --- | --- | --- |
| 0,5 | 0,0219 | 0,1829 | 1,959 (dispersão de 0,61 w) |
| 0,75 | 0,0054 | 0,1070 | 1,026 |
| 1,0 | 0,0040 | 0,0299 | 1,016 |
| 1,5 | 0,0043 | 0,0116 | 0,996 |
| 2,0 | 0,0046 | 0,0112 | 0,993 |

Com o modelo certo a separação sai com incerteza de 2% da largura até em d = 0,5 w. Com larguras livres e amplitudes desiguais, a incerteza vai a 18% da largura nesse limite, e com erro de modelo a separação sai quase o dobro. A regra provisória é aceitar duas componentes só quando d ≥ w e avisar, sem bloquear, quando d < w: o limite real é o erro de modelo, não o ruído (a conferir com dados reais no spike F6-4).

### Atribuição de picos de lantanídeos

A régua de transições ajuda a rotular picos, como a atribuição de multipletos na RMN. As faixas são típicas e aproximadas (a conferir no diagrama de Dieke e em Binnemans, 2015), e a régua é uma tabela editável do módulo.

| Íon | Transições (J é o do multipleto final; faixas típicas, em nm) | Uso no módulo |
| --- | --- | --- |
| Eu³⁺ (⁵D₀→⁷F) | J = 0: 577 a 581; J = 1: 585 a 600; J = 2: 610 a 630; J = 3: 645 a 660; J = 4: 685 a 705 | Razão R, número de sítios pela transição 0→0 (um pico por sítio), componentes Stark |
| Tb³⁺ (⁵D₄→⁷F) | J = 6: 485 a 495; J = 5: 540 a 552; J = 4: 580 a 595; J = 3: 615 a 625 | Cor verde, razões entre bandas |
| Dy³⁺ (⁴F₉/₂→⁶H) | J = 15/2: 470 a 495; J = 13/2: 570 a 585; J = 11/2: 650 a 680 | Razão amarelo/azul; oito dubletos no ⁶H₁₅/₂ |
| Sm³⁺ (⁴G₅/₂→⁶H) | J = 5/2: 555 a 575; J = 7/2: 590 a 610; J = 9/2: 640 a 660; J = 11/2: 700 a 720 | Cor laranja-avermelhada |
| Er³⁺ | ²H₁₁/₂→⁴I₁₅/₂: 520 a 530; ⁴S₃/₂→⁴I₁₅/₂: 540 a 560; ⁴F₉/₂→⁴I₁₅/₂: 650 a 670; ⁴I₁₃/₂→⁴I₁₅/₂: 1.500 a 1.570 | Par ²H₁₁/₂ e ⁴S₃/₂ na termometria FIR; infravermelho |
| Nd³⁺ (⁴F₃/₂→⁴I) | J = 9/2: 860 a 930; J = 11/2: 1.050 a 1.070; J = 13/2: 1.320 a 1.360 | Infravermelho próximo |
| Yb³⁺ (²F₅/₂→²F₇/₂) | 970 a 1.040 | Quatro dubletos no ²F₇/₂ e três no ²F₅/₂ |

O PlotFast sugere a atribuição pela faixa e mostra todas as candidatas, porque as faixas se sobrepõem: o ⁷F₃ do Tb³⁺ (615 a 625 nm) e o ⁷F₂ do Eu³⁺ (610 a 630 nm) em amostras co-dopadas, ou o ⁷F₄ do Eu³⁺ e o ⁶H₁₁/₂ do Sm³⁺ perto de 700 nm. A atribuição só é gravada depois que o usuário confirma.

### Cor CIE 1931

A cor sai do espectro de emissão com a tabela oficial das funções de cor da CIE (observador de 2°) e termina em x, y, u′, v′, CCT e Duv e, com branco de referência explícito, comprimento de onda dominante e pureza. Todas as contas partem da energia por intervalo de comprimento de onda: espectros em fótons são convertidos antes, multiplicando por 1/λ. O observador de 10° (CIE 1964), o índice de reprodução de cor (CRI) e o TM-30 ficam fora do marco 6.1 (backlog, seção 22).

```text
X = k · Σ S(λ) · x̄(λ) · Δλ     Y = k · Σ S(λ) · ȳ(λ) · Δλ     Z = k · Σ S(λ) · z̄(λ) · Δλ
x = X / (X + Y + Z)     y = Y / (X + Y + Z)
u′ = 4x / (−2x + 12y + 3)     v′ = 9y / (−2x + 12y + 3)          (CIE 1976)
u = u′     v = 2v′ / 3                                           (CIE 1960, usado no Duv)
Δu′v′ = √((u′ − u′ref)² + (v′ − v′ref)²)
McCamy: n = (x − 0,3320) / (0,1858 − y)
        CCT = 449 n³ + 3525 n² + 6823,3 n + 5520,33
```

A tabela das funções de cor tem 95 linhas (360 a 830 nm, de 5 em 5 nm), transcritas da página do ColorPy (ciexyz.py), que reproduz os valores da CIE, e interpoladas por spline cúbica a cada 1 nm. Conferi a transcrição por três critérios independentes: as áreas das três funções (106,87; 106,86 e 106,89), a cromaticidade do branco de energia igual (0,3333; 0,3333) e pontos do contorno espectral (500 nm: 0,0082; 0,5384; 600 nm: 0,6270; 0,3725; 700 nm: 0,7347; 0,2653). As condições de uso dos dados da CIE ficam a conferir antes de embutir a tabela no instalador (spike F6-2). Rejeitei uma aproximação analítica por somas de gaussianas (Wyman, Sloan e Shirley, 2013, a conferir): ela erra a cromaticidade em até 0,17 numa linha de 700 nm, na cauda profunda das funções, onde o Eu³⁺ emite.

Os espectros de teste são valores de referência para os testes automáticos, não medidas: linhas gaussianas de 3 nm de largura, mais três bandas gaussianas e uma mistura de azul com amarelo largo. As larguras são a meia altura (FWHM).

```text
Eu³⁺ (nm: intensidade)  579,5: 0,03   592: 0,30   596: 0,10   612: 1,00   616: 0,55
                        650: 0,10     654: 0,04   690: 0,15   697: 0,25
Tb³⁺ (nm: intensidade)  489: 0,35     543: 1,00   584: 0,12   620: 0,08
Azul mais amarelo       gaussiana de 450 nm (largura 20 nm, altura 1) mais gaussiana de 560 nm (largura 110 nm, altura b)
```

| Espectro de teste | x | y | Δx (fótons→energia) | Δy (fótons→energia) |
| --- | --- | --- | --- | --- |
| Eu³⁺ (linhas) | 0,6539 | 0,3458 | −0,0008 | +0,0008 |
| Tb³⁺ (linhas) | 0,2800 | 0,6200 | −0,0082 | −0,0019 |
| Banda em 650 nm, largura 100 nm | 0,6353 | 0,3636 | −0,0047 | +0,0045 |
| Banda em 520 nm, largura 60 nm | 0,1742 | 0,6258 | −0,0058 | −0,0086 |
| Banda em 450 nm, largura 40 nm | 0,1513 | 0,0269 | +0,0005 | −0,0008 |

Δx e Δy são a cromaticidade do mesmo vetor tratado como contagens de fótons (convertido em energia por 1/λ) menos a do vetor tratado como energia; quem usa contagens de fótons sem converter erra o oposto desses valores, até 0,009 nos testes. A segunda tabela dá o efeito da faixa de integração: os valores são a mudança em relação à integração de 360 a 830 nm.

| Faixa integrada | Eu³⁺ (Δx / Δy) | Tb³⁺ | Banda 650 nm | Banda 520 nm | Banda 450 nm |
| --- | --- | --- | --- | --- | --- |
| 400 a 700 nm | menos de 5×10⁻⁶ | menos de 5×10⁻⁶ | −0,00011 / +0,00011 | menos de 5×10⁻⁶ | menos de 5×10⁻⁶ |
| 450 a 650 nm | −0,0009 / +0,0009 | menos de 5×10⁻⁵ | −0,0087 / +0,0086 | +0,0001 / +0,0035 | −0,0124 / +0,0152 |

O PlotFast só calcula a cor sem aviso quando o espectro cobre de 400 a 700 nm, faixa que deixa o erro abaixo de 1,2×10⁻⁴ nos casos de teste. Para faixas menores, mostra o resultado com o rótulo “espectro truncado em 450 a 650 nm” e avisa quando o sinal nas bordas passa de 1% do máximo (limiar a conferir; dedução minha).

O passo de amostragem pesa quando as linhas são estreitas. A tabela mostra o erro de x e y, em 10⁻³, para linhas de 3 nm, com o espectro e as funções de cor na mesma grade.

| Passo (nm) | Passo / largura da linha | Eu³⁺ (Δx / Δy) | Tb³⁺ (Δx / Δy) |
| --- | --- | --- | --- |
| 0,5 | 0,17 | 0,00 / 0,00 | 0,00 / 0,00 |
| 1,0 | 0,33 | 0,00 / 0,00 | 0,00 / 0,00 |
| 2,0 | 0,67 | 0,00 / 0,00 | +0,07 / −0,05 |
| 3,0 | 1,00 | +0,41 / −0,41 | −4,16 / +2,88 |
| 4,0 | 1,33 | −0,26 / +0,26 | +16,04 / −13,75 |
| 5,0 | 1,67 | −0,89 / +0,88 | +33,16 / −71,28 |
| 10,0 | 3,33 | −15,44 / +15,38 | −15,28 / −219,89 |

A regra provisória é passo de até 0,67 da largura da linha mais estreita, que mantém o erro perto de 1×10⁻⁴ nos testes. Acima disso o PlotFast avisa que a cor é limitada pela amostragem e não interpola: interpolar inventaria linhas.

A CCT do PlotFast é a temperatura do ponto do lugar de Planck mais próximo em (u, v) de 1960, achado por varredura numa grade logarítmica de 9.000 pontos entre 500 K e 25.000 K (resolução de cerca de 0,05% em T), com c₂ = 1,438776877 × 10⁻² m·K. O Duv é a distância com sinal até esse ponto, positiva acima do lugar de Planck. A fórmula de McCamy entra só como conferência.

| Espectro de teste | x | y | CCT (K) | Duv | McCamy (K) |
| --- | --- | --- | --- | --- | --- |
| Corpo negro de 2.700 K | 0,4599 | 0,4106 | 2.700 | −0,00001 | 2.697 |
| Corpo negro de 3.000 K | 0,4369 | 0,4041 | 2.999 | −0,00003 | 3.005 |
| Corpo negro de 4.000 K | 0,3804 | 0,3767 | 4.001 | +0,00002 | 4.009 |
| Corpo negro de 5.000 K | 0,3451 | 0,3516 | 5.001 | +0,00002 | 5.003 |
| Corpo negro de 6.500 K | 0,3135 | 0,3236 | 6.498 | −0,00001 | 6.499 |
| Corpo negro de 10.000 K | 0,2806 | 0,2883 | 9.998 | −0,00001 | 9.882 |
| Eu³⁺ (linhas) | 0,6539 | 0,3458 | 1.002 | +0,00052 | 2.404 |
| Linha única de 612 nm (3 nm) | 0,6717 | 0,3281 | 871 | +0,00023 | não calculado |
| Banda em 650 nm, largura 100 nm | 0,6353 | 0,3636 | 1.143 | +0,00093 | 1.910 |
| Tb³⁺ (linhas) | 0,2800 | 0,6200 | 6.367 | +0,10934 | 6.388 |
| Banda em 450 nm, largura 40 nm | 0,1513 | 0,0269 | 25.000 (limite da busca) | −0,22134 | 1.659 |
| Azul mais amarelo, b = 0,6 | 0,3185 | 0,3575 | 6.077 | +0,01438 | 6.077 |
| Azul mais amarelo, b = 0,8 | 0,3330 | 0,3874 | 5.494 | +0,02170 | 5.486 |
| Azul mais amarelo, b = 1,0 | 0,3430 | 0,4081 | 5.204 | +0,02659 | 5.191 |
| Azul mais amarelo, b = 1,4 | 0,3559 | 0,4347 | 4.916 | +0,03267 | 4.898 |

Os corpos negros batem com o lugar de Planck (diferença de McCamy de −2,7 a +8,1 K entre 2.700 e 6.500 K, e de −116 K em 10.000 K, fora da faixa de validade de McCamy, a conferir). O Eu³⁺ passa pelo critério do Duv (0,0005), mas a CCT de 1.002 K cai fora da faixa em que a CCT descreve uma cor, e a de McCamy (2.404 K) é outro número sem sentido. A Tb³⁺ e a banda azul têm Duv de 0,11 e −0,22: a CCT existe como número, não como descrição da cor. Só os dois critérios juntos evitam um valor enganoso. A regra provisória, a conferir na CIE 15, é calcular a CCT só com |Duv| ≤ 0,05 e CCT entre cerca de 1.700 K e 25.000 K, deixar o campo “não definido” com o motivo à vista nos demais casos e aceitar McCamy apenas como conferência entre cerca de 2.856 K e 6.500 K.

O comprimento de onda dominante é o ponto em que a reta que sai do branco de referência e passa pela cor encontra o contorno espectral. A pureza de excitação é a razão entre a distância do branco à cor e a do branco ao contorno. Os dois dependem do branco escolhido (E, D65 ou outro), que o usuário confirma; sem escolha, os campos ficam “desconhecidos”. Para cores no lado púrpura o PlotFast usa o comprimento de onda complementar, com sinal.

| Espectro de teste | λd com branco E (nm) | Pureza (E) | λd com D65 (nm) | Pureza (D65) |
| --- | --- | --- | --- | --- |
| Eu³⁺ (linhas) | 606,5 | 1,000 | 606,5 | 1,000 |
| Tb³⁺ (linhas) | 544,2 | 0,723 | 545,4 | 0,741 |
| Banda em 650 nm, largura 100 nm | 602,0 | 0,998 | 602,0 | 0,998 |
| Banda em 520 nm, largura 60 nm | 518,4 | 0,588 | 520,4 | 0,588 |
| Banda em 450 nm, largura 40 nm | 456,0 | 0,991 | 456,0 | 0,990 |
| Azul mais amarelo, b = 1,0 | 559,7 | 0,255 | 565,4 | 0,307 |

Duas armadilhas aparecem. A primeira é o branco: a mistura de teste tem λd de 559,7 nm com o branco E e de 565,4 nm com o D65. A segunda é o vermelho, onde o contorno é quase uma reta e λd deixa de ser estável: a banda larga de 650 nm tem λd de 602 nm. O quanto λd varia por 0,001 de deslocamento em (x, y) mostra onde ele é confiável.

```text
λ (nm)                     440   460   480   500   520   540   560   580   600   620   640   650   680    700
nm por 0,001 em (x, y)    1,30  0,45  0,08  0,04  0,13  0,11  0,10  0,11  0,16  0,35  0,79  1,38  5,13  91,96
```

O PlotFast marca λd como pouco confiável quando 0,001 em (x, y) vale mais de 1 nm, o que acontece abaixo de cerca de 450 nm e acima de cerca de 645 nm (dedução minha).

Para séries de temperatura ou de atraso, o PlotFast traça a trajetória em (u′, v′) e a distância Δu′v′ até a primeira medição. O diagrama de cromaticidade da figura traz o contorno espectral, o lugar de Planck, o triângulo sRGB como referência opcional e um marcador por espectro. A cor desenhada na tela é só ilustração: a conversão para sRGB corta as cores fora do gamut (Eu³⁺ e Tb³⁺ saem do triângulo) e a tela não é calibrada. O número publicado é x, y. Com espectro “bruto” ou “desconhecido” quanto à correção de resposta, o campo de cor traz o rótulo “sem correção de resposta”; o efeito depende do instrumento e não foi medido aqui.

### Decaimentos

Um decaimento chega como contagens por canal de tempo (TCSPC), como sinal médio de um osciloscópio ou como contagens de uma varredura multicanal (MCS). Os modelos e os estimadores abaixo valem para os três. O tipo de dado (contagens de Poisson ou sinal analógico) é um campo da medição e define o estimador.

```text
mono:                   I(t) = B + A · exp(−t/τ)
bi e tri:               I(t) = B + Σ aᵢ · exp(−t/τᵢ)                     (2 ou 3 termos)
exponencial estirada:   I(t) = B + A · exp(−(t/τ)^β)                     (0 < β ≤ 1)
subida e decaimento:    I(t) = B + A · (exp(−t/τd) − exp(−t/τr))         (τd > τr)
com IRF:                Iobs(t) = ∫ IRF(s − δ) · I(t − s) ds             (δ: deslocamento livre)
τ médio por amplitude:   ⟨τ⟩a = Σ aᵢτᵢ / Σ aᵢ
τ médio por intensidade: ⟨τ⟩i = Σ aᵢτᵢ² / Σ aᵢτᵢ
estirada:                ⟨τ⟩a = (τ/β) · Γ(1/β)       ⟨τ⟩i = τ · Γ(2/β) / Γ(1/β)
```

Para contagens, o estimador padrão é a máxima verossimilhança de Poisson, e a estatística de qualidade é o desvio de Poisson por grau de liberdade, não o χ² reduzido. Para sinal analógico, mínimos quadrados ponderados com o desvio das réplicas ou o informado pelo usuário. Simulei um decaimento monoexponencial (256 canais em 8τ, 400 repetições) e comparei os estimadores. Cada célula mostra o viés de τ, em %, e, entre parênteses, a dispersão, em %.

| Pico (contagens no primeiro canal) | Mínimos quadrados sem pesos | Pesos 1/n (Neyman) | Pesos 1/modelo (Pearson) | Poisson (máxima verossimilhança) | Limite de Cramér–Rao |
| --- | --- | --- | --- | --- | --- |
| 10 | +0,5 (9,7) | −8,4 (10,1) | +35,7 (8,3) | +0,5 (5,4) | 5,65 |
| 30 | +0,3 (5,3) | −10,6 (4,6) | +19,6 (4,6) | +0,1 (3,2) | 3,26 |
| 100 | −0,0 (3,0) | −6,4 (2,0) | +8,8 (2,1) | +0,1 (1,7) | 1,79 |
| 1.000 | +0,1 (1,0) | −1,7 (0,6) | +1,2 (0,6) | +0,1 (0,6) | 0,57 |
| 10.000 | −0,0 (0,3) | −0,3 (0,2) | +0,1 (0,2) | −0,0 (0,2) | 0,18 |

A máxima verossimilhança de Poisson fica sem viés (até 0,5%) e na dispersão do limite de Cramér–Rao: 5,4 contra 5,65% com 10 contagens, e 0,2 contra 0,18% com 10.000. Mínimos quadrados sem pesos também ficam sem viés, mas com cerca de 1,7 vez a dispersão, o que equivale a umas três vezes mais contagens para a mesma incerteza. Pesos tirados dos dados (1/n) subestimam τ em 6 a 11% com até 100 contagens, e pesos tirados do modelo o superestimam em 9 a 36%. Com poucas contagens, o ajuste ponderado “à moda antiga” é o pior caminho.

Quando o tempo de vida é comparável à largura da IRF, ignorá-la cria viés. Simulei um decaimento monoexponencial convoluído com uma IRF gaussiana de largura w (pico de 10⁴ contagens, 150 repetições, ruído de Poisson) e ajustei de três maneiras: só a cauda a partir de 90% do pico, só a cauda a partir do pico mais 2w e reconvolução com a IRF conhecida, com deslocamento livre. Cada célula mostra o viés de τ, em %, e, entre parênteses, a dispersão, em %.

| τ / w | Cauda a partir de 90% do pico | Cauda a partir do pico + 2w | Reconvolução com a IRF |
| --- | --- | --- | --- |
| 0,25 | +41,7 (1,6) | −0,2 (7,0) | −0,1 (0,6) |
| 0,5 | +8,9 (0,8) | +0,1 (1,5) | 0,0 (0,3) |
| 1 | +1,3 (0,3) | 0,0 (0,5) | 0,0 (0,2) |
| 2 | +0,1 (0,2) | 0,0 (0,2) | 0,0 (0,2) |
| 5 e 10 | cerca de 0 (0,1) | cerca de 0 (0,1) | cerca de 0 (0,1) |

A cauda a partir de 90% do pico erra +42% quando τ = w/4, +8,9% quando τ = w/2 e +1,3% quando τ = w. Começar 2w depois do pico elimina o viés, mas paga em dispersão (7% em τ = w/4), porque restam poucas contagens. A reconvolução tem viés nulo e a menor dispersão. A regra é ajustar só a cauda quando τ passa de cerca de 2w e reconvoluir abaixo disso; o PlotFast avisa quando o τ ajustado fica abaixo de 2w e nenhuma IRF foi usada. A ressalva é que a IRF da simulação é gaussiana e perfeitamente conhecida. Uma IRF medida tem cauda e pós-pulso e pode depender do comprimento de onda de detecção (efeito de cor do detector, a conferir), de modo que ela deve ser medida no comprimento de onda de emissão sempre que o instrumento permitir.

Quantos componentes cabem num decaimento? A tabela traz o limite de Cramér–Rao (a menor incerteza que qualquer estimador sem viés alcança) para um biexponencial com τ1 = 1, τ2 = r, fração f = 0,5, 1.000 canais em 10 τ2 e pico de 10⁴ contagens, no melhor caso (modelo exato, sem IRF nem fundo). CV é o desvio padrão dividido pelo valor.

| r = τ2 / τ1 | CV de τ1 (%) | CV de τ2 (%) | σ de f | CV do τ médio por intensidade (%) | Correlação (τ1, τ2) |
| --- | --- | --- | --- | --- | --- |
| 1,5 | 2,86 | 1,45 | 0,0468 | 0,114 | +0,945 |
| 2 | 1,69 | 0,61 | 0,0122 | 0,125 | +0,865 |
| 3 | 1,35 | 0,33 | 0,0044 | 0,137 | +0,740 |
| 5 | 1,36 | 0,23 | 0,0027 | 0,144 | +0,592 |

Com r = 1,5 os dois tempos de vida ficam fortemente correlacionados e f só é conhecida a ±0,047 (9% de f), mesmo com 10⁴ contagens no pico. As incertezas caem com a raiz da contagem: multiplique por 0,32 com 10⁵ e por 0,10 com 10⁶. O τ médio por intensidade, porém, é conhecido a 0,11 a 0,14% em todos os casos. Ele é a grandeza robusta; τ1, τ2 e f individuais não são. Uma simulação com 100 repetições, pico de 10⁵ e tolerâncias estreitas do otimizador reproduziu o limite (r = 2: 0,55 e 0,18% contra 0,53 e 0,19%; r = 3: 0,47 e 0,11% contra 0,43 e 0,10%). Com as tolerâncias padrão do otimizador (L-BFGS-B do SciPy), o resultado em r = 1,5 saiu 4,2% contra 0,91% do limite. A convergência faz parte do critério de aceite: o ajuste usa várias partidas e tolerâncias estreitas.

Um bom ajuste não prova duas espécies. Gerei decaimentos exponencial-estirados (pico de 10⁴, 1.000 canais em 10τ) e ajustei um mono e um biexponencial por Poisson. Para um modelo certo, o desvio de Poisson por grau de liberdade vale 1, com dispersão esperada de cerca de 0,045 nesses 1.000 canais.

| β dos dados | Desvio / gl do monoexponencial | Desvio / gl do biexponencial | Erro do τ médio por intensidade (ajuste bi) | Erro do τ médio por amplitude (ajuste bi) |
| --- | --- | --- | --- | --- |
| 1,0 | 1,035 | 1,036 | não se aplica | não se aplica |
| 0,9 | 4,246 | 1,065 | −0,07% | +2,6% |
| 0,8 | 15,168 | 1,309 | −0,69% | +6,6% |
| 0,7 | 32,282 | 1,796 | −3,49% | +11,6% |

Com β = 0,9 o biexponencial é aceito (1,065, a 1,4 dispersões de 1) e o monoexponencial é rejeitado (4,2). Só com β de 0,8 para baixo o biexponencial também falha. O τ médio por intensidade do ajuste biexponencial reproduz o do modelo estirado, e o τ médio por amplitude, que depende da cauda além da janela, difere de +2,6 a +11,6% (dedução minha: a diferença vem da cauda extrapolada). O PlotFast mostra os dois ajustes lado a lado, com resíduos, e escreve junto do resultado: “o número de componentes não prova o número de espécies emissoras”.

- **Período e janela.** O período do laser deve passar de 5 τ do componente mais longo (dedução minha, a conferir). Com período menor, o decaimento do pulso anterior se soma ao atual. O modelo inclui o termo periódico, que multiplica cada amplitude por 1 / (1 − exp(−T/τᵢ)) e muda as frações, não os tempos de vida; o período T vem do cabeçalho (a verificar no spike F6-5).
- **Fundo.** O fundo B é livre por padrão, ou fixo se houver medida antes do pulso; o resultado mostra o ajustado e o medido lado a lado.
- **Empilhamento (pile-up).** Em TCSPC a taxa de contagem deve ficar bem abaixo da taxa de excitação; a regra usual é de 1 a 5% (a conferir). O PlotFast calcula a razão pelo cabeçalho e avisa acima de 5%. Não corrige por padrão; a correção estatística fica no backlog.
- **Janela de ajuste.** O usuário define o início e o fim e vê o ajuste; não há corte automático.
- **Médios.** Os dois τ médios aparecem juntos, com a fórmula usada. Quando a janela é curta, o médio por amplitude leva o rótulo “extrapolado”.

### Rendimento quântico

Há três caminhos, e o PlotFast guarda qual foi usado, as entradas e o orçamento de incerteza: absoluto com esfera integradora (método de de Mello, Wittmann e Friend, 1997, a conferir), relativo a um padrão e, para lantanídeos, a eficiência intrínseca pelo tempo de vida e pela razão de bandas (Werts et al., 2002, a conferir). O rendimento é uma razão de fótons. Com espectros em energia, ele sai multiplicado por λ de excitação / λ de emissão: 0,59 (−41%) para excitação em 365 nm e emissão em 615 nm (com os comprimentos de onda centrais, dedução minha). Por isso os espectros entram em fótons, corrigidos pela resposta do instrumento, e com a grandeza “desconhecida” o cálculo fica bloqueado até o usuário escolher.

```text
absoluto, três medidas:   A = 1 − Lc / Lb
                          Φ = (Pc − (1 − A) · Pb) / (La · A)
sem excitação indireta:   Φ = Pc / (La − Lc)
relativo:                 Φ = ΦR · (I / IR) · (fR / f) · (n² / nR²)      com f = 1 − 10^(−A)
lantanídeos:              ηLn = τobs / τrad          Φglobal = ηsens · ηLn
Eu³⁺:                     1 / τrad = AMD,0 · n³ · (Itot / IMD)           AMD,0 = 14,65 s⁻¹ (a conferir)
```

No método absoluto, La, Lb e Lc são as integrais da banda de excitação (a luz espalhada) e Pb e Pc, as integrais da emissão, medidas sem a amostra (a), com a amostra fora do feixe direto (b) e com a amostra no feixe (c). A emissão do branco, quando existe, é subtraída das integrais de emissão (a conferir). Conferi a álgebra com um modelo idealizado em que o rendimento verdadeiro é conhecido: a fórmula de três medidas devolveu o valor exato, e a simplificada, que ignora a excitação indireta, deu o mesmo número nesse modelo (com excitação indireta relevante ela pode diferir, a conferir). A incerteza mostra o limite do método: depende da fração absorvida A. Propaguei 1% de incerteza em cada integral de excitação e 2% na de emissão, sem correlação entre elas (pior caso razoável, dedução minha).

| Fração absorvida A | Incerteza relativa de La − Lc (%) | Incerteza relativa de Φ (%) |
| --- | --- | --- |
| 0,05 | 27,6 | 27,7 |
| 0,10 | 13,5 | 13,6 |
| 0,20 | 6,4 | 6,7 |
| 0,40 | 2,9 | 3,5 |
| 0,70 | 1,5 | 2,5 |
| 0,90 | 1,1 | 2,3 |

Com 5% de absorção, o rendimento tem 28% de incerteza mesmo com 1% de reprodutibilidade em cada integral; só com A de 0,4 para cima ela cai a cerca de 3,5%. O PlotFast mostra A e a incerteza propagada junto do resultado e avisa abaixo de A = 0,1.

No método relativo, usar a absorbância A no lugar da fração absorvida f = 1 − 10^(−A) erra a razão fR / f quando as absorbâncias do padrão e da amostra diferem. A tabela mostra o erro de A(R) / A em relação a fR / f.

| A do padrão | A da amostra | fR / f | A(R) / A | Erro de usar A (%) |
| --- | --- | --- | --- | --- |
| 0,05 | 0,05 | 1,0000 | 1,0000 | 0,0 |
| 0,10 | 0,05 | 1,8913 | 2,0000 | +5,8 |
| 0,10 | 0,02 | 4,5697 | 5,0000 | +9,4 |
| 0,05 | 0,10 | 0,5288 | 0,5000 | −5,4 |
| 0,20 | 0,10 | 1,7943 | 2,0000 | +11,5 |
| 0,50 | 0,10 | 3,3246 | 5,0000 | +50,4 |

Com σ de A igual a 0,002 (suposição minha para a leitura do espectrofotômetro), a incerteza relativa de f é de 9,8% em A = 0,02, 3,8% em 0,05, 1,8% em 0,10 e 0,8% em 0,20. Por isso o PlotFast usa f e sugere A entre cerca de 0,05 e 0,1 na excitação, com padrão e amostra no mesmo comprimento de onda de excitação, na mesma geometria e com espectros corrigidos (limites a conferir). A tabela de padrões é editável e traz, para cada um, valor, solvente, faixa de excitação e de emissão e referência; o PlotFast não embute valores sem fonte. Candidatos: sulfato de quinina, fluoresceína, rodamina 6G e \[Ru(bpy)₃\]²⁺, com valores e solventes a conferir na literatura (por exemplo, a revisão de Brouwer, 2011, da IUPAC).

Nos íons lantanídeos, a razão entre a emissão total e a transição de dipolo magnético dá o tempo de vida radiativo, e a eficiência intrínseca é τobs / τrad. Para o Eu³⁺, Itot é a soma das transições ⁵D₀→⁷F de J = 0 a 4 medidas, e IMD, a ⁵D₀→⁷F₁. Como a razão depende da grandeza (a razão R vista em Bandas, picos e razões muda 3,3% entre fótons e energia), o PlotFast usa a grandeza do artigo de origem (a conferir) e grava a escolha. As transições ⁵D₀→⁷F₅ e ⁵D₀→⁷F₆ (fracas, no infravermelho) ficam fora da soma quando não são medidas, com aviso. Com Φglobal medido e ηLn calculado, a eficiência de sensibilização sai de ηsens = Φglobal / ηLn.

Cada rendimento guarda o método, as integrais (com janelas e grandeza), A, os padrões (valor, solvente e referência), os índices de refração e a incerteza propagada por Monte Carlo a partir das incertezas que o usuário informou. Entrada sem incerteza fica “desconhecida”, e o resultado mostra “incerteza não propagada”.

### Temperatura

A emissão por temperatura chega como série de espectros (matriz de temperatura por comprimento de onda) ou como decaimentos medidos em várias temperaturas. O módulo faz três coisas com ela: segue a intensidade, a posição e a largura das bandas com a temperatura, ajusta a extinção térmica e calcula a termometria por razão de intensidades (FIR).

- **Matriz e trajetórias.** A matriz aparece como mapa de calor e como espectros selecionados. A intensidade integrada, a posição e a largura de cada banda viram curvas em função de T, e o ajuste de cada espectro parte do resultado do vizinho. A normalização (pela área na menor temperatura, pelo máximo ou nenhuma) é uma escolha explícita, escrita na legenda; a razão I(T) / I(T0) depende dela e do T0 escolhido. Modelos de posição e de largura com T (Varshni, acoplamento com fônons) ficam no backlog (seção 22).
- **Coluna de temperatura.** Vem do cabeçalho do arquivo, de uma tabela colada ou do assistente de nomes, em que o usuário confirma os valores lidos; nada é tirado do nome do arquivo sem esse passo. A unidade (K ou °C) é a do usuário e o cálculo usa K. Quando o arquivo traz a temperatura de ajuste e a lida pelo sensor, o PlotFast guarda as duas e mostra a diferença.
- **Aquecimento e resfriamento.** Séries em que a temperatura sobe e desce aparecem como duas rotas, com estilos diferentes. A histerese fica visível e não é corrigida.

```text
Arrhenius, intensidade:     I(T) = I0 / (1 + A · exp(−Ea / kT))
dois canais:                I(T) = I0 / (1 + A1 · exp(−Ea1 / kT) + A2 · exp(−Ea2 / kT))
Mott–Seitz, tempo de vida:  1 / τ(T) = 1 / τ0 + knr · exp(−Ea / kT)        A = τ0 · knr
T50 (I = I0 / 2):           T50 = Ea / (k · ln A)                          k = 0,695035 cm⁻¹ por K
FIR:                        FIR(T) = I2 / I1 = B · exp(−ΔE / kT)
sensibilidade:              Sa = |dFIR/dT| = FIR · ΔE / (kT²)              Sr = Sa / FIR = ΔE / (kT²)
incerteza de T:             δT = (δFIR / FIR) / Sr
```

Com A = τ0 · knr, a intensidade e o tempo de vida seguem a mesma curva se a eficiência de excitação não mudar com T; o tempo de vida não depende dela, e por isso um desacordo entre as duas curvas indica perdas antes da emissão (dedução minha). No FIR, o fator B reúne degenerescências e probabilidades de transição e sai do ajuste.

Ea e A só são identificáveis se os dados passam de T50. Simulei I(T) com Ea = 2.000 cm⁻¹ e A = 10⁵ (T50 = 249,9 K), 20 temperaturas de 10 K até Tmax, ruído relativo de 1% e 300 repetições, com três partidas aleatórias por repetição. Cada σ é o intervalo interquartil dividido por 1,349, calculado entre os ajustes com Ea entre 0,5 e 2 vezes o valor verdadeiro (na simulação a resposta é conhecida; com dados reais não é).

| Tmax / T50 | Tmax (K) | I(Tmax) / I0 | σ de Ea / Ea (%) | σ de ln A | Correlação (Ea, ln A) | σ de T50 / T50 (%) | Correlação (Ea, T50) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0,6 | 150 | 0,9995 | 37,6 | 11,4 | não calculada | não calculado | não calculada |
| 1,0 | 250 | 0,4993 | 3,03 | 0,366 | +0,999 | 0,17 | −0,42 |
| 1,5 | 375 | 0,0211 | 0,39 | 0,036 | +0,987 | 0,11 | +0,90 |
| 2,0 | 500 | 0,0031 | 0,21 | 0,014 | +0,958 | 0,10 | +0,90 |

As duas últimas colunas vêm de uma segunda rodada, com outra semente e a parametrização (ln I0, T50, Ea). Nela, σ de Ea / Ea saiu 2,95, 0,40 e 0,22%, o que dá a ordem de grandeza da variação entre rodadas.

Com a medida terminando em 0,6 T50, o sinal ainda está no platô (99,95% de I0): 79,3% dos ajustes saem da faixa de 0,5 a 2 vezes Ea e, entre os demais, σ de Ea / Ea é de 37,6%. Nada é identificável. Ao chegar a T50, Ea sai com 3% e ln A fica com correlação de +0,999 com Ea. Na parametrização por T50 (A = exp(Ea / (k · T50))), T50 sai com 0,10 a 0,17% de incerteza, muito menos que Ea: T50 é a grandeza bem determinada. A correlação entre Ea e T50 é −0,42 quando Tmax = T50 e sobe a +0,90 acima disso, de modo que a reparametrização só reduz a correlação no primeiro caso. Em Tmax = 2 T50, a correlação de +0,96 entre Ea e ln A convive com 0,21% de incerteza em Ea; por isso a correlação sozinha não serve de gatilho de aviso.

O PlotFast avisa “Ea e A pouco determinados” quando I(Tmax) fica acima de I0 / 2, mostra as correlações no inspetor sem usá-las como gatilho e relata T50 junto com Ea. O limiar fino fica para o spike F6-7 (dedução minha).

A termometria por razão de intensidades mede a temperatura pela razão FIR entre duas bandas de níveis termicamente acoplados. As duas tabelas mostram a sensibilidade relativa Sr, em % por K, e a incerteza δT a 300 K quando cada banda (área) tem a mesma S/N, com δFIR / FIR = √2 / (S/N) e sem correlação entre as bandas.

| ΔE (cm⁻¹) | Sr a 100 K | Sr a 200 K | Sr a 300 K | Sr a 500 K |
| --- | --- | --- | --- | --- |
| 200 | 2,88 | 0,72 | 0,32 | 0,12 |
| 400 | 5,76 | 1,44 | 0,64 | 0,23 |
| 800 | 11,51 | 2,88 | 1,28 | 0,46 |
| 1.600 | 23,02 | 5,76 | 2,56 | 0,92 |

| ΔE (cm⁻¹) | δT com S/N 30 (K) | δT com S/N 100 (K) | δT com S/N 300 (K) |
| --- | --- | --- | --- |
| 400 | 7,37 | 2,21 | 0,74 |
| 800 | 3,69 | 1,11 | 0,37 |
| 1.600 | 1,84 | 0,55 | 0,18 |

Um ΔE de 800 cm⁻¹, da ordem do espaçamento entre ²H₁₁/₂ e ⁴S₃/₂ do Er³⁺ (a conferir), dá Sr de 1,28% por K a 300 K e δT de 1,1 K com S/N 100 em cada banda. A sensibilidade cai com T²: a 500 K vale 36% do valor a 300 K.

Quando as bandas se sobrepõem, a razão entre janelas deixa de seguir Boltzmann. Simulei duas gaussianas de mesma largura a meia altura (FWHM), separadas por ΔE = 750 cm⁻¹, com a razão de áreas dada por Boltzmann (B = 1), integrei as duas janelas e ajustei ln R contra 1/T de 200 a 500 K, em passos de 5 K, com B e ΔE livres. As janelas contíguas cortam no ponto médio entre as bandas e vão até 3 FWHM além de cada centro externo; as isoladas ficam a ±1 FWHM de cada centro. O erro máximo de T é a diferença entre a temperatura lida na lei ajustada e a verdadeira, na faixa de 200 a 500 K.

| FWHM (cm⁻¹) | FWHM / ΔE | Contíguas: ΔE aparente / ΔE | Contíguas: erro máximo de T (K) | Isoladas: ΔE aparente / ΔE | Isoladas: erro máximo de T (K) |
| --- | --- | --- | --- | --- | --- |
| 50 | 0,07 | 1,000 | 0,00 | 1,000 | 0,00 |
| 100 | 0,13 | 1,000 | 0,00 | 1,000 | 0,00 |
| 200 | 0,27 | 1,000 | 0,02 | 1,000 | 0,00 |
| 300 | 0,40 | 0,930 | 7,36 | 0,990 | 1,02 |
| 400 | 0,53 | 0,647 | 44,10 | 0,568 | 57,03 |

A contaminação some até FWHM / ΔE de 0,27 e pesa a partir de 0,4. A regra provisória é usar a razão entre janelas só com FWHM / ΔE abaixo de 0,3; acima disso, ajustar as duas bandas juntas e usar as áreas ajustadas (dedução minha, medida com gaussianas e ΔE = 750 cm⁻¹, a refazer com dados reais no spike F6-7). Quando a calibração dá um ΔE diferente do espectroscópico (diferença entre as posições das duas bandas), o par não está em equilíbrio térmico ou há contaminação, e o PlotFast mostra os dois valores lado a lado.

- **Procedimento de calibração.** Pelo menos 10 temperaturas na faixa de uso (dedução minha), com subida e descida, potência de excitação baixa e constante, espera até a estabilização e um termômetro independente. O PlotFast ajusta ln FIR contra 1/T com B e ΔE livres.
- **Autoaquecimento.** A potência de excitação aquece a amostra. A verificação é uma série com potência variável: o FIR deve ficar constante até a potência que o usuário vai usar (a conferir).
- **Defasagem térmica.** O sensor lê a temperatura do criostato, não a da amostra. A calibração registra a taxa de variação, espera a estabilização e separa subida e descida; a defasagem não é corrigida.
- **Correção de resposta.** A razão entre bandas distantes depende muito da correção espectral (subseção “Correções”); um FIR com espectros brutos leva o aviso “sem correção de resposta”.
- **Integração e saturação.** O tempo de integração e a potência ficam fixos na série; o PlotFast avisa se mudarem entre espectros.
- **Resultado.** A curva FIR(T) com o ajuste, o resíduo em K, a faixa de δT em função de T e a tabela de mérito (Sa, Sr, δT e repetibilidade, a conferir contra a nomenclatura das revisões). A repetibilidade vem de medidas repetidas na mesma temperatura.

### Níveis de Stark e ponte com o Magnetismo

Em baixa simetria, cada multipleto de J se desdobra em até 2J + 1 componentes (J inteiro) ou em J + 1/2 dubletos de Kramers (J semi-inteiro). O espectro de emissão a baixa temperatura lê o desdobramento do multipleto final.

```text
J inteiro:       até 2J + 1 componentes (Eu³⁺ ⁷F₁: 3; ⁷F₂: 5; ⁷F₄: 9; Tb³⁺ ⁷F₆: 13)
J semi-inteiro:  até J + 1/2 dubletos (Dy³⁺ ⁶H₁₅/₂: 8; Er³⁺ ⁴I₁₅/₂: 8; Nd³⁺ ⁴I₉/₂: 5; Yb³⁺ ²F₇/₂: 4; ²F₅/₂: 3)
energia do nível k:  Ek = ν̃max − ν̃k
ν̃max: componente de maior número de onda, que termina no nível mais baixo do multipleto final
```

A leitura supõe que a componente de maior número de onda aparece no espectro; regras de seleção podem escondê-la, e então todas as energias saem deslocadas (a conferir). No Eu³⁺ o emissor ⁵D₀ não se desdobra, e o número de componentes de ⁵D₀ → ⁷F₁ (1, 2 ou 3) indica a simetria do sítio (a conferir).

As bandas quentes atrapalham a leitura. Quando o nível emissor também se desdobra, as componentes mais altas só emitem se estiverem populadas. A tabela dá a população de um nível, em % da do nível inferior, para dois níveis não degenerados.

| ΔE (cm⁻¹) | 10 K | 77 K | 150 K | 300 K |
| --- | --- | --- | --- | --- |
| 10 | 23,72 | 82,96 | 90,85 | 95,32 |
| 25 | 2,74 | 62,68 | 78,68 | 88,70 |
| 50 | 0,08 | 39,29 | 61,90 | 78,68 |
| 100 | 0,00 | 15,43 | 38,32 | 61,90 |
| 200 | 0,00 | 2,38 | 14,68 | 38,32 |

Em 10 K só a componente mais baixa do nível emissor emite (0,08% em 50 cm⁻¹). Em 77 K a componente a 50 cm⁻¹ já tem 39% e aparece como banda quente. Por isso as energias dos níveis vêm do espectro de menor temperatura disponível, e as componentes cuja razão de intensidade cresce com T como exp(−ΔE / kT) são marcadas como quentes; a inclinação de ln(razão) contra 1/T dá o ΔE (dedução minha). A largura de banda do instrumento também limita a leitura, e ela é medida em cm⁻¹ (tabela de cm⁻¹ por nm, em “Eixos, unidades e a conversão de nm para cm⁻¹”). O PlotFast mostra a largura de banda ao lado da largura ajustada e marca “limitada pelo instrumento” quando a largura ajustada é menor que 1,5 vez a largura de banda (limiar dedução minha, a refazer no spike F6-8).

A ponte com o Magnetismo é de visualização e comparação. O módulo exporta uma lista de níveis observados, cada um com energia (cm⁻¹ e K), incerteza, multipleto, atribuição, temperatura do espectro e arquivo de origem. No módulo Magnetismo (seção 13) esses níveis podem ser sobrepostos à escada do processo de Orbach, ao lado da barreira efetiva Ueff dos ajustes AC. A conversão é 1 K = 0,695035 cm⁻¹: Ueff de 100, 300 e 600 K correspondem a 69,5, 208,5 e 417,0 cm⁻¹, e kT vale 6,95 (10 K), 53,52 (77 K), 104,26 (150 K), 208,51 (300 K) e 347,52 cm⁻¹ (500 K). A barreira Ueff nem sempre coincide com o primeiro nível excitado, porque outros processos de relaxação (direto, Raman, tunelamento) competem; a comparação é um indício, não uma prova (a conferir). O ajuste de campo cristalino a partir dos níveis fica no backlog, e a decisão de incluí-lo é do usuário (seção 24).

### Interface do módulo

O módulo usa as regiões da seção 10. A tabela diz o que cada uma mostra na Luminescência.

| Região | Conteúdo na Luminescência |
| --- | --- |
| Explorador | Amostras com emissão, excitação, decaimentos e séries por temperatura; selo de correção (corrigido, bruto ou desconhecido) e de grandeza (fótons, energia ou desconhecida) em cada espectro |
| Trilha da técnica | Importar, Corrigir, Bandas, Cor, Decaimentos, Rendimento, Temperatura, Níveis e Figura; as etapas sem dados ficam desabilitadas, com o motivo |
| Área de trabalho | Espectro com eixo duplo (nm e cm⁻¹), janelas arrastáveis, marcadores de Raman e de segunda ordem, régua de transições; abas para decaimento (escala logarítmica e resíduos), diagrama de cromaticidade e curvas de temperatura |
| Inspetor | Campos do cabeçalho (excitação, fendas, grandeza, eixo, correção), parâmetros do ajuste, covariância e avisos da seleção atual |
| Painel inferior | Tabela de resultados (picos, áreas, razões, τ, Φ, CCT, ΔE) com exportação, e histórico de passos com desfazer e refazer |
| Barra de estado | Unidade do eixo, grandeza, estado da correção, S/N estimada da seleção e tempo do último cálculo |

As metas de desempenho, a validar nos spikes F6-4 e F6-5, são: abrir 50 espectros de 4.000 pontos em menos de 1 s, recalcular a cor de 100 espectros em menos de 200 ms, ajustar um biexponencial de 1.000 canais em menos de 100 ms com o motor TS/WASM e desenhar uma matriz de temperatura de 100 por 2.048 em menos de 300 ms. A paleta das séries é a Okabe–Ito, com marcadores além da cor; a cor desenhada para uma cromaticidade vem sempre com x e y em texto; e as setas do teclado movem a janela de integração em passos de 1 nm ou 1 cm⁻¹, com Shift para 10.

### Testes e critérios de aceite

Os testes do módulo seguem a pirâmide da seção 19 e a regra de oráculo do plano: cada número de teste vem de uma conta independente (fórmula fechada, NumPy ou SciPy) ou de um arquivo real com resultado conhecido, e nenhum limiar é afrouxado para um teste passar sem registro de decisão (ADR, seção 20). Os números desta seção são de melhor caso (modelo exato, sem erro sistemático): servem de piso para os critérios e não os provam com dados reais. Nada abaixo declara o módulo validado; a coluna de critério diz o que será medido e a meta inicial, que o spike correspondente calibra. Para incertezas o critério é de cobertura: em 1.000 repetições sintéticas com ruído, o valor verdadeiro cai dentro de 3σ declarado em pelo menos 98% dos casos (hipótese, a calibrar).

| Família | O que testa | Oráculo | Critério (meta inicial) |
| --- | --- | --- | --- |
| Leitura | Texto de espectros e de decaimentos (duas e três colunas, IRF em arquivo) e, com amostra, `.ptu`, `.phu`, `.sdt`, `.fs` e arquivos dos programas dos equipamentos | Arquivos reais (F6-1), arquivos sintéticos escritos pelo próprio teste e um segundo leitor (os programas de demonstração da PicoQuant, para `.ptu` e `.phu`) | Pontos, eixo e campos idênticos aos do segundo leitor; campo ausente vira “desconhecido”; eixo decrescente é invertido com aviso; arquivo truncado ou com cabeçalho errado dá erro legível, sem travar (fuzzing, seção 19) |
| Eixos e unidades | nm, cm⁻¹ e eV, ar e vácuo, Jacobiano, grandeza | Fórmulas fechadas, tabelas da subseção de eixos e um segundo cálculo (F6-2) | Ida e volta a 10⁻¹²; tabelas e exemplos da subseção de eixos (deslocamentos, área com e sem Jacobiano, Edlén) reproduzidos até a casa impressa, com Edlén a conferir; área conservada a 10⁻⁶ ao trocar de eixo com Jacobiano em grade fina |
| Correções | Resposta, lâmpada, branco, filtro interno, Raman e segunda ordem | Fórmulas fechadas e as tabelas de Raman e de segunda ordem da seção | Multiplicação das curvas exata a 10⁻¹²; posições de Raman e de segunda ordem a 0,01 nm; nenhuma correção sem passo no histórico; selo “corrigido” ou “bruto” sempre coerente com o histórico |
| Bandas e razões | Ajuste de bandas, picos e razões com incerteza | Gaussianas e lorentzianas sintéticas com ruído conhecido; Monte Carlo | Razão covariância ÷ simulação entre 0,9 e 1,1 com 600 repetições (medido: 0,92 a 1,04 para a posição); cobertura de 3σ; tabelas de precisão (S/N de 10 a 300) e de dubletos reproduzidas; R do Eu³⁺ em 3,875 (fótons) e 3,746 (energia) |
| Cor | x, y, u′, v′, CCT, Duv e λd | Áreas da tabela CIE, branco E, pontos publicados do contorno espectral e do corpo negro, colour-science como segundo cálculo | Áreas de 106,87, 106,86 e 106,89 até a casa impressa; branco E em x = y = 1/3 a 10⁻⁴; contorno a 10⁻⁴; tabela de CCT e Duv reproduzida (diferença de McCamy de −2,7 a +8,1 K entre 2.700 e 6.500 K); guardas de CCT e de λd disparando nos casos de teste |
| Decaimentos | Estimadores, reconvolução, modelos e período | Sintéticos com τ conhecido, limite de Cramér–Rao e tabelas da seção | Poisson com viés até 0,5% e dispersão até 1,2 vez o limite de Cramér–Rao (medido: 5,4 contra 5,65% com 10 contagens no pico, e 0,2 contra 0,18% com 10.000); tabelas de IRF, de biexponencial e de estirada reproduzidas; cobertura de 3σ para o τ médio por intensidade |
| Rendimento | Absoluto, relativo e eficiência de lantanídeos | Álgebra com modelo ideal e Monte Carlo | Φ do modelo ideal a 10⁻¹²; incerteza propagada igual à de Monte Carlo (razão entre 0,9 e 1,1); tabelas de A e de erro da razão reproduzidas; entrada sem incerteza dá “incerteza não propagada” |
| Temperatura | Arrhenius, Mott–Seitz, FIR e janelas | Fórmulas fechadas e sintéticos | Tabelas de Sr e δT reproduzidas até a casa impressa; tabela de identificabilidade reproduzida dentro da variação entre rodadas; aviso quando I(Tmax) fica acima de I0 / 2; regra FWHM / ΔE abaixo de 0,3 nos casos de teste |
| Níveis | Contagem de componentes, Ek e populações | Tabela de contagens e fórmula de Boltzmann | Contagem exata (2J + 1 e J + 1/2); populações até a casa impressa; conversão entre K, cm⁻¹ e eV a 10⁻¹² |
| Propriedades | Invariantes com entradas aleatórias | Escala de intensidade, troca de eixo, de unidade de T e deslocamento do tempo | 1.000 casos por propriedade: multiplicar o espectro por k multiplica as áreas por k e não muda posições, razões nem cor; trocar nm por cm⁻¹ com Jacobiano conserva a área; K e °C dão o mesmo ajuste; deslocar o tempo por δ desloca t0 e não muda τ |
| Reprodutibilidade | Receita → valores e espectro | Hash do vetor de saída | Idêntico na mesma plataforma; 10⁻¹² relativo entre plataformas nos passos de processamento e 10⁻⁹ nos ajustes de decaimento (a medir no F6-5) |
| Visual | Figuras de referência | SVG de referência | Método e tolerância definidos na seção 19 |
| Desempenho | Metas da seção Interface do módulo | Benchmark na máquina de referência | Tabela de metas (F6-4 e F6-5) |

**Figuras de referência.** A seção 19 testa as quatro predefinições de figura da seção 8; a Luminescência acrescenta três figuras de referência, todas sintéticas e geradas pelo próprio teste (nenhum dado de terceiros no repositório):

1. O espectro de teste de Eu³⁺ da subseção Cor CIE 1931, com S/N = 100, eixo duplo (nm embaixo e cm⁻¹ em cima), a razão R com a incerteza anotada e, num quadro interno, o diagrama de cromaticidade com o ponto marcado e x e y em texto (predefinição “Emissão com eixo duplo e cromaticidade”).
2. Decaimento biexponencial sintético em ns (valores de teste: τ1 = 2 ns, τ2 = 10 ns, fração de amplitude 0,5, IRF gaussiana de 0,2 ns de FWHM, pico de 10⁴ contagens, ruído de Poisson), em escala logarítmica, com o ajuste por reconvolução sobreposto, a IRF em traço fino, os resíduos ponderados no painel abaixo e o τ médio por intensidade anotado (predefinição “Decaimento com ajuste e resíduos”).
3. Calibração de termometria (valores de teste: ΔE = 800 cm⁻¹, 12 temperaturas de 150 a 500 K, S/N = 100 em cada banda): ln FIR contra 1/T com o ajuste e, no painel abaixo, δT em função de T como faixa sombreada (predefinição “Termometria com faixa de δT”).

**Regra de redação.** O texto do app sobre a leitura de arquivos de fabricante, sobre a exatidão da cor (tabela CIE e regras de CCT), sobre a equivalência dos ajustes de decaimento com os programas dos fabricantes, sobre o rendimento quântico e sobre a termometria fica preso aos relatórios dos spikes F6-1, F6-2, F6-5, F6-6 e F6-7, como o texto do Magnetismo fica preso ao relatório do F3-7, o do RMN aos relatórios dos F4-1, F4-3 e F4-7 e o do EPR aos dos F5-1, F5-4, F5-6 e F5-7 (regra de redação da seção 19): sem relatório publicado, o app diz “não verificado”.

### Entrega por marcos

A Fase 6 entrega em três marcos; cada um fecha com os spikes que o alimentam (subseção seguinte) e vira uma versão do módulo `plotfast.lum` (versionamento por módulo, seção 20). As etapas da trilha entram assim: Importar, Corrigir, Bandas e Cor no 6.1; Decaimentos e Rendimento no 6.2; Temperatura e Níveis no 6.3; Figura em todos. Os três marcos formam o módulo pedido. O 6.3 é o último e pode ser adiado, sem bloquear as fases seguintes, se o usuário preferir fechar antes os extras e a integração com o Google Drive (decisão 7); o efeito que a decisão registra é que a ponte dos níveis de Stark para o Magnetismo acompanha o 6.3.

#### Marco 6.1 — Do espectro à figura

**Entra.**

- Leitores: texto de espectros (emissão, excitação, matriz de excitação e emissão, séries de temperatura e de concentração) e os formatos de espectrofluorímetro que tiverem amostra, com relatório de leitura (campos lidos, ignorados e “desconhecidos”, avisos) e fuzzing. A ficha da medição mostra os campos do leitor, e nada é deduzido do nome do arquivo.
- Eixos: nm, cm⁻¹ e eV com eixo duplo, Jacobiano ao trocar de eixo, grandeza (fótons ou energia) declarada, ar ou vácuo e constantes versionadas (CODATA 2018 e 2022, apêndice F).
- Correções como passos do histórico: resposta da emissão, lâmpada e referência, branco, marcadores e máscara de Rayleigh, de Raman e de segunda ordem, e o aviso de filtro interno; selo “corrigido” ou “bruto” em cada espectro.
- Bandas e picos: ajuste em cm⁻¹ com o dado no eixo nativo, áreas e razões com incerteza, régua de transições de lantanídeos (o PlotFast sugere e o usuário confirma) e mapa de calor da matriz de excitação e emissão.
- Cor CIE 1931 de 2°: x, y, u′, v′, CCT, Duv e λd com as regras de guarda e o diagrama de cromaticidade, com a tabela CIE embutida conforme o F6-2.
- Figura com a predefinição “Emissão com eixo duplo e cromaticidade”, passos, receitas e parágrafo de Métodos.

**Pronto quando.**

- Um arquivo de espectro vira figura de artigo em SVG e PDF, com eixo duplo e a cor com x e y em texto, sem passar por outro programa, e um usuário que nunca viu o módulo faz isso em até 10 minutos, observado em três pessoas (hipótese).
- A leitura fica idêntica à de um segundo leitor em pelo menos cinco arquivos reais, de pelo menos dois equipamentos, ou a diferença é explicada e registrada (F6-1).
- As tabelas de eixo, de correção, de precisão de bandas e de cor passam nos testes, e a tabela CIE tem fonte e condições de uso anotadas (F6-2).
- O espectro corrigido pelo PlotFast coincide com o do programa do equipamento dentro da tolerância fixada no F6-3, ou a diferença é explicada.
- O parágrafo de Métodos cita eixo, grandeza, correções aplicadas (com os arquivos de correção), observador e a versão do app.
- As metas de abertura (50 espectros em 1 s) e de cor (100 espectros em 200 ms) são atendidas, e a figura de referência 1 passa na regressão visual.

#### Marco 6.2 — Decaimentos e rendimento quântico

**Entra.**

- Leitor de decaimentos: texto de duas e de três colunas com a IRF em arquivo e, só com amostra real, os formatos de equipamento (`.phu`, `.ptu`, `.sdt` e `.fs`), com largura do canal, janela, repetição e polaridade.
- Modelos mono, bi e triexponencial, estirada, subida e decaimento; reconvolução com a IRF e deslocamento livre; estimador de Poisson por padrão e mínimos quadrados ponderados para sinal analógico; fundo, janela de ajuste e termo periódico; avisos de empilhamento, de período e de número de componentes; τ médio por intensidade como resumo robusto.
- Rendimento quântico: absoluto (três medidas, com incerteza por Monte Carlo), relativo a um padrão (tabela editável, sem valores embutidos sem fonte) e eficiência intrínseca de lantanídeos, com os campos guardados descritos na subseção.
- Figura com a predefinição “Decaimento com ajuste e resíduos”.
- Fora do marco: ajuste global em vários comprimentos de onda, espectros associados ao decaimento e espectros resolvidos no tempo (backlog, seção 22; decisão 8).

**Pronto quando.**

- As tabelas de estimadores, de IRF e de biexponencial passam nos testes, as tolerâncias do otimizador ficam registradas e o motor (TS/WASM ou nativo) é decidido pelos tempos medidos (F6-5).
- Em pelo menos dois de três decaimentos reais, o τ ajustado concorda, dentro das incertezas declaradas, com o resultado do programa que o laboratório já usa (hipótese, F6-5); sem esse resultado, o texto do app diz “não verificado”.
- O rendimento absoluto de um padrão de valor conhecido sai dentro da incerteza propagada em pelo menos dois de três casos (hipótese, F6-6), e o relativo concorda com o absoluto dentro das incertezas.
- A álgebra do rendimento passa com o modelo ideal, e a fórmula de lantanídeos tem a constante conferida ou retirada (F6-6).
- A meta de ajuste biexponencial (100 ms para 1.000 canais) é atendida, e a figura de referência 2 passa na regressão visual.

#### Marco 6.3 — Temperatura, termometria e níveis de Stark

**Entra.**

- Séries de temperatura: matriz e trajetórias de intensidade, posição e largura, normalização explícita, subida e descida em rotas separadas, temperatura de ajuste e lida.
- Extinção térmica: Arrhenius, dois canais, Mott–Seitz para τ(T) e T50, com o aviso de identificabilidade.
- Termometria por FIR: calibração de ln FIR contra 1/T, Sa, Sr, δT e repetibilidade, regra de janelas e avisos (correção de resposta, integração e potência, autoaquecimento).
- Níveis: contagem de componentes, energias Ek, bandas quentes pela dependência de T, largura de banda do instrumento contra largura ajustada e a lista exportável para o Magnetismo, com a sobreposição à escada de Orbach (seção 13).
- Figura com a predefinição “Termometria com faixa de δT”.

**Pronto quando.**

- As tabelas de Sr, de δT, de identificabilidade, de janelas e de populações passam nos testes.
- Uma série real de pelo menos 10 temperaturas dá ΔE com incerteza e δT(T), e o ΔE da calibração concorda com o espectroscópico dentro das incertezas, ou o app marca o par como fora de equilíbrio ou contaminado (F6-7).
- A lista de níveis de um composto de teste de Eu³⁺ ou Tb³⁺ a baixa temperatura tem contagem compatível com a tabela (ou a diferença explicada), e a sobreposição aparece no Magnetismo com a conversão entre K e cm⁻¹ correta (F6-8).
- A meta da matriz de temperatura (100 por 2.048 em 300 ms) é atendida, e a figura de referência 3 passa na regressão visual.

### Spikes da Fase 6

| Spike | Pergunta e método | Pronto quando |
| --- | --- | --- |
| F6-1 | Os leitores leem o que os equipamentos gravam? Ler arquivos de texto exportados de pelo menos dois espectrofluorímetros e de dois sistemas de decaimento, conferir cada campo contra o manual do equipamento, comparar `.ptu` e `.phu` com os programas de demonstração da PicoQuant e anotar a licença do repositório; decidir o tratamento de eixo decrescente, de comprimento de onda no ar ou no vácuo, de unidade do sinal, de saturação, de canais repetidos e de IRF em arquivo separado; conferir o que o Fluoracle, o DAS6, o EasyLife e o DecayFit exportam | Leitura idêntica à de um segundo leitor em pelo menos cinco arquivos; tabela de campos (nome, tipo, unidade, fonte) sem “a conferir”; comportamento definido e testado para unidade desconhecida, eixo decrescente, saturação e arquivo truncado; limite de saturação de cada detector registrado; licença de cada leitor de teste anotada |
| F6-2 | Os eixos, as constantes e a cor estão certos? Conferir as constantes (CODATA 2018 e 2022) contra as páginas do NIST (apêndice F.2); refazer com um segundo cálculo as tabelas de deslocamento, de área com Jacobiano e de Edlén (fórmula de 1966 e sua faixa de validade); conferir a tabela CIE 1931 contra a fonte oficial (CIE e CVRL) e as condições de uso para embutir no instalador; calcular x, y, CCT, Duv e λd também com colour-science (licença conferida) e comparar; confirmar na CIE 15 as regras de guarda de CCT e de λd e a faixa de McCamy | Tabela CIE com fonte e condições de uso anotadas, ou alternativa (arquivo do usuário ou baixado no primeiro uso); diferença entre as duas CODATA registrada (nenhuma nas contas desta seção, que só usam constantes exatas, apêndice F.4) e abaixo da incerteza usada; tabelas reproduzidas pelo segundo cálculo; regras de CCT, Duv e λd confirmadas ou trocadas |
| F6-3 | As correções valem em dados reais? Receber arquivos de correção de resposta e de lâmpada de pelo menos um equipamento; comparar o espectro corrigido pelo PlotFast com o do programa do equipamento; conferir na literatura os deslocamentos de Raman dos solventes (3.400 cm⁻¹ para a água é valor típico); medir o filtro interno em cinco diluições (A de 0,02 a 0,3) e fixar o limite de validade da fórmula; verificar a estrutura da lâmpada de xenônio sem referência | Espectro corrigido igual ao do programa do equipamento dentro de uma tolerância fixada no spike (meta inicial de 2%, hipótese a calibrar) ou diferença explicada; tabela de solventes com fonte; limite do filtro interno medido; formato e unidade dos arquivos de correção definidos |
| F6-4 | O ajuste de bandas é honesto em dados reais? Ajustar espectros reais de Eu³⁺, de Tb³⁺ e de uma banda larga com gaussianas em cm⁻¹ e em nm; comparar a covariância com a dispersão de ajustes simulados com o ruído real; testar a regra d ≥ w com dubletos reais; conferir a régua de lantanídeos contra o diagrama de Dieke e Binnemans (2015); medir a abertura de 50 espectros de 4.000 pontos | Razão covariância ÷ simulação entre 0,9 e 1,1 em dados reais, ou o aviso de erro de modelo disparado; regra d ≥ w confirmada ou trocada; régua conferida; meta de abertura medida |
| F6-5 | Os decaimentos ajustam bem e rápido? Reproduzir as tabelas de estimadores, de IRF, de Cramér–Rao e de exponencial estirada; ajustar decaimentos reais em ns e em ms e comparar com o programa que o laboratório usa; testar o termo periódico, o limite de empilhamento (1 a 5%) e o efeito de cor da IRF; fixar as tolerâncias do otimizador; medir o tempo do ajuste biexponencial de 1.000 canais no TS/WASM e no nativo | Viés e dispersão reproduzidos; τ concordando com o outro programa em pelo menos dois de três casos (hipótese); tolerâncias e motor decididos; meta de 100 ms medida; texto do app preso ao relatório |
| F6-6 | O rendimento quântico sai certo? Verificar a álgebra com o modelo ideal; medir um padrão de valor conhecido em três concentrações (A de 0,05 a 0,3), com esfera integradora e pelo método relativo; conferir de Mello, Wittmann e Friend (1997), a fórmula de lantanídeos e a constante AMD,0 (Werts e colaboradores, 2002); decidir o tratamento do branco e a grandeza (fótons ou energia) usada em cada artigo | Absoluto dentro da incerteza propagada em pelo menos dois de três casos (hipótese); relativo e absoluto concordando dentro das incertezas; constante e fórmula conferidas ou retiradas; padrões da tabela com valor, solvente e fonte; texto preso ao relatório |
| F6-7 | A termometria e a extinção funcionam em série real? Calibrar um par de bandas em pelo menos 10 temperaturas, com subida e descida e com potência variável; ajustar Arrhenius numa série que passe de T50; testar a regra de janelas (FWHM / ΔE abaixo de 0,3) e o aviso de I(Tmax) acima de I0 / 2 com bandas reais; medir a repetibilidade; conferir as figuras de mérito nas revisões de termometria | ΔE calibrado comparado com o espectroscópico; δT declarado compatível com a dispersão das repetições; limiares de janela e de aviso confirmados ou trocados; autoaquecimento verificado; nomenclatura das figuras de mérito conferida; texto preso ao relatório |
| F6-8 | Os níveis de Stark e a ponte funcionam? Ler as componentes de ⁷F₁ e ⁷F₂ do Eu³⁺ de um composto a baixa temperatura e comparar a contagem com a tabela e com a simetria do sítio; marcar as bandas quentes por uma série de temperatura; testar o limiar de largura de banda (1,5 vez); exportar a lista para o Magnetismo e sobrepor à escada de Orbach de um composto de Ueff conhecido; consultar PHI, SIMPRE e CONDON como referência de campo cristalino (a conferir) | Contagens compatíveis com a tabela e com a simetria, ou diferenças explicadas; bandas quentes marcadas pela dependência de T; limiar de largura de banda confirmado ou trocado; lista importada no Magnetismo com a conversão entre K e cm⁻¹ correta; decisão sobre o ajuste de campo cristalino registrada |

Cada spike termina com um relatório curto (pergunta, método, dados, resultado, decisão) em `docs/spikes/F6-x.md` e, quando muda o plano, com um ADR (seção 20). A ordem: o F6-1 e o F6-2 antes de começar o marco 6.1; o F6-3 e o F6-4 durante o 6.1, com os relatórios fechados antes do fim dele; o F6-5 e o F6-6 antes do 6.2; o F6-7 e o F6-8 antes do 6.3. Onde faltar amostra, o spike registra “sem amostra” e o app mantém “não verificado”.

### Amostras a pedir

As amostras alimentam do F6-1 ao F6-8. Quem contacta fabricantes e colegas é o usuário; o plano só prepara os pedidos (modelo de e-mail no apêndice, seção 25) e não contacta ninguém sem instrução. Dados não publicados ficam no repositório privado de dados (seção 19), e só dados com licença ou autorização escrita entram no repositório aberto. Concentrações, absorbâncias, índices de refração e temperaturas das medições são digitados ou confirmados pelo usuário, nunca tirados do nome do arquivo sem essa confirmação. Arquivos de exemplo distribuídos com programas de terceiros, se houver, só entram nos testes locais, com a licença conferida no F6-1.

| Amostra | Para quê | Spike | Quem fornece |
| --- | --- | --- | --- |
| Arquivos de texto exportados de emissão e de excitação de pelo menos dois espectrofluorímetros, com o cabeçalho completo | Campos, unidades, eixo, correção e saturação | F6-1 | O usuário e colegas |
| Um arquivo no formato próprio do programa de cada equipamento (Horiba, Edinburgh, outros), se existir | Leitores opcionais | F6-1 | O usuário, colegas e fabricantes |
| Matriz de excitação e emissão de uma solução, em texto | Mapa de calor e marcadores de espalhamento | F6-1, F6-3 | O usuário |
| Decaimentos em ns (TCSPC) e em ms (MCS), em texto e, se existirem, em `.phu`, `.ptu`, `.sdt` ou `.fs`, com a IRF correspondente | Leitor de decaimentos e ajuste | F6-1, F6-5 | O usuário e colegas |
| Arquivos de correção de resposta da emissão e de lâmpada, e o mesmo espectro bruto e corrigido pelo programa do equipamento | Correções | F6-3 | O usuário |
| Uma amostra em cinco diluições, com absorbância de 0,02 a 0,3, e o espectro de absorção de cada uma | Filtro interno | F6-3 | O usuário |
| Os solventes usados no laboratório (água, etanol, outros) em branco, excitados em dois comprimentos de onda | Raman e segunda ordem | F6-3 | O usuário |
| Complexos de Eu³⁺ e de Tb³⁺, em pó e em solução, medidos com duas ou mais larguras de fenda | Bandas, razão R, régua e cor | F6-2, F6-4 | O usuário |
| Espectro de uma banda larga (orgânica, por exemplo) com S/N conhecida | Bandas largas e eixo de energia | F6-4 | O usuário |
| Padrões de rendimento quântico escolhidos pelo usuário (valor, solvente e fonte), em três concentrações, e as três medidas da esfera integradora (a, b e c) de pelo menos um deles | Rendimento absoluto e relativo | F6-6 | O usuário |
| Um complexo de Eu³⁺ com tempo de vida e espectro completo (todas as transições ⁵D₀ → ⁷F) | Eficiência intrínseca | F6-6 | O usuário |
| Série de temperatura de um material termométrico (pelo menos 10 temperaturas, subida e descida), com o arquivo do criostato (temperatura de ajuste e lida) | Termometria e extinção | F6-7 | O usuário |
| A mesma amostra numa temperatura, com a potência de excitação variável (pelo menos cinco valores) | Autoaquecimento | F6-7 | O usuário |
| Emissão de um composto de Eu³⁺ ou de Tb³⁺ a baixa temperatura (10 a 77 K) e a série até 300 K, com os dados de Magnetismo AC (Ueff) do mesmo composto, se existirem | Níveis de Stark, bandas quentes e ponte | F6-8 | O usuário e colaboradores |
| Um arquivo de cada outro fabricante usado por colaboradores | Leitores opcionais | F6-1 | Colegas ou fabricantes |

### Riscos e pendências de conferência

| Risco | Efeito | Mitigação |
| --- | --- | --- |
| Formatos de equipamento (`.ptu`, `.phu`, `.sdt`, `.fs`, exportações de texto) diferentes do esperado ou variáveis entre equipamentos | Falha de leitura, eixo ou escala errados | Leitor guiado por parâmetros, que para no campo que falta; relatório de leitura; fuzzing; só entram com amostra real; texto como caminho aberto (F6-1) |
| Eixo ou grandeza trocados (nm no ar contra vácuo, fótons contra energia, Jacobiano esquecido) | Razões, áreas e cores erradas; a razão R do Eu³⁺ muda 3,3% entre fótons e energia | Selo de eixo e de grandeza em cada espectro; Jacobiano ao trocar de eixo; modelo no eixo físico; “desconhecido” no lugar de suposição (F6-2) |
| Correção aplicada em silêncio, aplicada duas vezes ou esquecida | Espectro corrigido tomado por bruto, ou o contrário | Correções são passos do histórico; selo “corrigido” ou “bruto”; nada aplicado sem o usuário; arquivo de correção citado nos Métodos (F6-3) |
| Filtro interno e reabsorção não percebidos | Razões de bandas e rendimentos distorcidos | Aviso por absorbância; fórmula aproximada com limite de validade marcado; recomendação de diluir (F6-3) |
| Tabela CIE com condições de uso incertas ou valor digitado errado | Impedimento de embutir a tabela ou cor deslocada | Dois cálculos independentes; áreas e pontos do contorno espectral como testes; alternativa de arquivo do usuário (F6-2) |
| CCT, Duv ou λd enganosos para linhas estreitas | Número sem sentido apresentado como descrição da cor | Regras de guarda (limite de Duv em valor absoluto e faixa de CCT; λd pouco confiável nos extremos); x e y sempre em texto; sRGB só como ilustração (F6-2) |
| Ajuste de decaimento não identificável (τ1, τ2 e f) ou com otimizador frouxo | τ falso com ar de confiável; a incerteza saiu 4,6 vezes maior com as tolerâncias padrão de um otimizador, na simulação | τ médio por intensidade como resumo robusto; tabela de Cramér–Rao; aviso “o número de componentes não prova o número de espécies emissoras”; tolerâncias registradas (F6-5) |
| IRF mal medida, janela curta ou período menor que 5 τ | Viés em τ | Avisos de IRF, de janela e de período; termo periódico; reconvolução com deslocamento livre (F6-5) |
| Rendimento quântico com absorção baixa ou padrão sem fonte | Incerteza enorme ou valor errado | Orçamento de incerteza; aviso para A baixa; tabela de padrões editável, sem valor embutido sem fonte; texto preso ao F6-6 |
| Termometria com autoaquecimento, defasagem térmica ou janelas sobrepostas | Temperatura lida errada em vários kelvins | Procedimento de calibração; regra FWHM / ΔE abaixo de 0,3; avisos de potência e de integração; texto preso ao F6-7 |
| Extinção térmica ajustada sem passar de T50 | Ea e A sem sentido | Aviso de identificabilidade; T50 relatado junto (F6-7) |
| Incertezas subestimadas (ruído ideal, sem correlação entre bandas, erro de modelo) | Barras de erro otimistas | Números da seção tratados como piso; cobertura de 3σ nos testes; aviso de erro de modelo (F6-4) |
| Níveis de Stark mal lidos (componente escondida, banda quente tomada por nível) | Escada errada comparada com o Orbach | Bandas quentes marcadas pela temperatura; largura de banda contra largura ajustada; comparação tratada como indício, não prova (F6-8) |
| Tabelas editáveis (padrões de rendimento, deslocamentos de Raman, régua de íons) desatualizadas ou digitadas errado | Valores deslocados | Versão e fonte em cada tabela; “a conferir” até os spikes; histórico das edições |
| Escopo: a Luminescência completa (global, TRES, anisotropia, Judd–Ofelt, campo cristalino) é enorme | Atraso | Três marcos usáveis; extras no backlog da seção 22; o 6.3 pode ser adiado |

**Pendências de conferência** (tudo o que a seção marcou “a conferir”, com o lugar onde se resolve):

- No F6-1: o que o Fluoracle, o DAS6, o EasyLife e o DecayFit exportam; a licença do repositório da PicoQuant e a variação de formato entre equipamentos; os formatos `.sdt` e `.fs` (se o `.fs` guarda decaimentos) e a exportação de texto da Horiba; o limite de saturação de cada detector.
- No F6-2: os valores das constantes de 2018 e de 2022 nas páginas do NIST (apêndice F.2); a fórmula de Edlén de 1966 para o ar padrão e sua faixa; as condições de uso da tabela CIE e a licença do ColorPy (a do colour-science, BSD de 3 cláusulas, foi lida em 29/11/2026: apêndice H.5); a faixa de validade de McCamy e as regras de guarda de CCT e de Duv (CIE 15); a regra de λd; o limiar de 1% nas bordas do espectro truncado; Wyman, Sloan e Shirley (2013) como aproximação rejeitada.
- No F6-3: o deslocamento de Raman da água (3.400 cm⁻¹, valor típico) e a tabela editável de solventes; o limite de validade da fórmula de filtro interno e a absorbância de cerca de 0,1 (Lakowicz); a estrutura da lâmpada de xenônio sem referência; o exemplo de excitação em 350 nm com pico em 700 nm (Eu³⁺ e Cr³⁺).
- No F6-4: a prática de ajustar bandas largas em energia; a leitura de R do Eu³⁺ como assimetria do sítio; as faixas da régua de lantanídeos (diagrama de Dieke; Binnemans, 2015); a regra d ≥ w com dados reais.
- No F6-5: o efeito de cor da IRF; a regra de período acima de 5 τ e o termo periódico (período vindo do cabeçalho); a faixa de empilhamento de 1 a 5%; as tolerâncias do otimizador; as definições dos τ médios.
- No F6-6: de Mello, Wittmann e Friend (1997); Werts e colaboradores (2002) e a constante AMD,0 = 14,65 s⁻¹; a subtração do branco; a fórmula simplificada com excitação indireta; os limites de A de 0,05 e 0,1; os valores e solventes dos padrões (Brouwer, 2011, IUPAC); a grandeza (fótons ou energia) usada em cada artigo.
- No F6-7: a nomenclatura das figuras de mérito nas revisões de termometria (Brites e colaboradores); o espaçamento entre ²H₁₁/₂ e ⁴S₃/₂ do Er³⁺; o limite de autoaquecimento; os limiares da regra de janelas (FWHM / ΔE abaixo de 0,3) e do aviso de T50.
- No F6-8: a contagem de componentes e as regras de seleção que escondem a componente de maior número de onda; a simetria do sítio pela contagem de ⁵D₀ → ⁷F₁; o limiar de 1,5 vez para largura limitada pelo instrumento; a relação entre Ueff e o primeiro nível excitado; PHI, SIMPRE e CONDON.
- Em todos os marcos: as metas de desempenho da subseção Interface do módulo e as hipóteses de aceite (10 minutos, dois de três casos, cobertura de 98%).
- Deduções minhas, sem fonte externa e com teste numérico: o modelo escrito em cm⁻¹ e levado ao eixo do dado multiplicando por 10⁷/λ²; a escala da precisão com a raiz do número de pontos (não medida); a regra de λd pouco confiável abaixo de 450 nm e acima de 645 nm; a diferença do τ médio por amplitude vinda da cauda extrapolada; o piso de 5 τ para o período; o pior caso de 1% e 2% de incerteza nas integrais do rendimento; o fator λ de excitação ÷ λ de emissão entre fótons e energia; a identificação de bandas quentes pela inclinação de ln(razão); a regra de janelas e o aviso de T50; as curvas de I(T) e de τ(T) iguais quando a excitação não varia; o mínimo de 10 temperaturas; o limiar de 1,5 vez para a largura de banda.
- Citações a verificar antes de qualquer publicação: de Mello, Wittmann e Friend (1997); Werts, Jukes e Verhoeven (2002); Brites e colaboradores; Binnemans (2015); McCamy (1992); Brouwer (2011); Lakowicz; Wyman, Sloan e Shirley (2013); Edlén (1966); o diagrama de Dieke.

### Decisões do usuário

| Nº | Decisão | Minha recomendação | Quando |
| --- | --- | --- | --- |
| 1 | Espectrofluorímetros e sistemas de decaimento do laboratório e dos colaboradores, e quem fornece os arquivos | Começar pelo texto exportado de duas colunas e pelo que o laboratório já usa; os formatos de equipamento entram com amostra | Antes do F6-1 |
| 2 | Formatos de decaimento de equipamento (PicoQuant `.phu` e `.ptu`, Becker e Hickl `.sdt`, Edinburgh `.fs`): quais valem o esforço | Só com amostra e a pedido do usuário; histogramas antes das marcas de tempo (`.ptu`); o texto de duas e de três colunas é o caminho aberto | Antes do marco 6.2 |
| 3 | Aplicações e íons prioritários | Emissão, cor e decaimentos servem a qualquer emissor; a régua e os níveis de Stark são de lantanídeos, começando por Eu³⁺ e Tb³⁺ e seguindo (Dy³⁺, Er³⁺, Yb³⁺, Nd³⁺) na ordem de uso do laboratório | Antes do F6-4 |
| 4 | Rendimento quântico: absoluto (esfera integradora), relativo ou ambos, e quais padrões | Absoluto se o laboratório tem a esfera; relativo com os padrões que o laboratório já usa, com valor, solvente e fonte anotados pelo usuário (o app não traz valores de fábrica) | Antes do F6-6 |
| 5 | Termometria: sistema-alvo, par de bandas, faixa de temperatura, criostato e figuras de mérito | Definir sistema e faixa com o usuário; calibração com termômetro independente; Sa, Sr, δT e repetibilidade como figuras de mérito (nomenclatura a conferir no F6-7) | Antes do F6-7 |
| 6 | Níveis de Stark: só visualização e ponte com o Magnetismo, ou também ajuste de campo cristalino | Só visualização e ponte; o ajuste de campo cristalino fica no backlog, com PHI, SIMPRE e CONDON como referência (a conferir no F6-8) | Antes do F6-8 |
| 7 | Prioridade do marco 6.3 diante dos extras (seção 17) e do Google Drive (seção 18) | Fazer o 6.1 e o 6.2 antes; o 6.3 vem logo depois, mas pode ser adiado se o uso do laboratório pedir os extras ou o Drive primeiro, com a ponte de Stark adiada junto | No fim do 6.2 |
| 8 | Fora do plano: ajuste global e espectros associados ao decaimento (DAS), espectros resolvidos no tempo (TRES), PARAFAC de matrizes de excitação e emissão, anisotropia, Judd–Ofelt, CRI, TM-30 e observador de 10° | Confirmar a exclusão; vão para o backlog da seção 22 com a razão e voltam a ser avaliados depois da Fase 6, conforme o uso | Na aprovação do plano |
| 9 | Dados de teste: privados ou públicos, e quem fornece os arquivos | Privados por padrão; públicos só com autorização escrita; o repositório aberto só com dados sintéticos | Antes do F6-1 |

As decisões 1 a 9 entram na seção 24, com as dos outros módulos. A seção 16 termina aqui.

## 17. Extras: recursos transversais e módulos opcionais

**Recomendo tratar os extras em duas camadas, com ritmos diferentes.** A camada 1 reúne recursos transversais, que não medem nada de novo: montam, comparam e exportam o que os módulos do núcleo já produzem (ficha de caracterização da amostra numa página só, tabela de resultados do projeto, gerador de Métodos e referências, dados-fonte de cada figura, pacote FAIR, calculadoras do pesquisador e, mais tarde, Python opcional). Entram aos poucos a partir do fim da Fase 2, porque dependem de resultados que os módulos já publiquem. A camada 2 reúne módulos de técnica (UV-Vis, eletroquímica, sorção de gases, calor específico, Raman, ampliação do TG-DTA com DSC e cinética, espectrometria de massas, Mössbauer e XPS) e só começa depois que o usuário disser quais técnicas o grupo usa de verdade (decisão 1) e o módulo passar pelo critério de entrada. A ordem de prioridade da camada 2 é dedução minha, tirada do perfil de química de coordenação e de magnetismo molecular que os módulos do plano já refletem.

O que não repito aqui: o digitalizador de gráficos, o modo comparação, as versões de processamento lado a lado e os exemplos para aprender já estão na seção 11. Os módulos extras seguem o mesmo molde dos módulos do núcleo (manifesto, leitores, análises, interface e testes; seções 6, 7 e 19).

### Camada 1: recursos transversais

#### Ficha de caracterização da amostra

A ficha é a página que o pesquisador anexa ao relatório ou leva ao orientador: o que o projeto sabe sobre uma amostra, numa folha A4, com cada número ligado ao passo que o produziu (seção 5). Ela não calcula nada novo, só monta. Por isso é barata de construir e, principalmente, auditável.

| Região | Conteúdo | Regra |
| --- | --- | --- |
| Cabeçalho | Nome e código da amostra, fórmula, massa e massa molar como o usuário digitou, data, responsável e projeto | Campo vazio vira “—”; nada vem do nome do arquivo nem do cabeçalho do arquivo bruto |
| Grade de técnicas | Um bloco por técnica com medição: miniatura da figura de referência e de 3 a 6 resultados-chave (nome, valor, incerteza, unidade) | Ordem e visibilidade dos blocos editáveis; técnica sem medição não aparece |
| Notas e avisos | Avisos disparados nas análises que alimentam a ficha (dado bruto sem correção, “não verificado”, parâmetro mal determinado) | Cada aviso cita o passo de origem |
| Rodapé | Hash do projeto, versão do app e de cada módulo, data de geração | Permite reproduzir a ficha |

Cada módulo declara no manifesto (seção 6) o que oferece à ficha: a lista de resultados-chave (identificador, nome, unidade e o campo do relatório de análise de onde vem) e a figura de referência. O usuário fixa na ficha o resultado que vale, por um botão “Fixar na ficha” no relatório da análise. Sem fixar, a ficha mostra “—” e uma dica. Eu nunca escolho entre duas análises do mesmo tipo (qual janela de Tauc, qual faixa de BET, qual modelo de decaimento), porque a escolha é científica e fica com o usuário.

| Técnica | Exemplos de resultados-chave (a lista final vem do manifesto de cada módulo) |
| --- | --- |
| IV | Bandas marcadas pelo usuário, com número de onda e atribuição |
| TG-DTA | Etapas de perda de massa (início, pico e Δm em %) e resíduo em % |
| DRX | Posições e distâncias d dos picos, tamanho de cristalito com o fator de forma anotado, concordância com o padrão calculado de uma CIF, quando houver |
| Magnetismo | χT a 300 K, constante de Curie e θ, J e g dos ajustes, Ueff e τ0 do AC |
| RMN | Deslocamentos, integrais e constantes J, com solvente e referência |
| EPR | Valores g e A, largura de linha, frequência e temperatura |
| Luminescência | λmax, tempo de vida médio, rendimento quântico, coordenadas x e y, calibração de temperatura |
| Extras (camada 2) | Entram pelo mesmo contrato quando o módulo existir (λmax e ε; Eg com expoente e janela; área BET com faixa e C) |

Regras da ficha:

- **Faltou valor, aparece “—”.** Nunca zero. Incerteza ausente aparece como “desconhecida”.
- **Massa, massa molar e fórmula são as que o usuário digitou.** O app não infere nenhuma das três, em nenhum módulo.
- **Todo número leva à origem.** O mouse mostra análise, passo, versão do módulo e data; o clique abre o passo no histórico.
- **Avisos acompanham o número.** “Não verificado” e os avisos das análises vão para as notas da própria ficha, sem filtro e sem nota final.
- **A ficha descreve, não avalia.** Nada de selo de qualidade nem de pontuação.
- **A ficha viva reflete o estado atual; a exportada é uma foto.** O arquivo exportado leva o hash do projeto e não muda se o projeto mudar depois.

Saídas: PDF A4 (retrato ou paisagem) com texto selecionável, SVG editável e PNG, mais os resultados em CSV e JSON (uma linha por resultado: amostra, técnica, resultado, valor, incerteza, unidade, origem), que alimentam a tabela de resultados. O lote gera uma ficha por amostra num só PDF e uma tabela comparativa. O layout (blocos, ordem, idioma) vira um preset `.plotfast-preset.json` do tipo “ficha”, e os rótulos saem em português e em inglês.

| Critério | Teste |
| --- | --- |
| Valor ausente | Projeto de teste com amostra sem massa e sem incerteza: a ficha mostra “—” e “desconhecida”, e o texto extraído do PDF não traz “0” no lugar |
| Origem | Um teste percorre todos os números da ficha de exemplo e confere que cada um leva a um passo existente, com o mesmo valor |
| Repetibilidade | Duas gerações do mesmo projeto, com a data fixada, dão o mesmo texto extraído do PDF e o mesmo SVG |
| Regressão visual | Figura de referência “Ficha de caracterização (A4)”, com uma amostra de cinco técnicas, comparada com tolerância fixada (seção 19) |
| Lote | 20 amostras geram 20 páginas; meta de 30 s no total (hipótese a calibrar no spike FE-1) |
| Texto do PDF | Ordem de leitura correta e texto selecionável, sem imagem de texto |

#### Tabela de resultados do projeto

A tabela de resultados é a ficha vista na vertical: uma linha por amostra e uma coluna por resultado fixado, alimentada pelo mesmo contrato do manifesto. Serve para comparar séries (o resíduo do TG contra o substituinte, ou Ueff contra a distância entre os íons, por exemplo) e fecha o laço com a seção 11: um clique envia duas colunas ao Plot genérico, com barras de erro quando a incerteza é conhecida.

- Cada coluna tem uma unidade. Um valor em outra unidade aparece convertido, com marcador, só quando a conversão é exata e declarada (K e cm⁻¹, por exemplo); nos demais casos entra sem conversão e com aviso.
- Célula vazia é “—”, e a incerteza ausente aparece como “desconhecida” ao passar o mouse.
- A origem de cada célula é a mesma da ficha (passo, módulo e versão).
- Ordenar, filtrar e agrupar por campos da amostra (série, tratamento, data); copiar como texto, CSV ou XLSX (biblioteca de planilha a conferir no FE-2).
- Sem médias automáticas: se o usuário agrupar réplicas, a tabela mostra média, desvio e n, com o rótulo “média de n medições” e sem ponderação escondida.

#### Gerador de Métodos e referências

Todo artigo repete o mesmo parágrafo de métodos, e é nele que mais se erra o que foi de fato feito (janela, expoente, versão do programa). O gerador escreve o parágrafo a partir do histórico da figura ou da amostra e só escreve o que o histórico prova.

| Entrada | Origem | Saída |
| --- | --- | --- |
| Instrumento, condições e preparo | Campos digitados pelo usuário na medição e na amostra; o que falta fica como “\[preencher: …\]” | Frases com lacunas visíveis |
| Processamento | Passos do histórico (correção de fundo, suavização, normalização, referência de eixo), com os parâmetros | Uma frase por passo, na ordem |
| Ajustes | Modelo, solver e versão (por exemplo, Ceres 2.1.0 no motor nativo), pesos, método de incerteza (seção 9) e faixa ajustada | “Ajustado por mínimos quadrados não lineares, com incertezas pela matriz de covariância”, por exemplo |
| Software | Versão do app e dos módulos, e o DOI do Zenodo (seção 20) | Frase de citação do software |
| Referências | A lista de referências do manifesto de cada módulo (autores, ano e DOI; “a conferir” até a verificação) | `references.bib` e lista formatada |

- As frases-modelo são versionadas por módulo e escritas em português e em inglês; o usuário revisa antes de copiar.
- Uma lista de conferência aparece antes de exportar: análises com aviso aberto, passos sem parâmetro registrado e referências “a conferir” precisam ser confirmados pelo usuário. Nada disso entra no texto sozinho.
- Saídas: texto em Markdown (para colar no Word ou no LaTeX), `references.bib` e o `CITATION.cff` do projeto (formato de citação de software; a conferir a versão do esquema).
- Teste: três projetos de exemplo geram texto comparado com um texto escrito à mão, e um teste automático extrai todos os números do texto gerado e confere cada um contra o histórico.

#### Dados-fonte das figuras

Revistas que pedem dados-fonte (a conferir quais e em que formato) querem o que foi plotado, não os brutos. Cada figura exportada pode levar, ao lado, um CSV por painel com as colunas exatamente plotadas (X, Y e erro, com a unidade no cabeçalho), o JSON da receita `.plotfast-recipe.json` (seção 8) e um arquivo de metadados com as versões e o hash do projeto. Os nomes seguem o painel (`fig3a.csv`, `fig3b.csv`). Teste: redesenhar o painel com a mesma receita e o CSV reproduz o SVG exportado.

#### Pacote FAIR

Para depositar dados num repositório, o app exporta uma pasta ou um ZIP com os arquivos brutos, os conjuntos processados, as receitas, o histórico, um `README`, o `CITATION.cff`, a licença escolhida pelo usuário e o `ro-crate-metadata.json` (RO-Crate 1.1, a conferir a versão atual e os perfis). Regras:

- A licença nunca tem valor padrão: o usuário escolhe, ou a exportação não prossegue.
- Nomes de pessoas e caminhos de pasta do computador aparecem numa revisão antes de a exportação sair.
- Arquivos de terceiros (de colegas e de fabricantes) só entram se o usuário marcar que tem autorização.
- O envio ao repositório (Zenodo, por exemplo) é feito pelo usuário; a publicação por API fica no backlog da seção 22.

#### Calculadoras do pesquisador

São pequenas ferramentas que o pesquisador hoje faz em calculadora ou em planilha. Ficam num menu Ferramentas, não dependem de módulo e podem entrar já na Fase 1. Cada uma mostra a fórmula e a edição das constantes (a do projeto, com a de 2022 por padrão nos projetos novos; apêndice F.1, seção 25) e **só copia o resultado: nada é preenchido sozinho em amostra, medição ou análise.**

| Calculadora | O que faz | Teste de aceite |
| --- | --- | --- |
| Conversor de energia | cm⁻¹, eV, nm, K, GHz e kJ/mol; de nm para cm⁻¹ por 10⁷ / λ | 1 eV = 8.065,544 cm⁻¹ = 96,4853 kJ/mol; 1 cm⁻¹ = 1,438777 K = 29,9792458 GHz; 350 nm = 28.571,4 cm⁻¹ = 3,5424 eV |
| g, campo e frequência | B = h ν / (g μB), com g e frequência digitados | 9,5 GHz e g = 2,0023 dão 338,99 mT (tolerância de 0,01 mT) |
| Bragg | d = λ / (2 sen θ), com λ editável (padrão Cu Kα1 = 1,5405929 Å, a conferir) | 2θ = 20° dá d = 4,4360 Å; 2θ = 44,5° dá 2,0343 Å |
| Populações de Boltzmann | Fração por nível, com energia (cm⁻¹, K ou eV) e degenerescência | ΔE = 200 cm⁻¹ a 300 K dá exp(−ΔE / kT) = 0,3832; a 77 K dá 0,0238 |
| Entropia magnética | R ln(2S + 1) | S = 1/2 dá 5,763 J/(mol K); S = 5/2 dá 14,898 J/(mol K) |
| Volume molar de gás | Converte cm³ (STP) por g em mmol por g, com a convenção de STP escolhida | 22,414 L/mol (273,15 K e 101,325 kPa) e 22,711 L/mol (273,15 K e 100 kPa): a escolha muda o resultado em 1,3% |
| Massa molar de uma fórmula digitada | Soma de massas atômicas convencionais (tabela da IUPAC, com versão e fonte anotadas; a conferir) | H₂O dá 18,015 g/mol e C₆H₆ dá 78,114 g/mol (com 1,008; 12,011 e 15,999) |

A massa molar é uma ferramenta separada, sem ligação com a amostra: o usuário digita a fórmula e copia o valor, como combinado para todos os módulos.

#### Python opcional e bibliotecas de referência

A seção 11 deixou um módulo opcional de Python para a fase tardia. Há duas rotas: Pyodide num Web Worker (nada a instalar, mas com pacotes e carregamento limitados; a conferir no spike FE-5) ou o Python do próprio usuário, chamado por um processo à parte com um protocolo simples (JSON por entrada e saída padrão), de modo que o código do usuário rode fora do app. Recomendo começar pela segunda rota, que dá menos código e usa as bibliotecas que o usuário já tem. Em qualquer rota:

- O script recebe conjuntos de dados do projeto e devolve conjuntos novos como passos do histórico, com origem “script” e o hash do arquivo do script.
- O app avisa que executar um script é executar código.
- Nada roda ao abrir um projeto: um projeto recebido de terceiros nunca executa código sozinho.

Bibliotecas abertas de referência ficam no backlog da seção 22, com a licença conferida como pré-requisito: a Crystallography Open Database para identificação de fases no DRX (licença e condições de uso a conferir; baixar sob demanda, nunca embutir), bibliotecas de espectros de referência de IV, Raman e RMN, e as tabelas editáveis do usuário (padrões, solventes, escalas de referência), que são o caminho garantido.

### Camada 2: módulos de técnica

Os módulos de técnica ocupam a Fase 7 do roadmap (seção 22), tratada como fila por demanda e não como bloco. Cada um entra quando passa pelo critério abaixo.

#### Critério de entrada

| Critério | Por que existe | Como se verifica |
| --- | --- | --- |
| Demanda real | Evita construir módulo sem usuário | O grupo usa a técnica com regularidade e traz arquivos de verdade; decisão 1, com a lista de equipamentos |
| Formato conhecido | Sem formato, o leitor é palpite (regra do plano: nenhum leitor binário sem amostra real) | Especificação pública, exportação de texto documentada ou arquivo de amostra; situação na tabela da seção 7 |
| Reuso declarado | Mantém o módulo fino e a instalação modular | O manifesto lista as bibliotecas compartilhadas que o módulo usa (seção 6) |
| Oráculo independente | Sem comparação, “funciona” é crença | Programa de referência ou cálculo escrito à parte, descrito no spike do módulo |
| Regra de redação | O que ainda não foi conferido aparece como “não verificado” no app | Teste de texto da seção 19 |
| Dados de teste | Dados não publicados não vão para o repositório aberto | Repositório privado de dados; dados públicos só com autorização escrita (seção 19) |

#### Candidatos e prioridade

Esforço é a quantidade de código novo e de formatos (baixo, médio ou alto); as semanas ficam no roadmap (seção 22). Esforço e prioridade são dedução minha.

| Candidato | Quem usa | Análises centrais | Reuso do núcleo | Esforço | Prioridade |
| --- | --- | --- | --- | --- | --- |
| UV-Vis | Química de coordenação e de materiais; parceiro da Luminescência | Linha de base, bandas e ε, calibração, titulação 1:1, cinética, Tauc e Kubelka–Munk | `lib.curves`, `lib.fit`; leitores do IV e da Luminescência | Médio | Alta |
| Eletroquímica (CV e EIS) | Química inorgânica e de materiais | Ep, E½, ΔEp, Randles–Ševčík, referência Fc/Fc⁺; EIS com circuitos equivalentes | `lib.fit` com resíduo complexo; `engine.native` | Médio (CV) e alto (EIS) | Alta (CV) e média (EIS) |
| Sorção de gases | Materiais porosos (MOFs, zeólitas) | Isotermas, BET com critérios de Rouquerol, Langmuir, t-plot, calor isostérico | `lib.fit`; Langmuir e Freundlich da seção 11 | Médio | Média (alta com materiais porosos) |
| Calor específico | Magnetismo e estado sólido | C/T contra T², Debye, Schottky, entropia magnética | Leitores do Magnetismo (família `.dat` da Quantum Design); `lib.fit` | Baixo a médio | Média (alta com PPMS) |
| Raman | Quem já usa o IV | Linha de base, picos, raios cósmicos, calibração do eixo | Extensão do `plotfast.ir` | Baixo | Média |
| TG-DTA ampliado (DSC e cinética) | Quem já usa o TG-DTA | Entalpia, transição vítrea, Kissinger, Ozawa–Flynn–Wall, Friedman | Dentro do módulo TG-DTA | Baixo | Média |
| Espectrometria de massas (ESI-MS) | Caracterização de complexos | Padrão isotópico simulado, atribuição de adutos | Leitor mzML; tabela isotópica | Médio | Baixa |
| Mössbauer | Fe, Sn e Eu | Dubletos e sextetos, dobramento, calibração | `lib.fit`; estimadores de Poisson (seção 16) | Médio | Baixa |
| XPS | Superfícies e catalisadores | Calibração de energia, fundo Shirley e Tougaard, ajuste com dubletos, quantificação | `lib.fit` com restrições | Alto | Baixa |

Ficam fora do plano, e voltam ao backlog da seção 22 com a razão: análise de imagens (MEV, MET e AFM), XAS e EXAFS, resolução de estrutura de monocristal, SAXS e GIWAXS em 2D, e simulação digital de voltametria. Cada um pede arquitetura própria ou um programa especializado.

#### UV-Vis (absorção e reflectância difusa)

O UV-Vis é o extra mais barato e o que mais conversa com o resto. A Luminescência já pede a absorbância na excitação (filtro interno e rendimento quântico, seção 16) e hoje o usuário a digita; com o módulo, o app lê A(λ) de um espectro do projeto, com a origem registrada, e o usuário só confirma. Leitores: texto de duas colunas, JCAMP-DX e `.sp`, que o IV já lê, e `.jws` da JASCO, já listado na seção 7 para a Luminescência. Outros formatos (`.spc`, por exemplo) só com amostra.

- **Correções.** O branco (solvente) é escolhido pelo usuário e subtraído como passo do histórico; o deslocamento de linha de base por um comprimento de onda sem absorção também é um passo. O degrau de troca de lâmpada ou de rede (em muitos aparelhos entre 320 e 360 nm; a conferir) é marcado no gráfico e nunca removido sozinho.
- **Bandas e ε.** Lista de picos e ombros (a segunda derivada ajuda a achar bandas escondidas); ε = A / (c l) com concentração e caminho óptico digitados pelo usuário, nunca deduzidos; ajuste de bandas gaussianas em energia pelo mesmo código da Luminescência (seção 16).
- **Curva de calibração (Beer–Lambert).** Regressão de A contra c, com intercepto livre ou fixo em zero (o usuário escolhe e o relatório diz qual), concentração por interpolação com incerteza, e aviso quando a amostra desconhecida cai fora da faixa calibrada ou quando A passa de cerca de 1 (o limite de linearidade depende do aparelho; a conferir).
- **Titulação 1:1 em um comprimento de onda.** Ajuste com a solução quadrática exata, sem supor excesso de ligante (fórmulas abaixo), com K e a incerteza.
- **Cinética em um comprimento de onda.** A(t) com modelos de primeira e de segunda ordem e A∞ livre, por `lib.fit`, em escalas de segundos a horas.
- **Fora do plano:** titulações e cinéticas em vários comprimentos de onda, com SVD, ajuste global e especiação (decisão 8).

```text
[HG] = ((H0 + G0 + 1/K) − √((H0 + G0 + 1/K)² − 4 · H0 · G0)) / 2
A = l · (εH · [H] + εG · [G] + εHG · [HG])          [H] = H0 − [HG]     [G] = G0 − [HG]
```

**Banda proibida por Tauc e por Kubelka–Munk.** O gráfico de Tauc relaciona (α h ν)^(1/r) com h ν, com r = 1/2 (transição direta permitida), 3/2 (direta proibida), 2 (indireta permitida) e 3 (indireta proibida); o gap sai da extrapolação da parte linear até o eixo da energia. Em reflectância difusa, α é trocado por F(R) de Kubelka–Munk, proporcional a K/S para amostra opaca. Os erros mais comuns (expoente errado, janela escolhida a olho, linha de base) são discutidos por Makuła, Pacia e Macyk (2018; a conferir).

```text
(α · hν)^(1/r) = B · (hν − Eg)                r = 1/2, 3/2, 2 ou 3
F(R) = (1 − R)² / (2R) = K / S                R = 1 + K/S − √((K/S)² + 2 · K/S)
```

A ida e volta entre K/S e R, nas duas fórmulas, fechou com erro relativo abaixo de 4 × 10⁻¹³ para K/S de 0,01 a 100. Para saber quanto o resultado depende das escolhas do usuário, simulei dois espectros com Eg = 3,20 eV e cauda de Urbach de 0,06 eV (direto: r = 1/2, K = 3 × 10⁵ cm⁻¹ eV^(1/2) e α no gap de 1.000 cm⁻¹; indireto: r = 2, K = 1 × 10⁵ cm⁻¹ eV⁻¹ e α no gap de 10 cm⁻¹; passo de 2 meV, sem ruído) e ajustei a reta de Tauc em várias janelas: limite inferior de 5, 10, 20, 30 ou 50% e superior de 20, 40, 60, 80 ou 95% do máximo de (α h ν)^(1/r) entre 2,8 e 3,8 eV, com pelo menos 15 pontos percentuais de largura e 20 pontos de dados.

| Espectro simulado | r usado | Janelas | Eg obtido | Erro |
| --- | --- | --- | --- | --- |
| Direto | 1/2 (certo) | 18 | 3,194 a 3,197 eV | −0,006 a −0,003 eV |
| Direto | 2 (trocado) | 16 | 2,557 a 3,159 eV | −0,643 a −0,041 eV |
| Indireto | 2 (certo) | 18 | 3,194 a 3,199 eV | −0,006 a −0,001 eV |
| Indireto | 1/2 (trocado) | 18 | 3,453 a 3,610 eV | +0,253 a +0,410 eV |

Com ruído (1% multiplicativo mais 20 cm⁻¹ aditivo, 400 repetições, semente 20261112) e o expoente certo, o desvio do Eg ficou entre 0,9 e 4,3 meV em três janelas: o erro dominante é de método, não de ruído. Não simulei linha de base inclinada, espalhamento nem amostra não homogênea, que em dados reais devem pesar mais (dedução minha, a conferir no F7-1). Daí saem quatro regras de projeto:

- O app mostra as transformações dos quatro expoentes lado a lado e não escolhe nenhum.
- A janela é uma faixa arrastável no gráfico, e janela e expoente seguem o Eg para o relatório, a ficha e os Métodos.
- Um aviso de sensibilidade recalcula o Eg numa família de janelas e mostra o intervalo. Na simulação o intervalo foi de 3 a 5 meV com o expoente certo e de 157 a 602 meV com o errado; o limiar do aviso é hipótese, a calibrar com espectros reais no F7-1.
- Nenhum Eg é filtrado ou descartado. A energia de Urbach (inclinação de ln α contra E abaixo do gap, numa faixa escolhida pelo usuário) sai da mesma tela.

A(λexc) e A(λ) vão para o filtro interno e o rendimento quântico da seção 16, com o espectro de origem citado no relatório; λmax, ε, Eg, o expoente e a janela vão para a ficha.

#### Raman

O Raman entra como extensão do módulo IV (`plotfast.ir`) e não como módulo à parte, porque linha de base, normalização e ajuste de picos são os mesmos. O que muda:

- **Raios cósmicos.** O app marca os candidatos (pico estreito presente numa só varredura, comparado com as acumulações quando existem) e o usuário aceita ou recusa; nada é removido sozinho.
- **Calibração do eixo.** Um padrão (o pico do silício, perto de 520,5 a 521 cm⁻¹, ou poliestireno e ciclo-hexano; valores a conferir) dá o deslocamento do eixo, aplicado como passo do histórico.
- **Fundo de fluorescência.** Os mesmos algoritmos de linha de base do IV, com a faixa escolhida pelo usuário.
- **Formatos.** Renishaw `.wdf`, Horiba LabSpec e texto; Bruker OPUS e Thermo OMNIC já estão na tabela do IV (seção 7). Só entram com amostra.
- **Fora do primeiro corte:** mapas hiperespectrais e a razão Stokes e anti-Stokes para temperatura.

#### Eletroquímica (CV e EIS)

Na química inorgânica, a voltametria cíclica costuma ser a forma mais direta de obter potenciais redox (dedução minha); a impedância é mais cara de construir e fica depois.

**Voltametria cíclica (CV):**

- **Picos.** Epa, Epc, ipa e ipc, com a corrente do pico de volta medida contra a linha de base extrapolada da varredura de ida (procedimento semiempírico de Nicholson; a conferir), E½ = (Epa + Epc) / 2 e ΔEp = Epa − Epc.
- **ΔEp.** Para um processo reversível de um elétron a 25 °C, o valor teórico é cerca de 57 mV (2,218 RT / nF dá 56,99 mV com n = 1 a 298,15 K); algumas fontes citam 59 mV, e o valor depende do potencial de inversão (a conferir). O app mostra a diferença para o teórico e não decide se a causa é cinética lenta ou queda ôhmica.
- **Série de velocidades.** ip contra v^(1/2) (controle difusional) e contra v (espécie adsorvida), e a inclinação do gráfico log–log (0,5 ou 1,0). As duas formas da equação de Randles–Ševčík (abaixo) deram 18,99 e 19,02 µA para n = 1, A = 0,0707 cm² (disco de 3 mm), D = 1 × 10⁻⁵ cm²/s, C = 1 mM e v = 0,1 V/s a 25 °C, diferença de 0,2% porque a constante 2,69 × 10⁵ é arredondada. O app usa a forma com constantes; A, C e D são digitados pelo usuário.
- **Referência.** Potenciais com o ferroceno como padrão interno (recomendação da IUPAC, Gritzner e Kůta, 1984; a conferir). Uma tabela editável de conversão entre escalas (SCE, Ag/AgCl, Fc/Fc⁺ e SHE) guarda valor, solvente e fonte anotados pelo usuário, sem valor de fábrica.
- **Convenção de sinal.** Fabricantes e épocas usam convenções diferentes para o sinal da corrente. O módulo guarda um campo explícito de convenção (“desconhecida” quando o arquivo não diz) e só inverte por pedido do usuário.
- **Queda ôhmica (iR).** Correção posterior com a resistência não compensada, vinda da EIS ou digitada, mostrada com e sem correção, como passo do histórico.

```text
ip = 0,4463 · n · F · A · C · √(n · F · v · D / (R · T))
ip = 2,69 × 10⁵ · n^(3/2) · A · D^(1/2) · C · v^(1/2)       a 25 °C, com A em cm², D em cm²/s, C em mol/cm³ e v em V/s
```

**Impedância (EIS):**

- **Gráficos e circuitos.** Nyquist e Bode; circuitos equivalentes (R, C, CPE, Warburg infinito e finito, indutor) ajustados com o vetor de resíduos formado pelas partes real e imaginária, com peso 1 / módulo (a conferir). Como os resíduos continuam reais, `lib.fit` e o Ceres servem sem mudança (dedução minha).
- **Validação.** Kramers–Kronig pelo método linear de Schönleber e colaboradores (2014; a conferir), como diagnóstico e nunca como filtro.
- **Identificabilidade.** Circuitos diferentes podem ajustar igualmente bem; o relatório traz AIC, BIC e a covariância (seção 9), com o aviso “circuito equivalente não prova mecanismo”.
- **Referências de software aberto** para comparar resultados: impedance.py, impedancefitter e pyimpspec (licenças e versões a conferir). O plano não copia código.

Formatos (todos a conferir com amostra): BioLogic `.mpr` (binário) e `.mpt` (texto), Gamry `.dta` (texto), CH Instruments (texto), Autolab (NOVA) e PalmSens. O caminho aberto é o texto exportado, com potencial e corrente para a CV, e com frequência e Z′ e Z″ (ou módulo e fase) para a EIS. Ep, E½, ΔEp e os parâmetros do circuito vão para a ficha pelo mesmo contrato do manifesto.

#### Sorção de gases

Para grupos de materiais porosos (MOFs, zeólitas), a isoterma é o dado central, e a área BET é o número mais citado e o que mais depende da faixa escolhida (um estudo com o título “How Reproducible Are Surface Areas Calculated from the BET Equation?” trata disso; autores, ano e periódico a conferir).

- **Isoterma.** Ramos de adsorção e de dessorção, pressão relativa em escala linear ou logarítmica e quantidade guardada em mmol/g, com a conversão a partir de cm³ (STP) por g mostrando a convenção de STP (a escolha muda o valor em 1,3%, como na calculadora de volume molar). O tipo de isoterma e de histerese (classificação da IUPAC de 2015, Thommes e colaboradores; a conferir) é um rótulo que o usuário escolhe; o app não classifica sozinho.
- **BET.** Gráfico linearizado e gráfico de n (1 − p/p0), com a faixa arrastável. Os critérios de Rouquerol (a conferir contra a ISO 9277 e a literatura) aparecem como lista de passou ou não passou, sem filtrar: (1) n (1 − p/p0) cresce com p/p0 em toda a faixa; (2) C é positivo; (3) o p/p0 de nm está dentro da faixa; (4) esse p/p0 fica a até 20% de 1 / (√C + 1). A área é nm · NA · σ, com σ do N₂ de 0,162 nm² por padrão (valor a conferir na ISO 9277; editável e anotado).
- **Massa e p0.** A massa da amostra ativada (degasada) usada nas quantidades por grama é digitada pelo usuário, nunca inferida do arquivo nem da massa pesada antes da ativação. A pressão de saturação p0, medida em cada ponto ou fixa, vem do arquivo; “desconhecida” quando ele não diz.
- **Outras análises.** Langmuir e Freundlich (seção 11), t-plot para o volume de microporos (curva t escolhida pelo usuário; a conferir), calor isostérico por Clausius–Clapeyron com isotermas em duas ou mais temperaturas (virial ou interpolação; a conferir) e seletividade pela razão das constantes de Henry. IAST e distribuição de tamanho de poros por NLDFT (núcleos de cálculo de fabricantes) ficam fora do plano (decisão 8).
- **Formatos.** AIF (Adsorption Information File, formato aberto para dados de adsorção; especificação e licença a conferir) e texto de colunas são o caminho aberto; relatórios de texto ou Excel e binários da Micromeritics, da Quantachrome e da BEL só com amostra.

Para ver o efeito da faixa, simulei isotermas de tipo Langmuir, n = nL · K p / (1 + K p), com nL = 10 mmol/g (976 m²/g com 0,162 nm² por molécula de N₂), K p0 de 200, 2.000 e 20.000, 400 pontos de p/p0 entre 10⁻⁶ e 0,99 e sem ruído, e apliquei o BET em duas faixas: a clássica, de 0,05 a 0,30, e a que vai de um vigésimo do máximo de n (1 − p/p0) até esse máximo (critério 1; o vigésimo é dedução minha).

| K p0 | Faixa de 0,05 a 0,30: nm contra o modelo e C | Faixa até o máximo de n (1 − p/p0): nm contra o modelo e C | p/p0 do máximo |
| --- | --- | --- | --- |
| 200 | 70% e C = −55,7 | 93% e C = 242 | 0,0666 |
| 2.000 | 71% e C = −47,2 | 98% e C = 2.313 | 0,0220 |
| 20.000 | 71% e C = −46,5 | 99% e C = 22.805 | 0,0070 |

A faixa clássica deu C negativo nos três casos, o que reprova o critério 2, e subestimou a capacidade em 29 a 30%; a faixa do critério 1 recuperou 93 a 99%. Uma isoterma sintética não é um material real, e a lição é a sensibilidade à faixa, não os números. Por isso o app mostra o gráfico de n (1 − p/p0) com a faixa, sugere a maior faixa que passa nos quatro critérios (só como sugestão, que o usuário aceita ou muda) e não escolhe por ele; a faixa e o resultado dos critérios seguem a área BET para o relatório, a ficha e os Métodos.

#### Calor específico

O calor específico usa a mesma família de arquivos do Magnetismo (Quantum Design PPMS, `.dat` com `[Header]` e `[Data]`; as colunas da opção de calor específico são a conferir com amostra) e o mesmo vocabulário de campo, temperatura e entropia.

- **Gráficos.** C contra T, C/T contra T e C/T contra T² (a reta de baixa temperatura), com o campo como parâmetro.
- **Rede.** Debye na forma de baixa temperatura, C = γ T + β T³, e Einstein, ou subtração de um análogo não magnético carregado pelo usuário; o relatório diz qual foi usado.
- **Schottky.** Dois níveis com degenerescências g0 e g1 (fórmula abaixo), para o desdobramento em campo zero e o efeito do campo.
- **Entropia magnética.** S(T) = ∫ Cm / T dT, com a extrapolação a 0 K (C/T → γ + β T²) escolhida pelo usuário e comparação com R ln(2S + 1), onde S vem do Magnetismo (seção 13).
- **Ponte com o Magnetismo.** O desdobramento de um Schottky pode ser comparado com o D ajustado em χT e M(H) (dedução minha).

```text
Debye, baixa T:    C = γ · T + β · T³               θD = (1943,77 · N / β)^(1/3)       N átomos por fórmula, β em J/(mol K⁴)
Schottky:          C / R = x² · (g1/g0) · exp(−x) / (1 + (g1/g0) · exp(−x))²           x = Δ / (k · T)
entropia:          S = R · ln((g0 + g1) / g0)       (Schottky inteiro, de 0 a infinito)
```

Verifiquei três oráculos numéricos. Com g0 = g1, o máximo do Schottky cai em x = 2,3994 (T = 0,4168 Δ/k) com C = 0,4392 R = 3,652 J/(mol K), e a integral de C/T deu R ln 2 = 5,763 J/(mol K); com g0 = 1 e g1 = 3 deu R ln 4. Para o Debye, a razão entre o C exato e o limite de T³ foi 1,00000 em T = θD/50, 0,99998 em θD/20 e 0,97297 em θD/10; para θD = 343 K, β vale 4,817 × 10⁻⁵ J/(mol K⁴) por mol de átomos. Por isso o ajuste de β começa limitado a T ≤ θD/20 (hipótese para o modelo de Debye; sólidos reais desviam antes; a conferir no F7-6).

#### TG-DTA ampliado (DSC e cinética)

Isto vive dentro do módulo TG-DTA (seção 12), sem módulo novo.

- **Eventos térmicos.** Início extrapolado, pico e entalpia por integração com linha de base linear ou sigmoidal, transição vítrea (ponto médio), fusão e cristalização. A entalpia só sai quando o sinal está em unidade de fluxo de calor; um sinal DTA em µV não vira joule sem uma calibração que o usuário informe.
- **Cinética com várias taxas de aquecimento.** Kissinger (ln(β / Tp²) contra 1 / Tp), Ozawa–Flynn–Wall com a aproximação de Doyle e Friedman (isoconversional), com pelo menos três taxas (a ICTAC recomenda ao menos três, de preferência cinco; Vyazovkin e colaboradores, 2011; a conferir). O app mostra os três resultados lado a lado, com o modelo suposto por cada um (o Kissinger é exato para primeira ordem e aproximado para as outras), e não escolhe um.

Simulei reações de primeira ordem a 2,5; 5; 10 e 20 K/min, sem ruído, e recuperei Ea pelos três métodos.

| Caso sintético | Ea/(R · Tp) | Kissinger | OFW (Doyle) | Friedman |
| --- | --- | --- | --- | --- |
| Ea = 50 kJ/mol | 12,7 a 14,5 | −0,00% | +8,04% | +0,01% |
| Ea = 100 kJ/mol | 24,1 a 26,1 | −0,00% | +2,29% | −0,00% |
| Ea = 200 kJ/mol | 43,6 a 45,6 | +0,01% | −0,80% | −0,00% |

Com Ea = 100 kJ/mol e ordem de reação 0,5; 2 e 3, o Kissinger errou −0,13%; +0,23% e +0,45%, o OFW +2,26%; +2,40% e +2,51%, e o Friedman 0,00%. Sem ruído, a aproximação de Doyle pesa mais que a ordem da reação, e o OFW erra +8% quando Ea/(R · Tp) cai para 13 a 14. Ruído e linha de base não foram simulados, e o Friedman, por ser diferencial, deve ser o mais sensível a eles (a conferir no F7-7).

#### Espectrometria de massas (ESI-MS)

O ganho está em sobrepor ao espectro o padrão isotópico simulado de uma fórmula digitada, decisivo para complexos com metais de muitos isótopos (Cu, Ru, lantanídeos).

- **Leitura.** mzML (padrão da HUPO-PSI, XML com vetores em base64 e compressão opcional; versão a conferir), com a conversão feita pelo usuário a partir dos formatos de fabricante (por exemplo, com o msconvert do ProteoWizard; licença a conferir), ou texto com m/z e intensidade.
- **Simulação.** Padrão isotópico por convolução das abundâncias naturais (tabela de composições isotópicas do NIST; versão e licença a conferir), com carga e adutos digitados e alargamento gaussiano pelo poder de resolução informado; comparação em m/z e em intensidade relativa, com erro em ppm.
- **Atribuição.** Lista editável de adutos comuns (\[M+H\]⁺, \[M+Na\]⁺, \[M−Cl\]⁺ e outros): o app propõe e o usuário confirma.
- **Teste de aceite.** Para C₆₀ o pico M+1 vale 60 · 0,0107 / 0,9893 = 0,649 do pico M, valor exato porque só o ¹³C contribui.
- **Fora do plano:** proteômica, deconvolução de várias cargas, MS/MS e bancos de espectros.

#### Mössbauer

- **Leitura.** Texto de contagens por canal (de 256 a 1.024 canais, a conferir), com a calibração de velocidade feita com α-Fe; arquivos de programas de ajuste só com amostra.
- **Análises.** Dobramento do espectro (com o ponto de dobra ajustado), dubletos (δ, ΔEQ, Γ e área) e sextetos (δ, Bhf, ΔEQ ou ε, Γ e área) como somas de lorentzianas, com a integral de transmissão para absorvedor espesso como opção (a conferir), e ajuste por máxima verossimilhança de Poisson com os estimadores da seção 16. O deslocamento isomérico leva sempre a referência escrita (α-Fe à temperatura ambiente é a convenção usual). Distribuições de campo hiperfino ficam no backlog.
- **Ponte com o Magnetismo.** Frações de alto e de baixo spin num cruzamento de spin saem das áreas dos dubletos; a fração de área só vira fração molar se as frações livres de recuo forem iguais (a conferir), e o app diz isso ao lado do número.

#### XPS

- **Leitura.** VAMAS (ISO 14976:1998, texto) e exportações de texto dos fabricantes; binários só com amostra.
- **Análises.** Calibração da escala de energia de ligação (o C 1s adventício em 284,8 eV é uma convenção, com valor a conferir, que o usuário escolhe e o relatório registra), fundos Shirley e Tougaard, ajuste de picos com perfis gaussiana–lorentziana e dubletos spin–órbita com razões de área de 1:2 (p), 2:3 (d) e 3:4 (f), separações dadas pelo usuário ou por tabela a conferir, e quantificação por área dividida por fator de sensibilidade e função de transmissão, fornecidos pelo usuário e sem valor de fábrica.
- **Esforço alto.** O ajuste pede restrições entre parâmetros (razão de áreas, separação e largura compartilhada); a conferir se o contrato do serviço de ajuste (seção 9) já as cobre.
- **Fora do plano:** perfis em profundidade e imagens de XPS.

### Testes e critérios de aceite

Os testes dos extras seguem a pirâmide da seção 19. Os recursos transversais já trazem seus testes nas tabelas acima (valor ausente, origem, repetibilidade, lote, extração de números, redesenho dos dados-fonte, nada roda ao abrir um projeto). Aqui ficam os oráculos numéricos que calculei para os módulos de técnica e as figuras de referência.

| Oráculo | Entrada | Valor esperado | Tolerância |
| --- | --- | --- | --- |
| Kubelka–Munk, ida e volta | K/S de 0,01 a 100 | F(R) igual a K/S | Erro relativo abaixo de 10⁻¹² |
| Tauc com o expoente certo | Espectros sintéticos direto e indireto com Eg = 3,20 eV, 18 janelas | Eg de 3,194 a 3,199 eV | 0,01 eV |
| Tauc com o expoente trocado | Os mesmos espectros | Intervalo de Eg entre janelas de 0,157 eV (indireto lido como direto) e 0,602 eV (direto lido como indireto) | 0,002 eV |
| BET | Isotermas de Langmuir com K p0 de 200, 2.000 e 20.000 | Faixa do critério 1: 93%, 98% e 99% de nL, com C = 242; 2.313 e 22.805 | 1 ponto percentual; 1% em C |
| Randles–Ševčík | n = 1, A = 0,0707 cm², D = 1 × 10⁻⁵ cm²/s, C = 1 mM, v = 0,1 V/s, 25 °C | 18,99 µA (forma geral) e 19,02 µA (forma a 25 °C) | 0,01 µA |
| ΔEp teórico | n = 1, 298,15 K | 56,99 mV (2,218 RT / nF) | 0,01 mV |
| Cinética | Reações sintéticas de primeira ordem a 2,5; 5; 10 e 20 K/min | Kissinger e Friedman com Ea a menos de 0,05% do valor; OFW como na tabela do TG-DTA ampliado | 0,05 ponto percentual |
| Schottky | Dois níveis com g0 = g1 | Máximo em x = 2,3994 com C = 0,4392 R; integral de C/T igual a R ln 2 | 10⁻⁴ no máximo; 10⁻⁶ na integral |
| Debye | θD = 343 K | β = 4,817 × 10⁻⁵ J/(mol K⁴); razão ao limite de T³ igual a 0,99998 em θD/20 | 0,1%; 10⁻⁵ |
| Padrão isotópico | C₆₀ | M+1 / M = 0,649 | 0,001 |
| Calculadoras | Casos da tabela da seção Calculadoras do pesquisador | Valores da tabela | Tolerâncias da tabela |

| Figura de referência (regressão visual, seção 19) | O que mostra | Presa a |
| --- | --- | --- |
| Ficha de caracterização (A4) | Uma amostra com cinco técnicas, resultados fixados com origem e “—” onde falta | FE-1 |
| Tauc com os quatro expoentes e a janela | Quatro painéis de Tauc lado a lado, janela arrastável marcada e Eg com o intervalo de sensibilidade | F7-1 |
| Isoterma com a faixa BET e os critérios | Isoterma, gráfico de n (1 − p/p0) com a faixa e a lista dos quatro critérios | F7-5 |
| Voltamograma com E½ e série de velocidades | Voltamograma com picos marcados e ΔEp, e ip contra v^(1/2) | F7-3 |
| Nyquist com circuito ajustado | Nyquist com o ajuste, os resíduos e o diagnóstico de Kramers–Kronig | F7-4 |

**Regra de redação.** O texto do app para cada recurso fica preso ao relatório do spike correspondente (FE-1 a FE-5 e F7-1 a F7-7): enquanto um número, um limiar ou uma fórmula estiver “a conferir” neste plano, o app o mostra como “não verificado”.

### Entrega por marcos

#### Marco E0: calculadoras (Fase 1)

- **Entra.** Menu Ferramentas com as sete calculadoras da tabela, com fórmula e versão das constantes visíveis e botão de copiar.
- **Pronto quando.** Os testes de aceite da tabela passam, nas tolerâncias indicadas, e nenhuma calculadora escreve em amostra, medição ou análise.

#### Marco E1: ficha de caracterização e dados-fonte (fim da Fase 2)

- **Entra.** Contrato de resultados-chave no manifesto (seção 6); ficha A4 com IV, TG-DTA e DRX, em PDF, SVG, PNG, CSV e JSON; lote; dados-fonte por painel (CSV, receita e metadados).
- **Pronto quando.** Spike FE-1 fechado; testes de valor ausente, origem e repetibilidade passando; figura “Ficha de caracterização (A4)” aprovada; meta do lote medida (30 s para 20 amostras, hipótese) ou revista; o redesenho a partir dos dados-fonte reproduz o SVG.

#### Marco E2: tabela de resultados, Métodos e referências (depois da Fase 3)

- **Entra.** Tabela de resultados (agrupamento sem média escondida e envio ao Plot genérico); gerador de Métodos para IV, TG-DTA, DRX e Magnetismo; `references.bib` e `CITATION.cff`; ficha com o Magnetismo.
- **Pronto quando.** FE-2 e FE-3 fechados; teste de extração de números dos três projetos de exemplo passando; lista de conferência funcionando; ficha com as quatro técnicas aprovada.

#### Marco E3: pacote FAIR e Python opcional (a pedido)

- **Entra.** Exportação FAIR (pasta ou ZIP, `ro-crate-metadata.json`, revisão de nomes, caminhos e autorização de terceiros); Python opcional pela rota escolhida na decisão 9.
- **Pronto quando.** FE-4 fechado, com os validadores sem erro; teste de que nada roda ao abrir um projeto (FE-5); ADR da rota de Python (seção 20).

#### Marco 7.1: UV-Vis

- **Entra.** Leitores (texto, JCAMP-DX, `.sp` e `.jws`), correções como passos, bandas e ε, calibração, titulação 1:1, cinética, Tauc e Kubelka–Munk com o aviso de sensibilidade, e a ponte com a Luminescência (A(λexc) com origem registrada).
- **Pronto quando.** F7-1 fechado; tabela de Tauc e ida e volta de Kubelka–Munk reproduzidas; figura “Tauc com os quatro expoentes e a janela” aprovada; a Luminescência lê a absorbância do espectro do projeto.

#### Marco 7.2: eletroquímica

- **Entra.** CV (picos, E½, ΔEp, série de velocidades, referência, convenção de sinal e iR) e, depois, EIS (circuitos e Kramers–Kronig).
- **Pronto quando.** F7-3 fechado para a CV e F7-4 para a EIS; figuras “Voltamograma com E½ e série de velocidades” e “Nyquist com circuito ajustado” aprovadas.

#### Marco 7.3: sorção de gases

- **Entra.** Isotermas, BET com os critérios, Langmuir e Freundlich, t-plot; calor isostérico em seguida.
- **Pronto quando.** F7-5 fechado; tabela de BET reproduzida; figura “Isoterma com a faixa BET e os critérios” aprovada.

#### Marco 7.4: calor específico

- **Entra.** Gráficos, Debye, Schottky, entropia magnética e a ponte com o Magnetismo.
- **Pronto quando.** F7-6 fechado; oráculos reproduzidos; a entropia de um composto de S conhecido compatível com R ln(2S + 1) dentro da incerteza.

#### Marco 7.5: Raman e TG-DTA ampliado

- **Entra.** As duas extensões baratas, dentro dos módulos IV e TG-DTA.
- **Pronto quando.** F7-2 e F7-7 fechados; tabela de cinética reproduzida; taxa de falsos positivos na marcação de raios cósmicos medida e relatada.

#### Marco 7.6: ESI-MS, Mössbauer e XPS (só por demanda)

- **Entra.** Um por vez, quando o grupo pedir (decisão 1), com o spike definido na hora.
- **Pronto quando.** Spike do módulo fechado, com oráculo independente.

### Spikes dos extras

| Spike | Pergunta e método | Pronto quando |
| --- | --- | --- |
| FE-1 | A ficha monta o que os módulos publicam e é reproduzível? Definir o contrato de resultados-chave com IV, TG-DTA e DRX; gerar o PDF A4 com texto selecionável pelo caminho de PDF do exportador (seção 8); medir o lote de 20 amostras; testar valor ausente, origem e repetibilidade | Contrato aprovado pelo usuário; testes passando; figura de referência aprovada; tempo do lote medido |
| FE-2 | A tabela e as conversões são seguras? Escolher a biblioteca de XLSX (licença e tamanho conferidos); testar as conversões exatas (K e cm⁻¹) e o aviso nas demais; testar o agrupamento de réplicas sem média escondida; enviar duas colunas ao Plot genérico com barras de erro | Biblioteca escolhida com licença anotada; conversões e rótulo “média de n medições” testados; envio ao Plot genérico funcionando |
| FE-3 | O gerador escreve só o que o histórico prova? Escrever as frases-modelo de IV, TG-DTA, DRX e Magnetismo em português e em inglês; extrair os números do texto de três projetos de exemplo e conferir contra o histórico; conferir cada referência do manifesto contra a fonte; testar a lista de conferência | Todo número do texto confere; referências conferidas ou marcadas; a lista de conferência bloqueia a exportação até a confirmação |
| FE-4 | Os dados-fonte e o pacote FAIR são válidos? Validar o `ro-crate-metadata.json` e o `CITATION.cff` com validadores (a escolher; a conferir); testar um depósito no ambiente de teste do Zenodo (a conferir); redesenhar um painel a partir do CSV e da receita; testar a revisão de nomes, caminhos e autorização | Validadores sem erro; redesenho reproduz o SVG; revisão funcionando; versão do RO-Crate e do esquema do CFF anotadas |
| FE-5 | Qual rota de Python? Medir carga e pacotes disponíveis no Pyodide (a conferir) e o protocolo JSON com o Python do usuário; testar que nada roda ao abrir um projeto e que o hash do script entra no histórico | Rota escolhida por ADR; teste “nada roda ao abrir” passando |
| F7-1 | O UV-Vis lê e analisa em dados reais? Ler arquivos de pelo menos dois aparelhos (texto, `.sp`, `.jws`) e comparar com um segundo leitor; reproduzir a tabela de Tauc e a ida e volta de Kubelka–Munk; medir em espectros reais a sensibilidade do Eg à janela e ao expoente, com linha de base, espalhamento e cauda reais; calibrar o limiar do aviso; conferir Makuła, Pacia e Macyk (2018); medir o degrau de troca de lâmpada | Leitura idêntica à do segundo leitor em pelo menos cinco arquivos; tabelas reproduzidas; limiar do aviso confirmado ou trocado; Eg dos padrões dentro da faixa da literatura anotada; ε e calibração iguais às de uma planilha |
| F7-2 | O Raman marca raios cósmicos sem estragar picos? Ler `.wdf` e arquivos da Horiba com amostra; testar a marcação em varreduras com e sem pico estreito verdadeiro; calibrar o eixo com o silício; comparar a linha de base com a do IV | Taxas de falso positivo e de falso negativo medidas e relatadas; calibração conferida; leitores iguais a um segundo leitor |
| F7-3 | A CV dá os mesmos números do programa do potenciostato? Reproduzir Randles–Ševčík e o ΔEp teórico; testar a medição do pico de volta com a linha de base extrapolada em voltamogramas sintéticos e reais; ler `.mpt` e `.dta`; tratar a convenção de sinal; comparar com o programa do potenciostato | ip, Ep e E½ iguais aos do programa dentro de uma tolerância fixada no spike; convenção de sinal definida e testada; referência de potencial sempre anotada |
| F7-4 | A EIS ajusta e valida? Recuperar os parâmetros de um circuito de Randles com CPE e Warburg em dados sintéticos com ruído (viés e dispersão); comparar com impedance.py ou pyimpspec em dados reais; testar o diagnóstico de Kramers–Kronig e o resíduo complexo em `lib.fit` | Parâmetros sintéticos recuperados com viés abaixo de 1% (hipótese); concordância com o programa de referência; diagnóstico funcionando |
| F7-5 | A área BET e os critérios batem com a referência? Reproduzir a tabela de BET; conferir os critérios de Rouquerol, a ISO 9277 (σ, STP e tolerância de 20%) e o AIF; ler relatórios de pelo menos um fabricante; comparar a área do app com a do programa do aparelho na mesma faixa | Critérios e constantes conferidos; área igual à do programa na mesma faixa (tolerância de 1%, hipótese); AIF lido e escrito sem perda |
| F7-6 | O calor específico lê e ajusta? Reproduzir os oráculos de Schottky e de Debye; ler o `.dat` do calor específico; conferir a subtração de adenda contra o programa do PPMS (a conferir); calcular a entropia magnética de um composto de S conhecido | Oráculos reproduzidos; colunas do arquivo definidas; entropia compatível com R ln(2S + 1) dentro da incerteza; limite de θD/20 confirmado ou trocado |
| F7-7 | A cinética resiste a ruído e linha de base? Reproduzir a tabela de cinética; repetir com ruído e linha de base simulados; analisar uma série real de pelo menos três taxas; conferir a ICTAC (2011); conferir a entalpia contra um padrão de calibração, se houver DSC (a conferir) | Sensibilidade ao ruído medida para os três métodos; série real analisada com os três resultados lado a lado; recomendação da ICTAC conferida |

Os spikes F7-8 a F7-10 (ESI-MS, Mössbauer e XPS) são definidos quando o módulo entrar na fila, com a mesma estrutura: leitor conferido contra um segundo leitor, oráculo independente e relatório.

Cada spike termina com um relatório curto (pergunta, método, dados, resultado, decisão) em `docs/spikes/FE-x.md` ou `docs/spikes/F7-x.md` e, quando muda o plano, com um ADR (seção 20). A ordem: o FE-1 antes do marco E1; o FE-2 e o FE-3 antes do E2; o FE-4 e o FE-5 antes do E3; e cada F7-x antes do marco correspondente (o F7-1 antes do 7.1, o F7-3 e o F7-4 antes do 7.2, o F7-5 antes do 7.3, o F7-6 antes do 7.4, o F7-2 e o F7-7 antes do 7.5). Onde faltar amostra, o spike registra “sem amostra” e o app mantém “não verificado”.

### Amostras a pedir

As amostras alimentam do FE-1 ao F7-7. Quem contacta fabricantes e colegas é o usuário; o plano só prepara os pedidos (modelo no apêndice, seção 25) e não contacta ninguém sem instrução. Dados não publicados ficam no repositório privado de dados (seção 19), e só dados com licença ou autorização escrita entram no repositório aberto. Concentrações, absorbâncias, massas, áreas de eletrodo, caminhos ópticos e temperaturas são digitados ou confirmados pelo usuário, nunca tirados do nome do arquivo sem essa confirmação.

| Amostra | Para quê | Spike | Quem fornece |
| --- | --- | --- | --- |
| Dois ou três projetos reais já analisados (IV, TG-DTA, DRX e Magnetismo), com os resultados que o usuário considera corretos | Ficha, tabela e Métodos | FE-1 a FE-3 | O usuário |
| Textos de Métodos de artigos do grupo, em português e em inglês | Frases-modelo | FE-3 | O usuário |
| Espectros de absorção de uma solução em cinco concentrações e uma titulação 1:1, com concentrações e caminho óptico anotados | Calibração e titulação | F7-1 | O usuário |
| Reflectância difusa de um ou mais semicondutores de gap conhecido na literatura (TiO₂ ou ZnO, por exemplo; valores a conferir) | Tauc e Kubelka–Munk | F7-1 | O usuário |
| Espectros Raman de uma amostra com raios cósmicos e do silício como padrão | Marcação de raios cósmicos e calibração | F7-2 | O usuário |
| Voltamogramas de ferroceno em pelo menos cinco velocidades, com área do eletrodo e concentração anotadas, e a EIS de uma célula de teste de circuito conhecido, nos formatos do potenciostato | CV e EIS | F7-3 e F7-4 | O usuário e colegas |
| Isotermas de N₂ a 77 K de um material de área certificada e de um microporoso, nos formatos do aparelho e em AIF, se existir | BET e critérios | F7-5 | O usuário e colegas |
| Calor específico de um composto de spin conhecido, em campo zero e em campo | Schottky, Debye e entropia | F7-6 | O usuário e colaboradores |
| TG ou DSC de uma decomposição conhecida (oxalato de cálcio monoidratado, por exemplo) em pelo menos três taxas de aquecimento | Cinética | F7-7 | O usuário |
| Um arquivo de cada instrumento citado na decisão 1 | Leitores | F7-1 a F7-7 | Colegas ou fabricantes |

### Riscos e pendências de conferência

| Risco | Efeito | Mitigação |
| --- | --- | --- |
| Ficha ou tabela com número sem origem, ou desatualizado | Resultado errado entregue como verificado | Origem em todo número; ficha exportada com hash do projeto; teste de origem (FE-1) |
| Escolha automática entre análises (janela de Tauc, faixa de BET, modelo de decaimento) | Decisão científica tomada pelo app | “Fixar na ficha” é ação do usuário; “—” enquanto não fixar |
| Escopo dos extras (nove módulos de técnica) | Atraso e dívida de manutenção | Critério de entrada; fila por demanda na Fase 7; módulos que podem ficar fora para sempre |
| Tauc com expoente ou janela inadequados | Eg errado em centenas de meV | Quatro expoentes lado a lado; janela arrastável; aviso de sensibilidade; texto preso ao F7-1 |
| BET fora dos critérios de Rouquerol, STP ou massa ativada trocados | Área sem sentido físico; erro de 1,3% só pela convenção de STP | Gráfico de n (1 − p/p0), critérios visíveis, sugestão sem imposição; convenção de STP e massa ativada explícitas |
| Convenção de sinal da corrente ou escala de potencial trocadas | Potencial redox errado | Campo explícito de convenção, “desconhecida” quando falta; tabela de escalas editável, sem valor de fábrica |
| Kissinger, OFW e Friedman lidos como verdade | Ea enganosa | Três métodos lado a lado com o modelo suposto; ruído testado no F7-7; ICTAC conferida |
| Fração de área do Mössbauer tomada por fração molar | Fração de alto e baixo spin errada | Aviso ao lado do número; frações livres de recuo a conferir |
| Métodos gerados com informação inventada | Texto de artigo com erro | Só o que o histórico prova; lacunas “\[preencher\]”; lista de conferência; teste de extração de números |
| Pacote FAIR expõe nomes, caminhos ou arquivos de terceiros | Vazamento ou violação de licença | Revisão antes de exportar; autorização marcada; licença sem valor padrão |
| Python executa código ao abrir um projeto de terceiros | Execução de código malicioso | Nada roda ao abrir; aviso; execução fora do app na rota 2 |
| Licenças de tabelas (NIST, COD, constantes) e de bibliotecas (XLSX, validadores, impedance.py) | Impedimento de embutir | Conferir nos spikes; baixar sob demanda; tabelas editáveis |
| Formatos de potenciostatos, aparelhos de sorção, calor específico e Raman diferentes do esperado | Leitura errada | Só com amostra; leitor guiado por parâmetros; relatório de leitura; fuzzing (seção 19) |

**Pendências de conferência** (tudo o que a seção marcou “a conferir”, com o lugar onde se resolve):

- Na camada 1 (FE-1 a FE-5): a versão atual do RO-Crate e do esquema do `CITATION.cff` e os validadores; as revistas que pedem dados-fonte e em que formato; a licença da biblioteca de XLSX; o caminho de PDF do exportador; a rota de Python (Pyodide contra o Python do usuário).
- No F7-1: Makuła, Pacia e Macyk (2018); o degrau de troca de lâmpada entre 320 e 360 nm; o limite de linearidade de A; o limiar do aviso de sensibilidade do Tauc; o efeito de linha de base e de espalhamento reais; o formato `.spc`.
- No F7-2: os valores de calibração do Raman (silício, poliestireno e ciclo-hexano); os formatos `.wdf` e da Horiba.
- No F7-3 e no F7-4: o procedimento de Nicholson para o pico de volta; o ΔEp teórico (57 ou 59 mV); Gritzner e Kůta (1984); as convenções de sinal; Schönleber e colaboradores (2014); o peso 1 / módulo; as licenças de impedance.py, impedancefitter e pyimpspec; os formatos dos potenciostatos.
- No F7-5: os critérios de Rouquerol e a ISO 9277 (σ, tolerância de 20%); Thommes e colaboradores (2015); o AIF; o estudo de reprodutibilidade do BET (autores, ano e periódico); a curva t; o calor isostérico; os formatos dos fabricantes.
- No F7-6: as colunas do calor específico do PPMS; a subtração de adenda; o limite de θD/20.
- No F7-7: a ICTAC (2011); o efeito de ruído e de linha de base; a calibração de entalpia.
- Nos F7-8 a F7-10 (por demanda): a versão do mzML; as licenças do ProteoWizard e do NIST; a integral de transmissão e as frações livres de recuo (Mössbauer); o C 1s em 284,8 eV e as separações spin–órbita (XPS); o VAMAS.
- Deduções minhas, sem fonte externa e com teste numérico ou de lógica: a prioridade e o esforço da tabela de candidatos; o vigésimo do máximo de n (1 − p/p0) no BET; a família de janelas e o aviso de sensibilidade do Tauc; “Fixar na ficha” como ação do usuário; o resíduo complexo com o Ceres na EIS; a comparação do Schottky com o D do Magnetismo; o limite de θD/20.
- Citações a verificar antes de qualquer publicação: Makuła, Pacia e Macyk (2018); Thommes e colaboradores (2015); Rouquerol e colaboradores; Gritzner e Kůta (1984); Schönleber e colaboradores (2014); Vyazovkin e colaboradores (2011); Nicholson; o estudo de reprodutibilidade do BET.

### Decisões do usuário

| Nº | Decisão | Minha recomendação | Quando |
| --- | --- | --- | --- |
| 1 | Técnicas e equipamentos do grupo (quais extras valem) e quem fornece os arquivos | Listar as técnicas usadas toda semana e os aparelhos; os módulos entram na ordem da tabela de candidatos, e só os que o grupo usa | Antes de qualquer módulo da camada 2 |
| 2 | Ordem dos recursos transversais | Calculadoras na Fase 1; ficha e dados-fonte no fim da Fase 2; tabela e Métodos depois da Fase 3; FAIR depois | Na aprovação do plano |
| 3 | Conteúdo e layout da ficha | Retrato por padrão; 3 a 6 resultados-chave por técnica; português e inglês; o usuário revisa a lista de resultados-chave de cada técnica | Antes do FE-1 |
| 4 | UV-Vis: escopo e aparelhos | Absorção em solução, calibração, titulação 1:1 e Tauc; reflectância difusa só se o grupo mede sólidos | Antes do F7-1 |
| 5 | Eletroquímica: só CV ou CV e EIS | CV primeiro; EIS só se o grupo usa impedância; potenciostatos do grupo | Antes do F7-3 |
| 6 | Sorção de gases: gases e aparelhos | Só entra se o grupo mede isotermas; N₂ a 77 K e CO₂ a 273 K primeiro | Antes do F7-5 |
| 7 | Calor específico | Só com PPMS ou equivalente no grupo; antes, conferir se o Magnetismo já cobre a necessidade | Antes do F7-6 |
| 8 | Fora do plano: imagens (MEV, MET e AFM), XAS e EXAFS, estrutura de monocristal, SAXS e GIWAXS em 2D, simulação digital de voltametria, IAST e NLDFT, titulações e cinéticas em vários comprimentos de onda | Confirmar a exclusão; vão para o backlog da seção 22 com a razão | Na aprovação do plano |
| 9 | Python opcional: se entra e por qual rota | Só depois da Fase 6; rota 2 (Python do usuário), se for pedido | No fim da Fase 6 |
| 10 | Dados de teste dos extras | Privados por padrão; públicos só com autorização escrita, como nos outros módulos | Antes dos spikes |

As decisões 1 a 10 entram na seção 24, com as dos outros módulos. A seção 17 termina aqui.

## 18. Integração com o Google Drive

**Recomendo tratar o Drive como uma ponte opcional e explícita entre o computador do usuário e a nuvem dele, nunca como o lugar onde o projeto vive.** O projeto continua sendo um arquivo local (seção 5). O módulo `plotfast.drive` envia e recebe cópias, mostra o que vai sair antes de cada envio e não passa por nenhum servidor do PlotFast, porque não há servidor. A escolha de escopo molda todo o resto: com `drive.file` (não sensível, segundo o Google) o app só enxerga o que criou ou o que o usuário escolheu num seletor do Google, e a verificação do app deve ser leve, mas não está dispensada (a página de escopos do Drive diz que os não sensíveis exigem a verificação básica; o que ela pede na prática fica para o spike FD-3); com os escopos amplos (`drive` e `drive.readonly`, restritos) o app navegaria por tudo, ao custo de verificação e de reverificação anual. Recomendo `drive.file`, o seletor do Google para trazer dados que já estão no Drive e um guia de pasta sincronizada que vale desde a Fase 1 e não usa API nenhuma.

Esta seção pertence à Fase 3, marcada como “a confirmar” nas seções 6 e 22, e usa o modelo de dados (seção 5), a importação (seção 7), o exportador (seção 8) e a barra de status (seção 10). Toda afirmação sobre regras do Google traz a data da consulta (07 e 08/11/2026, com leitura ou releitura em 30/11 e 01/12/2026) e vem de páginas oficiais listadas na seção 25; o que não consegui confirmar fica “a conferir”, com o spike que resolve.

### O que o usuário ganha e o que não ganha

| Caso de uso | Como funciona | Observação |
| --- | --- | --- |
| Trazer dados brutos que já estão no Drive | O botão “Escolher no Drive” abre o seletor do Google no navegador; os arquivos escolhidos entram no fluxo de importação da seção 7 | O usuário escolhe o instrumento e digita massa e massa molar como sempre; nada é lido do nome do arquivo nem da pasta |
| Guardar o projeto na nuvem | “Salvar no Drive” envia uma cópia consistente do projeto; “Abrir do Drive” a traz de volta | Cópia sob comando, não sincronização contínua |
| Continuar em outro computador | “Abrir do Drive” no outro computador, depois de conectar a mesma conta | Uma pessoa por vez; o app avisa quando as duas pontas mudaram |
| Enviar figuras, dados-fonte e pacotes | Botão “Enviar para o Drive” no painel de exportação (seção 8) | O app nunca muda permissões de compartilhamento |
| Compartilhar com colegas | O usuário compartilha o arquivo pelo próprio Drive; o colega o escolhe no seletor do PlotFast | O PlotFast não implementa permissões |
| Marcar versões | “Salvar versão nomeada” cria um arquivo à parte na pasta de versões | Detalhes em Versões na nuvem |

**Não entra:** edição simultânea; sincronização contínua em segundo plano; mesclagem automática de projetos; navegação livre por todo o Drive; edição de Planilhas ou Documentos do Google a partir do PlotFast (só leitura, por exportação); troca de permissões de arquivos, porque um link público criado por engano seria o pior erro possível aqui.

### Três caminhos e a recomendação

Há três maneiras de ligar o PlotFast a uma nuvem. Recomendo combinar as duas primeiras.

| Caminho | O que o app enxerga | Verificação e custo | Principais riscos | Veredito |
| --- | --- | --- | --- | --- |
| A. Pasta sincronizada: o cliente do Drive, do OneDrive ou do Dropbox, ou o Syncthing, mantém uma pasta no computador, e o app só lê e grava arquivos locais | Tudo o que estiver na pasta | Nenhuma API, nenhuma verificação, nenhum custo | Projeto SQLite em modo WAL dentro de pasta sincronizada pode gerar cópias de conflito e arquivos `-wal` e `-shm` incompletos | Obrigatória, a partir da Fase 1 (marco D0) |
| B. API do Drive com `drive.file` e o seletor do Google | Arquivos criados pelo app e arquivos escolhidos pelo usuário no seletor | Projeto no Google Cloud e escopo não sensível; verificação a conferir (FD-3) | O seletor pode não alcançar o que o grupo precisa (FD-1) | Recomendada (módulo `plotfast.drive`, marcos D1 e D2) |
| C. API do Drive com escopo restrito (`drive.readonly` ou `drive`) | Todo o Drive do usuário | Verificação do app, vídeo de demonstração, domínio verificado e reverificação a cada 12 meses; avaliação de segurança se houver servidor (a página não trata o caso só local) | A verificação pode atrasar ou ser negada; um token vazado alcança muito mais | Só com decisão explícita, depois do FD-1 (decisão 3) |

No Drive para computador, o modo espelhado (Mirror) mantém os arquivos sempre no disco e na nuvem, e o modo de streaming (Stream) os mantém principalmente na nuvem e só os traz quando são acessados, segundo a página de ajuda do Google. Por isso o guia da rota A manda guardar projetos em pastas espelhadas ou marcadas como disponíveis offline. A página não lista sistemas compatíveis nem cita o Linux; no Linux, a rota A depende de haver um cliente de sincronização (a conferir).

A rota A não custa nada e protege quem escolher uma pasta sincronizada por conta própria, e por isso o plano a trata como obrigatória. Ela tem três partes. Primeira, o app grava uma trava ao lado do projeto (`<nome>.plotfast.lock`, com o nome do computador, a hora e o identificador da sessão), que some ao fechar o projeto, e avisa quando encontra a trava de outra máquina. Segunda, Arquivo > Exportar cópia do projeto gera um arquivo único e consistente (a rotina de cópia consistente, adiante), pronto para a pasta sincronizada ou para anexar a um e-mail. Terceira, o guia de uso traz a regra de ouro: nunca abrir o mesmo projeto em dois computadores ao mesmo tempo. A trava avisa e não bloqueia, porque pastas sincronizadas atrasam e uma trava rígida deixaria o usuário preso (dedução minha).

### O que conferi na documentação do Google

Consultei as páginas oficiais em 07 e 08/11/2026 e li ou reli quase todas em 30/11 e 01/12/2026 (a de ajuda do Drive para computador, não). A releitura mudou a linha da cobrança, porque a página de cotas foi atualizada em 27/11/2026, e acrescentou à da revogação o alcance de projeto que a página de login indica; o resto que reli conferiu com o que a tabela diz. A tabela traz o que cada página diz e o efeito no plano; o apêndice I (seção 25) lista os endereços e as datas de atualização.

| Tema | O que a página diz | Efeito no plano |
| --- | --- | --- |
| Redirecionamento do login | Em apps de computador vale o endereço de loopback (`127.0.0.1` com porta livre aleatória); o esquema de URI próprio e a cópia manual do código “não são mais suportados”; `localhost` pode dar problema com firewall | Listener local em `127.0.0.1`; sem `plotfast://`; sem copiar e colar |
| PKCE e segredo do cliente | “Sempre use PKCE”; apps de computador são clientes públicos; a página lista o `client_secret` como opcional | PKCE com S256 sempre; se o endpoint exigir o segredo, ele vai embutido e é tratado como público (FD-3) |
| Navegador do login | Para apps de computador, a página manda abrir o navegador do sistema e cita o WKWebView como exemplo de agente de usuário embutido que o Google proíbe (erro `disallowed_useragent`) | Login só no navegador padrão do sistema |
| Revogação | POST em `https://oauth2.googleapis.com/revoke`; revogar o token de acesso revoga também o de atualização, e a revogação remove os escopos concedidos ao projeto e invalida os tokens de todos os clientes registrados nele | O botão Desconectar chama a revogação; como ela vale para o projeto inteiro, desconectar num computador pode invalidar a sessão do mesmo usuário em outro, e o app trata isso como pedido de nova conexão (dedução minha; a conferir no FD-3) |
| Classes de escopo do Drive | `drive.file`, `drive.appdata` e `drive.install` são não sensíveis; `drive`, `drive.readonly` e `drive.metadata.readonly` são restritos; a página diz que os não sensíveis exigem só a verificação básica do app, o que agiliza a do escopo de arquivos criados ou abertos pelo app | Só `drive.file` na primeira versão |
| O que o `drive.file` cobre | Arquivos novos criados pelo app e arquivos existentes que o usuário abre com o app ou compartilha com ele pelo Picker ou pelo seletor do próprio app; a página não fala de pastas | Pasta escolhida: FD-1 |
| Seletor em apps de computador | Abre numa aba do navegador padrão, ativado por `trigger_onepick=true` com `prompt=consent`; só `drive.file`, sem outros escopos; devolve `picked_file_ids` na volta; pasta exige `allow_folder_selection=true`; é preciso habilitar a Picker API; um ID de cliente por plataforma | Importação da seção 7; a cada seleção o Google mostra a tela de consentimento antes do seletor e, nas imagens da página, mais uma ao confirmar |
| Cotas | Por minuto, 1.000.000 unidades por projeto e 325.000 por usuário em cada projeto; envio de até 750 GB por dia por usuário; arquivo de até 5 TB; os erros 403 e 429 pedem espera exponencial | Cotas folgadas (cálculo adiante); espera exponencial no cliente |
| Custo por chamada | Ler metadados custa 5 unidades; listar, 100; criar ou atualizar, 50; baixar ou exportar, 200 | Menos listagens e mais consultas diretas por ID |
| Cobrança | Lida em 30/11 e 01/12/2026 na página de cotas (atualizada em 27/11/2026) e só em 30/11/2026 nas de preços (atualizada em 27/11/2026) e de camadas de uso (atualizada em 28/11/2026); a leitura de 07 e 08/11 trazia outro modelo, com limiar diário de 400.000.000 unidades, e foi substituída. O nível padrão (Standard Tier) não custa nada, não pede conta de faturamento e, segundo a página, nunca gera cobrança; a API do Drive não tem limite diário de requisições, desde que se respeitem os limites por minuto; o limite de saída de 1 TiB por dia e por projeto consta da página, mas ainda não é aplicado. O nível escalado (Scaled Tier) é opcional e só cobra a partir de 01/04/2027, acima de franquias diárias por grupo de chamada (Light, Medium, Plus e Premium: 20.000.000, 7.000.000, 4.000.000 e 1.000.000 de requisições com resposta 2xx por dia e por conta de faturamento). Desde 24/11/2026, projetos que já tinham limites maiores continuam funcionando, mas só pedem mais cota se aderirem ao nível escalado ou atestarem a exceção de uso interno, que a página restringe a projetos usados só por usuários da mesma organização do Google Workspace | Sem custo no nível padrão, no qual o plano fica; o nível escalado só entra se o limite por minuto virar problema, e a exceção de uso interno não serve a um app com usuários de fora da organização do titular (dedução minha, pela condição da página); reler esta página antes do FD-4 e de cada versão para testadores (seção de riscos) |
| Validade do token de atualização | Deixa de valer se o usuário revoga, se ficar seis meses sem uso, se a conta passar de 100 tokens por ID de cliente, se a administração restringir o serviço (erro `admin_policy_enforced`) ou, em projeto externo no status “Testing”, após 7 dias (exceto com escopos básicos) | Publicar o consentimento em produção; em qualquer motivo de token inválido (a página só nomeia o erro nas políticas de sessão do Google Cloud; nos outros motivos, a conferir no FD-3), tratar `invalid_grant` |
| App não verificado | Escopo sensível ou restrito sem verificação mostra a tela de “app não verificado” e limita o app a 100 novos usuários; a página não diz o que vale para escopo não sensível | Conferir no projeto real (FD-3) |
| Escopos restritos | Avaliação de segurança para quem armazena ou transmite dados restritos em servidores (o caso só local não é tratado); reverificação a cada 12 meses; exige domínio verificado, política de privacidade e vídeo de demonstração | A rota C fica cara |
| Envio de arquivos | Simples e multipart até 5 MB; retomável acima disso e para a maioria dos casos; blocos em múltiplos de 256 KB (menos o último); a sessão expira em uma semana; os metadados vão na abertura da sessão | Sempre retomável |
| Revisões | Revisões antigas de arquivos binários ficam tipicamente 30 dias e podem sumir antes se passarem de 100; só revisões marcadas “Keep Forever” podem ser baixadas (até 200, contando no armazenamento) | Versões nomeadas como arquivos à parte |
| Exportar arquivos do Google | Conteúdo exportado limitado a 10 MB; `files.export` aceita `drive.file` | Planilhas grandes: mensagem clara |
| Campos do arquivo | `version` cresce a cada mudança no servidor, até as invisíveis ao usuário; `md5Checksum` e `headRevisionId` existem para arquivos binários; `appProperties` é privado do app; na página que li não vi atualização condicional (`If-Match`) | Mudança detectada por `md5Checksum` e `version`; janela de corrida a medir (FD-2) |
| Guardar o segredo | O crate `keyring` usa o Credential Manager do Windows, o chaveiro do macOS e, no Linux, o Secret Service (D-Bus) ou o keyutils, com licença MIT ou Apache-2.0; o plugin `tauri-plugin-keyring-store` (versão 0.3.1, mantenedor único) mostra segredos em texto simples cruzando o IPC em alguns comandos | Tokens só no Rust, com o `keyring` direto |

### Alternativas descartadas

| Alternativa | Por que não |
| --- | --- |
| Servidor próprio do PlotFast fazendo o login e guardando tokens | Criaria servidor, custo, guarda de dados pessoais (LGPD) e um ponto único de falha, para resolver o que o fluxo de loopback com PKCE já resolve |
| Escopo `drive` completo logo de início | Verificação anual e risco maior de vazamento, sem necessidade comprovada antes do FD-1 |
| `drive.appdata` (pasta oculta do app) | O usuário não vê esses arquivos no Drive; para dados de pesquisa, transparência pesa mais (dedução minha) |
| Webview embutida para o login | Bloqueada pelo Google (`disallowed_useragent`) |
| Esquema de URI próprio (`plotfast://`) ou copiar e colar o código | A página do Google diz que não são mais suportados |
| Notificações de mudança (`changes.watch`, `files.watch`) | Só avisam, sem os dados da mudança; pedem um servidor HTTPS com certificado válido para receber as chamadas, e os canais vencem em 1 dia (arquivos) ou 1 semana (lista de mudanças), sem renovação automática (página atualizada em 07/11/2026, lida em 01/12/2026); um app de computador sem servidor não se encaixa (dedução minha), e o plano consulta periodicamente |
| Sincronização contínua do arquivo vivo | O arquivo muda a cada alteração (modo WAL); um envio no meio de uma escrita corromperia a cópia |
| Mesclagem automática de projetos (CRDT) | Complexidade alta e risco de resultado científico errado sem o usuário ver; fica no backlog, com o histórico numerado como base (dedução minha) |

### Login e seletor

O login usa o fluxo de código de autorização com PKCE e endereço de loopback, que é o que a página do Google prescreve para apps de computador. Quem faz tudo é o núcleo em Rust; a interface (webview) nunca vê um token.

1. **Consentimento do usuário.** O botão “Conectar ao Google Drive” abre primeiro uma tela do próprio PlotFast, que diz em três linhas o que o app verá (só o que criar ou o que você escolher), o que não acontece (nada passa por servidor do PlotFast) e como desconectar.
2. **Preparo.** O núcleo gera o `code_verifier` e o `code_challenge` com S256, um `state` aleatório de 128 bits e abre um listener em `127.0.0.1`, numa porta livre aleatória.
3. **Navegador.** O app abre o navegador padrão do sistema com a URL de autorização (`response_type=code`, `scope=https://www.googleapis.com/auth/drive.file`, `access_type=offline`, `code_challenge`, `code_challenge_method=S256`, `state`; para o seletor, mais `prompt=consent`, `trigger_onepick=true` e `allow_multiple=true`).
4. **Volta.** O Google redireciona para `http://127.0.0.1:<porta>/` com `code`, `state` e, quando houve seleção, `picked_file_ids`. O listener confere o `state` (se diferir, descarta a chamada), mostra a página “Pronto, volte ao PlotFast”, aceita uma única requisição válida e fecha, com tempo limite de 5 minutos (dedução minha).
5. **Troca.** O núcleo troca `code` e `code_verifier` por tokens no endpoint de token. O token de atualização vai para o chaveiro do sistema; o de acesso fica só na memória.
6. **Conta.** O app mostra a conta conectada. Como o seletor não admite outros escopos além de `drive.file`, nome e e-mail não vêm do login: tento obter por `about.get` (a conferir se `drive.file` basta; senão o app mostra só “conta conectada”).
7. **Uso.** Cada chamada leva o token de acesso. Se vier 401, o app renova uma vez e repete; se a renovação falhar com `invalid_grant`, marca a sessão como expirada e pede para reconectar, sem laço.
8. **Desconectar.** O app chama a revogação, apaga o token do chaveiro, marca os vínculos dos projetos como “desconectados” (sem apagá-los) e oferece abrir a página de permissões da conta Google para conferir.

A página do seletor para apps de computador não menciona PKCE, e a página geral de apps de computador manda usar PKCE sempre; o FD-3 confirma que o Google aceita os dois juntos. Como o seletor exige `prompt=consent`, cada nova seleção mostra a tela de consentimento antes do seletor, e a primeira tela do app explica isso para não parecer erro.

### Guarda dos segredos

| Segredo | Onde fica | Quem acessa |
| --- | --- | --- |
| Token de atualização | Chaveiro do sistema, pelo crate `keyring`, no núcleo Rust | Só o Rust; nunca a interface (JavaScript), o projeto, o pacote FAIR, o relatório de problemas ou os logs |
| Token de acesso | Memória do processo Rust | Só o Rust; descartado ao desconectar ou fechar o app |
| ID de cliente (e o segredo do cliente, se o Google o exigir) | Embutidos no binário | Públicos por natureza: app de computador é cliente público |
| Linux sem chaveiro (Secret Service ausente) | Por padrão não se guarda nada e o login é pedido a cada sessão; a pedido, um arquivo de credenciais cifrado com senha | Decisão 6; FD-3 |
| Plugin `tauri-plugin-keyring-store` | Não adotado | Mostra segredos em texto simples no IPC em alguns comandos, e o mantenedor é único; usar o `keyring` direto mantém o segredo dentro do Rust |

### Projeto no Google Cloud e tela de consentimento

- **Titular.** Um projeto dedicado, com pelo menos dois proprietários, para não depender de uma pessoa (decisão 4). No nível padrão o projeto não tem conta de faturamento nem cobrança; se um dia aderir ao nível escalado (a cobrança começaria em 01/04/2027, segundo a página lida em 01/12/2026), o custo recairia sobre a conta de faturamento ligada ao projeto, e então recomendo alerta de orçamento no Cloud Billing.
- **APIs habilitadas.** Google Drive API e Google Picker API.
- **Cliente OAuth.** Tipo “Aplicativo para computador”. A página do seletor pede um ID de cliente por plataforma (computador, Android e iOS); a conferir no FD-3 se um só ID de computador serve a Windows, macOS e Linux.
- **Tela de consentimento.** Tipo de usuário externo e status de publicação “Em produção” (em “Testing” o token de atualização expira em 7 dias, exceto com escopos básicos). Nome do app, e-mail de suporte, logotipo, página inicial e política de privacidade (texto no apêndice, publicado no site do projeto, seção 21). A conferir no FD-3: se o Google exige verificação ou mostra “app não verificado” para um app que só pede `drive.file`, e se aceita o site do projeto no GitHub Pages como domínio autorizado ou exige domínio próprio (decisão 5).
- **ID de cliente próprio (avançado).** Em Configurações > Nuvem, o usuário ou a instituição pode informar o próprio ID de cliente (e o segredo, se houver). Serve a quem teve o app compartilhado bloqueado pela administração e a quem quer isolar a própria cota. É só configuração, sem código extra no fluxo (dedução minha).
- **Instituições com Google Workspace.** A administração pode restringir apps de terceiros, e o sintoma é o erro `admin_policy_enforced`. O apêndice (seção 25) traz um texto curto para o usuário enviar à TI, com o ID de cliente e o escopo pedido; o caminho exato no console de administração fica a conferir.

### Pastas no Drive e vínculo com o projeto

Com `drive.file` o app só lista o que criou ou o que foi escolhido, e por isso a organização no Drive é simples e visível ao usuário:

```text
Meu Drive/
└─ PlotFast/                              pasta raiz criada pelo app
   ├─ Projetos/
   │  └─ <projeto> (<id curto>)/
   │     ├─ <projeto>.plotfast             cópia mais recente
   │     └─ versoes/
   │        └─ AAAA-MM-DD_HH-MM <rótulo>.plotfast
   └─ Figuras/
      └─ <projeto>/                        figuras, dados-fonte e pacotes enviados
```

- **Como o app acha a pasta raiz.** Pela marca em `appProperties` (`plotfast_role=root`; a página de busca, lida em 01/12/2026, traz a consulta por `appProperties` com chave e valor, e o FD-2 confere se ela vale com o escopo do app), não pelo nome. Se o usuário renomear ou mover a pasta, o app continua achando; se a apagar, o app a recria no próximo envio.
- **Identidade é o ID, não o nome.** O Drive aceita nomes repetidos na mesma pasta; o app guarda o ID do arquivo no vínculo e só mostra o nome.
- **Nomes gerados pelo app.** Evitam os caracteres que o Windows proíbe em nomes de arquivo, mesmo que o Drive os aceite (dedução minha), para o arquivo baixado ter o mesmo nome em qualquer sistema.
- **Pasta própria do grupo.** O usuário pode escolher uma pasta existente no seletor (`allow_folder_selection=true`) como destino; isso só entra se o FD-1 mostrar que o app consegue criar arquivos nela (decisão 8).

O projeto guarda o vínculo na tabela local `cloud_link`:

```sql
CREATE TABLE cloud_link (
  provider TEXT,                    -- 'gdrive'
  remote_id TEXT,                   -- ID do arquivo no Drive
  remote_name TEXT,
  remote_parent_id TEXT,
  account_ref TEXT,                 -- identificador da conta no Drive (campo a conferir no FD-2)
  account_domain TEXT,              -- por exemplo, universidade.br ou gmail.com
  last_remote_md5 TEXT,             -- md5Checksum da última sincronização
  last_remote_version INTEGER,      -- campo version da última sincronização
  last_synced_sha256 TEXT,          -- SHA-256 da cópia enviada ou baixada
  last_synced_history_seq INTEGER,  -- maior history.seq naquele momento
  last_synced_at TEXT
);
```

A tabela é local de cada computador: a cópia enviada ao Drive sai sem ela. Ela e o campo de origem em `raw_file` (adiante) entram no esquema da seção 5 por ADR (seção 20).

### Operações e custo em cotas

Toda operação com o Drive é uma tarefa em segundo plano (seção 10), com progresso, botão de cancelar e nova tentativa; o app nunca trava por causa da rede.

| Operação | Chamadas | Unidades | Observação |
| --- | --- | --- | --- |
| Escolher arquivos | Login com `trigger_onepick=true` | — | Os IDs voltam em `picked_file_ids`; não usa a API do Drive |
| Ler metadados | `files.get` com `fields=id,name,size,md5Checksum,headRevisionId,version,modifiedTime,appProperties,trashed,parents` | 5 | `fields` explícito reduz a resposta |
| Listar o que o app enxerga | `files.list` com `q` e `pageSize` | 100 | Só quando preciso (lista de versões e de figuras) |
| Baixar | `files.get` com `alt=media`, em fluxo, com `Range` para retomar (a conferir no FD-4) | 200 | Confere o `md5Checksum` no fim |
| Exportar arquivo do Google | `files.export` (Planilhas em XLSX ou CSV) | 200 | Limite de 10 MB no conteúdo exportado |
| Enviar (criar ou atualizar) | `files.create` ou `files.update` com `uploadType=resumable` | 50 por chamada; o custo de cada bloco não está na página que li (a conferir) | Blocos de 8 MiB (32 vezes 256 KB) |
| Copiar no servidor | `files.copy` | 50 | Usado no conflito; cópias contam no limite diário de 750 GB |
| Consultar mudança remota | `files.get` do arquivo vinculado, com `fields=version,md5Checksum,headRevisionId,trashed` | 5 | Detalhes em Sincronização e conflitos |
| Mover para a lixeira | `files.update` com `trashed=true` | 50 | Só por ação confirmada do usuário; o app nunca usa `files.delete` |
| Desconectar | Revogação do token | — | Não é chamada da API do Drive |

Calculei três usos típicos com os custos da tabela e os limites conferidos:

| Uso | Conta | Unidades | Fração do limite |
| --- | --- | --- | --- |
| Importar 200 arquivos brutos | 200 leituras de metadados (5) e 200 downloads (200) | 41.000 | 12,6% do limite por minuto por usuário (325.000) |
| Salvar o projeto | Leitura antes, criação ou atualização, releitura antes do último bloco e conferência final (5 + 50 + 5 + 5) | 65, fora o custo dos blocos | 0,02% do limite por minuto por usuário |
| Consulta periódica, 8 horas por dia | 96 consultas de 5 unidades | 480 por dia por usuário | Com 1.000 usuários, 480.000 por dia; na jornada de 8 horas, 1.000 por minuto em média (0,1% do limite por minuto do projeto, de 1.000.000) e, se as 1.000 consultas caírem no mesmo minuto, 5.000 (0,5%) |

Em downloads de 200 unidades, os limites por minuto equivalem a 1.625 downloads por minuto por usuário e 5.000 por projeto; a página lida em 01/12/2026 não traz mais um limiar diário em unidades. Para o uso esperado (grupos de pesquisa, não um serviço de massa), as unidades não são o gargalo. O que merece vigia é o limite por minuto do projeto, que cerca de 24 usuários importando 200 arquivos no mesmo minuto já esgotam (1.000.000 ÷ 41.000; o app espera e repete); o volume de dados baixados (a página traz um limite de saída de 1 TiB por dia e por projeto, que ela mesma diz não aplicar ainda); e o modelo de cobrança, que mudou entre as duas leituras (linha “Cobrança” da tabela de páginas oficiais).

### Cópia consistente do projeto

O projeto vivo grava em modo WAL (seção 5): há o arquivo principal e os auxiliares `-wal` e `-shm`, e o conteúdo muda a cada comando. Enviar o arquivo vivo, ou copiá-lo para uma pasta sincronizada com o projeto aberto, pode produzir uma cópia que não abre. Por isso “Salvar no Drive”, “Exportar cópia do projeto” e o envio de versões passam todos pela mesma rotina:

1. **Revisão do que sai.** Um diálogo mostra o projeto, o tamanho estimado, a conta e o domínio dela (por exemplo, “universidade.br” ou “gmail.com”), a pasta de destino e a lista de arquivos brutos que estão apenas ligados (`linked`, seção 5), com a escolha entre “incluir no envio” (embutir na cópia) e “enviar sem eles”. Sem eles, o outro computador mostra “arquivo ligado ausente”, com o SHA-256 para religar.
2. **Cópia consistente.** O núcleo gera um arquivo único num diretório temporário do app (nunca na pasta do projeto) com `VACUUM INTO`, que o SQLite documenta como gerador de um instantâneo consistente (a conferir na documentação do SQLite no FD-2); a API de backup do SQLite é a alternativa, e o FD-2 escolhe.
3. **Limpeza só na cópia.** A cópia perde a tabela `cloud_link` e os caminhos absolutos de arquivos ligados (fica só o nome do arquivo), para não vazar nomes de pastas e de usuários do sistema. O projeto original não muda.
4. **Somas de verificação.** O núcleo calcula SHA-256 e MD5 da cópia (o MD5 serve para comparar com o `md5Checksum` que o Drive devolve).
5. **Envio retomável.** Abre a sessão com `uploadType=resumable` e os metadados (`name`, `parents` e `appProperties`), envia blocos de 8 MiB e, em caso de corte, pergunta quantos bytes chegaram (`Content-Range: bytes */<total>`) e continua dali. Se a sessão expirar (resposta 404, após uma semana), recomeça do zero; a página manda recomeçar o envio em erro 4xx, mas repetir no 403 de limite de taxa, e o FD-4 confere o que vale no meio de um envio. Antes do último bloco, relê o arquivo remoto (ver Sincronização e conflitos).
6. **Conferência.** O Drive devolve os metadados do arquivo; se o `md5Checksum` diferir do MD5 local, o app tenta de novo uma vez e depois avisa o erro, sem declarar sucesso.
7. **Registro.** Só com a conferência certa o app atualiza a tabela `cloud_link` (MD5, `version`, SHA-256, `history.seq` e hora) e apaga o temporário. Uma falha em qualquer passo não altera o vínculo; e, como o conteúdo de um arquivo só passa a valer quando o envio termina, a versão anterior no Drive deve ficar intacta (a conferir no FD-4).

As marcas em `appProperties` ficam curtas e em ASCII: `plotfast_role` (`root`, `project`, `version` ou `figure`), `plotfast_project` (UUID do projeto), `plotfast_sha256`, `plotfast_schema` (o `user_version` do esquema) e `plotfast_app` (versão do app). O SHA-256 em hexadecimal tem 64 caracteres; pelo Google, cada propriedade pode ter até 124 bytes (chave mais valor, em UTF-8) e cada app, até 30 propriedades privadas por arquivo (página lida em 01/12/2026, atualizada em 07/11/2026), e a marca do SHA-256 usa 79 bytes (15 da chave e 64 do valor), dentro do limite.

Para dar noção do tempo, calculei o mínimo físico de envio (tamanho vezes 8 dividido pela velocidade, sem sobrecarga de protocolo):

| Tamanho da cópia | A 10 Mbit/s | A 50 Mbit/s | A 200 Mbit/s |
| --- | --- | --- | --- |
| 10 MB | 8,0 s | 1,6 s | 0,4 s |
| 50 MB (6 blocos) | 40 s | 8,0 s | 2,0 s |
| 200 MB (24 blocos) | 2 min 40 s | 32 s | 8,0 s |
| 1 GB (120 blocos) | 13 min 20 s | 2 min 40 s | 40 s |

O app mostra o tempo estimado antes de enviar e avisa quando passar de 60 s (dedução minha), e o tamanho típico de um projeto sai das medições dos spikes (seção 4) e do FD-4.

### Importar dados brutos do Drive

1. Na janela de importação (seção 7) há a aba “Do Drive”, ao lado de “Do computador”.
2. “Escolher no Drive” abre o navegador no seletor do Google, com seleção múltipla. Não filtro por tipo de arquivo, porque dados de instrumentos costumam ser binários sem tipo conhecido.
3. Na volta, `picked_file_ids` traz os IDs; o app lê os metadados e mostra uma lista com nome, tamanho, data e MD5, com caixas de seleção.
4. O download vai para um diretório temporário, em fluxo, como tarefa com progresso, cancelamento e retomada; o app confere o `md5Checksum` e calcula o SHA-256. Antes de começar, confere se há espaço livre de pelo menos o dobro do tamanho.
5. Os arquivos seguem o fluxo normal da seção 7: o usuário escolhe o instrumento, confirma o leitor e digita massa e massa molar. Nada vem do nome do arquivo, da pasta ou de qualquer campo do Drive.
6. O `raw_file` ganha um campo de origem (`source_json`, por ADR) com o provedor, o ID do arquivo, a revisão, o MD5 e a data do download. O comando “Origem” (seção 5) passa a mostrar “Drive: nome do arquivo, baixado em tal data”. O Drive não vira dependência: o bruto fica embutido (ou ligado, como na seção 5).

Casos especiais:

- **Arquivos do Google.** Planilhas saem por `files.export` em XLSX ou CSV (limite de 10 MB) e vão para a tabela do Plot genérico (seção 11); Documentos e Apresentações não são oferecidos.
- **Experimentos que são pastas** (como os do RMN) entram como ZIP, e o leitor da seção 7 decide se abre o ZIP (a conferir). Importar uma pasta inteira depende do FD-1.
- **Arquivo já presente.** Se o SHA-256 já existe no projeto, o app avisa e oferece usar o existente.

### Enviar figuras e pacotes

- O botão “Enviar para o Drive” fica no painel de exportação (seção 8), ao lado de “Salvar como”. O exportador gera os arquivos localmente, como sempre, e só depois o módulo os envia para `PlotFast/Figuras/<projeto>/`: figura (SVG, PDF ou PNG), dados-fonte e receita (seção 17), ficha e pacote FAIR.
- Se já existir um arquivo com o mesmo nome criado pelo app, o app pergunta: “Manter os dois” (com sufixo, padrão) ou “Substituir” (nova revisão do mesmo arquivo).
- O app nunca muda quem pode ver o arquivo. Para compartilhar, o botão “Abrir no Drive” abre o arquivo no navegador (campo `webViewLink`), e o usuário usa o compartilhamento do próprio Drive.

### Versões na nuvem

As revisões automáticas do Drive não servem de histórico: as antigas de arquivos binários ficam em geral 30 dias, podem sumir antes e só as marcadas “Keep Forever” (até 200) podem ser baixadas. Recomendo versões nomeadas como arquivos separados:

- **Salvar versão nomeada.** Cria `AAAA-MM-DD_HH-MM <rótulo>.plotfast` em `versoes/`, com o rótulo digitado pelo usuário (por exemplo, “antes da revisão do artigo”) e `plotfast_role=version`. O app nunca sobrescreve nem apaga uma versão.
- **Painel de versões.** Lista a pasta (`files.list`, 100 unidades) com data, rótulo e tamanho, e o total ocupado. Ações: “Abrir como novo projeto” (baixa e não toca no projeto atual) e “Mover para a lixeira do Drive” (com confirmação).
- **Armazenamento.** Cada versão conta na cota do Drive do usuário; por isso o painel mostra o total.

### Sincronização e conflitos

O modelo é “cópia com base conhecida”, sem mesclagem. Cada projeto vinculado guarda na tabela `cloud_link` o estado da última sincronização, e o app compara esse estado com o de agora nos dois lados:

```text
mudou_local   =  maior history.seq atual  >  last_synced_history_seq
mudou_remoto  =  md5Checksum atual  ≠  last_remote_md5
removido      =  trashed = true  ou  resposta 404
```

O `md5Checksum` mede o conteúdo. O `version` do Drive cresce a cada mudança no servidor, até as invisíveis ao usuário (renomear, por exemplo), e por isso só entra na verificação de corrida, não na decisão de baixar. A detecção local por `history.seq` supõe que desfazer e refazer também gravam no histórico; o FD-2 confere, e, se não gravarem, o app usa um contador de mudanças gravado a cada comando, inclusive desfazer e refazer.

| Local | Remoto | Situação | Ação oferecida |
| --- | --- | --- | --- |
| Sem mudança | Sem mudança | Sincronizado | Nenhuma |
| Mudou | Sem mudança | Alterações só neste computador | “Salvar no Drive” (atualiza o arquivo) |
| Sem mudança | Mudou | Há versão mais nova no Drive | “Abrir a versão do Drive” (baixa, guarda a cópia local anterior e só então substitui, com confirmação) |
| Mudou | Mudou | Conflito | Três escolhas, abaixo; nada acontece antes de o usuário escolher |
| Qualquer | Removido, na lixeira ou sem acesso | Arquivo sumiu do Drive | “Enviar como novo arquivo” ou “Desligar do Drive” |
| Qualquer | Conta diferente da do vínculo | Conta errada | Pede para conectar a conta do vínculo; não envia |
| Qualquer | Sem rede | Offline | O trabalho local continua; “Tentar de novo” |

No conflito, as três escolhas preservam sempre os dois lados:

1. **Manter a minha.** O app copia no servidor a versão do Drive para a pasta de versões (`files.copy`, 50 unidades), com o rótulo “conflito AAAA-MM-DD\_HH-MM (cópia do Drive)”, e só então envia a minha como a mais recente.
2. **Manter a do Drive.** O app guarda a minha como cópia local ao lado do projeto (`<nome> (local, conflito AAAA-MM-DD).plotfast`) e baixa a do Drive como projeto atual.
3. **Manter as duas.** O app baixa a do Drive como projeto novo (`<nome> (do Drive).plotfast`), deixa o projeto local como está e o desliga do Drive; o usuário decide depois onde salvar cada um.

O diálogo mostra, para cada lado, data e hora, tamanho e quem modificou por último (`lastModifyingUser`; a conferir se aparece com `drive.file`). O resumo das mudanças pelo histórico exige baixar a cópia do Drive, e por isso o diálogo oferece “Baixar para comparar”. Quando as duas pontas partem do mesmo `history.seq`, o resumo lista as alterações de cada lado (comando e hora); se o histórico não for comparável, o diálogo diz isso e mostra só os totais de medições, análises e figuras. Antes de substituir qualquer arquivo local, o app guarda a cópia anterior numa pasta de recuperação por 30 dias (dedução minha) e oferece “Reverter”.

**Corrida entre dois computadores.** Na página que li não há atualização condicional, e por isso o app a trata em três passos: lê `md5Checksum` e `version` antes de começar o envio; lê de novo logo antes do último bloco e aborta se o `md5Checksum` mudou; e, no fim, compara o `md5Checksum` devolvido com o da cópia local. Sobra uma janela de segundos entre a segunda leitura e o fim do último bloco, que o FD-2 mede (dedução minha). A regra de uso continua sendo um editor por vez.

**Consulta periódica.** Com o projeto aberto e a janela em primeiro plano, o app consulta o arquivo vinculado (`files.get`, 5 unidades) ao abrir, a cada 5 minutos (dedução minha), ao recuperar o foco depois de mais de 5 minutos e antes de salvar. A consulta não baixa nada. Sem rede, o app para de consultar e mostra “sem rede”.

### Cifra opcional antes do envio

Para dados sob sigilo (contrato com empresa, resultados antes da submissão), a opção “Cifrar antes de enviar” fica desligada por padrão e, quando ligada, o Drive passa a guardar um arquivo opaco `.plotfast.enc`. A proposta (dedução minha, a medir no FD-5): cifragem autenticada em blocos (por exemplo, XChaCha20-Poly1305), chave derivada da senha com Argon2id, cabeçalho com a versão do formato, os parâmetros da derivação, o sal e o nonce, e blocos de 1 MiB com contador, para cifrar em fluxo sem carregar o arquivo inteiro. Perde-se a pré-visualização e a busca do Drive, que não serviriam para um SQLite, e ganha-se que nem a conta do Drive nem quem receber o link lê o conteúdo.

Se a senha se perder, o arquivo é irrecuperável: o app avisa na criação e pede a senha duas vezes. Para não prender os dados ao app, o formato é documentado e acompanha um script curto de decifragem em Python (FD-5). As bibliotecas candidatas em Rust são `argon2` e `chacha20poly1305` (do RustCrypto; no docs.rs, em 29/11/2026, estavam nas versões 0.6.0 e 0.11.0, as duas com licença Apache-2.0 e MIT, à escolha: apêndice H.4; a versão que vale fica para o FD-5). A mesma cifragem serviria ao arquivo de credenciais do Linux sem chaveiro (decisão 6), o que reduz o esforço.

### Privacidade e dados sensíveis

O PlotFast não coleta nada: não há servidor, telemetria nem conta do PlotFast. O núcleo fala apenas com os domínios do Google, numa lista fechada no código (`accounts.google.com`, `oauth2.googleapis.com` e `www.googleapis.com`; se o download ou a sessão de envio usarem outros domínios, a lista cresce depois do FD-3 e do FD-4). O Google guarda o que o usuário enviar, segundo os termos dele, e o PlotFast não controla isso. As regras do módulo:

- **Confirmação antes de sair.** O primeiro envio de cada projeto para cada destino mostra a revisão (lista de arquivos, tamanho, conta e domínio, pasta). Depois, o app mostra uma linha de confirmação com botão de cancelar. Perguntar sempre cansa, e nunca perguntar é perigoso (dedução minha); dados marcados como de terceiros (seção 17) pedem sempre a confirmação completa.
- **Conta pessoal ou institucional.** O diálogo mostra o domínio da conta (se `about.get` devolver o e-mail com `drive.file`; senão, só “conta conectada”, e a verificação por domínio fica desligada). Em Configurações > Nuvem o grupo pode cadastrar os domínios permitidos, e enviar dados brutos para outro domínio exige confirmação extra. Serve a instituições que proíbem dados de pesquisa em contas pessoais (dedução minha).
- **Permissões.** O app nunca cria nem altera permissões de compartilhamento.
- **O app nunca apaga.** Não usa `files.delete`; “Mover para a lixeira” exige confirmação, e “Desconectar” não apaga nada no Drive.
- **Logs e relatórios.** Sem tokens nem IDs de arquivos nos logs; o relatório de problemas mascara os IDs.
- **Esquecer.** “Esquecer o Drive neste computador” revoga o token, apaga os vínculos (`cloud_link`), os caches e a pasta de recuperação, e não toca nos arquivos do Drive.
- **LGPD e políticas da instituição.** O fluxo é entre o usuário e o Google, e a página de privacidade do projeto diz isso. Se a instituição proíbe guardar dados de pesquisa em nuvem de terceiros, a decisão é dela e do usuário, não do app; vale conferir com o encarregado de dados da instituição (isto não é aconselhamento jurídico).

### Erros, esperas e limites

| Situação | O que a API devolve | O que o app faz |
| --- | --- | --- |
| Token de acesso expirado | 401 | Renova uma vez e repete a chamada |
| A renovação falha | `invalid_grant` | Marca “sessão expirada”, lista as causas possíveis (acesso revogado, seis meses sem uso, mais de 100 tokens, status “Testing”, política da administração) e pede para reconectar; nunca entra em laço |
| A administração bloqueou o app | `admin_policy_enforced` | Explica e abre o texto para a TI (seção 25) |
| Cota por minuto | 403 (“User rate limit exceeded”) ou 429 | Espera exponencial, até 6 tentativas (dedução minha); depois mostra o erro e “Tentar de novo” |
| Falha do servidor | 5xx | A mesma espera exponencial |
| Drive cheio | 403 com motivo de cota de armazenamento (nome do motivo a conferir) | Mensagem “Seu Drive está cheio”; sem nova tentativa |
| Limite diário de envio (750 GB) | 403 | Mensagem com a regra de 24 horas; sem nova tentativa |
| Arquivo fora do alcance do app | 404 | “O PlotFast não enxerga mais este arquivo”; oferece escolher de novo no seletor |
| Rede cai no envio | Conexão interrompida | Retoma por `bytes */<total>` |
| Sessão de envio expirada | 404 na sessão | Recomeça do zero e avisa |
| Rede cai no download | Conexão interrompida | Retoma por `Range` (a conferir no FD-4) e confere o MD5 no fim |
| Planilha acima de 10 MB | Erro de limite de exportação (nome a conferir) | Orienta a exportar para XLSX pelo Google Planilhas e escolher o arquivo no seletor |

A espera exponencial segue a página do Google (o menor entre 2 elevado a n, mais até 1 segundo aleatório, e um teto típico de 32 ou 64 s). Com n de 0 a 5, as seis tentativas esperam 1, 2, 4, 8, 16 e 32 s, ou 63 s no total, mais até 6 s de aleatório, dentro do teto.

### Arquitetura

O módulo `plotfast.drive` depende só do núcleo (seção 6) e se divide em duas metades que conversam por comandos do Tauri (IPC).

| Camada | Responsabilidade | Observação |
| --- | --- | --- |
| Rust: `oauth` | PKCE, listener de loopback, troca e renovação de tokens, revogação | Fluxo próprio (algumas dezenas de linhas) ou o crate `oauth2` (a conferir); o segredo só existe aqui |
| Rust: `store` | Chaveiro (`keyring`) e, no Linux sem chaveiro, a política da decisão 6 | Nunca grava segredo em arquivo comum |
| Rust: `api` | Cliente mínimo tipado: `about.get`, `files.get`, `files.list`, `files.create`, `files.update`, `files.copy`, `files.export` e o envio retomável | Cliente HTTPS (por exemplo, `reqwest` com `rustls`; licenças lidas em 29/11/2026, menos as do provedor de criptografia do rustls, conforme o apêndice H.4; versões a fixar no FD-4); lista fechada de domínios; respeita o proxy do sistema (a conferir no FD-4) |
| Rust: `snapshot` | `VACUUM INTO`, limpeza da cópia, SHA-256 e MD5 | Reaproveitado por Exportar cópia do projeto (marco D0) |
| Rust: `sync` | Estado, matriz de decisão, consulta periódica e pasta de recuperação | Sem interface própria; devolve estados |
| Rust: `crypto` (opcional) | Cifra do marco D3 | Também serve ao arquivo de credenciais do Linux |
| TypeScript: `CloudProvider` e telas | Interface comum de provedores, diálogos, painéis e estados | Nunca recebe um token; só estados e progresso |

Os comandos de IPC são `drive_status`, `drive_connect`, `drive_pick`, `drive_list`, `drive_download`, `drive_upload`, `drive_remote_state`, `drive_disconnect` e `drive_forget`. Cada comando longo devolve um identificador de tarefa, e o progresso chega por eventos (gerenciador de tarefas da seção 10). Nenhum comando devolve token. A permissão de rede do módulo (seção 4) lista só os domínios acima, e a política de conteúdo da webview não inclui domínios do Google; assim, mesmo um erro na interface não consegue falar com o Drive nem ver um token (dedução minha).

```ts
interface CloudProvider {
  id: string                                    // gdrive, local, memory
  status(): Promise<CloudStatus>
  connect(opts?: { pick?: boolean }): Promise<PickedFile[]>
  disconnect(): Promise<void>
  list(folder: RemoteRef): Promise<RemoteFile[]>
  download(file: RemoteRef, dest: string, signal: AbortSignal): Promise<DownloadResult>
  upload(src: string, dest: RemoteRef, meta: UploadMeta, signal: AbortSignal): Promise<RemoteFile>
  remoteState(link: CloudLink): Promise<RemoteState>
}
```

Os provedores são `GoogleDriveProvider` (módulo `plotfast.drive`), `LocalFolderProvider` (a rota A; serve de teste e de exemplo) e `MemoryProvider` (testes). OneDrive, Dropbox e WebDAV ficam no backlog (seção 22), cada um com a própria autenticação e a mesma interface; a decisão 1 diz se algum deles vale antes do Drive. O módulo é distribuído como `.plotfast-module` (seção 6), com um manifesto que declara a permissão de rede, a do chaveiro e a dependência só do núcleo, e pode ser instalado depois, dentro do app.

### Interface do Drive

O item “nuvem” da barra de status (seção 10) é o ponto central e sempre mostra ícone e texto, nunca só cor. O clique abre o painel da nuvem, com conta, pasta, última sincronização e os botões que cabem ao estado.

| Estado | Texto na barra | O que o clique faz |
| --- | --- | --- |
| Desconectado | Nuvem: desconectado | Abre a tela de conexão |
| Conectado, projeto sem vínculo | Nuvem: conectado | Oferece “Salvar no Drive” |
| Sincronizado | Sincronizado há 3 min | Abre o painel |
| Alterações locais | Alterações não salvas no Drive | Salvar no Drive |
| Versão mais nova no Drive | Há versão mais nova no Drive | Abrir a versão do Drive, com confirmação |
| Conflito | Conflito com o Drive | Abre o diálogo de conflito |
| Trabalhando | Enviando 42% | Abre a lista de tarefas, com cancelar |
| Sem rede | Sem rede | Tentar de novo |
| Sessão expirada | Sessão do Drive expirada | Reconectar |

Onde mais o Drive aparece: menu Arquivo > Nuvem (Conectar, Salvar no Drive, Abrir do Drive, Salvar versão nomeada, Versões, Exportar cópia do projeto); a aba “Do Drive” da importação (seção 7); o botão “Enviar para o Drive” do painel de exportação (seção 8); e Configurações > Nuvem, com a conta, a pasta raiz (abrir no Drive), o ID de cliente próprio, os domínios permitidos, o intervalo da consulta periódica, a cifra e “Esquecer o Drive neste computador”.

| Momento | Texto (pt-BR; o inglês sai do mesmo fluxo de idiomas da seção 10) |
| --- | --- |
| Primeira conexão | “O PlotFast verá só os arquivos que criar ou que você escolher. Nada passa por servidor do PlotFast. Você pode desconectar quando quiser.” |
| Antes do seletor | “O Google vai pedir sua permissão de novo antes de mostrar o seletor. É normal.” |
| Confirmar envio | “Enviar 3 arquivos (48 MB) para PlotFast/Projetos/amostra-12 na conta nome@universidade.br?” |
| Conta fora da lista | “Esta conta (gmail.com) não está na lista de contas do grupo. Enviar mesmo assim?” |
| Conflito | “O projeto mudou aqui e no Drive. Nada será apagado: escolha como guardar os dois lados.” |
| Sessão expirada | “O Google encerrou a conexão (por exemplo, por acesso revogado ou política da instituição). Conecte de novo para continuar.” |

### Testes e critérios de aceite

Os testes do módulo seguem a pirâmide da seção 19. Os de rede rodam em todo pedido de mudança contra um servidor HTTP falso e local, que imita as respostas documentadas do Drive (308, 403, 404, 429 e 5xx), e a interface roda contra o `MemoryProvider` (seção Arquitetura). Uma conta de teste real roda toda noite, e as respostas gravadas nela alimentam os testes dos pedidos de mudança, sem rede (dedução minha), depois de passarem pela varredura de segredos.

| Teste | Entrada | Resultado esperado |
| --- | --- | --- |
| Matriz de decisão com o provedor falso | Os oito casos: sincronizado; só o local mudou; só o remoto mudou; os dois mudaram; arquivo removido, na lixeira ou sem acesso; conta diferente; sem rede; `md5Checksum` mudou entre a segunda leitura e o último bloco | A ação oferecida é a da tabela em cada caso; nada é enviado nem substituído antes da escolha do usuário; nas três escolhas do conflito os dois conteúdos continuam existindo (SHA-256 conferido) |
| Cópia consistente sob escrita | 100 cópias com `VACUUM INTO` (ou com a API de backup, conforme o FD-2) enquanto outro processo grava comandos no projeto em modo WAL | As 100 abrem; `PRAGMA integrity_check` devolve `ok` em todas; nenhuma tem a tabela `cloud_link` |
| Envio retomável cortado | Cópia de 200 MB com a conexão cortada em três pontos (começo, meio e último bloco) | O envio continua de onde parou (`bytes */<total>`); o `md5Checksum` remoto fica igual ao MD5 local |
| Sessão de envio expirada | Resposta 404 na sessão, no meio do envio | Recomeça do zero, avisa o usuário e termina com o MD5 igual; o vínculo antigo só muda no fim |
| Download grande | Arquivo de 1 GB; um segundo caso, cancelado na metade | Pico de memória abaixo de 64 MB (hipótese) e MD5 igual ao do Drive; o cancelado não deixa arquivo parcial no projeto |
| Renovação do token | Resposta 401; depois `invalid_grant` na renovação | Uma renovação e uma repetição da chamada; no `invalid_grant`, “sessão expirada” sem laço |
| Espera exponencial | Resposta 429 em todas as chamadas, com relógio simulado | Seis repetições, com esperas de 1, 2, 4, 8, 16 e 32 s mais até 1 s aleatório cada; depois, o erro e “Tentar de novo” |
| Varredura de segredos | Logs, projeto, pacote FAIR, relatório de problemas, cópia enviada e gravações do teste noturno, depois de login, envio e desconexão | Nenhum token, segredo de cliente nem ID de arquivo (no relatório) aparece, procurados por padrão e pelos valores reais do teste |
| Linux sem Secret Service | Máquina virtual sem chaveiro | O app avisa; por padrão não guarda o token e pede o login a cada sessão; com a opção da decisão 6, o arquivo cifrado só abre com a senha; nada em texto simples no disco |
| Falhas do login | `state` diferente; porta ocupada; nenhum retorno em 5 minutos | `state` errado: a chamada é descartada; porta ocupada: o app usa outra porta livre; 5 minutos: o listener fecha, o app mostra “tempo esgotado” e não deixa porta aberta |
| Planilha acima de 10 MB | Planilha do Google cuja exportação passa de 10 MB | Mensagem clara, com o caminho de exportar para XLSX pelo Google Planilhas e escolher o arquivo no seletor |
| Cópia sem rastros locais | Projeto com `cloud_link` e arquivos ligados com caminho absoluto | A cópia enviada não tem a tabela `cloud_link` nem caminho absoluto (só o nome do arquivo); o projeto original continua com os dois |
| Aritmética de cotas | Os três usos da tabela de custos e a capacidade em downloads | 41.000 unidades para 200 importações; 65 para salvar o projeto; 480 por dia para a consulta periódica; 1.625 downloads por minuto por usuário e 5.000 por projeto |
| Aviso de trava | Duas instâncias abrem o mesmo projeto, uma delas com a trava de outro computador | O aviso mostra o nome do computador e a hora da trava e não bloqueia; a trava some ao fechar o projeto |
| Teste real noturno | Conta de teste dedicada, com `drive.file` e o ID de cliente de teste, e arquivos sintéticos numa pasta datada | O ciclo completo (conectar com o token guardado, enviar, consultar, baixar e conferir o MD5) termina sem erro; o resultado fica no relatório da integração contínua (seção 19) |

**Regra de redação.** O texto do app que descreve uma regra do Google (o que o app enxerga, quanto dura o login, o que a tela de consentimento mostra, os limites de cota) fica preso ao relatório do spike correspondente (FD-1 a FD-4): enquanto algo estiver “a conferir” neste plano, o app não o afirma e mostra “não verificado”. As telas de referência da regressão visual (seção 19) são a barra de status nos nove estados e o diálogo de conflito, em tema claro e escuro.

### Entrega por marcos

#### Marco D0: pasta sincronizada com segurança (Fase 1)

- **Entra.** A trava `<nome>.plotfast.lock` ao lado do projeto, com aviso quando for de outro computador; Arquivo > Exportar cópia do projeto, pela rotina de cópia consistente; e o guia de uma página (modo espelhado ou “disponível offline” no Drive para computador, a regra de nunca abrir o mesmo projeto em dois computadores e a exportação de cópia como forma segura de levar o projeto).
- **Pronto quando.** A primeira parte do FD-2 fechada (método da cópia escolhido); o teste das 100 cópias sob escrita e o teste do aviso de trava passando; o guia revisado pelo usuário.

#### Marco D1: conectar, importar e enviar figuras (Fase 3, a confirmar)

- **Entra.** Login com PKCE e loopback, chaveiro, seletor do Google e aba “Do Drive” da importação; envio de figuras, dados-fonte e pacotes; “Desconectar” e “Esquecer o Drive neste computador”; erros e esperas; item “nuvem” da barra de status; ID de cliente próprio em Configurações; página de privacidade no site do projeto (seção 21).
- **Pronto quando.** FD-1, FD-3 e FD-4 fechados e as decisões 3, 4 e 5 tomadas; testes de login, renovação, espera exponencial, falhas do login e varredura de segredos passando; 200 arquivos importados com o MD5 conferido; tela de consentimento em produção e testada com uma segunda conta.

#### Marco D2: projeto na nuvem, conflitos e versões (Fase 3, a confirmar)

- **Entra.** “Salvar no Drive” e “Abrir do Drive” com `cloud_link`; matriz de decisão e as três escolhas do conflito; consulta periódica; versões nomeadas e painel de versões; pasta de recuperação de 30 dias e “Reverter”.
- **Pronto quando.** FD-2 fechado por inteiro; matriz dos oito casos passando no provedor falso e no Drive real; teste de corrida entre duas instâncias feito e a janela anotada no relatório; teste de “Reverter” passando.

#### Marco D3: cifra e credenciais no Linux (a pedido)

- **Entra.** “Cifrar antes de enviar” (decisão 7) e o arquivo de credenciais cifrado do Linux sem chaveiro (decisão 6), com o formato documentado e o script de decifragem em Python.
- **Pronto quando.** FD-5 fechado; script de decifragem testado contra arquivos gerados pelo app; ADR do formato (seção 20); aviso de senha perdida revisto pelo usuário.

### Spikes do Drive

Os spikes respondem ao que a documentação do Google não responde (os itens “a conferir” desta seção) e medem o que só se sabe no uso.

| Spike | Pergunta e método | Pronto quando |
| --- | --- | --- |
| FD-1 | O seletor basta para o que o grupo precisa? Montar a tabela do que o app enxerga e cria com `drive.file`: arquivo solto da própria conta e de outro dono; pasta escolhida com `allow_folder_selection=true` (listar os filhos e criar um arquivo dentro dela); o que continua visível depois de reiniciar o app; se `about.get` funciona com esse escopo; quantos cliques e telas o consentimento exige a cada seleção. Repetir com a conta pessoal e a de Workspace | Tabela de casos preenchida nas duas contas; decisões 3 e 8 tomadas ou adiadas com base nela; a seção “O que o usuário ganha e o que não ganha” revista |
| FD-2 | A cópia é consistente e a sincronização é segura? Primeira parte (antes do D0): comparar `VACUUM INTO` e a API de backup do SQLite com o projeto sendo gravado e conferir a documentação do SQLite. Segunda parte (antes do D2): testar o detector por `history.seq` com desfazer e refazer; achar a pasta por `appProperties` (a consulta com o escopo do app; a sintaxe e os limites já foram lidos em 01/12/2026); medir a janela de corrida com dois computadores; conferir `files.copy` e `lastModifyingUser`; descobrir o campo que identifica a conta | 100 cópias consistentes (`PRAGMA integrity_check` ok) e o método escolhido por ADR; detector confirmado ou trocado por contador; matriz dos oito casos passando no provedor falso e no Drive real; janela de corrida medida e anotada |
| FD-3 | O login funciona nos três sistemas e o Google aceita o app? Fazer o fluxo completo (PKCE, loopback e seletor) em Windows, macOS e Linux, com e sem Secret Service; ver se um ID de cliente de computador serve aos três e se o segredo do cliente é exigido; ver o que a tela de consentimento mostra em produção com `drive.file` (app não verificado? verificação? domínio autorizado do GitHub Pages?); testar firewall e porta aleatória, revogação, `invalid_grant` e `admin_policy_enforced` numa conta de Workspace restrita | Login, renovação e revogação testados nos três sistemas; chaveiro funcionando, e o Linux sem chaveiro com o comportamento da decisão 6; relatório sobre ID por plataforma, segredo do cliente, tela de verificação e domínio; política de privacidade publicada e aceita |
| FD-4 | Os arquivos grandes, as cotas e as redes reais se comportam como a documentação diz? Enviar e baixar 50 MB, 200 MB e 1 GB, com cortes em três pontos e com sessão expirada; medir tempo e pico de memória; testar a retomada do download por `Range`; comparar as unidades gastas no console do Cloud com a tabela de custos; repetir numa rede de universidade com proxy; anotar os domínios usados e os nomes dos erros de cota de armazenamento e de exportação acima de 10 MB; escolher o tamanho do bloco (8 MiB é hipótese) | Tabela de tempo e memória por tamanho e rede; bloco escolhido; unidades medidas compatíveis com a tabela; nomes de erro anotados; lista fechada de domínios confirmada; versão anterior intacta depois de um envio interrompido |
| FD-5 | A cifra é segura e portátil? Cifrar e decifrar em blocos de 1 MiB com XChaCha20-Poly1305 e Argon2id, com os parâmetros medidos numa máquina modesta; testar adulteração, truncamento e troca de ordem dos blocos; decifrar com o script em Python; fixar as versões dos crates `argon2` e `chacha20poly1305` | Script em Python reproduz o SHA-256 do original; adulteração, truncamento e troca de ordem detectados em todos os casos de teste; custo medido em 1 GB; formato documentado e ADR |

Cada spike termina com um relatório curto (pergunta, método, dados, resultado, decisão) em `docs/spikes/FD-x.md` e, quando muda o plano, com um ADR (seção 20). A ordem: a primeira parte do FD-2 antes do D0; o FD-1, o FD-3 e o FD-4 antes do D1; o resto do FD-2 antes do D2; o FD-5 só se a decisão 7 pedir. Spike sem conta de teste ou sem máquina fica “não feito”, e o recurso correspondente continua “não verificado” no app.

### Contas e dados de teste

As contas e os arquivos alimentam do FD-1 ao FD-5. Quem cria as contas, o projeto no Google Cloud e a página de privacidade é o usuário; o plano só prepara os textos (a política e o aviso para a TI, no apêndice da seção 25). O plano nunca pede senha, token nem código de verificação de nenhuma conta: o login é sempre feito pelo próprio usuário, no navegador.

| Item | Para quê | Spike | Quem fornece |
| --- | --- | --- | --- |
| Projeto de teste no Google Cloud (Drive API, Picker API e cliente do tipo computador), separado do de produção | Todos os spikes e o teste noturno | FD-1 a FD-4 | O usuário (decisão 4) |
| Conta Google pessoal dedicada a teste, sem dados reais | Login, seletor e cotas | FD-1 e FD-3 | O usuário |
| Conta de Google Workspace de teste e uma segunda do mesmo domínio, com o app bloqueado pela administração | Política da administração (`admin_policy_enforced`) e o texto para a TI | FD-3 | O usuário e a TI |
| Uma segunda conta pessoal de teste | Arquivo de outro dono no seletor e conflito entre dois usuários | FD-1 e FD-2 | O usuário |
| Arquivos de teste de 50 MB, 200 MB e 1 GB, sintéticos | Envio, download e memória | FD-4 | Gerados por script do repositório (seção 20) |
| Rede de universidade com proxy e uma rede lenta ou instável (real ou simulada) | Proxy, cortes e tempos | FD-4 | O usuário |
| Computadores com Windows, macOS e Linux, este com e sem Secret Service | Login e chaveiro | FD-3 | O usuário e colegas |
| Texto da política de privacidade e a página publicada | Tela de consentimento | FD-3 | O plano escreve; o usuário publica (seção 21) |

O teste noturno real (seção 19) usa só a conta pessoal de teste, com o token de atualização guardado como segredo da integração contínua, e escreve apenas numa pasta de teste datada; nenhum dado real do grupo entra na integração contínua. Os arquivos reais de instrumentos ficam de fora dos spikes do Drive: a importação de dados brutos de verdade é testada com os arquivos que o usuário autorizar (repositório privado de dados, seção 19).

### Riscos e pendências de conferência

| Risco | Efeito | Mitigação |
| --- | --- | --- |
| O seletor não alcança o que o grupo precisa (pastas inteiras, arquivos de outros donos) | Importar muitos arquivos fica trabalhoso e cresce a pressão pelo escopo amplo | FD-1 antes do D1; arquivos soltos funcionam de qualquer forma; a pasta só entra se o FD-1 provar; a decisão 3 só depois |
| Tela de “app não verificado”, ou verificação exigida, mesmo com `drive.file` | Usuários desistem no login; se valesse a regra dos escopos sensíveis, haveria o limite de 100 novos usuários | FD-3 no projeto real; explicação da tela no guia e na primeira conexão; ID de cliente próprio para grupos |
| Mudança do modelo de cotas e de cobrança do Google (a leitura de 01/12/2026 já difere da de 07 e 08/11), e o limite de saída de 1 TiB por dia, hoje não aplicado | Limite por minuto do projeto atingido em picos de importação, ou custo para o titular se o projeto aderir ao nível escalado | Nível padrão, sem conta de faturamento; as consultas periódicas de 1.000 usuários ocupam 0,1% do limite por minuto do projeto, na média da jornada; espera exponencial nos erros de cota; reler a página de cotas antes do FD-4 e de cada versão para testadores; alerta de orçamento só se o projeto aderir ao nível escalado; intervalo da consulta ajustável |
| Perda de dados num conflito | Trabalho científico perdido | Nenhuma escolha apaga: cópia no servidor, cópia local de recuperação por 30 dias e “Reverter”; matriz testada |
| Corrupção do projeto vivo dentro de pasta sincronizada | Projeto que não abre | Trava que avisa; cópia consistente; guia; Exportar cópia do projeto (D0) |
| Dados de pesquisa enviados a uma conta pessoal | Violação de política da instituição | Domínio da conta no diálogo; lista de domínios permitidos; confirmação extra; texto de privacidade claro |
| Roubo do token de atualização | Acesso aos arquivos que o app enxerga no Drive | Chaveiro do sistema; token só no Rust, fora do IPC, dos logs e do projeto; revogação pelo botão e pela página de permissões da conta; escopo mínimo |
| A administração bloqueia o app (`admin_policy_enforced`) | O usuário não consegue entrar | Mensagem que explica; texto para a TI (seção 25); ID de cliente próprio; a rota A continua valendo |
| O Google muda regras, escopos ou cotas | O fluxo deixa de funcionar ou muda de custo | Data de consulta anotada em cada fato; módulo instalável à parte e atrás de interface; teste noturno real que acusa a quebra; rota A sem API |
| Projeto no Google Cloud preso a uma pessoa | Perda de acesso ao app se ela sair | Pelo menos dois proprietários (decisão 4); documentação do projeto no repositório privado |
| Consentimento em “Testing” | O token de atualização expira em 7 dias | Produção antes do D1; teste do status; “sessão expirada” tratada |
| ID de cliente copiado por terceiros | Uso da cota do projeto por quem não é do grupo; possível bloqueio do ID (a conferir) | Escopo mínimo; acompanhar o uso no console; trocar o ID numa atualização do módulo; ID próprio nas Configurações |
| Envio de arquivos grandes em redes ruins | Falhas, esperas longas e abandono | Envio retomável; tempo estimado antes; aviso depois de 60 s; cancelamento; cortes testados no FD-4 |

**Pendências de conferência** (tudo o que a seção marcou “a conferir”, com o lugar onde se resolve):

- No FD-1: o que o `drive.file` cobre em pastas (listar os filhos e criar arquivos numa pasta escolhida), em arquivos de outro dono e depois de reiniciar o app; se `about.get` devolve a conta com esse escopo; os passos do consentimento a cada seleção.
- No FD-2: a documentação do SQLite sobre `VACUUM INTO` e a API de backup; o detector por `history.seq` com desfazer e refazer; se a consulta por `appProperties` funciona com o escopo do app, ponto que a página de busca (lida em 01/12/2026) não esclarece; o campo que identifica a conta; `lastModifyingUser` com `drive.file`; a janela de corrida.
- No FD-3: um ID de cliente de computador para os três sistemas; o segredo do cliente; PKCE junto com o seletor; se o parâmetro de acesso offline (access\_type) da URL de autorização faz falta, já que a página de apps de computador não o traz; a tela de “app não verificado” e o domínio autorizado com `drive.file`; o Linux sem cliente de sincronização e sem Secret Service; o caminho no console de administração do Workspace; o crate `oauth2` e o `keyring` (as versões; as licenças estão no apêndice H.4).
- No FD-4: a retomada do download por `Range`; o custo em unidades de cada bloco de envio; o nome do motivo do erro de cota de armazenamento e do erro de exportação acima de 10 MB; o limite de saída de 1 TiB por dia (a página diz que ainda não o aplica); o que fazer num 403 de cota no meio de um envio retomável (a página manda tanto repetir quanto recomeçar); uma nova releitura da página de cotas; o proxy do sistema; se a versão anterior fica intacta num envio interrompido; versões de `reqwest` e `rustls`; a licença do provedor de criptografia do rustls (as demais licenças estão no apêndice H.4); os domínios usados no download e no envio.
- No FD-5: as versões de `argon2` e `chacha20poly1305`; os parâmetros do Argon2id; o formato do arquivo cifrado.
- Deduções minhas, sem fonte externa (cada uma vira teste ou medida no spike ou no teste indicado): a consulta periódica de 5 minutos; o tempo limite de 5 minutos do listener (teste “Falhas do login”); os blocos de 8 MiB (FD-4); o detector local por `history.seq` (FD-2); a busca da pasta raiz por `appProperties` (FD-2); a retirada dos caminhos absolutos na cópia enviada; as versões nomeadas como arquivos à parte; a cópia no servidor para o conflito; a pasta de recuperação de 30 dias; o aviso de 60 s no envio; as seis repetições; a trava que só avisa; a confirmação reduzida depois do primeiro envio; a lista de domínios permitidos; os nomes de arquivo sem os caracteres que o Windows proíbe; a cifra proposta (FD-5).
- Fontes: as páginas do Google que li em 07 e 08/11/2026 e li ou reli em 30/11 e 01/12/2026, com as datas de atualização que cada uma mostra, estão no apêndice I (seção 25).
- Para o backlog da seção 22: os provedores OneDrive, Dropbox e WebDAV; a mesclagem de projetos, com o histórico numerado como base; a importação de pastas inteiras, se o FD-1 mostrar que o seletor não alcança.

### Decisões do usuário

| Nº | Decisão | Minha recomendação | Quando |
| --- | --- | --- | --- |
| 1 | Provedores de nuvem: só o Google Drive ou outro antes (OneDrive, Dropbox, WebDAV) | Drive primeiro, porque foi o pedido; antes, confirmar qual nuvem a instituição e os colaboradores usam (quem tem Microsoft 365 pode preferir o OneDrive); a rota A atende a qualquer provedor que tenha cliente de pasta | Antes do D1 |
| 2 | Quando o Drive entra no roteiro | Rota A (D0) na Fase 1; módulo `plotfast.drive` (D1) e projeto na nuvem (D2) na Fase 3, nessa ordem e só depois dos spikes; o D2 só se o D1 for usado | Na aprovação do plano |
| 3 | Escopo amplo (rota C): usar ou não | Não usar; reconsiderar só se o FD-1 mostrar que o seletor não alcança o que o grupo precisa, e então com o custo da verificação à vista | Depois do FD-1 |
| 4 | Titular do projeto no Google Cloud | Projeto dedicado ao PlotFast, com pelo menos dois proprietários e alerta de orçamento, em nome de quem será o titular do app (licença e titularidade, seção 24) | Antes do FD-1 (teste) e do D1 (produção) |
| 5 | Domínio e página de privacidade | Começar pelo site do projeto no GitHub Pages, se o Google aceitar (FD-3); domínio próprio só se ele exigir; o usuário revisa e publica o texto do apêndice | Depois do FD-3 |
| 6 | Linux sem chaveiro | Não guardar o token e pedir o login a cada sessão; arquivo de credenciais cifrado com senha só a pedido (D3) | Antes do D1 |
| 7 | Cifra opcional antes do envio | Deixar para o D3 e só fazer se o grupo tiver dados sob sigilo; senha perdida significa dados perdidos | A pedido, antes do FD-5 |
| 8 | Pasta do grupo como destino e importação de pasta inteira | Só se o FD-1 mostrar que o app lista e cria arquivos numa pasta escolhida; senão, o app usa a própria pasta `PlotFast/` e o usuário move os arquivos pelo Drive | Depois do FD-1 |
| 9 | Contas e dados de teste do Drive | Contas dedicadas a teste (tabela de contas), sem dados reais; arquivos sintéticos; o token do teste noturno como segredo da integração contínua; o plano nunca pede senha | Antes do FD-1 |

As decisões 1 a 9 entram na seção 24, com as dos outros módulos. A seção 18 termina aqui.

## 19. Qualidade e testes

**Recomendo tratar a verificação como parte do produto, e não como uma etapa antes do lançamento: cada resultado que o PlotFast mostra precisa de um oráculo (algo independente contra o qual foi conferido), de uma tolerância escrita antes do teste e de um registro de quando e com quê foi verificado. O que não tiver isso aparece no app como “não verificado”.** O motivo é o uso: quem coloca um valor do PlotFast num artigo precisa poder dizer de onde ele veio e contra o quê foi conferido, e um programa que erra sem avisar é pior do que um que diz que não sabe.

As seções 11 a 18 trazem os testes de cada módulo (oráculos, casos, figuras de referência e marcos). Esta seção define o que é comum a todos. Ela começa pelos princípios, pela pirâmide e pelas ferramentas; trata depois dos oráculos, dos dados de teste e dos leitores; da regressão visual, da regra de redação das afirmações do app, da acessibilidade e do desempenho; e termina com a integração contínua, a segurança, a instalação, o registro de validação, os critérios de aceite e as decisões que dependem do usuário.

### Princípios de qualidade

- **Regra do oráculo.** Todo resultado numérico tem ao menos um oráculo independente: outro programa, uma fórmula fechada, um dado sintético com resposta conhecida ou uma fonte publicada com os valores. Sem oráculo, o resultado aparece como “não verificado” e o teste que falta entra na lista de pendências do módulo. Oráculo ausente não é concordância.
- **Três tipos de verdade, que provam coisas diferentes** (tabela abaixo). Cada caso dourado diz de qual tipo é.
- **Tolerância escrita antes do teste.** O caso traz a tolerância e a razão dela: derivada de uma conta, medida num spike ou hipótese (e qual das três). A tolerância não é afrouxada para o teste passar; para mudá-la, abre-se um registro de decisão (ADR, seção 20) com o que mudou e por quê, e o registro de validação do módulo o cita.
- **“Não verificado” é um estado válido e visível.** O app o mostra, e a regra de redação (adiante) liga cada afirmação do app ao spike que a sustenta.
- **Erro científico vira teste antes de virar correção.** Quando um resultado errado aparece (numa comparação noturna ou no relato de um usuário), primeiro se escreve o caso que falha, com o oráculo, e só depois se corrige.
- **Determinismo.** Mesma entrada, mesma versão e mesma semente dão o mesmo resultado. As sementes são registradas (gerador `rng-v1`, seção 9) e o SVG das figuras é determinístico (seção 8), o que permite usá-los como testes de regressão.
- **Dado de terceiros fica fora do repositório aberto.** Arquivos de fabricantes, de colegas e de colaboradores ficam num repositório privado de dados de teste, com a origem e a autorização de uso anotadas; o repositório aberto leva só dados sintéticos e dados públicos com licença compatível.
- **Testar onde o usuário roda.** Os três sistemas, uma máquina modesta, caminhos com acentos e espaços, pastas sincronizadas (OneDrive, Drive) e telas de densidades diferentes. Um teste que só roda no Linux não cobre quem usa Windows.
- **Uma pessoa do domínio revisa.** Antes de fechar o marco de cada módulo, alguém do grupo que conheça a técnica revisa a lista de casos dourados e os textos de ajuda. Quem escreve o código e o teste não é o único a conferir (quem faz isso é decisão do usuário, adiante).

| Tipo de verdade | Exemplos neste plano | O que prova | O que não prova |
| --- | --- | --- | --- |
| Construída | Curvas sintéticas com parâmetros escolhidos e ruído com semente fixa; o máximo de Schottky em x = 2,3994 | Que o algoritmo recupera o que foi posto (viés e cobertura dos intervalos) | Que o modelo descreve uma amostra real |
| De referência | SciPy `least_squares` (TRF), ccfit2 5.14.0, NIST StRD, TopSpin (`pdata/1/1r`) | Que o PlotFast concorda com outra implementação, dentro da tolerância | Que as duas estão certas: um erro compartilhado passa despercebido |
| De campo | Arquivos reais de equipamentos (no HTML, 28 arquivos das pastas Campinas, Espanha e França); pares fid e 1r do TopSpin | Que o leitor e o fluxo inteiro lidam com o que sai da máquina | Que o resultado está correto, quando o oráculo é o software do fabricante |

### O que o HTML já traz

A pasta `tests/` do HTML tem hoje 55 scripts `.cjs`, 21 scripts `.py` e 29 arquivos `.json` de resultados (contagem de 09/11/2026), mais a pasta `fixtures/`, com 32 KB e só o caso `colecole-txt`. Os arquivos de dados reais que os testes de equipamento leem (`data/AC`) não estão na cópia do projeto a que tenho acesso: ficam com o usuário. A tabela mostra as baterias principais, segundo o README do projeto, e para onde cada uma vai.

| Bateria no HTML | O que verifica hoje | Destino no desktop |
| --- | --- | --- |
| `numerics.cjs` e `compare_scipy.py` | Carrega os scripts do HTML num Node com DOM simulado, recupera parâmetros sintéticos e compara 17 casos AC com o TRF do SciPy (custo, parâmetros e erros padrão) | Vitest sobre o motor de ajuste em TS, com os 17 casos como casos dourados; o script Python vira gerador de oráculo |
| `stable-cpp.cjs` | Roda o motor C++ do HTML (em WASM, num Worker) e compara 102 casos com referências SciPy registradas | Casos dourados dos três motores (nativo, WASM e TS) e teste de concordância entre eles (seção 9) |
| `equipment.cjs` e `equipment-compare.cjs` | Lê 28 arquivos reais, testa pontos, unidades e agrupamento e gera 18 casos; compara o C++ com o SciPy no critério RSS de 1e-10 + 1e-4 × módulo do RSS do SciPy, e registra JS e ccfit2 à parte | Testes dos leitores e casos dourados de equipamento; os arquivos vão para o repositório privado de dados |
| `audit_ccfit2.py`, `compare_ccfit2.py` e os demais `*_ccfit2.py` | Seis modelos com as funções e os ajustes oficiais do ccfit2 5.14.0 | Geradores de oráculo, que rodam fora da integração contínua normal e gravam JSON dourado |
| `audit-cpp.cjs` e `audit-scientific.cjs` | Custos, parâmetros e erros padrão do C++ contra referências Python recém-geradas; sondas que registram pendências sem alegar que foram resolvidas | O primeiro vira o teste de concordância entre motores; o segundo vira o registro de pendências científicas (adiante) |
| `stable-ui.cjs`, `manual-selection.cjs`, `joint-manual-ui.cjs`, `ac-workspace.cjs` (13 verificações), `file-drop.cjs` e os `*-ui.cjs` | Interface em jsdom: exclusões, troca de motor, respostas obsoletas, fallback explícito, seleção múltipla, importação por arrastar | Cenários de usuário no Playwright, contra o Host simulado (nível 5); o jsdom deixa de ser usado |
| `plotly4.cjs` (24 cenários), `colorbar-transitions.cjs` e `axis-typography.cjs` | Plotly oficial em jsdom, com métricas de texto, canvas e geometria SVG simuladas; os outros dois conferem a tipografia dos eixos e as transições da barra de cores | Regressão visual em navegador real (nível 7), que o HTML não tem |
| Os grupos `field-*`, `optimal-field-*`, `hopt-*`, `gd-*`, `relaxation-weights*`, `mechanism-uncertainty*`, `thermal-mechanisms.cjs` e `scientific-flow*` | Campo ótimo, perfis, bootstrap, mecanismos térmicos, pesos, incerteza dos mecanismos e fluxo científico do AC; boa parte com referência em Python | Migram com o módulo Magnetismo (seção 13), um caso dourado por referência; a lista fica no registro de validação |

Três lições que o próprio README registra e que o plano adota:

- **O ambiente do oráculo tem de ser reproduzível.** O README conta que o SciPy copiado para o ambiente da auditoria tinha 213 arquivos ausentes ou vazios (recuperados pelo wheel oficial da mesma versão), que o ambiente de validação é de Python 3.12 (com o 3.13 o NumPy falha ao carregar) e que recriar o ambiente pelos requisitos é melhor do que copiar a pasta de outra máquina. No desktop, o ambiente dos oráculos é descrito por um arquivo de requisitos com versões fixas e criado do zero por um job manual, nunca copiado.
- **Não alegar o que não foi provado.** O comparador do Gd exige diferença de RSS abaixo de 10⁻⁶ só para os casos convergentes e registra os não convergentes sem alegar equivalência; `audit-scientific.cjs` registra pendências sem dizer que o produto as resolveu. Isso vira regra do desktop: o resultado não verificado é guardado como tal, com o motivo.
- **Simulado não é medido.** O README admite que os 24 cenários do `plotly4.cjs` não são capturas de um navegador real e que responsividade, sobreposição de rótulos e downloads eram conferidos à mão. O desktop troca isso pela regressão visual em navegador real e pelo teste de ponta a ponta no app empacotado.

### Pirâmide de testes

A forma importa: a maior parte dos testes fica nos níveis 1 a 4, que são rápidos, determinísticos e não abrem janela; poucos ficam no nível 6, escolhidos por cobrirem os fluxos críticos (abrir um projeto, importar, ajustar, exportar, salvar e reabrir, desfazer).

| Nº | Nível e o que cobre | Ferramenta | Quando roda | Bloqueia a fusão |
| --- | --- | --- | --- | --- |
| 1 | **Unidade e propriedades.** Funções puras de TS e Rust: conversões de unidade, leitura de números, desfazer e refazer (ida e volta), invariantes do modelo de dados | Vitest e fast-check (TS); `cargo test` e proptest (Rust) | Na PR | Sim |
| 2 | **Numérico.** Os três motores de ajuste, FFT, ajustes e simulações de cada módulo, com casos dourados contra os oráculos | Vitest (TS e WASM); GoogleTest ou Catch2 (C++); `cargo test` | Na PR | Sim |
| 3 | **Leitores.** Cada leitor com os arquivos de exemplo e o relatório de leitura; arquivos truncados e corrompidos; fuzzing | Vitest; cargo-fuzz (Rust); Jazzer.js (TS) | Na PR (fuzz de 60 s por leitor); à noite (30 min) | Sim (o fuzz rápido) |
| 4 | **Contrato e integração.** Contrato do Host (IPC) com simulador; `CloudProvider` com `MemoryProvider`; manifesto de módulo; projeto SQLite e migrações | Vitest; `cargo test` | Na PR | Sim |
| 5 | **Interface.** Telas, estados, teclado e desfazer, contra o Host simulado (ponte de navegador) | Playwright em Chromium | Na PR | Sim |
| 6 | **Ponta a ponta no app real.** App empacotado: abrir projeto, importar, ajustar, exportar | `tauri-driver` (Windows e Linux); plugin embutido do WebdriverIO (macOS, a confirmar no spike) | À noite e antes do lançamento | Não; bloqueia o lançamento |
| 7 | **Visual.** SVG e estrutura das figuras nos três sistemas; raster em Linux; fonte embutida no PDF nos três sistemas | Playwright `toHaveScreenshot`; comparador de SVG próprio | Na PR (SVG e raster em Linux); à noite (PDF nos três sistemas) | Sim (SVG e raster) |
| 8 | **Desempenho.** Importação, ajuste e exportação nas máquinas de referência; memória | `criterion` (Rust); cronometragem no Playwright e script próprio | À noite (tendência) | Não; bloqueia o lançamento se a meta do marco falhar |
| 9 | **Acessibilidade.** Violações automáticas; roteiro manual de teclado e leitor de tela | `@axe-core/playwright`; roteiro manual | Na PR (automático); antes do lançamento (manual) | Sim (violação nova no automático) |
| 10 | **Segurança, licenças e privacidade.** Dependências e licenças, segredos, permissões de módulo, projetos recebidos | cargo-deny; verificação de licenças do pnpm e varredura de segredos (ferramentas a escolher); testes de permissão | Na PR; à noite (avisos de segurança novos) | Sim |
| 11 | **Instalação, atualização e módulos.** Instalação limpa, atualização da versão anterior, módulo com assinatura inválida, migração de projeto, recuperação após falha | Máquinas virtuais limpas; scripts próprios | Antes do lançamento; à noite (parte) | Não; bloqueia o lançamento |
| 12 | **Usabilidade.** Sessões com 5 pessoas por rodada, tarefas fixas, sem telemetria | Roteiro e observação | Por marco | Não; decide o marco |

**Por que o nível 6 existe.** A interface roda em três motores de página (WebView2, WKWebView e WebKitGTK, conforme o sistema), e o Playwright dos níveis 5 e 7 usa Chromium. Diferenças de motor só aparecem no app real. As figuras exportadas não dependem do motor, porque o SVG sai do motor gráfico próprio (seções 8 e 26); a tela depende do motor de página, e por isso o spike 1 da seção 4 testa o desenho com 200 mil pontos e as exportações nos três sistemas.

**Orçamento de tempo.** A PR inteira deve fechar em até 15 minutos, porque uma PR lenta passa a ser contornada; o que não couber vai para a rotina noturna. Os 15 minutos e os 60 s e 30 min do fuzzing são dedução minha, para ajustar com o tempo real da integração contínua depois das primeiras execuções.

### Ferramentas de teste

Li as páginas oficiais em 09/11/2026 para saber o que cada ferramenta faz e o que o plano está assumindo. O que a página não diz está marcado “a conferir” e vira item do spike ou da primeira execução indicada.

| Ferramenta | Uso no plano | O que a página diz | A conferir |
| --- | --- | --- | --- |
| Playwright, `toHaveScreenshot` | Regressão visual (nível 7) e interface (nível 5) | `threshold` 0,2 por padrão (distância de cor em YIQ, de 0 a 1); `animations` “disabled”, `caret` “hide” e `scale` “css” por padrão; `maxDiffPixels` e `maxDiffPixelRatio` sem valor fixo (configuráveis em `expect` do `TestConfig`); opções `mask`, `stylePath` e `fullPage` (padrão false) | Como os arquivos de referência são nomeados por plataforma (a página não explica); os valores de `maxDiffPixelRatio` para as figuras (spike 1) |
| `@axe-core/playwright` | Acessibilidade automática (nível 9) | `new AxeBuilder({ page }).analyze()`, com `.include()` e `.withTags()`; detecta “some common accessibility problems”, mas não todas as violações das WCAG; a página recomenda combinar teste automático, manual e inclusivo e cita o Accessibility Insights for Web (gratuito e de código aberto) | Versão e licença do pacote; quais tags usar (seção “Acessibilidade e usabilidade”) |
| `tauri-driver` (WebDriver) | Ponta a ponta no app real, em Windows e Linux (nível 6) | Página do Tauri atualizada em 29/06/2026: o driver direto só serve Windows e Linux; no macOS “no WKWebView driver tool available” | Versões; instalação no executor da integração contínua |
| Serviço Tauri do WebdriverIO | Ponta a ponta no macOS (nível 6) | Três provedores: `official` (Windows com MSEdgeDriver; Linux com WebKitWebDriver instalado à mão), `crabnebula` (macOS, com chave paga, mas a página se contradiz) e `embedded` (`tauri-plugin-wdio-webdriver`, nos três sistemas, sem chave); o plugin só entra em builds de depuração e exige a permissão `wdio-webdriver:default` | Tudo isso no spike de ponta a ponta no macOS; a página não traz data |
| cargo-deny | Licenças, dependências proibidas, avisos de segurança e fontes (nível 10) | Quatro verificações: `licenses`, `bans`, `advisories` e `sources`; licença Apache-2.0 ou MIT; GitHub Action `cargo-deny-action` | Versão; o arquivo de configuração do plano (seção “Segurança, licenças e privacidade nos testes”) |
| cargo-fuzz | Fuzzing dos leitores em Rust (nível 3) | Exige o compilador nightly; libFuzzer em x86-64 Linux, x86-64 macOS, Apple Silicon macOS e Windows (MSVC); `cargo fuzz init`; alvos em `fuzz/fuzz_targets/<nome>.rs`; `-- -max_total_time=<s>` limita o tempo; corpus em `fuzz/corpus/<alvo>` e artefatos em `fuzz/artifacts` | Funcionamento nos três executores do GitHub, na primeira execução |
| Jazzer.js | Fuzzing dos leitores em TS (nível 3) | “Coverage-guided, in-process fuzzer for the Node.js platform”; usa o libFuzzer por um add-on; o alvo exporta uma função `fuzz` que recebe um Buffer | A página lida não diz a licença (só indicada por terceiros: Apache-2.0, apêndice H.7) nem cita o Jest ou o Vitest; se roda nos três sistemas |
| fast-check | Testes de propriedade em TS (nível 1) | Uma propriedade é uma função com entradas aleatórias; geradores (“arbitraries”); semente reprodutível; 100 entradas por teste por padrão; encolhe o contraexemplo; funciona com os principais frameworks de teste | Licença MIT (a página lida antes não a dizia; leitura de 29/11/2026, apêndice H.7); integração com o Vitest |
| Executores do GitHub Actions | Integração contínua (seção “Integração contínua”) | Repositório público: Linux 4 vCPU e 16 GB, Windows 4 vCPU e 16 GB, macOS arm64 3 vCPU e 7 GB, macOS Intel 4 vCPU e 14 GB; privado: Linux e Windows 2 vCPU e 8 GB; “free and unlimited on public repositories”; nos privados gastam minutos incluídos e depois cobram por minuto; `-latest` nem sempre é a versão mais recente do fornecedor | Se o repositório será público (seção 24); o preço por minuto de cada sistema em repositório privado, que não li |
| Vitest, GoogleTest ou Catch2, proptest e `criterion` | Níveis 1, 2 e 8 | Li só as de proptest e criterion (29/11/2026); a licença das outras eu só vi em páginas de terceiros (apêndice H.7) | Versão e licença, antes de adotar |

Entre duas ferramentas que servem, o plano fica com a que já está na pilha (seção 4) e tem licença MIT ou Apache-2.0. Toda ferramenta nova entra com versão, licença e data de consulta anotadas no ADR correspondente (seção 20).

### Oráculos e programas de referência

Cada seção de módulo já nomeou seus oráculos. O mapa abaixo os reúne, diz de que tipo de verdade cada grupo é e aponta onde está o detalhe, para que um oráculo novo entre pelas mesmas regras.

| Domínio | Oráculos nomeados no plano | Tipo de verdade | Detalhe |
| --- | --- | --- | --- |
| Ajuste de curvas | SciPy `least_squares` (TRF); ccfit2 5.14.0; recuperação de parâmetros sintéticos; NIST StRD não linear (Fase 1); simulações de cobertura; comparação entre os três motores | Referência e construída | Seção 9 |
| Núcleo e Plot genérico | NumPy e math.js (fórmulas); NIST StRD (estatística univariada, regressão linear e ANOVA); SciPy | Referência | Seção 11 |
| IV, TG-DTA e DRX | Fórmulas fechadas (A = 2 − log10 de %T; derivada em malha não uniforme); sintéticos com linha de base conhecida; oxalato de cálcio; padrões de fusão da TN-11; Scherrer e Williamson–Hall sintéticos; software do fabricante; Mercury | Construída e referência | Seção 12 |
| Magnetismo | Fórmulas fechadas contra diagonalização (dímeros, trímeros, Kambe, Van Vleck); polinômio de anel de Estes (a conferir); ccfit2 (AC); PHI, MAGPACK e dados de composto conhecido (não executados) | Construída, referência e de campo | Seção 13 |
| RMN | DFT direta e fórmulas fechadas; nmrglue como segunda leitura; Monte Carlo; TopSpin (`1r` e `2rr`) | Construída e referência | Seção 14 |
| EPR | Matriz de spin e fórmulas fechadas; segundo leitor (epyr; eprload onde há MATLAB); Monte Carlo; EasySpin nos spikes F5-6 e F5-7 | Construída e referência | Seção 15 |
| Luminescência | Fórmulas fechadas e tabelas da seção; segundo leitor (programas de demonstração da PicoQuant); colour-science como segundo cálculo; limite de Cramér–Rao | Construída e referência | Seção 16 |
| Extras | Cálculos fechados (Randles–Ševčík, Schottky, Debye, BET, Tauc, Kubelka–Munk, padrão isotópico) e cinética de Kissinger, Friedman e Ozawa–Flynn–Wall | Construída | Seção 17 |
| Google Drive | `MemoryProvider` e `LocalFolderProvider` rodando o mesmo contrato do `GoogleDriveProvider`; teste noturno com conta dedicada | Construída e de campo | Seção 18 |

**Como um oráculo entra.**

1. **Nome, versão e licença no ADR.** O spike do módulo diz qual oráculo usa, em que versão e sob qual licença (seção 20). O que a página oficial não diz fica “a conferir”.
2. **Independência.** O oráculo não compartilha código com o PlotFast. Uma fórmula escrita por nós só vale como oráculo se a dedução vier de fonte citada e outra pessoa a conferir; fórmula escrita de memória fica “a conferir” até a fonte ser lida, e o modelo que depende dela não entra na biblioteca (regra do Magnetismo, seção 13).
3. **Geração fora da integração contínua normal.** O oráculo roda num job manual, com ambiente fixado, e grava os casos dourados. A integração contínua lê os arquivos e não executa SciPy, ccfit2 nem programa de fabricante.
4. **A licença decide onde roda.** Os oráculos GPL, LGPL ou de uso não comercial (ccfit2, xrayutilities, xylib, brukeropusreader e jcampconverter) rodam só localmente, sem copiar código. Se os números que eles produzem podem ser guardados como casos dourados é pergunta para a consulta jurídica da seção 23 (a conferir).
5. **Discordância não decide sozinha quem está certo.** Quando o PlotFast e o oráculo discordam, há três desfechos: erro do PlotFast (vira um teste que falha e uma correção, com a gravidade das classes adiante); erro ou limite do oráculo (vai para o relatório do spike); ou convenção diferente (onset, K de Scherrer, definição de J), que não é correção e vira definição nomeada no app (seção 12).

### Casos dourados

Um caso dourado é um arquivo JSON com a entrada, o resultado esperado, o oráculo que o produziu e a tolerância. Fica em `golden/<módulo>/<família>/<id>.json` (a pasta `golden/` já aparece no mapa do Magnetismo, seção 13) e é lido pelos três motores e pelos testes de propriedade.

```ts
interface GoldenCase {
  id: string                    // ex.: magnetism.dimer-s12.j+50.t5
  module: string                // ex.: plotfast.magnetism
  truth: 'constructed' | 'reference' | 'field'
  oracle: {
    name: string                // ex.: scipy.optimize.least_squares
    version: string             // ex.: 1.18.1
    license: string             // como o ADR a registra
    script: string              // ex.: oracle/magnetism/dimer.py
    scriptSha256: string
    envLockSha256: string       // arquivo de requisitos com versões fixas
    generatedOn: string         // data ISO
  } | null                      // null só em fórmula fechada, com `derivation`
  derivation?: string           // fonte citada ou passos da fórmula
  input: unknown | { file: string, sha256: string }
  seed?: { generator: 'rng-v1', value: number }
  expected: unknown
  tolerance: {
    kind: 'exact' | 'abs' | 'rel' | 'mixed' | 'ratio' | 'window'
    value: number | [number, number]
    basis: 'derived' | 'measured' | 'hypothesis'
    note: string                // conta, spike ou relatório de onde veio
  }
  reviewedBy: string | null     // identificador de quem do domínio conferiu
}
```

- **Um caso, um arquivo.** A diferença fica legível na revisão. Um caso grande guarda só o SHA-256 e o caminho do arquivo nos dados de teste.
- **Quem gera.** Só o job manual dos oráculos, com o ambiente fixado pelo arquivo de requisitos e seu SHA-256. Ele abre uma PR com os arquivos alterados e o resumo das diferenças; nenhum comando local “atualiza tudo” por cima.
- **Quem lê.** O mesmo caso roda nos três motores. Na falha, o relatório mostra id, oráculo (nome e versão), esperado, obtido, diferença, tolerância e base.
- **Revisão.** `reviewedBy` vazio quer dizer que nenhuma pessoa do domínio conferiu o caso ainda; o marco do módulo só fecha com a lista dos vazios explicada.
- **Mudar um dourado é mudar o oráculo ou a tolerância.** Exige ADR (seção 20) e uma linha no registro de validação (adiante), e a mensagem do commit diz qual oráculo, qual versão e por quê. O `id` não muda: se o caso muda de sentido, nasce um novo e o antigo é aposentado com o motivo.
- **Casos negativos.** Cada leitor e cada modelo tem casos em que o correto é recusar ou avisar (valor não finito, menos pontos do que parâmetros livres, eixo fora de ordem), como na seção 9.

### Tolerâncias

Tolerância é decisão científica: diz quanta diferença o grupo aceita como concordância. Cada caso a traz com a base (derivada de uma conta, medida num spike ou neste plano, ou hipótese), e a tabela reúne as classes que as seções dos módulos já usam.

| Classe | Onde se aplica | Critério inicial | Base |
| --- | --- | --- | --- |
| Exata | Contagens (2J + 1), tamanhos, hashes de entrada | Igualdade | Derivada |
| Ponto flutuante | Conversões de unidade e ida e volta, fórmulas fechadas, razões | Erro relativo até 10⁻¹² | Derivada (precisão de 64 bits com margem) |
| Entre sistemas | A mesma receita em Windows, macOS e Linux | 10⁻¹² relativo nos passos de processamento; 10⁻⁹ no espectro simulado e nos ajustes de decaimento | Hipótese, a medir nos spikes F5-3 e F6-5 |
| Diagonalização | Dímeros, trímeros e Kambe do Magnetismo, entre motores | Até 10⁻¹² (medido neste plano: de 2,2×10⁻¹⁶ a 8,4×10⁻¹⁵) | Medida |
| Derivada numérica | χ obtida de M/H | Até 10⁻⁶, limitada pelo passo de campo (medido: 6×10⁻⁸) | Medida |
| Ajuste, custo | RSS dos motores contra o SciPy | Diferença até 10⁻¹⁰ + 10⁻⁴ × módulo do RSS do SciPy (critério do HTML) | Medida no HTML |
| Ajuste, parâmetros | Entre motores e contra o SciPy, só onde os parâmetros são identificáveis | Relativa por caso, fixada a partir da diferença medida; entre o motor JS do HTML e o SciPy, até 3,9×10⁻⁶ nos parâmetros e 9,3×10⁻⁷ nos erros padrão em 17 casos AC | Medida |
| Incerteza | Razão entre a covariância e a simulação de Monte Carlo | De 0,9 a 1,1 (EPR com 300 repetições, Luminescência com 600); de 0,96 a 1,04 para a fórmula exata do RMN (4.000 realizações) | Hipótese, a calibrar |
| Cobertura | Intervalos de confiança | Janela binomial (adiante); para 3σ, pelo menos 98% em 1.000 repetições | Derivada (janela) e hipótese (3σ) |
| Fabricante | Espectro do PlotFast contra o `1r` do TopSpin | 10⁻⁴ da altura do maior pico | Hipótese, F4-1 |
| Propriedades | Invariantes com entradas aleatórias | 1.000 casos por propriedade em cada PR; 100.000 à noite | Derivada (adiante) e dedução minha (à noite) |

**Janelas de cobertura.** Se um intervalo de 95% está bem calibrado, o número de repetições em que ele contém o valor verdadeiro segue uma binomial com probabilidade 0,95. A janela de aceitação vai do quantil de 2,5% ao de 97,5% dessa binomial. Calculei as janelas com a binomial do SciPy; as duas últimas colunas dizem quantas vezes o teste aprovaria uma cobertura real menor.

| Repetições | Janela | Recusa de uma implementação correta | Aprova cobertura real de 92% | Aprova cobertura real de 90% |
| --- | --- | --- | --- | --- |
| 100 | 90 a 99 | 1,74% | 82,4% | 58,3% |
| 200 | 184 a 196 | 3,28% | 56,6% | 20,7% |
| 500 | 465 a 484 | 3,95% | 23,2% | 1,2% |
| 1.000 | 936 a 963 | 4,19% | 3,2% | 0,0% |

- **100 repetições só pegam descalibração grande.** Uma cobertura real de 90% passa na janela em 58,3% das vezes. As simulações de 100 experimentos do Hopt (seção 9) são diagnóstico, não certificação, o que combina com a regra de nenhuma alegação de certificação.
- **Vários cenários aumentam o alarme falso.** Com nove cenários de 100 experimentos, a chance de pelo menos um cair fora da janela, com a implementação correta, é de 14,6%; a de pelo menos dois é de 1,0%. O critério do conjunto é, portanto, no máximo um cenário fora da janela (hipótese, a confirmar com os cenários reais).
- **O critério de 3σ é frouxo.** Com 98% em 1.000 repetições (980 coberturas), uma cobertura real de 98% passa em 55,9% das vezes. Um limiar de 99% (990) aprova essa mesma cobertura em 1,0% das vezes e aprova a nominal de 99,73% em 99,99%. O spike pode apertar o limiar se uma implementação correta, com ruído realista, o cumprir (a calibrar).
- **A janela da razão com Monte Carlo vem do erro de amostragem.** Com a razão verdadeira igual a 1, o desvio padrão de n repetições tem erro relativo de cerca de 1/√(2(n − 1)) (aproximação normal): 4,1% com 300 repetições e 2,9% com 600. A janela de 0,9 a 1,1 recusa uma implementação correta em cerca de 1,4% das vezes com 300 e 0,05% com 600. As sementes são fixas (`rng-v1`), então cada teste é determinístico; a janela evita que uma troca de semente o faça falhar sem motivo.
- **Ajuste na seção 14.** A mesma conta corrigiu o critério da área no RMN. Com 4.000 realizações, o desvio padrão simulado tem erro relativo de 1,1%; a janela de 0,98 a 1,02 valia 1,8 erro padrão e recusaria uma implementação correta em 7,4% dos casos se a semente mudasse (a chance de pelo menos uma recusa em nove casos independentes seria de 49,8%). A seção 14 passou para 0,96 a 1,04 (3,6 erros padrão, 0,035%); manter ±2% pediria cerca de 11.300 realizações.
- **Propriedades pedem mais de 100 casos.** Se uma propriedade falha em 0,1% das entradas, 100 casos (o padrão do fast-check) a pegam em 9,5% das vezes, 1.000 casos em 63,2% e 100.000 praticamente sempre. Por isso as tabelas dos módulos pedem 1.000 casos por propriedade, configurados de modo explícito, e a rotina noturna roda 100.000 (dedução minha).

**Como se fixa uma tolerância.**

1. **Derivar, quando der.** Aritmética exata ou erro de ponto flutuante de uma fórmula curta.
2. **Senão, medir.** Compara-se dois programas independentes num conjunto de casos e fixa-se a tolerância com folga de uma ordem de grandeza sobre o pior caso medido (a folga é dedução minha).
3. **Senão, é hipótese.** O teste roda, e a afirmação correspondente do app fica “não verificado” até um spike medir.
4. **Nunca se afrouxa para passar.** A mudança exige o ADR descrito em Casos dourados.

### Dados de teste

Há quatro categorias de dado de teste, com regras diferentes sobre onde ficam e quem pode vê-las.

| Categoria | O que é | Onde fica | Quem vê |
| --- | --- | --- | --- |
| Sintéticos | Gerados pelo teste ou por script com semente (`rng-v1`); todas as figuras de referência do RMN, do EPR e da Luminescência | Repositório aberto (`golden/` e dados sintéticos de teste) ou gerados na hora | Todos |
| Públicos com licença | Tabelas e conjuntos publicados, como o NIST StRD (condições de redistribuição a conferir) | Repositório aberto, se a licença permitir redistribuir, com fonte e licença anotadas; senão, repositório privado, com fonte e SHA-256 | Todos ou o grupo, conforme a licença |
| Do grupo | Arquivos reais dos laboratórios (no HTML, as pastas Campinas, Espanha e França), pastas do TopSpin, pares do EPR e arquivos de luminescência | Repositório privado de dados de teste | Quem o titular dos dados autorizar |
| De fabricantes e colegas | Amostras cedidas depois do pedido da seção 25 e arquivos de colaboradores | Repositório privado, com as condições do acordo de cada um | Conforme o acordo |

- **Privado por padrão.** Dado de terceiros só vai para o repositório aberto com autorização escrita de quem o produziu, anotada no catálogo (a regra da seção 13).
- **Catálogo de dados.** O arquivo `datasets.json` do repositório privado traz, por arquivo: id, origem (quem, quando, equipamento e versão do programa), autorização (quem, escopo aberto ou privado, data), SHA-256, tamanho, o que foi removido na anonimização, o resultado conhecido (e de onde veio) e os testes que o usam.
- **Metadados pessoais.** Cabeçalhos de arquivos de equipamentos podem trazer nome de operador, caminho do computador, nome da amostra e número de série. Antes de qualquer cópia fora do grupo, os campos são revisados e o que for pessoal é removido, a mesma revisão da exportação FAIR (seção 17).
- **Acesso da integração contínua.** O repositório principal lê o privado por um token somente de leitura, guardado como segredo. Segundo a página de eventos do GitHub (lida em 10/11/2026), PRs de forks não recebem segredos, com a exceção do token do próprio fluxo, que fica só de leitura (detalhe na subseção Integração contínua); os testes que dependem desses dados aparecem então como “não executado” e nunca como aprovados, e o relatório da integração contínua diz quantos foram pulados e por quê.
- **Dados grandes.** Arquivos acima de algumas dezenas de MB ficam fora do histórico principal; a forma (Git LFS ou armazenamento de objetos) é decisão da seção 20, e a página de cobrança do Git LFS (lida em 10/11/2026) traz os limites: o plano gratuito inclui 10 GiB de armazenamento e 10 GiB de banda por mês, a banda que a CI e os forks consomem conta para o dono e, sem orçamento de pagamento, o LFS é bloqueado até o mês seguinte. Os arquivos sintéticos de 50 MB, 200 MB e 1 GB dos testes de desempenho não são versionados: um script os gera com semente fixa.
- **Dados que faltam.** Formato sem amostra do fabricante fica com a situação “sem amostra”, nada é anunciado como suportado e o teste aparece como “não executado” (seção 12). Uma fixture ausente, como a do Tb2500 citada na seção 13, entra no catálogo como pendência e não fica escondida.
- **Os arquivos do HTML.** Os 28 arquivos de `data/AC` e as pastas do campo ótimo ficam com o usuário. Levá-los ao repositório privado é decisão do usuário (seção 24), com a lista de quem autoriza.

### Leitores e fuzzing

Todo leitor entra com os mesmos testes; o fuzzing acrescenta a busca do que ninguém pensou em escrever.

| Teste de todo leitor | O que exige |
| --- | --- |
| Igualdade com o segundo leitor | Pontos, eixo e parâmetros idênticos aos do segundo leitor ou da exportação do fabricante, em pelo menos cinco arquivos reais de pelo menos dois equipamentos ou versões do programa (o critério dos marcos de RMN, EPR e Luminescência) |
| Relatório de leitura | Lista o que foi lido, ignorado e “desconhecido”, com avisos; campo ausente mostra “desconhecido”, nunca zero |
| Nada deduzido do nome | Um arquivo cujo nome ou cabeçalho sugere massa ou massa molar não preenche esses campos da amostra: o usuário digita |
| Erro legível | Arquivo vazio, truncado, de tamanho errado ou com chave ausente dá mensagem em português, sem travar e sem consumir memória sem limite |
| Texto de laboratório | Vírgula decimal, ponto de milhar, separadores (tabulação, ponto e vírgula, espaços), codificações (UTF-8 com e sem BOM, Windows-1252 e Latin-1), fins de linha, cabeçalhos de várias linhas e eixo decrescente invertido com aviso |
| Determinismo | O mesmo arquivo dá o mesmo conjunto de dados (hash do vetor de saída) em qualquer sistema |
| Limites declarados | Tamanho máximo de arquivo, de campo declarado e de aninhamento; acima deles, recusa com mensagem |

**Situação do leitor.** Cada leitor tem uma situação, mostrada ao usuário na importação e vinda do registro de afirmações (adiante): “verificado” (igual ao segundo leitor em pelo menos cinco arquivos reais, de pelo menos dois equipamentos ou versões), “experimental” (testado só com arquivos sintéticos ou de uma única origem) ou “sem amostra” (formato sem arquivo do fabricante, nada anunciado como suportado).

**Fuzzing.** Roda sobre todo código que lê entrada de fora: leitores, importação de projetos, pacotes de módulo, receitas e predefinições (JSON) e o analisador de fórmulas (seção 11).

| Alvo | Ferramenta | O que se tenta |
| --- | --- | --- |
| Leitores e núcleo em Rust | cargo-fuzz | Arquivos truncados, tamanhos declarados absurdos, campos fora de faixa, `NaN` e infinitos |
| Leitores e analisadores em TS (texto, JCAMP-DX, fórmulas, receitas) | Jazzer.js (a conferir) | Os mesmos defeitos, mais JSON muito aninhado e fórmulas patológicas |
| Projeto `.plotfast` recebido (SQLite) | Projetos adulterados abertos em modo seguro | Esquema com gatilhos e visões, versão futura, tamanhos absurdos; nada pode ser executado e o app recusa ou abre só para leitura (as proteções do SQLite a usar são item do spike 4, a conferir) |
| Pacote `.plotfast-module` (ZIP) | Pacotes adulterados no instalador | Caminhos com `..` ou absolutos (zip-slip), links simbólicos, bomba de descompressão, manifesto inconsistente, hash e assinatura errados; o instalador recusa antes de extrair fora da pasta do módulo |

- **O que o harness exige.** Nenhum pânico, nenhum laço infinito (tempo limite por entrada), memória dentro do teto, saída válida ou erro com código conhecido e nenhum acesso a arquivo fora do alvo.
- **Tempo.** Na PR, 60 s por alvo; à noite, 30 min por alvo (dedução minha). Zero falhas em 60 s não prova ausência de falhas: o relatório diz quanto tempo e quantas execuções, e a rotina noturna acumula o corpus.
- **Quando algo quebra.** A entrada que falhou é reduzida e vira caso permanente do corpus de regressão, aberto se for sintética e privado se vier de dado de terceiros, e abre-se um registro com a entrada mínima e a gravidade (classes adiante).
- **Sementes do corpus.** Arquivos sintéticos no repositório aberto e, quando o executor tem acesso, os do repositório privado.

### Regressão visual

A regressão visual responde a uma pergunta só: a figura, ou a tela, mudou sem que alguém tenha decidido mudá-la? Ela não diz se a figura está cientificamente certa, o que cabe aos oráculos e aos casos dourados. Compara em quatro níveis, do mais nítido ao mais grosseiro, cada um com a tolerância escrita antes. Esta subseção detalha o nível 7 da pirâmide (as figuras) e as capturas de tela do nível 5.

**Quem rasteriza o PNG.** A seção 8 diz que PNG e TIFF saem da rasterização do SVG, mas não diz quem rasteriza, e disso depende o que o teste pode comparar. Um caminho é o canvas do webview, que são três webviews diferentes (WebView2, WKWebView e WebKitGTK) e, por dedução minha, três acabamentos de texto. O outro é um rasterizador nativo fixado no núcleo em Rust. **Recomendo o segundo, com o resvg como candidato.** O README da versão 0.47.0, que li em 10/11/2026, traz a licença Apache-2.0 ou MIT; diz que a biblioteca não depende de bibliotecas do sistema (por isso não faz renderização de texto nativa e usa rustybuzz, ttf-parser e fontdb); afirma que cada pixel sai igual entre plataformas, com o exemplo de Windows em x86 e macOS em ARM; e cita cerca de 1.600 testes de regressão de SVG para PNG. A lista de versões do docs.rs chega à 0.48.1, de 02/08/2026. O README não diz se as fontes podem vir de arquivos, nem como o resvg trata subscritos e símbolos como cm⁻¹, Å, χ e Δ: isso fica “a conferir” e entra no spike 1, com o tempo de rasterizar 90 mm a 1.000 dpi e a comparação com o SVG desenhado pelo Chromium. Com o rasterizador fixado, o mesmo SVG dá o mesmo PNG nos três sistemas e o nível 2 da tabela abaixo roda em todos. Com o canvas do webview, vale o que a pirâmide já diz (raster só no Linux) e os outros dois sistemas conferem tamanho e estrutura; nesse caso, a frase de que a figura exportada não depende do motor de página deixa de valer para o PNG.

| Nível | O que se compara | Onde roda | Tolerância inicial |
| --- | --- | --- | --- |
| 1. SVG | Estrutura (elementos e ordem), textos, cores, espessuras e coordenadas em mm | Nos três sistemas, em toda PR | Textos, cores e espessuras idênticos; coordenadas até 0,002 mm (dedução minha; ver a sonda abaixo) |
| 2. PNG exportado | Pixels do PNG na resolução do preset, contra o PNG de referência | Nos três sistemas com o rasterizador nativo fixado; só no Linux com o canvas do webview | 0 pixel diferente no ambiente fixado, com limiar de cor 0,2 no espaço YIQ (medido na sonda abaixo) |
| 3. PDF | Fontes embutidas e nomeadas, texto extraível (não curvas), tamanho e número de páginas; nenhum pixel | Nos três sistemas, à noite | Igualdade (a seção 8 exige texto editável; o spike 1 mede) |
| 4. Telas da interface | Capturas do app contra o Host simulado, em Chromium fixado | Linux, em toda PR | Limiar 0,2 e 0 pixel; área instável é mascarada com o motivo, e a tolerância não sobe |

**O que a sonda mediu.** Para escolher o tipo de tolerância, rodei uma sonda (um script descartável) no Chromium 153 do ambiente de trabalho, com a Liberation Sans. Ela desenha uma figura sintética de 90 × 60 mm (moldura, marcas com rótulos de 7 pt, título do eixo, duas linhas de 200 pontos com 0,5 pt e 20 marcadores de 1,2 mm) em quatro resoluções e conta os pixels diferentes com um contador meu, de limiar 0,2 no espaço YIQ. O comparador do Playwright pode contar um pouco diferente, e o spike 1 repete a medida com ele. A tabela traz pixels diferentes em relação à figura original.

| Alteração da figura | 100 dpi | 300 dpi | 500 dpi | 600 dpi |
| --- | --- | --- | --- | --- |
| Tamanho da imagem (pixels) | 355 × 236 | 1.066 × 709 | 1.776 × 1.182 | 2.131 × 1.419 |
| Mesma figura, outra renderização | 0 | 0 | 0 | 0 |
| Deslocamento de 0,002 mm | 12 | 128 | 323 | 236 |
| Deslocamento de 0,01 mm | 16 | 341 | 979 | 5.149 |
| Deslocamento de 0,05 mm | 147 | 7.421 | 15.769 | 21.597 |
| Um rótulo de marca ausente (“0,25”) | 59 | 427 | 1.126 | 1.584 |
| Fonte trocada (DejaVu Sans no lugar da Liberation Sans) | 300 | 2.821 | 7.290 | 9.973 |

- **Mesmo SVG, mesmo ambiente, zero pixel de diferença.** Nas quatro resoluções a renderização repetida foi idêntica. Por isso a tolerância do PNG é um número absoluto e pequeno, não uma razão.
- **Razão de pixels não serve.** Um `maxDiffPixelRatio` de 0,001 aceitaria 2.099 pixels a 500 dpi, mais do que o rótulo ausente (1.126), que passaria sem aviso; a troca de fonte (7.290) e o deslocamento de 0,05 mm (15.769) seriam pegos. O valor a calibrar no spike 1 é o `maxDiffPixels`, em números absolutos.
- **A geometria se compara no SVG.** Um deslocamento de 0,002 mm, que é 0,024 pixel a 300 dpi, já muda de 12 a 323 pixels e o número depende de onde caem as bordas dos traços. O nível 1 compara coordenadas e vê a diferença sem ruído de pixel; o PNG fica com o que o SVG não mostra: fonte, recorte, ordem de desenho, cor, resolução e o próprio rasterizador.
- **Tolerância do PNG: 0 pixel no ambiente fixado.** Se o spike 1 medir ruído entre máquinas, o limite passa a 10 vezes o pior ruído medido, com teto de um quarto dos pixels de um rótulo ausente na mesma resolução (cerca de 107, 281 e 396 pixels a 300, 500 e 600 dpi; dedução minha), e o relatório do spike registra o valor.
- **Troca de fonte aparece no texto e nos pixels.** A frase “0,25 T (K) 1000”, em 7 pt, mede 17,06 mm na Liberation Sans e 19,20 mm na DejaVu Sans, 12,5% mais larga. O teste de métrica guarda a largura de frases fixas para cada fonte do catálogo (tolerância de 0,01 mm, dedução minha) e falha quando o ambiente substitui a fonte.
- **A fonte do teste é fixa.** A seção 10 diz “Arial, se instalada; senão Arimo embutida”, e uma figura que depende do que o computador tem não é reproduzível. Nos testes a fonte é sempre a Arimo empacotada, e o caminho com a Arial instalada tem teste próprio por sistema, só de estrutura (nome da fonte, texto não convertido em curvas). Para o SVG ser o mesmo nos três sistemas, o motor gráfico mede o texto pelas tabelas de métricas da Arimo, que a seção 10 descreve como compatíveis com as da Arial, e não pela fonte instalada (a conferir no spike 1). O relatório de conformidade registra qual fonte foi usada.

**Tamanho e resolução do PNG.** O teste confere a largura em pixels (largura em mm ÷ 25,4 × dpi, arredondada como o rasterizador escolhido arredonda; o spike 1 anota a regra e o teste a fixa) e a resolução gravada no arquivo (no PNG, o bloco `pHYs`). No TIFF, o teste lê o arquivo de volta e confere largura, altura, resolução e modo RGB. Larguras esperadas: Elsevier, 90 mm a 500 dpi, 1.772 pixels; ACS, 3,33 pol. a 600 dpi, 1.998; RSC, 8,3 cm a 600 dpi, 1.961; ficha A4, 210 mm a 300 dpi, 2.480. A Nature não aceita PNG (seção 8): para ela só há SVG e PDF.

**Capturas de tela do app.** Playwright em Chromium, contra o Host simulado, com relógio e dados fixos (o “há 3 min” da barra de nuvem é sempre o mesmo). A interface usa a Inter empacotada; a fonte monoespaçada do sistema, nas tabelas de dados brutos, é trocada nos testes por uma fonte de teste empacotada (dedução minha). As referências são geradas e comparadas no mesmo ambiente fixado, com a versão do Playwright e a imagem do executor travadas. Elas mostram que a interface não mudou por acidente, não que ela fica igual nos três webviews: isso vem do nível 6 e de uma olhada manual por versão em cada sistema, com roteiro de telas (dedução minha).

**Catálogo das figuras de referência.** Todos os dados das figuras são sintéticos e saem de geradores com semente (`rng-v1`) versionados junto do teste; nenhum dado de terceiros entra no repositório aberto. Cada figura declara seu preset, e o PNG sai na largura e na resolução dele.

| Grupo | Figuras de referência | Níveis |
| --- | --- | --- |
| Predefinições de revista (seção 8) | Uma figura por módulo (Plot genérico, IV, TG-DTA, DRX, Magnetismo, RMN, EPR e Luminescência), exportada nas quatro predefinições (Elsevier, Nature, ACS e RSC): 32 exportações | SVG e PDF nas quatro; PNG em três (a Nature é só vetorial) |
| Plot genérico (seção 11) | Uma por família da Fase 1: dispersão e linha; degraus e área; barras; barras de erro; histograma 1D e 2D; caixa e violino; mapa de calor, contorno e imagem; Q–Q e resíduos | SVG e PNG |
| Cenários do HTML (seção 12) | Os 24 cenários de `tests/plotly4.cjs` (IV, TG-DTA, DRX e Magnetismo), portados como FigureSpec | SVG e PNG, mais o que cada cenário já afirmava (séries, eixos e rótulos; o pixel do Plotly não vale, seção 26) |
| Quebra de eixo e objetos (seção 26) | Uma: DRX sintético com um pico de 18.475 contagens e dez picos entre 400 e 1.600, quebra de 2.400 a 17.000 no eixo y, com texto, seta e faixa | SVG e PNG, mais o hash da análise com e sem a quebra, que deve ser igual |
| RMN (seção 14) | Cinco: 1H do acetato de etila com integrais; 13C{1H} com solvente mascarado; 1H com inset e régua de J; série de temperatura variável empilhada; HSQC | SVG e PNG |
| EPR (seção 15) | Três: nitróxido em banda X com eixo duplo; pó axial com simulação e resíduo; saturação por potência com faixa | SVG e PNG |
| Luminescência (seção 16) | Três: Eu³⁺ com eixo duplo e cromaticidade; decaimento biexponencial com resíduos; termometria com faixa de δT | SVG e PNG |
| Extras (seção 17) | Cinco: ficha de caracterização A4; Tauc com os quatro expoentes; isoterma com a faixa BET; voltamograma com E½ e série de velocidades; Nyquist com circuito ajustado | SVG e PNG; a ficha também em PDF, uma página A4 |
| Interface (seções 10 e 18) | Barra de status da nuvem nos nove estados; diálogo de conflito; cinco telas principais (Início, projeto com gráfico, tabela, painel de ajuste e assistente do primeiro uso), em tema claro e escuro | Capturas: as telas principais em 1.024 × 680 px (a janela mínima) e em 1.920 × 1.080 px; os estados da nuvem como recorte da barra |

Somando o catálogo, são no mínimo 81 SVG, 73 PNG e 40 capturas de tela (cinco telas principais em dois temas e dois tamanhos dão 20; nove estados e o diálogo, em dois temas, dão outras 20), mais 33 conferências de PDF (as 32 exportações das predefinições e a ficha A4).

**Aprovar uma mudança visual.**

1. **A falha mostra o nível.** O relatório traz referência, obtido e diferença lado a lado, o número de pixels e o primeiro nível que falhou (o SVG vem antes do PNG).
2. **SVG igual e PNG diferente é problema de ambiente.** O motivo é o rasterizador, a fonte ou a versão do Chromium; investiga-se antes de aprovar qualquer coisa.
3. **A referência muda só por PR revisada.** O commit traz o motivo e as imagens de antes e depois; nenhum comando atualiza tudo por cima. Atualizar o Chromium, o Playwright ou o rasterizador é PR própria, que regenera as referências e mostra a lista inteira das diferenças.
4. **Duas pessoas olham.** Quem aprova não é quem mudou o código, e figura com unidades, símbolos ou subscritos passa por alguém do domínio (`reviewedBy`, como nos casos dourados).
5. **PR de fork roda o que é aberto.** As referências sintéticas rodam; só as que dependem de dado de terceiros ficam “não executado”, nunca aprovadas.

**Predefinições de revista.** Cada predefinição guarda o link da fonte e a data de verificação, e o app avisa depois de 12 meses (seção 8). O teste usa relógio fixo: com 11 meses não avisa; com 12 meses e um dia avisa. O teste noturno lista as predefinições do catálogo que passaram do prazo. As de ACS e RSC vêm de páginas de terceiros e aparecem no app como “não verificado na fonte oficial” (regra de redação, adiante) até alguém conferir as instruções da revista.

### Regra de redação

O app diz coisas sobre si mesmo: “equivalente ao ccfit2”, “leitor verificado”, “o Google concede tal acesso”. Cada frase dessas é uma afirmação, e o plano proíbe que o app afirme o que ninguém mediu (“não verificado” é um estado válido). A regra vira teste: nenhuma afirmação chega a uma tela sem um registro que a sustente. O registro fica em `claims/<módulo>.json`, no repositório aberto, e cada entrada tem este formato:

```ts
interface Claim {
  id: string                    // ex.: nmr.parity.topspin-1r
  textKey: string               // chave do texto nos catálogos de idioma (claim.<id>)
  status: 'verified' | 'unverified'
  scope: string                 // o que a afirmação cobre: equipamentos, versões, faixas
  spike: string | null          // ex.: F4-1
  report: string | null         // ex.: docs/spikes/F4-1.md, já publicado
  goldenIds: string[]           // casos dourados que a sustentam
  datasets: string[]            // ids no datasets.json do repositório privado
  verifiedOn: string | null     // data ISO
  reviewedBy: string | null     // pessoa do domínio que conferiu
}
```

1. **Afirmação tem chave.** Nos catálogos de idioma (seção 10), toda frase que afirma equivalência, exatidão, suporte a um formato ou uma regra de terceiros usa uma chave `claim.<id>`. Um verificador de palavras-gatilho (equivalente, idêntico, certificado, validado, suportado e compatível, com a lista dos três idiomas no repositório) avisa quando uma delas aparece fora de uma chave `claim.*` (dedução minha).
2. **O teste de texto roda em toda PR e confere três coisas.** Toda chave `claim.*` usada na interface existe no registro; toda afirmação `verified` tem relatório publicado em `docs/spikes/`, data e ao menos um caso dourado ou conjunto de dados; e toda afirmação `unverified` é mostrada como “não verificado”, com o spike que a resolve, nunca como fato.
3. **O estado só muda por PR revisada.** Subir para `verified` exige o relatório do spike e a revisão de uma pessoa do domínio (`reviewedBy`). Descer para `unverified` pode ser feito por qualquer pessoa e é obrigatório quando um erro científico de gravidade S1 ou S2 (classes adiante) atinge a afirmação.
4. **O escopo faz parte da afirmação.** “Verificado” vale para os equipamentos, as versões e as faixas do campo `scope`; ampliar o escopo é uma afirmação nova.
5. **A versão publica a lista.** As notas de cada versão levam as afirmações que o usuário ainda vê como “não verificadas”, e a situação de cada leitor (verificado, experimental ou sem amostra) vem do mesmo registro.
6. **Três idiomas.** “Não verificado” e as demais frases de estado existem em português, inglês e espanhol; chave faltando em um idioma falha a PR.

Um exemplo: sem relatório, a tela mostra “Equivalência com o ccfit2: não verificado (spike F3-7 pendente)”; com o relatório publicado e revisado, mostra “Equivalência com o ccfit2 verificada para o escopo registrado (relatório F3-7)”. A tabela reúne onde as seções anteriores já prenderam o texto do app a um relatório.

| Onde | O que fica preso ao relatório | Spikes |
| --- | --- | --- |
| Magnetismo (seção 13) | Equivalência com o ccfit2 | F3-7 |
| RMN (seção 14) | Paridade com o TopSpin, taxa de falha da fase automática e qualquer equivalência | F4-1, F4-3 e F4-7 |
| EPR (seção 15) | Leitura de arquivos de fabricante, exatidão da contagem relativa de spins, equivalência com o EasySpin no ajuste e na simulação | F5-1, F5-4, F5-6 e F5-7 |
| Luminescência (seção 16) | Leitura de arquivos de fabricante, exatidão da cor (tabela CIE e regras de CCT), equivalência dos ajustes de decaimento, rendimento quântico e termometria | F6-1, F6-2, F6-5, F6-6 e F6-7 |
| Extras (seção 17) | O texto de cada recurso | FE-1 a FE-5 e F7-1 a F7-7 |
| Google Drive (seção 18) | O que o app enxerga, a duração do login, a tela de consentimento e os limites de cota | FD-1 a FD-4 |
| Leitores (seções 7 e 12) | A situação de cada leitor: verificado, experimental ou sem amostra | O spike de cada formato |
| Predefinições de revista (seção 8) | Os valores de ACS e RSC, que vêm de páginas de terceiros | Conferência nas instruções oficiais (a conferir) |

A regra não impede o uso: o usuário pode usar um recurso “não verificado”. O app só não afirma o que ninguém mediu.

### Acessibilidade e usabilidade

A seção 10 fixou a meta (WCAG 2.2 AA na interface) e como verificar cada requisito. A tabela diz quando cada teste roda; ela detalha o nível 9 da pirâmide.

| Requisito (seção 10) | Teste | Quando |
| --- | --- | --- |
| Contraste de texto (4,5:1) e de componentes e gráficos (3:1) | Script sobre os tokens de cor, nos dois temas, com a fórmula do WCAG, para todos os pares texto-fundo e borda-fundo declarados num arquivo; a PR falha se um par ficar abaixo | Toda PR |
| Alvos de clique de 24 × 24 px | O Playwright mede a caixa de todo elemento interativo nas telas do catálogo | Toda PR |
| Foco visível | O Playwright confere o contorno de 2 px, afastado 2 px, no estilo computado do elemento focado; a revisão por tela é manual | Toda PR e cada marco |
| Teclado | O Playwright percorre cada tela só com Tab, Shift+Tab, Enter, Esc e setas; a ordem de foco é comparada com uma lista esperada, não pode haver armadilha de foco e todo comando da paleta (seção 10) é alcançável | Toda PR |
| Papéis, nomes e ARIA | `@axe-core/playwright` nas telas do catálogo, afirmando lista de violações vazia; as exceções ficam num arquivo, cada uma com o motivo, e violação nova bloqueia a fusão | Toda PR |
| Leitor de tela | Roteiro manual com NVDA (Windows) e VoiceOver (macOS) sobre a tabela, a árvore, as abas, o resumo do gráfico e o botão “Ver como tabela” (a confirmar); Orca, no Linux, fica fora do roteiro por ora (dedução minha) | Cada marco de módulo e cada versão |
| Cor nunca é o único canal | O preflight de cor (seção 10) roda sobre toda figura de referência, o ΔE do app é conferido contra o colour-science, e o teste exige marcador ou traço diferente onde o ΔE fica abaixo de 10 | Toda PR |
| Movimento reduzido e alto contraste | Emulação no Playwright (os valores aceitos, a conferir) e conferência manual no Windows (alto contraste) e no macOS | Cada versão |
| Escala de 200% | Viewport de 512 × 340 px CSS (a janela mínima de 1.024 × 680 a 200%; dedução minha): nenhuma função some, nenhum texto é cortado; leitura manual das capturas | Cada versão |

**O automático não basta.** A página de acessibilidade do Playwright (lida em 09/11/2026) diz que testes automáticos detectam “algumas” falhas comuns e não todos os tipos de violação do WCAG, e recomenda combiná-los com avaliação manual e teste com usuários; cita o Accessibility Insights for Web (gratuito e de código aberto) para o roteiro manual do WCAG 2.1 AA. A meta do plano é o 2.2 AA, e a cobertura do axe para os critérios novos eu não li (a conferir): por isso alvo de clique e foco têm teste próprio.

**Usabilidade com pessoas.** As cinco metas da seção 2 (e a do módulo de IV, TG-DTA e DRX, seção 12) ganham o teste abaixo; as sessões são o nível 12 da pirâmide.

| Meta | Teste automático | Teste com pessoas | Quando |
| --- | --- | --- | --- |
| Do arquivo cru ao primeiro gráfico em menos de 10 s | Cronômetro do app, no caso frio, com arquivos de cada técnica e o CSV de 1 milhão de linhas, na máquina A (adiante) | Observar como cada pessoa importa | Cada marco |
| Novato exporta uma figura aceitável em menos de 5 min | Nenhum | 5 alunos que nunca viram o programa: importar, calcular uma coluna, ajustar e exportar para a predefinição de uma revista; “aceitável” quer dizer que passa no preflight e que uma pessoa do domínio a aceitaria | Cada marco que mude o fluxo |
| IV, TG-DTA e DRX: novato em menos de 3 min | Nenhum | 5 alunos, do arquivo à tabela de picos (IV e DRX) ou de etapas (TG), sem ajuda | Marcos da Fase 2 |
| Toda ação é desfazível | Cada comando que altera dados ou figura é aplicado e desfeito, e o hash do conteúdo volta ao inicial; refazer repete o resultado; comando sem inverso falha a PR | Nenhum | Toda PR |
| Mensagens de erro dizem o que fazer | Todo item do catálogo de erros tem as três partes (o que aconteceu, por quê e o que fazer), nos três idiomas | Revisão de todas as mensagens do módulo por alguém de fora do desenvolvimento | Forma: toda PR; conteúdo: cada marco |
| Nenhuma tela exige ler documentação | Nenhum | Lista de verificação por módulo | Cada versão |

- **Quem e quantos.** Cinco pessoas por rodada, que nunca viram o programa. Quem as recruta é decisão do usuário (seção 24).
- **Tarefa fixa.** O roteiro de cada módulo tem a mesma redação em toda rodada e usa arquivos de exemplo; o facilitador só ajuda depois de 2 minutos parados (dedução minha).
- **O que se registra.** Tempo até o arquivo exportado, pontos de parada (mais de 30 s sem ação, dedução minha), erros e usos do desfazer, mensagens de erro encontradas e o que a pessoa esperava. O app não envia telemetria (seção 18): quem mede é o facilitador, e a gravação de tela só com autorização escrita.
- **Cinco pessoas acham problemas, não provam uma taxa.** Cada rodada gera uma lista de problemas com gravidade (dedução minha). O critério do marco é nenhum problema alto aberto, isto é, nenhum que tenha impedido a tarefa; o tempo de 5 minutos é lido com a lista na mão.
- **Dados das pessoas.** Se os resultados forem publicados, consulta-se o comitê de ética da instituição (a conferir).

### Desempenho e máquina de referência

As metas de desempenho estão nas seções dos módulos e nos critérios da Fase 1, todas como hipóteses a medir. Esta subseção diz em que máquina e de que modo medir, para que “menos de 1 s” signifique a mesma coisa em todo marco. Ela detalha o nível 8 da pirâmide.

| Máquina | Perfil (hipótese, a ajustar ao que o grupo tem) | Para quê |
| --- | --- | --- |
| A, de referência | Notebook ou desktop de laboratório: 4 núcleos, 16 GB de memória, SSD, tela de 1.920 × 1.080, GPU integrada, Windows | Todas as metas valem aqui; é onde o lançamento é decidido |
| B, modesta | 2 núcleos, 8 GB, SSD, GPU integrada, Windows | Piso: o app abre, importa e desenha sem travar; as metas valem com folga de 3 vezes (dedução minha) |
| macOS e Linux | As máquinas que o grupo tiver: macOS com Apple Silicon, Linux com GPU Intel ou AMD e outra com NVIDIA (spike 2) | Medida em cada marco e nos spikes da Fase 0; sem máquina, o relatório diz “não medido” |

Os executores hospedados do GitHub (página lida em 09/11/2026) têm, em repositório público, 4 vCPU e 16 GB no Linux e no Windows e 3 vCPU e 7 GB no macOS com Apple Silicon (em repositório privado, 2 vCPU e 8 GB no Linux e no Windows). São parecidos com a máquina A no papel, mas, por dedução minha, compartilhados e com ruído; por isso servem só para tendência.

**Como se mede.**

1. **Frio e quente, separados.** A primeira execução depois de abrir o app (frio: compilação e caches) e as seguintes (quente) são relatadas à parte. A meta do arquivo ao primeiro gráfico vale para o caso frio; as de cálculo e redesenho valem para o quente.
2. **Dez execuções, mediana e máximo.** O critério é a mediana; o máximo não passa do dobro da meta (dedução minha). Dez execuções não dão um percentil 95 confiável, e o relatório diz isso.
3. **Dados sintéticos com semente.** Os arquivos de 50 MB, 200 MB e 1 GB e as tabelas de 1 milhão de linhas saem do gerador com semente (`rng-v1`): o mesmo arquivo em toda medida.
4. **Ambiente controlado e anotado.** Na tomada, no modo de desempenho do sistema e sem outros programas abertos; o relatório registra as versões do sistema, do app e do webview, o motor usado (nativo, WebAssembly ou TypeScript) e o id do conjunto de dados.
5. **O resultado é arquivo.** Um JSON por execução, com o tempo de cada fase, e um resumo em `docs/perf/<versão>.md`.
6. **Meta não atingida não muda em silêncio.** Se a medida mostrar que a meta era irreal, a mudança segue o ADR (seção 20), com a medida anexada.

| Meta | Origem | Caso |
| --- | --- | --- |
| Do arquivo cru ao primeiro gráfico em menos de 10 s | Seção 2 | Frio; CSV de 1 milhão de linhas e arquivos de exemplo de cada técnica |
| Tabela de 1 milhão de linhas por 10 colunas rola sem engasgo; colar 100 mil linhas não trava | F1-1 | Quente |
| Fórmula de 10 operações em 1 milhão de linhas em menos de 1 s | F1-2 | Quente |
| 5 milhões de pontos redesenhados em menos de 100 ms depois do zoom | F1-4 | Quente |
| Espectro de 100 mil pontos recalcula um passo e redesenha em menos de 1 s | Seção 12 | Quente |
| Canvas sem WebGL: zoom e arrasto sem engasgo com 200 mil pontos em 3 curvas | Spike 1 | Nos três webviews |
| Sidecar C++ devolve 1 milhão de pontos sem travar a tela; cancelar em menos de 1 s | Spike 3 | Quente |
| Projeto `.plotfast` de 200 MB abre e salva rápido e se recupera de um fechamento à força | Spike 4 (a meta não traz número) | O spike fixa os tempos |
| Lote de 20 amostras em 20 páginas de ficha, em 30 s | FE-1 (hipótese) | Quente |
| Metas de RMN, EPR e Luminescência | Seções 14, 15 e 16 (F4-10, F5-3, F5-6, F6-4 e F6-5) | Quente; EPR de pó nativo com progresso e cancelamento |
| Fio da interface sem bloqueio acima de 100 ms em zoom, arrasto e passos pesados | Hipótese minha, para o spike 1 | Quente |

**Tendência e bloqueio.** Os benchmarks pequenos rodam à noite nos executores hospedados e alimentam um gráfico de tendência. Um alerta abre quando a mediana piora mais de 25% sobre a das últimas sete noites (dedução minha); ele detecta piora relativa, não confirma meta. A meta só bloqueia na máquina A, no lançamento. Quem fornece as máquinas A e B é decisão do usuário (seção 24).

### Integração contínua

A integração contínua roda no GitHub Actions (seção 4) e existe para que nenhum teste dependa da disciplina de alguém. Há três fluxos: o da PR (rápido, bloqueia a fusão), o noturno (longo, abre uma issue quando falha) e o de lançamento (tudo, mais o que só uma máquina limpa mostra).

| Job | Fluxo | O que roda | Sistemas |
| --- | --- | --- | --- |
| `static` | PR | Formatação, lint e tipos (TypeScript e Rust); teste de texto (regra de redação); licenças, pacotes proibidos e segredos (adiante) | Linux |
| `core` | PR | Níveis 1 a 4 da pirâmide: unidade e propriedades (1.000 casos), numérico com casos dourados, leitores com fuzz de 60 s por alvo, contratos do Host e do `CloudProvider` (com servidor HTTP falso), SQLite e migrações | Windows, macOS e Linux |
| `native` | PR | Compila o sidecar C++ (Ceres e Eigen em versão fixa, seção 4) e roda os casos dourados nos três motores | Windows, macOS e Linux |
| `ui` | PR | Níveis 5, 7 (telas) e 9 (axe, teclado e contraste), em Chromium contra o Host simulado | Linux |
| `figures` | PR | Regressão visual: SVG e, com o rasterizador nativo fixado, PNG | Windows, macOS e Linux |
| `nightly` | Noturno | Fuzz de 30 min por alvo; 100.000 casos por propriedade; PDF e fontes; ponta a ponta (nível 6); Drive real; desempenho (tendência); avisos de segurança novos; data das predefinições | Três sistemas (o Drive real, em um) |
| `release` | Lançamento | Tudo da PR e do noturno, mais instalação limpa, desempenho na máquina A e os critérios de lançamento (adiante) | Três sistemas e máquina A |

- **Relatório sem buracos.** Cada job informa executados, aprovados, falhos, “não executado” (com o motivo) e “não verificado”. O total de “não executado” aparece na PR; nada some do relatório.
- **Teste instável não é afrouxado nem repetido até passar.** Vai para quarentena, com issue e prazo de 14 dias (dedução minha). Casos dourados, teste de texto e testes de segurança não entram em quarentena.
- **Forks.** O fluxo de PR usa o gatilho `pull_request`. A página de eventos do GitHub (lida em 10/11/2026) diz que, com a exceção do `GITHUB_TOKEN`, os segredos não vão ao executor quando o fluxo nasce de um fork, e que o `GITHUB_TOKEN` fica só de leitura nesse caso. A mesma página avisa que rodar código não confiável no gatilho `pull_request_target` pode levar a vulnerabilidades (envenenamento de cache e acesso a segredos); o plano não o usa para código de PR. Em PR de fork, os testes que dependem de dados privados ficam “não executado”.
- **Ações de terceiros e permissões.** As ações são fixadas pelo hash do commit e o `GITHUB_TOKEN` recebe a permissão mínima de cada job. São práticas que a página de uso seguro do GitHub Actions (lida em 11/11/2026) recomenda: fixar pelo SHA completo ou, onde adotado, pelo lockfile de workflows, e dar ao token o menor privilégio. A seção 20 (“Segurança do repositório e dos fluxos”) detalha.
- **Tempo e cache.** A PR fecha em 15 minutos (pirâmide). Há cache de dependências (Cargo e pnpm) e cancelamento da execução anterior da mesma PR (dedução minha). O cache nunca guarda dados de teste, referências nem segredos.
- **Executores e custo.** Em repositório público, os executores hospedados são gratuitos e sem limite; em repositório privado gastam os minutos incluídos no plano e depois são cobrados por minuto (página lida em 09/11/2026; os valores eu não li). O rótulo `-latest` nem sempre é a versão mais recente do fornecedor, e por isso os jobs travam a versão do sistema. O Linux compila em contêiner Ubuntu 22.04 (seção 4).
- **A máquina A fica fora da CI.** A medida de desempenho na máquina A é um script que o mantenedor roda e cujo JSON anexa à PR de lançamento. Um executor próprio automatizaria isso, mas em repositório público uma PR de fork poderia rodar código nele (a página de uso seguro, lida em 11/11/2026, diz que executor próprio quase nunca convém a repositório público).

Cada segredo tem uma finalidade, e nenhum job recebe mais do que usa. A página de segredos do GitHub (lida em 10/11/2026) diz que o Actions só lê um segredo que o fluxo inclui de forma explícita e que um job não acessa segredos de ambiente antes da aprovação dos aprovadores obrigatórios.

| Segredo | Onde fica | Quem o usa |
| --- | --- | --- |
| Token somente de leitura do repositório privado de dados de teste | Segredo do repositório | `core` e `figures`, nas PRs do próprio repositório (não nas de forks) |
| Token de atualização do Drive de teste (seção 18) | Segredo do repositório | Só o noturno, na ramificação principal |
| Chaves de assinatura (módulos e atualizador, seção 6) e certificados de código | Segredos de um ambiente `release`, com aprovadores obrigatórios | Só o `release`, depois da aprovação |

### Segurança, licenças e privacidade nos testes

Esta subseção detalha o nível 10 da pirâmide. A tabela diz o que se verifica, com que ferramenta e quando.

| Verificação | Ferramenta | Quando | Bloqueia |
| --- | --- | --- | --- |
| Licenças e fontes das dependências Rust | cargo-deny (README lido em 09/11/2026: quatro verificações, `licenses`, `bans`, `advisories` e `sources`; licença Apache-2.0 ou MIT; há uma Action) | PR | Sim |
| Licenças das dependências JS | Verificação de licenças do gerenciador de pacotes (ferramenta a escolher; a página do pnpm eu não consegui abrir) | PR | Sim |
| Licenças de C++, fontes e paletas empacotadas | `THIRD_PARTY.md` conferido por script contra os manifestos (Ceres, Eigen, Inter, Arimo e as demais) | PR | Sim |
| Pacotes proibidos | Falha se um oráculo de licença restritiva (ccfit2, xrayutilities, xylib, brukeropusreader, jcampconverter) ou qualquer pacote GPL, AGPL ou de uso não comercial aparecer em lockfile, manifesto, `third_party/` ou instalador | PR | Sim |
| Segredos | Varredura nativa do GitHub no repositório aberto; no privado, uma ferramenta própria (gitleaks é candidato) e hook antes do commit | PR | Sim |
| Avisos de vulnerabilidade | cargo-deny (`advisories`) e alertas do Dependabot | Noturno | Não; bloqueia o lançamento se atingir o que é empacotado |
| Permissões do módulo | Um módulo de teste tenta ler fora da própria pasta, abrir rede e chamar o sidecar sem declarar; o Host recusa com código de erro conhecido | PR | Sim |
| Sem conteúdo remoto | Teste de interface que intercepta toda requisição e falha se uma sair da lista fechada do Drive (seção 18) | PR | Sim |
| Projetos e pacotes adulterados | Fuzzing e modo seguro (subseção Leitores e fuzzing) | PR e noturno | Sim |
| SBOM | Exportação do grafo de dependências do GitHub ou ferramenta por linguagem (a escolher), anexada à versão | Lançamento | Sim, precisa existir |

- **A lista de licenças depende da licença do PlotFast (seção 24).** A proposta inicial vale para qualquer escolha: permitir MIT, Apache-2.0, BSD, ISC e semelhantes; revisar caso a caso MPL-2.0 e LGPL; bloquear GPL, AGPL, licenças de uso não comercial (como CC BY-NC) e pacotes sem licença declarada. A lista final entra no `deny.toml` e num arquivo equivalente para o JS, e mudá-la exige ADR (seção 20).
- **Segredos e vulnerabilidades no GitHub.** A página de recursos de segurança (lida em 10/11/2026) diz que a varredura de segredos, a proteção contra envio e a varredura de código estão disponíveis por padrão em repositórios públicos e que, em repositórios privados, exigem os produtos pagos GitHub Secret Protection e GitHub Code Security. O grafo de dependências, os alertas do Dependabot e a exportação de SBOM não exigem esses produtos; a página não confirma a disponibilidade de cada um em repositório privado (a conferir). O repositório de dados de teste é privado e por isso precisa da ferramenta própria. O README do gitleaks que li descreve a varredura do histórico, a das alterações já preparadas, o hook antes do commit e uma Action; a licença (MIT) eu só li depois, em 29/11/2026 (apêndice H.7), e os comandos podem ter mudado na versão atual (a conferir).
- **Atribuições.** O build gera um arquivo com o texto das licenças e os avisos de cada dependência, fonte e paleta empacotada, mostrado na tela Sobre; um teste compara a lista com os lockfiles (dedução minha).
- **Privacidade nos relatórios.** O relatório de um teste com dado privado traz o id do caso e as diferenças numéricas, nunca o conteúdo do arquivo, o nome do operador nem o caminho. Em repositório público os artefatos da CI são públicos (dedução minha): só figuras sintéticas geram imagem de diferença, e as de dado de terceiros geram só a contagem de pixels.
- **Conta de teste do Drive.** Pessoal e dedicada, só com a pasta criada pelo app e nenhum dado real (seção 18). O app não envia telemetria.

### Instalação, atualização e módulos

Esta subseção detalha o nível 11 da pirâmide. Os executores hospedados são, por dedução minha, máquinas novas a cada job, mas com ferramentas de desenvolvimento instaladas (não li a lista), então não substituem uma máquina limpa: a matriz de lançamento usa máquinas virtuais do grupo, e o executor hospedado cobre os testes de instalação silenciosa.

| Cenário | O que se confere | Onde |
| --- | --- | --- |
| Instalação limpa do app | Instala por usuário, sem administrador (seção 6); abre; mostra o assistente do primeiro uso; só o núcleo e o Plot genérico estão presentes; nenhuma rede fora da lista | Máquina virtual limpa de cada sistema |
| Escolha de módulos no instalador | Só os módulos escolhidos são baixados; hash e assinatura conferidos; sem rede, o erro diz o que fazer e oferece tentar de novo; o tamanho de cada módulo é medido e registrado (seção 21) | Máquina virtual limpa |
| Atualização do app (versão anterior para a atual) | Projetos, preferências e módulos preservados; módulo cujo `engines.plotfast` não cobre a versão nova sugere atualizar o app primeiro | Máquina virtual com a versão anterior |
| Atualização e reversão de módulo | Atualiza dentro da mesma major do SDK; “Reverter” volta à versão anterior em um clique; uma versão retirada por erro S1 nunca é oferecida | Máquina virtual |
| Módulo adulterado | Hash ou assinatura errados: recusado antes de extrair; chave na lista de revogação: recusado | Máquina virtual e testes automáticos |
| Projeto sem o módulo | Abre em leitura, com o botão de instalar o módulo (seção 6) | Ponta a ponta |
| Migração de projeto | O projeto salvo por cada versão anterior que mudou o esquema abre na atual, e o SHA-256 do arquivo bruto não muda; projeto de versão futura abre só para leitura, com aviso | Automático (PR e noturno) |
| Recuperação após falha | Matar o processo durante a gravação e reabrir recupera o último estado salvo, sem arquivo bruto corrompido (spike 4) | Automático (noturno) |
| Caminhos difíceis | Pasta de usuário com acento e espaço, pasta sincronizada (OneDrive, Dropbox), caminho longo no Windows, disco cheio, sem permissão de escrita, nomes com Unicode | Máquina virtual Windows |
| Desinstalar | Remove o app; pergunta se apaga módulos e preferências; nunca apaga projetos | Máquina virtual |
| Localidade do sistema | Português, inglês e espanhol, com vírgula e ponto decimais: importação e exibição de números iguais (seção 7) | Máquina virtual |
| Avisos do sistema | O que o Windows e o macOS mostram no primeiro uso de um instalador assinado; o teste registra, não afirma (depende da assinatura de código, seção 21) | Máquina virtual de cada sistema |

A matriz de sistemas da máquina virtual (hipótese): Windows 11, macOS com Apple Silicon e Linux Ubuntu 22.04 mais uma distribuição mais nova; a lista final depende dos sistemas que o plano decidir suportar (seção 24). Cada versão do app passa pela matriz inteira antes de o `latest.json` e o registro de módulos serem atualizados: publicar é o último passo, depois dos testes de instalação.

### Registro de validação, erros científicos e correções

O registro de validação responde, por módulo, à pergunta “o que foi comparado, com quê, com que resultado e o que não foi testado”. Ele não é escrito à mão: um script o gera a partir dos casos dourados (`golden/`), do registro de afirmações (`claims/`) e dos relatórios dos spikes, de modo que os números do documento nunca se afastam dos testes.

- **Onde fica.** `docs/validation/<módulo>.md`, no repositório aberto, uma versão para cada versão do módulo.
- **O que traz.** (1) o que o módulo calcula, em uma frase por função; (2) por oráculo, o nome, a versão, a licença, o número de casos e a tolerância com a base (derivada, medida ou hipótese); (3) as afirmações verificadas, com escopo, relatório, data e quem conferiu, e as não verificadas, com o spike que as resolve; (4) o que não foi testado (equipamentos sem amostra, faixas fora do escopo, casos com `reviewedBy` vazio); (5) a lista dos ADRs que mudaram um oráculo ou uma tolerância; (6) o registro de correções, adiante.
- **No app, “Sobre a validação”.** Cada módulo tem essa tela no menu Ajuda. Mostra, para a versão instalada, as afirmações verificadas e as não verificadas (com o escopo), os oráculos com versão, os limites conhecidos e o link do relatório. O parágrafo de Métodos (seção 5), que já cita a versão do app e a do módulo, só afirma o que está `verified`; o resto sai como “não verificado” (dedução minha).
- **Mudar um dourado.** A PR traz a diferença que o script gera e o ADR (seção 20); a linha do registro nasce da mudança, não de um passo à parte.

**Classes de gravidade.** Todo erro encontrado recebe uma classe; os problemas de ciência valem mais do que os de aparência.

| Classe | O que é | Exemplos | O que acontece |
| --- | --- | --- | --- |
| S1 | Resultado científico errado sem aviso, ou dado do usuário perdido ou alterado em silêncio | Parâmetro, incerteza, integral ou conversão de unidade errados; unidade ou eixo trocado numa figura ou tabela exportada; arquivo bruto modificado; projeto que perde passos ao reabrir | Bloqueia o lançamento; a versão afetada sai da oferta do registro, inclusive do “Reverter”; aviso de correção no app; as afirmações atingidas descem para “não verificado” |
| S2 | Resultado impreciso, ou aviso que deveria existir e não existe | Tolerância ultrapassada entre motores; ajuste não identificável sem alerta; campo de arquivo de fabricante ignorado sem aviso; afirmação acima da evidência | Bloqueia o lançamento do módulo atingido; correção na próxima versão do módulo; as afirmações atingidas descem para “não verificado” |
| S3 | Falha que atrapalha, mas não engana | Travamento sem perda de dados; mensagem de erro confusa; meta de desempenho não atingida; barreira de acessibilidade; exportação recusada sem motivo | Corrige na rotina normal e entra nas notas da versão enquanto estiver aberta |
| S4 | Cosmético | Alinhamento, ícone, texto de ajuda | Corrige quando couber |

**Como se trata um erro científico.**

1. **Registro.** Uma issue pelo modelo do repositório: módulo, versões do app, do módulo e do motor, entrada mínima (anonimizada), esperado contra obtido e o oráculo que mostra a diferença.
2. **Teste que falha, antes da correção.** Vira um caso dourado novo (com `reviewedBy` vazio até a revisão) ou um caso negativo, como manda o princípio “erro científico vira teste antes da correção”.
3. **Correção e revisão.** A mudança passa por uma pessoa do domínio, que confere a conta e a convenção, e não só o código.
4. **Versão e nota.** O módulo sobe um patch; o changelog (seção 20) diz o que estava errado, de que versão a que versão e quem pode ter sido afetado.
5. **Registro de correções.** A linha entra em `docs/validation/<módulo>.md`, com a gravidade, a causa e a versão corrigida.
6. **Aviso.** Para S1 e S2, o aviso de correção abaixo.

**Aviso de correção no app (desenho, dedução minha).** O registro de módulos (`registry.json`, seção 6) ganha uma lista `advisories`, com o módulo, as versões afetadas, a gravidade, o texto nos três idiomas e a versão corrigida. O app a lê quando consulta o registro, e nada sobre os projetos do usuário sai do computador. A Origem de cada número (seção 5) já guarda a versão do módulo e o motor; quando uma análise usou uma versão afetada, o painel mostra “Esta análise usou a versão tal do módulo, que tinha o problema descrito. Refazer com a versão corrigida?”. Refazer não apaga: o resultado antigo fica no Histórico. Sem rede, nenhum aviso aparece, e esse limite fica escrito nas notas, que repetem o aviso. O plano não fixa prazo de correção; quando ela demorar, o aviso sai antes.

### Critérios de aceite e de lançamento

**Pronto para fundir (cada PR).**

1. **Teste junto da mudança.** Antes dela, se for erro científico.
2. **Tolerância com base.** Todo número comparado com um oráculo traz a tolerância e a base (derivada, medida ou hipótese).
3. **Afirmação com chave.** Texto que afirma algo tem chave `claim.*` e entrada no registro.
4. **Três idiomas.** Textos novos em português, inglês e espanhol.
5. **Acessibilidade.** Teclado, foco e contraste dos componentes novos passam nos testes da subseção própria.
6. **Mensagem de erro em três partes.** O que aconteceu, por quê e o que fazer.
7. **Desfazer.** Todo comando que altera dados ou figura tem inverso testado.
8. **Dados.** Nenhum dado de terceiros no repositório aberto; metadados pessoais removidos dos dados de teste.
9. **Registro.** Mensagem de commit no padrão (seção 20) e, se um número muda, a linha do registro de validação.
10. **Revisão.** Outra pessoa revisa, e alguém do domínio quando a mudança toca a ciência.

**Pronto para lançar (cada versão do app ou de módulo).**

| Critério | Como se verifica |
| --- | --- |
| Testes bloqueantes verdes nos três sistemas | Relatório do job `release`, com o total de “não executado” explicado |
| Nenhum erro S1 ou S2 aberto no módulo | Registro de correções; os S3 abertos vão para as notas |
| Casos dourados revisados | `reviewedBy` vazio só com a explicação escrita (regra dos casos dourados) |
| Afirmações | Nenhum texto afirmativo sem registro; as afirmações ainda “não verificadas” que o usuário vê vão para as notas |
| Leitores | A situação de cada leitor bate com o registro; nenhum formato sem amostra é anunciado como suportado |
| Figuras | Referências visuais aprovadas, sem diferença pendente |
| Desempenho | Metas do marco medidas na máquina A (mediana de dez execuções) ou revistas por ADR; “não medido” onde faltar máquina |
| Acessibilidade | Axe sem violação nova; roteiro manual de teclado e de leitor de tela feito (NVDA e VoiceOver, a confirmar) |
| Usabilidade | Rodada de cinco pessoas nos marcos que mudam o fluxo, sem problema alto aberto |
| Instalação | Matriz da subseção Instalação, atualização e módulos aprovada nos três sistemas, com a atualização da versão anterior e o módulo adulterado recusado |
| Segurança e licenças | cargo-deny, licenças do JS, pacotes proibidos e segredos verdes; SBOM anexado; avisos altos de vulnerabilidade avaliados |
| Assinatura | Pacotes e instaladores assinados; SHA-256 publicados; `latest.json` e registro de módulos atualizados só depois do critério de instalação |
| Documentos | Changelog, “O que mudou”, limites conhecidos, `docs/validation/<módulo>.md` e relatórios dos spikes do marco publicados |

Um critério que falha só é dispensado por ADR (seção 20), com o motivo e o risco aceito, assinado pelo mantenedor (dedução minha). Erro S1 nunca é dispensado.

### Entrega por marcos

Os marcos da qualidade acompanham as fases do plano (seção 22) e cada um é pré-requisito do lançamento da fase correspondente.

#### Marco Q0: base mínima (Fase 0)

- **Entra.** A estrutura do repositório (`golden/`, `claims/`, `oracle/`, `docs/spikes/` e `docs/validation/`); a CI de PR com `static`, `core` e `ui` nos três sistemas; cargo-deny, licenças do JS, pacotes proibidos e varredura de segredos; o repositório privado de dados de teste, com token somente de leitura e o `datasets.json`; o relatório de CI com “não executado”; os spikes 1 (com o rasterizador, o comparador e a regra de fonte) e 5 (módulo e atualização).
- **Pronto quando.** Uma PR de exemplo passa nos três sistemas em até 15 minutos (ou o tempo medido fica registrado); uma PR de fork roda sem segredos e mostra “não executado” onde cabe; o relatório do spike 1 fixa o rasterizador, o valor de `maxDiffPixels` e a regra de fonte.

#### Marco Q1: núcleo e Plot genérico (Fase 1)

- **Entra.** Níveis 1 a 5 e 9 (automático); casos dourados do NIST StRD e dos demais oráculos da Fase 1; fuzzing dos leitores de texto; `claims/` com o teste de texto; regressão visual das oito famílias de gráfico, das quatro predefinições e da quebra de eixo (seção 26); testes de desfazer; metas F1-1, F1-2 e F1-4 na máquina A; a primeira rodada com cinco pessoas.
- **Pronto quando.** Os critérios de aceite da Fase 1 (seção 11) passam; `docs/validation/plotfast.plot.md` existe; a rodada tem lista de problemas e nenhum problema alto aberto.

#### Marco Q2: leitores de fabricante, PDF e instalação (Fase 2)

- **Entra.** Ponta a ponta (nível 6) no Windows e no Linux e, no macOS, conforme a decisão adiante; PDF e fontes nos três sistemas à noite; matriz de instalação limpa; migração e recuperação; os 24 cenários do HTML portados como referências visuais; `docs/validation` de IV, TG-DTA e DRX; a tela “Sobre a validação”; a sessão de 3 minutos de IV, TG-DTA e DRX.
- **Pronto quando.** Os critérios de lançamento rodam inteiros para a primeira versão pública dos módulos da Fase 2.

#### Marco Q3: campo e nuvem (Fase 3)

- **Entra.** Os casos de campo do Magnetismo no repositório privado (se o usuário decidir levá-los); o teste real do Drive à noite (se a Fase 3 incluir o Drive, “a confirmar”); o roteiro de leitores de tela; a tendência de desempenho; a revisão de todos os casos dourados do módulo por uma pessoa do domínio.
- **Pronto quando.** Os `reviewedBy` vazios estão explicados e o teste real do Drive passou nas noites da última semana antes do lançamento (dedução minha).

#### Marco Q4: cada módulo das Fases 4 a 7

- **Entra.** O mesmo ciclo, por módulo: oráculos da seção do módulo, casos dourados, afirmações, figuras de referência, desempenho e critérios de lançamento.
- **Pronto quando.** Os critérios de aceite da seção do módulo e os de lançamento passam.

### Riscos

| Risco | Efeito | Mitigação |
| --- | --- | --- |
| Tolerância afrouxada para um teste passar | Um “verificado” sem base e um erro científico escondido | Tolerância escrita antes, com a base; mudança só por ADR; o relatório mostra a base; revisão por pessoa do domínio |
| Oráculo errado ou com convenção diferente | O PlotFast “concorda” com um erro, ou é acusado de um erro que não é | Independência do oráculo, fórmulas de fonte citada, os três desfechos de discordância e um segundo oráculo onde houver |
| Dado de terceiros vazando (repositório aberto, artefatos da CI, logs) | Quebra de autorização e de privacidade | Privado por padrão; relatórios sem conteúdo; metadados revisados; varredura de segredos; imagem de diferença só de dado sintético |
| Passar nos testes e errar na ciência | Falsa segurança | Casos de campo e de fabricante; cobertura medida por janelas binomiais; “não verificado” como estado válido; revisão por pessoa do domínio |
| Referências visuais aprovadas por hábito | Mudanças de figura passam despercebidas | Tolerância 0 no ambiente fixado; aprovação por PR com antes e depois; duas pessoas; atualização de ambiente em PR própria |
| Webviews diferentes escondem um erro | Um bug só no app real, em um sistema | Nível 6 nos três sistemas; olhada manual por versão; spikes 1 e 2 |
| Ninguém do domínio para revisar | Casos dourados sem `reviewedBy`; marcos que fecham “com ressalva” | Decisão do usuário (revisor por módulo); lista dos vazios nas notas; sem revisão, a afirmação fica “não verificado” |
| CI lenta, cara ou instável | PR contornada; tolerância afrouxada por cansaço | Orçamento de 15 minutos; noturno separado; cache; repositório público (CI hospedada gratuita e sem limite); quarentena com prazo; custo do privado a medir |
| Máquina de referência indisponível | Metas de desempenho sem medida | O relatório diz “não medido”; as metas são hipóteses; a máquina B é opcional |
| Poucas pessoas nas sessões de usabilidade | Conclusão fraca | Protocolo de problemas, não de taxa; uma rodada por marco; critério de nenhum problema alto aberto |
| Troca de versão do Playwright, do Chromium ou do rasterizador altera pixels | Falhas em massa ou, pior, aprovação em massa sem olhar | Versões fixas; PR própria de atualização, que mostra todas as diferenças |
| Segredos da CI expostos (token do Drive de teste, chaves de assinatura) | Acesso indevido à conta de teste; assinatura de pacote falso | Segredos por finalidade; ambiente `release` com aprovadores; forks sem segredos; conta de teste sem dados reais; chaves fora do repositório (seção 6) |
| Acessibilidade só automática | Barreiras que o axe não vê | Roteiro manual com leitores de tela, spike F1-1, sessões com pessoas; o “a confirmar” fica declarado |
| Instalação que só funciona na máquina de quem desenvolve | Falha no primeiro uso do usuário | Máquinas virtuais limpas, caminhos difíceis, versão anterior para a atual e execução sem administrador |

### Decisões do usuário (seção 19)

Cada decisão traz minha recomendação; a seção 24 as reúne com as das outras seções.

| # | Decisão | Opções | Recomendação | Quando |
| --- | --- | --- | --- | --- |
| 1 | Repositório privado de dados de teste | Onde fica, quem acessa e quem autoriza cada arquivo | Repositório privado separado no GitHub, com token somente de leitura para a CI e um titular por arquivo no `datasets.json` | Antes dos marcos Q1 e Q3 |
| 2 | Dados do HTML (`data/AC` e as pastas do campo ótimo) | Levá-los ao repositório privado ou mantê-los só com você | Levar, depois de revisar os metadados e de obter a autorização dos titulares; sem isso, os testes de campo ficam “não executado” na CI | Antes do marco Q3 |
| 3 | Revisor científico por módulo | Quem confere os casos dourados e assina `reviewedBy` (IV, TG-DTA, DRX, Magnetismo, RMN, EPR e Luminescência) | Uma pessoa por módulo, diferente de quem escreveu o caso e com tempo reservado; sem ela, o marco fecha com a lista dos vazios explicada e as afirmações ficam “não verificado” | Antes de cada marco de módulo |
| 4 | Máquinas de referência | Quem fornece a A (obrigatória) e a B (opcional) | A: o computador do laboratório mais parecido com o de um usuário típico; B: uma máquina modesta, se existir | Antes do marco Q1 |
| 5 | Ponta a ponta no macOS | (a) plugin embutido do WebdriverIO, que a página lista para os três sistemas; (b) provedor pago da CrabNebula, cuja página se contradiz sobre a chave; (c) só roteiro manual por versão | Experimentar o (a) num spike da Fase 0 e manter o (c) como reserva | Marco Q2 |
| 6 | Quem recruta as pessoas das sessões | Alunos do próprio grupo (já conhecem o programa) ou de outro grupo da instituição | De outro grupo, que nunca viu o programa; cinco por rodada | Antes da primeira rodada (Q1) |
| 7 | Visibilidade do repositório do código | Público ou privado | Público para o código, se a licença escolhida na seção 24 for aberta (CI hospedada gratuita e sem limite), com dados e segredos no repositório privado separado. Em repositório privado, os minutos incluídos e o preço eu não li | Marco Q0 |
| 8 | Dados grandes de teste | Git LFS, arquivos pequenos no Git comum ou armazenamento de objetos | Arquivos pequenos no Git comum e os de 50 MB a 1 GB gerados por script; Git LFS só se o conjunto real couber nos 10 GiB de armazenamento e de banda mensal do plano gratuito (a banda da CI e dos forks conta para o dono e, sem pagamento, o LFS é bloqueado até o mês seguinte; página lida em 10/11/2026) | Antes do marco Q1 |
| 9 | Fonte padrão das figuras | Arimo empacotada (reprodutível) ou Arial instalada (o nome que as revistas pedem) | Arimo por padrão, com a opção Arial e o relatório de conformidade registrando a fonte usada; conferir nas instruções de cada revista se aceitam fonte de métrica compatível (a conferir) | Spike 1 |
| 10 | Sessões de usabilidade e ética | Consultar ou não o comitê de ética da instituição | Consultar, se houver intenção de publicar os resultados (a conferir com a instituição) | Antes da primeira rodada |

### Pendências de conferência

Tudo o que esta seção marcou “a conferir”, com o lugar onde se resolve:

- **Rasterizador do PNG (resvg).** Fontes a partir de arquivos, subscritos e símbolos (cm⁻¹, Å, χ, Δ), tempo a 1.000 dpi e igualdade entre sistemas: spike 1.
- **Comparador de pixels.** O do Playwright contra o contador da sonda, os nomes das referências por plataforma e o valor de `maxDiffPixels`: spike 1.
- **Fonte das figuras.** Métricas da Arimo contra as da Arial no motor gráfico, a tolerância de 0,01 mm do teste de métrica e a fonte embutida no PDF (svg2pdf.js) nos três sistemas: spike 1.
- **Acessibilidade.** Valores de emulação de movimento reduzido e de contraste forçado no Playwright e cobertura do axe para os critérios do WCAG 2.2: primeira execução do job `ui`. NVDA e VoiceOver: spike F1-1.
- **Ferramentas de teste.** Licenças do Jazzer.js, do Vitest, do GoogleTest e do Catch2, que só vi em páginas de terceiros (“Indicada” no apêndice H.7; as do fast-check, do proptest e do criterion eu li em 29/11/2026): ADR de ferramentas no marco Q0.
- **SQLite.** Proteções contra banco adulterado: spike 4.
- **Ponta a ponta no macOS.** O plugin embutido do WebdriverIO: spike da Fase 0 (decisão 5).
- **Dados de terceiros.** Condições de redistribuição do NIST StRD, antes de pôr os dados no repositório aberto; se as saídas de oráculos GPL, LGPL ou de uso não comercial podem virar casos dourados: consulta jurídica (seção 23).
- **GitHub.** Disponibilidade, em repositório privado, do grafo de dependências, dos alertas do Dependabot e da exportação de SBOM; minutos e preço dos executores privados; a versão e os comandos atuais do gitleaks (a licença, MIT, foi lida em 29/11/2026: apêndice H.7); a ferramenta de licenças do JS: ADR da CI no marco Q0.
- **Predefinições ACS e RSC.** Os valores nas instruções oficiais, antes de virarem preset (seção 8).
- **Ética.** Se as sessões de usabilidade pedem o comitê da instituição: decisão 10.
- **Hipóteses de tempo.** A PR em 15 minutos, o fuzz de 60 s e de 30 min, a quarentena de 14 dias, a folga de 3 vezes na máquina B e o alerta de 25% na tendência: primeiras execuções reais.

## 20. GitHub: repositórios, versões, commits e registro das alterações

O GitHub é onde ficam o código, o histórico, as versões, os instaladores, o registro de módulos e os documentos de validação. Esta seção diz como organizar os repositórios, como nomear versões e commits, como as alterações viram notas de versão e o que só o usuário pode fazer na conta. Os fatos sobre o GitHub e sobre as ferramentas que li em 11/11/2026 trazem a data; o que não li está marcado “a conferir”.

### Princípios

- **Um só lugar para cada informação.** A versão de cada pacote mora no manifesto dele; a tag, o `CITATION.cff`, o registro de módulos e as notas são gerados ou conferidos pela CI contra esse valor (a regra “tag igual à versão do manifesto” já está na seção 6).
- **Nada de dado de terceiros nem segredo no repositório aberto.** Os dados de teste ficam no repositório privado (seção 19), as chaves de assinatura fora do repositório (seção 6) e os projetos dos usuários nunca chegam ao GitHub.
- **Histórico que se lê.** Commits no padrão Conventional Commits, PR pequena e squash: cada linha da história é uma mudança que se entende sem abrir o código.
- **Nada publica sem PR, CI verde e aprovação do ambiente de lançamento** (seção 19).
- **A ciência acompanha o código.** Caso dourado, registro de afirmações (`claims/`), relatório de validação e ADR entram na mesma PR que muda o número.
- **Versão publicada não muda.** O SemVer 2.0.0 diz que, depois de lançada, o conteúdo de uma versão não pode ser modificado (página lida em 11/11/2026), e as releases imutáveis do GitHub travam a tag e os arquivos (adiante).
- **O repositório reconstrói qualquer versão.** Lockfiles no Git, ferramentas em versão fixa e, em cada release, hashes e SBOM (seções 19 e 21).

### Repositórios e organização

**Recomendo uma organização no GitHub desde o primeiro dia, e não a conta pessoal.** A página de regras de ramo (lida em 11/11/2026) diz que a regra de revisores obrigatórios não está disponível em repositórios de conta pessoal, porque eles não têm equipes, e que os rulesets valem em repositórios públicos no plano gratuito e, nos privados, só nos planos Pro, Team e Enterprise Cloud. Uma organização também põe o projeto acima de uma pessoa: com pelo menos dois proprietários (dedução minha), a perda de uma conta não trava a publicação.

| Repositório | Visibilidade | O que guarda | Observação |
| --- | --- | --- | --- |
| `plotfast` | Público (recomendado, decisão 7 da seção 19) | Código do app, módulos oficiais, SDK, motor nativo, casos dourados sintéticos, registro de afirmações, documentos de validação, ADRs, o plano e o site do Pages | Monorepo; a licença é decisão da seção 24 |
| `plotfast-test-data` | Privado | Dados de terceiros e de campo, `datasets.json` e referências visuais de dados de terceiros | Token somente de leitura para a CI (seção 19); acesso por convite |
| `plotfast-html` | Público, se a licença do HTML permitir | O PlotFast.html congelado, os testes `tests/*.cjs` e a história que já existe | Versão leve; só correções críticas; o desktop cita o commit de origem |
| `plotfast-module-template` | Público, depois da Fase 3 | Modelo para laboratórios e fabricantes criarem perfis e módulos com o SDK | Fase 7 (módulos de terceiros) |

- **Por que monorepo.** O app, o SDK e os módulos oficiais mudam juntos com frequência (um campo novo no `Host` mexe nos três), e a CI `native` precisa da mesma árvore. Cada módulo tem versão própria (seção 6), e a ferramenta de versões da próxima subseção trata cada pasta como um pacote independente. Módulos de terceiros ficam nos repositórios dos autores (dedução minha).
- **Pages.** O site publicado leva o `registry.json`, a página de privacidade (seção 18) e a documentação. A página de limites do Pages (lida em 11/11/2026) dá 1 GB para o site publicado, 100 GB por mês de banda (limite flexível), 10 builds por hora (não vale para publicação por fluxo próprio do Actions) e 10 minutos de prazo para a publicação; os pacotes de módulos ficam nas releases, não no Pages. A mesma página diz que o Pages não é para hospedar gratuitamente um negócio ou comércio; se a seção 24 escolher uma versão comercial, esse ponto precisa ser reavaliado (a conferir).

### Estrutura do repositório `plotfast`

```text
plotfast/
├─ apps/desktop/             Tauri 2: interface React/Vite e núcleo Rust (src-tauri/)
├─ packages/
│  ├─ core/                  tipos, Host, projeto, fórmulas, FigureSpec
│  ├─ ui/                    componentes e telas
│  ├─ figures/               motor gráfico, ferramentas e exportação
│  ├─ fit/                   serviço de ajuste (motores TS e WASM)
│  └─ sdk/                   @plotfast/sdk e a CLI plotfast-module
├─ modules/                  um pacote por módulo oficial
│  └─ plot/ ir/ tga/ xrd/ magnetism/ nmr/ epr/ lum/ drive/
│     ├─ manifest.json       id plotfast.ir, version, engines, permissões
│     ├─ src/  profiles/     código e perfis de instrumento
│     └─ CHANGELOG.md        gerado (inglês)
├─ native/                   sidecar C++ (CMake): Ceres, Eigen, kernel extraído do HTML
├─ golden/<módulo>/          casos dourados (seção 19)
├─ claims/<módulo>.json      registro de afirmações (seção 19)
├─ oracle/                   scripts que geram as saídas dos oráculos (nunca empacotados)
├─ docs/
│  ├─ plan/                  o plano e suas revisões
│  ├─ adr/                   decisões (NNNN-título.md)
│  ├─ spikes/                relatórios F0-1, F1-1 e os demais
│  ├─ validation/<módulo>.md gerado a partir de golden/ e claims/
│  ├─ perf/                  medidas de desempenho por versão
│  ├─ releases/<módulo>/     notas “O que mudou” em pt-BR, en e es
│  ├─ devlog/                diário de desenvolvimento
│  └─ legacy-html/           índice e resumos dos documentos da fase do HTML
├─ tools/                    scripts da CI, gerador de arquivos sintéticos, registro
├─ third_party/              só o que a licença permite empacotar
├─ .github/                  workflows, ISSUE_TEMPLATE/, pull_request_template.md, CODEOWNERS, dependabot.yml
├─ CLAUDE.md  CITATION.cff  LICENSE  THIRD_PARTY.md  SECURITY.md  CONTRIBUTING.md
└─ Cargo.toml  pnpm-workspace.yaml  deny.toml  release-please-config.json  .release-please-manifest.json
```

- **`<módulo>`** nos nomes de arquivo é o id completo (`plotfast.ir`); a pasta em `modules/` usa só o sufixo (`ir`). O relatório de validação do módulo de gráficos é `docs/validation/plotfast.plot.md`.
- **Cada pacote tem o próprio `CHANGELOG.md`.** O do app fica em `apps/desktop/CHANGELOG.md`.
- **`legacy-html/`** guarda um índice e resumos dos documentos do Projeto PlotFast no Claude (memória do projeto, ajustes científicos, auditorias, campo ótimo, HOPT, comparação do bottleneck). O conteúdo integral só entra se o usuário revisar o que há de dado de terceiros ou de laboratório (decisão 11).

### Ramificação e regras do ramo principal

- **Ramos curtos a partir de `main`** (dedução minha). `main` está sempre verde e publicável. Nomes: `feat/nmr-fft`, `fix/ir-baseline`, `spike/f1-1`, `docs/s20`, `adr/0007-rasterizador`. Vida de poucos dias e PR pequena (hipótese: até 400 linhas alteradas, sem contar arquivos gerados e casos dourados).
- **Ramo de manutenção `maintenance/<módulo>-X.Y`** só para corrigir erro S1 ou S2 numa major antiga que algum usuário não consegue deixar (dedução minha). Sem usuários nessa situação, a correção sai na versão corrente.
- **Merge por squash**, com o título da PR como mensagem do commit. O título é a linha do changelog técnico (adiante).
- **Uma PR por mudança lógica.** Mudança que toca a ciência (resultado, tolerância, oráculo) não vem misturada com refatoração.

A página de regras (lida em 11/11/2026) lista as regras que o ruleset do ramo `main` pode ter. A proposta:

| Regra | Valor proposto | Motivo |
| --- | --- | --- |
| Exigir pull request | Sim. Aprovações: 0 enquanto houver um só mantenedor e 1 com dois; exigir aprovação de quem não fez o último envio | A página mostra o campo de 0 a 10 aprovações. Com um só mantenedor, exigir 1 trava o projeto, porque o GitHub não deixa o autor aprovar a própria PR (a conferir) |
| Verificações obrigatórias | `static`, `core`, `native`, `ui` e `figures` (seção 19) | Nada entra sem os testes |
| Histórico linear e merge por squash | Sim | Uma linha por mudança |
| Bloquear force push e exclusão | Sim | Proteger a história |
| Revisão dos donos do código | `.github/workflows/`, `golden/`, `deny.toml`, `tools/` e `native/` | Mudar CI, dourados ou assinatura é decisão de quem conhece o domínio |
| Commits assinados | Opcional (decisão 5) | A regra existe; o custo é configurar as chaves de cada pessoa |
| Tags `*-v*` | Só os mantenedores e o fluxo de lançamento criam (o token do release-please entra na lista de exceção, a conferir); ninguém atualiza nem apaga | Tag é versão |
| Extensões e tamanho de arquivo | Bloquear extensões de dados brutos e de planilhas e arquivos acima de um limite (valores a definir) | Rede de proteção contra dado de terceiros no repositório aberto |

- **Verificação obrigatória que não roda trava a PR.** Se um fluxo for filtrado por caminho (só roda quando certos arquivos mudam), a verificação obrigatória fica pendente e a PR não funde (dedução minha; a conferir na documentação de verificações obrigatórias). Os cinco jobs rodam sempre e decidem dentro do job se há o que testar.
- **Extensões e tamanho de arquivo.** A página lista essas regras e diz que os rulesets de envio (push rulesets) estão disponíveis para o plano Team em repositórios internos e privados. Se as regras são desse tipo e se valem em repositório público no plano gratuito, é a conferir; o job `static` repete a verificação de qualquer jeito.
- **Dois mantenedores, quando existirem.** Sobe para 1 aprovação, com os donos do código exigidos nos caminhos protegidos. Com um só, a lista de verificação da PR (seção 19) faz o papel da revisão e o registro marca “sem segunda pessoa”. Mudança que toca a ciência não fecha o marco sem a revisão de uma pessoa do domínio (seção 19).

### Commits e títulos de PR

O padrão é o Conventional Commits. A página que li (um índice do repositório da especificação, não o texto completo) traz a estrutura: tipo, escopo opcional entre parênteses, descrição, corpo e rodapés; `feat` para recurso novo e `fix` para correção; `!` depois do tipo ou o rodapé `BREAKING CHANGE:` para mudança que quebra; rodapés no formato de trailer do Git, com hífen no lugar de espaço.

```text
<tipo>(<escopo>)<!>: <resumo no imperativo, até 72 caracteres>

<corpo opcional: o que mudou e por quê>

Numerical-Impact: none
Severity: S2
Claim: nmr.parity.topspin-1r
Spike: F4-1
Refs: #123
BREAKING CHANGE: <o que quebra e como migrar>
Co-Authored-By: <nome> <e-mail>
```

| Parte | Valores | Observação |
| --- | --- | --- |
| Tipos | `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, `revert` | Só `feat` e `fix` vêm da página lida; os demais são convenção do projeto. Como cada tipo entra no changelog é configuração do release-please (a página lida não a cobre, a conferir) |
| Escopos | Módulos (`plot`, `ir`, `tga`, `xrd`, `magnetism`, `nmr`, `epr`, `lum`, `drive`), pacotes (`core`, `ui`, `figures`, `fit`, `sdk`) e `native`, `desktop`, `registry`, `ci`, `deps`, `docs`, `plan`, `golden` | O escopo diz qual pacote muda; mudança em mais de um módulo é mais de uma PR, salvo no SDK |
| `Numerical-Impact` | `none` ou `changed` | `changed` quando a mesma entrada passa a dar outro número |
| `Severity` | `S1` a `S4` | Só em correções (seção 19) |
| `Claim` e `Spike` | Id da afirmação em `claims/` e id do spike | Ligam a mudança à evidência |

- **Mudou um número, o commit diz.** Correção de erro com resultado diferente leva `Numerical-Impact: changed`, a gravidade e, na nota de versão, a linha “Resultado alterado” (adiante).
- **Quebra.** `!` ou `BREAKING CHANGE:` vale para: API do SDK, formato de projeto sem migração automática, resultado de projeto antigo sem opção de compatibilidade e exportação em formato diferente. Depois da 1.0.0, é MAJOR do pacote.
- **Idioma.** Resumo em inglês, no imperativo; corpo em português ou inglês (decisão 4). Sem dado de terceiros, nome de pessoa de fora nem caminho pessoal na mensagem.
- **Título da PR validado pela CI** (job `static`). A ferramenta é a escolher; candidatos: commitlint e uma Action de título semântico (não li as páginas).
- **Ajuda da IA registrada.** O commit feito com apoio do Claude traz o trailer `Co-Authored-By` (o GitHub o trata como coautoria, a conferir). A política de IA do JOSS (página lida em 11/11/2026) pede a declaração do uso, e o histórico passa a ser a base dessa declaração.

### Versionamento semântico por módulo

O plano usa o SemVer 2.0.0 em tudo o que o usuário instala. A página oficial (lida em 11/11/2026) define: MAJOR para mudança incompatível na API pública, MINOR para funcionalidade nova compatível (e também para depreciar uma funcionalidade) e PATCH para correção compatível; a major zero (`0.y.z`) é desenvolvimento inicial, em que qualquer coisa pode mudar; um sufixo com hífen (`1.0.0-beta.1`) marca pré-lançamento e tem precedência menor que a versão normal; metadados de build, depois do `+`, não entram na precedência.

| Item | Onde a versão mora | Tag | Quem a sobe |
| --- | --- | --- | --- |
| App | `apps/desktop`: `tauri.conf.json`, `Cargo.toml` e `package.json`, com o mesmo valor (a CI confere) | `app-vX.Y.Z` | release-please, pacote `apps/desktop` |
| Módulo oficial | `modules/<sufixo>/manifest.json` (campo `version`) e `package.json` | `<id>-vX.Y.Z`, como `plotfast.ir-v1.2.0` | release-please, um pacote por módulo |
| SDK e API de módulos | `packages/sdk/package.json`; o campo `api` do manifesto repete a major do SDK | `sdk-vX.Y.Z` | release-please |
| Motor nativo (sidecar) | Vai com a versão do app; cada resultado grava motor, versão e SHA-256 (seção 9), e a Origem os mostra (seção 5) | Sem tag própria | A versão do app |
| Formato do projeto `.plotfast` | `schemaVersion` (inteiro) dentro do arquivo | Sem tag | Migração obrigatória (seção 5); sobe ao menos a minor do app |
| Receitas e presets | `schemaVersion` em cada arquivo; o preset de revista leva também a data da conferência | Sem tag | Mudança de esquema sobe ao menos a minor do app |
| Linguagem de fórmulas e gerador aleatório | `formula-v1` e `rng-v1`, gravados no projeto (seções 9 e 11) | Sem tag | Mudar a semântica cria a versão seguinte; nunca altera a existente |
| Registro de módulos | `schemaVersion` no `registry.json` | Sem tag | Regenerado a cada release |

**Quando sobe cada número**, para módulos e para o app:

| Número | Sobe quando | Exemplos |
| --- | --- | --- |
| MAJOR | Quebra a API do SDK; remove função ou formato; muda uma convenção de modo que projetos antigos dão outro resultado, sem opção de manter o comportamento anterior | Troca da convenção de sinal de uma constante de acoplamento; módulo que deixa de abrir um formato |
| MINOR | Função, instrumento, modelo ou motor novo; mudança numérica deliberada que mantém a opção anterior; depreciação | Perfil de instrumento novo; AICc como opção de comparação; linha de base nova ao lado da antiga |
| PATCH | Correção compatível: erro de cálculo (inclusive S1 e S2, que mudam o resultado por serem erros), mensagem, desempenho sem mudar o número, dependência atualizada sem efeito visível | Integral com limite errado; leitor que ignorava um campo |

- **Correção de erro científico é PATCH com aviso.** A seção 19 manda subir um patch e emitir o aviso de correção. A nota de versão diz “Resultado alterado”, de que versão a que versão o número estava errado e como refazer.
- **Troca deliberada de método** (não é erro): MINOR, com o método anterior selecionável por pelo menos uma minor. Sem a opção, é MAJOR.
- **`0.y.z` até o primeiro lançamento público.** O app e cada módulo ficam na major zero até passarem nos critérios de lançamento do marco de qualidade deles (seção 19); a primeira versão que passa é a 1.0.0. Na major zero, a opção `bump-minor-pre-major` do release-please (descrita na documentação lida) faz uma quebra subir a minor e não a major.
- **Depreciar antes de remover.** O SemVer pede uma minor com a depreciação e a remoção numa major seguinte (página lida). No app: aviso ao abrir o recurso e linha “Descontinuado” na nota.
- **Pré-lançamentos.** `-beta.N` e `-rc.N` são para quem testa; o app não os oferece no canal estável (o canal beta é decisão da seção 21).
- **Compatibilidade declarada e testada.** `engines.plotfast` diz as versões do app que o módulo aceita; a CI instala cada módulo contra a menor e a maior versão do app da faixa (dedução minha; entra na matriz de instalação da seção 19). Um módulo só atualiza dentro da mesma major do SDK (seção 6).
- **Versão, tag e manifesto são o mesmo número.** A CI falha se divergirem (regra da seção 6).

### Automação das versões e do changelog

**Recomendo o release-please, do Google, no modo manifesto, como candidato, com a decisão final no spike 5.** O README do release-please-action (lido em 11/11/2026) diz que ele automatiza o changelog, as releases do GitHub e o incremento de versão; que mantém uma PR de lançamento, atualizada a cada mudança fundida, e que fundi-la cria a tag; que pressupõe commits convencionais (`fix:` sobe o patch, `feat:` a minor e `!` a major); e que, para repositórios com vários pacotes, usa um arquivo de configuração e um manifesto com a versão de cada caminho (`release-please-config.json` e `.release-please-manifest.json`), com tipos de lançamento como `simple`, `node` e `rust` e uma opção que põe o nome do componente na tag. A página de problemas conhecidos mostra o formato da tag (`my-component-v1.2.3`) e que cada módulo independente precisa de um nome de componente. A documentação do modo manifesto e a de personalização (cópias em um fork, a conferir na oficial) trazem uma PR por pacote (`separate-pull-requests`), `bootstrap-sha` e `release-as`, e a atualização de campos de arquivos JSON por `jsonpath` ou de qualquer arquivo por anotação `x-release-please-version`.

O esboço da configuração para este projeto (a validar no spike 5):

```json
{
  "bootstrap-sha": "<hash do commit inicial>",
  "separate-pull-requests": true,
  "bump-minor-pre-major": true,
  "packages": {
    "apps/desktop": {
      "release-type": "simple",
      "component": "app",
      "include-component-in-tag": true,
      "extra-files": [
        "src-tauri/Cargo.toml",
        { "type": "json", "path": "package.json", "jsonpath": "$.version" },
        { "type": "json", "path": "src-tauri/tauri.conf.json", "jsonpath": "$.version" }
      ]
    },
    "modules/ir": {
      "release-type": "node",
      "component": "plotfast.ir",
      "include-component-in-tag": true,
      "extra-files": [
        { "type": "json", "path": "manifest.json", "jsonpath": "$.version" }
      ]
    }
  }
}
```

No `Cargo.toml`, a linha da versão leva a anotação `# x-release-please-version`. Há um bloco por módulo, mais o SDK. O que o esboço assume e ainda não li: se os caminhos de `extra-files` são relativos ao pacote, como o `Cargo.lock` acompanha a versão e se o release-please atualiza a `Cargo.toml` pelo tipo `rust` em vez da anotação.

- **Token.** Por padrão o release-please usa o `GITHUB_TOKEN`, e o README diz que o que ele cria não dispara outros fluxos: a PR de lançamento ficaria sem CI e as verificações obrigatórias nunca passariam. O README sugere um token pessoal; o de um GitHub App é a alternativa (a conferir). É um quarto segredo, além dos três da seção 19, com o menor escopo possível (o README lista `contents`, `issues` e `pull-requests` de escrita e, às vezes, a opção de permitir ao Actions criar e aprovar PRs).
- **Release em rascunho.** Com as releases imutáveis ligadas, os arquivos têm de estar anexados antes de publicar (adiante). O release-please cria a release ao fundir a PR; se ele sabe criá-la como rascunho, com tags por pacote, é a conferir no spike 5. Se não souber, a imutabilidade só é ligada depois que o fluxo de lançamento crie o rascunho a partir da tag.
- **Changelog de commits não é nota de versão.** O Keep a Changelog 1.1.0 (lido em 11/11/2026) diz que usar a diferença de commits como changelog é má ideia, porque o log vem cheio de ruído. Por isso o `CHANGELOG.md` gerado é técnico (inglês, para quem desenvolve) e o “O que mudou” é escrito à mão (adiante). O título da PR é escrito como linha de nota: o que mudou para quem usa, não para quem lê o código.
- **Resultado alterado.** Um script da CI lista, na PR de lançamento, os commits do intervalo com `Numerical-Impact: changed` para o mantenedor transformar em linha de nota (dedução minha).
- **Quais commits contam para qual pacote.** A documentação lida não descreve como os arquivos de um commit são ligados ao caminho de cada pacote. O teste do spike 5 é uma PR que toca dois módulos e o SDK.
- **Alternativas que não li:** Changesets (feito para JavaScript, com um arquivo por mudança), git-cliff (só o changelog) e scripts próprios. Só entram se o spike 5 reprovar o release-please.

### Fluxo de lançamento

1. **Fusão em `main`.** PR por squash, com a CI verde (seção 19).
2. **PR de lançamento.** O release-please mantém, para cada pacote com mudança, uma PR com a versão nova e o `CHANGELOG.md`. O número é o que os commits determinam; o mantenedor pode forçar outro com `release-as` (a documentação lida avisa que a opção deve ser removida depois da fusão).
3. **Notas e validação.** Na PR de lançamento de um módulo, o mantenedor confere as linhas de “Resultado alterado”, escreve o “O que mudou” nos idiomas e confere o `docs/validation/<módulo>.md` regenerado (seção 19).
4. **Fusão da PR de lançamento.** Gera a tag do pacote; a CI confere que a tag é igual ao manifesto.
5. **Job `release`** (seção 19). Compila nos três sistemas, empacota os módulos, calcula os SHA-256, gera o SBOM e assina; o ambiente `release` pede a aprovação antes de liberar as chaves.
6. **Rascunho da release.** Recebe instaladores ou pacotes, `SHA256SUMS`, SBOM e as notas.
7. **Matriz de instalação** (seção 19), nas máquinas virtuais limpas.
8. **Publicação da release.** Com as imutáveis ligadas, a tag e os arquivos travam e o GitHub gera a attestation.
9. **Publicação do índice.** O fluxo do Pages regenera o `registry.json` (e o `latest.json`, seção 21) e publica, com aprovação do ambiente.
10. **Depois.** O Zenodo arquiva a release e emite o DOI, se estiver ligado (adiante); se a correção for S1 ou S2, o aviso entra no `registry.json` (seção 19).

**Exemplo ilustrativo** (o erro é inventado, só para mostrar o caminho). Um pesquisador relata que o onset do módulo de TG-DTA muda em um ponto de dado quando o ruído é alto.

1. **Issue** pelo formulário de erro científico (adiante): módulo, versões, entrada mínima anonimizada, esperado e obtido. O mantenedor classifica como S2.
2. **Ramo `fix/tga-onset-limit`.** O primeiro commit acrescenta o caso dourado que falha; o segundo corrige, com a mensagem mostrada abaixo da lista. O título da PR repete a primeira linha dela.
3. **PR** com a lista de 10 itens da seção 19, a linha do registro de validação e a revisão de uma pessoa do domínio. A CI verde; fusão por squash.
4. **PR de lançamento** do release-please propõe `plotfast.tga` 1.3.1 (PATCH). O mantenedor escreve o “O que mudou”: “Resultado alterado: o onset pode ter diferido em até um ponto de dado nas versões 1.0.0 a 1.3.0; refazer a análise.”
5. **Fusão, tag `plotfast.tga-v1.3.1`**, job `release`, matriz de instalação, publicação e índice com o aviso de correção S2. Quem tem análises feitas com a versão 1.3.0 vê, ao abri-las, a proposta de refazer (seção 19).

A mensagem do commit de correção (etapa 2):

```text
fix(tga): use the last point before the step as the baseline limit

The onset was computed from the first point after the step, which
moved the tangent intersection by one point on noisy data.

Numerical-Impact: changed
Severity: S2
Claim: tga.onset.tangent
Refs: #214
```

### Releases e artefatos

A release do GitHub reúne a tag, o texto e os arquivos que o usuário baixa. O plano tem três tipos, cada um com a tag definida em “Versionamento semântico por módulo”. Dados de teste, documentos de validação e os índices (`registry.json` e `latest.json`, que moram no Pages) não são arquivos de release.

| Release | Tag | Arquivos anexados | Quem cria |
| --- | --- | --- | --- |
| App | `app-vX.Y.Z` | Instaladores de cada sistema, as assinaturas que o atualizador exige (seção 21), `SHA256SUMS`, SBOM e as notas | Job `release` |
| Módulo | `<id>-vX.Y.Z` | `<id>-X.Y.Z.plotfast-module` (como `plotfast.ir-1.2.0.plotfast-module`), a assinatura dele (seção 6), `SHA256SUMS`, SBOM e as notas | Job `release` |
| SDK | `sdk-vX.Y.Z` | Pacote do SDK (`.tgz`) e a documentação da API; publicar no registro npm só se houver módulos de terceiros (dedução minha) | Job `release` |

- **Limites.** A página sobre releases (lida em 11/11/2026) diz que uma release pode ter até 1.000 arquivos, que cada arquivo precisa ter menos de 2 GiB e que não há limite para o total nem para a banda. O número de arquivos de uma release do app (instaladores, assinaturas, hashes e SBOM) fica longe de 1.000, e o tamanho de cada um, longe de 2 GiB (dedução minha; as medidas reais entram na seção 21).
- **Arquivos automáticos.** A mesma página diz que o GitHub oferece, em cada release, um zip e um tarball do repositório na tag. No monorepo eles trazem o código todo, não só o módulo; o site, o registro e o app apontam apenas para os arquivos que o job anexa (dedução minha).
- **O rótulo “latest”.** Segundo a página de gerenciamento de releases (lida em 11/11/2026), sem escolha manual o rótulo de mais recente sai da versão semântica. Com tags de app, de módulos e do SDK no mesmo repositório, ele não diz qual é a versão corrente do app (dedução minha). Por isso o app e o registro nunca o usam: quem diz isso é o `latest.json`, publicado no Pages (seção 21), e o job marca como mais recente só as releases do app.
- **Pré-lançamentos.** `-beta.N` e `-rc.N` saem marcados como pré-lançamento (a página diz que a marca avisa que a release não está pronta para produção) e não entram no `latest.json` nem na oferta estável do registro. O canal beta é decisão da seção 21.
- **Texto da release.** O job monta o corpo a partir do “O que mudou” (adiante), nos três idiomas, com a lista de arquivos, os SHA-256 e a forma de conferi-los. O botão de notas automáticas do GitHub não é usado: a nota é escrita para quem usa o programa, não para quem lê as PRs.

**Recomendo ligar as releases imutáveis antes da primeira release pública.** A página de conceitos (lida em 11/11/2026) diz que, depois da publicação, os arquivos e a tag não mudam; que a tag não pode ser apagada enquanto a release existir; que o GitHub gera sozinho um atestado da release, com a tag, o commit e os arquivos; e que o título, as notas e as marcas de pré-lançamento e de mais recente continuam editáveis. A ordem que ela recomenda é criar o rascunho, anexar todos os arquivos e só então publicar. O anúncio de disponibilidade geral (lido em 11/11/2026) acrescenta que só as releases novas ficam imutáveis, que as antigas continuam mutáveis até serem republicadas e que o atestado segue o formato Sigstore e se verifica com a CLI do GitHub ou com outra ferramenta compatível. Liga-se em Settings, na seção “Releases” do repositório, ou na organização, para todos os repositórios ou para os escolhidos (página de como fazer, lida em 11/11/2026). No PlotFast o motivo é direto: cada resultado grava a versão do módulo e a do motor (seções 5 e 9), e isso só vale se uma versão for sempre os mesmos bytes (dedução minha).

- **Tag gasta não volta.** A página de conceitos diz que, apagando a release imutável, a tag pode ser apagada, mas o nome não pode ser reutilizado, e que isso vale mesmo se o repositório for recriado com o mesmo nome. Por isso o ensaio do fluxo (spike 5) roda num repositório descartável, nunca com tags reais do `plotfast`, e a imutabilidade só é ligada no repositório real depois do ensaio.
- **Release errada não se conserta no lugar.** Sai um patch (subseção de versionamento). A release com erro continua lá e ganha, nas notas, que ainda são editáveis, um aviso no topo apontando para a versão corrigida. Nos erros S1 ela sai da oferta do registro e, nos S1 e S2, entra em `advisories` (seção 19).
- **Apagar só em último caso.** Dado de terceiros ou segredo num arquivo anexado obriga a apagar a release. A tag fica gasta, a versão seguinte sai com número novo e vale o plano de resposta da subseção “Segurança do repositório e dos fluxos” (adiante).
- **O que as páginas lidas não dizem.** Quais planos e visibilidades de repositório aceitam o recurso (a conferir) e se o release-please cria a release como rascunho, com tags por pacote (spike 5, subseção anterior).
- **Atestado do build, opcional.** Além do atestado automático da release, os instaladores poderiam ter um atestado de procedência do build (artifact attestations). Não li a documentação desse recurso (a conferir). Sem ele o plano já tem SHA-256, assinatura do atualizador e dos módulos e SBOM; a decisão fica para depois do spike 5.
- **Como o usuário confere um download.** O texto da release e uma página do site explicam como calcular o SHA-256 e compará-lo com `SHA256SUMS`; quem quiser verifica também o atestado da release com a CLI do GitHub. Os comandos entram na documentação depois de testados no spike 5.

### Changelog e “O que mudou”

São três textos para três leitores, e a regra da subseção anterior (o log de commits não é nota de versão) vira três camadas.

| Camada | Para quem | Onde fica | Idioma | Quem escreve |
| --- | --- | --- | --- | --- |
| Changelog técnico | Quem desenvolve | `CHANGELOG.md` de cada pacote | Inglês (decisão 4) | O release-please, a partir dos commits |
| “O que mudou” | Quem usa o programa | `docs/releases/<componente>/<versão>.<idioma>.md`; o texto vai para o campo `changelog` do `registry.json` (seção 6), para a página “Módulos”, para o diálogo de atualização (texto vindo do `latest.json`, seção 21) e para a release | Português, inglês e espanhol (decisão 7) | O mantenedor, na PR de lançamento |
| Registro de correções | Quem confere a ciência | `docs/validation/<módulo>.md` (seção 19) | Português (decisão 4) | O script de validação |

`<componente>` é o mesmo nome que o release-please usa na tag: o id do módulo (`plotfast.tga`), `app` ou `sdk`. O idioma no nome do arquivo é `pt-BR`, `en` ou `es`.

**Formato do arquivo.** Cada nota é um arquivo Markdown com um cabeçalho para as máquinas, que alimenta o registro e o aviso de correção (seção 19), e um corpo para quem lê. O exemplo continua o erro inventado da subseção de fluxo de lançamento:

```markdown
---
component: plotfast.tga
version: 1.3.1
date: 2026-12-04
resultChanged: true
severity: S2
affected: ">=1.0.0 <1.3.1"
fixedIn: 1.3.1
---

## Resultado alterado

Nas versões 1.0.0 a 1.3.0, o onset podia diferir em até um ponto de dado
quando o ruído era alto. Ao abrir uma análise feita nessas versões, o
programa propõe refazê-la com a 1.3.1; o resultado antigo fica no Histórico.

## Corrigido

- Onset por tangentes: o limite da linha de base passou a ser o último
  ponto antes do degrau.

## Limites conhecidos

- O perfil de leitura do instrumento Z continua experimental (sem amostra
  do fabricante).
```

- **Tipos de bloco.** Os do Keep a Changelog 1.1.0 (lido em 11/11/2026): Adicionado, Alterado, Descontinuado, Removido, Corrigido e Segurança. O plano acrescenta “Resultado alterado”, sempre o primeiro quando existe, e “Limites conhecidos”, sempre o último. Só entram os blocos que têm linha.
- **“Resultado alterado”** diz de que versão a que versão o número estava errado ou mudou, quem pode ter sido afetado e o que fazer. A CI falha se houver, no intervalo da release, commit com `Numerical-Impact: changed` e o cabeçalho disser `resultChanged: false` (dedução minha). O cabeçalho é validado por um esquema em `tools/`.
- **Aviso de correção.** Para S1 e S2, o job copia `severity`, `affected` e `fixedIn` para `advisories` no `registry.json` e usa o bloco “Resultado alterado” de cada idioma como texto do aviso (seção 19).
- **Versões MAJOR** trazem o bloco “Como migrar”, copiado do rodapé `BREAKING CHANGE:` dos commits (subseção de commits).
- **Limites conhecidos** vêm do registro: os S3 abertos, as afirmações ainda “não verificadas” que o usuário vê e os leitores “experimental” ou “sem amostra” (seção 19). O script monta a lista e o mantenedor a confere (dedução minha).
- **Datas** em ISO 8601 (`AAAA-MM-DD`), como pede o Keep a Changelog; o app as mostra no formato do idioma.
- **Três idiomas na mesma PR de lançamento.** O job falha se faltar um arquivo (dedução minha), porque a regra “textos novos nos três idiomas” (seção 19) vale também para as notas e o aviso de correção precisa dos três. A decisão 7 deixa o usuário afrouxar a regra nas versões sem erro científico.
- **Texto para quem usa.** Frases curtas, no passado, com os nomes da interface; sem hash de commit nem número de PR, que ficam no changelog técnico.
- **Onde o usuário lê.** No diálogo de atualização, na página “Módulos” (ao lado de “Reverter”) e na release. O registro de correções aparece em “Sobre a validação” (seção 19).

### Issues, modelos e rótulos

As issues são a porta de entrada para erro científico, leitor de formato, defeito, ideia e proposta de módulo. Com o repositório do código público (recomendado, decisão 7 da seção 19), elas também são públicas, e a regra de dados da seção 19 vale aqui: nenhum dado de terceiros numa issue.

**Formulários.** Os formulários de issue (página lida em 11/11/2026) são arquivos YAML na pasta `.github/ISSUE_TEMPLATE`, começam por `name`, `description` e `body`, aceitam `title` e `labels` e têm elementos `markdown`, `input`, `textarea`, `dropdown`, `checkboxes` e `upload`. As respostas viram Markdown no corpo da issue. A página diz que o recurso está em pré-visualização pública e sujeito a mudança, que um rótulo que não existe no repositório não é adicionado e que o arquivo precisa estar no ramo padrão. A página do esquema (lida em 11/11/2026) acrescenta que a opção `required` impede o envio do formulário incompleto, mas só em repositórios públicos.

| Arquivo | Para quê | Campos principais | Rótulos |
| --- | --- | --- | --- |
| `1-scientific-error.yml` | Resultado numérico, unidade ou convenção errada, ou aviso que faltou | Módulo; versões do app, do módulo e do motor (texto de “Copiar informações da versão”); entrada mínima anonimizada; resultado esperado e a fonte dele (outro programa, livro ou conta à mão); resultado obtido; confirmação de que não há dado de terceiros | `type:scientific-error`, `status:triage` |
| `2-format-reader.yml` | Arquivo de instrumento que não abre, abre incompleto ou com unidade errada | Módulo; fabricante, modelo e versão do software do instrumento; extensão; situação do leitor mostrada na importação (seções 7 e 12); poucas linhas do cabeçalho, anonimizadas | `type:reader`, `status:triage` |
| `3-bug.yml` | Travamento, interface, instalação e atualização | Passos para repetir; o que aconteceu e o que se esperava; sistema operacional; versões; registro de erros sem dados | `type:bug`, `status:triage` |
| `4-enhancement.yml` | Ideia de recurso ou de fluxo | Problema que se quer resolver; como se faz hoje; módulo | `type:enhancement` |
| `5-module-proposal.yml` | Módulo novo ou perfil de instrumento | Área; instrumentos e formatos; quem poderia revisar a ciência; amostras só com a autorização do titular | `type:module-proposal` |

- **Dados de terceiros.** Cada formulário abre com um elemento `markdown` que proíbe dados de terceiros e de pessoas, e nenhum usa `upload` para dados. Quando um leitor precisa de um arquivo de verdade, o pedido sai depois, por um canal privado combinado na triagem, e só com a autorização do titular (seção 19). O mantenedor edita ou oculta o comentário que trouxer dado de terceiros (dedução minha).
- **Rótulos criados antes.** Como rótulo inexistente não é adicionado, um script versionado em `tools/` cria e sincroniza o conjunto de rótulos a partir de um único arquivo. A ferramenta exata fica no ADR de ferramentas do marco Q0.
- **`config.yml`.** Com `blank_issues_enabled: false`, a página lida diz que só quem tem permissão de escrita ou superior vê a opção de issue em branco, marcada “Maintainers only”. O arquivo traz também `contact_links`, cada um com `name`, `url` e `about`, para o relato privado de vulnerabilidade e para a documentação do site. Para dúvidas de uso o plano começa pela documentação; o GitHub Discussions é opcional e não li a documentação dele (a conferir).
- **Nomes e ordem.** Os arquivos levam prefixo numérico para fixar a ordem (a página lida diz que os modelos saem em ordem alfanumérica, com YAML antes de Markdown), e o `name` de cada formulário precisa ter mais de três caracteres, senão o formulário não aparece.
- **Pré-visualização pública.** Se o formato mudar, o plano cai para modelos em Markdown, que dão o mesmo roteiro sem campos obrigatórios (dedução minha). A CI valida o YAML dos formulários (ferramenta a escolher, não li).
- **“Copiar informações da versão”.** Comando do menu Ajuda que copia, em texto, as versões do app e dos módulos, o motor nativo com versão e SHA-256 (seção 9), o sistema, a versão do webview e o idioma, sem caminhos nem nomes de arquivo (dedução minha). Os formulários pedem esse texto.

**Modelo de PR.** O arquivo `.github/pull_request_template.md` (um dos locais que a página lida aceita; o modelo só vale quando está no ramo padrão) traz os dez itens de “Pronto para fundir” (seção 19) como caixas de seleção e três perguntas: “O resultado numérico muda?” (se sim: caso dourado, `Numerical-Impact: changed`, linha do registro de validação e ADR, se a tolerância mudou), quais `Claim` e `Spike` a mudança toca e se houve revisão de quem conhece o domínio ou se a PR sai “sem segunda pessoa” (regra do mantenedor único, subseção de ramificação). Formulários não valem para PR (página lida), então o modelo é Markdown. O texto completo vai para o apêndice (seção 25).

**Rótulos.** Prefixos para filtrar; os identificadores são em inglês porque scripts os leem.

| Prefixo | Valores | Uso |
| --- | --- | --- |
| `mod:` | `plot`, `ir`, `tga`, `xrd`, `magnetism`, `nmr`, `epr`, `lum`, `drive`, `app`, `sdk`, `native`, `ci`, `docs` | Qual pacote ou área |
| `type:` | `scientific-error`, `reader`, `bug`, `enhancement`, `module-proposal`, `spike`, `adr`, `task` | Tipo de trabalho |
| `sev:` | `S1`, `S2`, `S3`, `S4` | Gravidade (seção 19); só em erros |
| `status:` | `triage`, `needs-sample`, `needs-reviewer`, `not-reproduced`, `blocked`, `waiting-reply` | Onde a issue está |
| Sem prefixo | `numerical-impact` | A mudança altera um número; espelha o trailer do commit |

- **Triagem antes da correção.** O mantenedor dá módulo, tipo e gravidade; em erro científico, confere se há um oráculo que mostre a diferença. O plano não promete prazo de correção (seção 19).
- **`status:needs-sample`.** Um leitor sem amostra só avança com um arquivo real. O pedido vai a quem relatou, com a autorização do titular, e nunca ao fabricante sem instrução explícita do usuário (seção 7; o modelo de e-mail está na seção 25).
- **`status:needs-reviewer`.** A correção que toca a ciência espera uma pessoa do domínio (seção 19).
- **S1 e S2.** Não se corrigem sem o teste que falha antes (seção 19): a PR começa pelo caso dourado.
- **`status:not-reproduced`** fecha depois de um prazo sem resposta (prazo a definir; hipótese).

**Marcos, spikes e quadro.**

- **Milestones.** Um por fase, com o marco de qualidade no nome: `F0 Base (Q0)`, `F1 Núcleo e Plot genérico (Q1)`, `F2 IV, TG-DTA e DRX (Q2)`, `F3 Magnetismo e nuvem (Q3)`, `F4 RMN (Q4)`, `F5 EPR (Q4)`, `F6 Luminescência (Q4)` e `F7 Extras (Q4)`. Os nomes são provisórios até a seção 22.
- **Spikes.** Cada um é uma issue `type:spike` com id `F<fase>-<n>`; os da Fase 0 são os spikes 1 a 6 da seção 4 (F0-1 a F0-6), e os do Drive são `FD-<n>` (seção 18). O relatório vai para `docs/spikes/<id>.md`, com pergunta, método, resultado e conclusão, e a decisão que sai dele vira ADR.
- **Quadro.** Um quadro do GitHub Projects com os campos fase, módulo, gravidade e estado, e três visões: pendências por fase, erros científicos abertos por gravidade e spikes. Não li a documentação de Projects (a conferir).

**`SECURITY.md` e relato privado.** O arquivo diz quais versões recebem correção (a corrente do app e a de cada módulo; dedução minha) e como relatar. A página lida diz que a política deve trazer as versões suportadas e como relatar uma vulnerabilidade; ela não diz onde o arquivo pode ficar (a conferir; o plano usa a raiz). O relato privado de vulnerabilidade (página lida em 11/11/2026) é descrito para repositórios públicos: donos e administradores do repositório, donos da organização e gerentes de segurança o ligam em Settings, “Security and quality”, “Advanced Security”, “Private vulnerability reporting”, e o GitHub limita quantos relatos o repositório recebe. Se o repositório do código for privado, a página não diz se o recurso existe (a conferir), e então o `SECURITY.md` aponta um e-mail do grupo. Num app local, vulnerabilidade é arquivo malicioso que trava o programa ou executa código, falha na verificação de assinatura de módulo ou de atualização, vazamento do token do Drive e perfil de módulo de terceiros que consiga mais do que o manifesto permite (dedução minha). Resultado numérico errado é erro científico e vai pelo formulário próprio.

### Decisões técnicas e ADRs

Uma decisão difícil de desfazer (tecnologia, formato, tolerância, convenção, licença, processo) vira um registro curto, guardado junto do código. É o mecanismo que a seção 19 já exige para afrouxar uma tolerância, trocar um oráculo ou dispensar um critério de lançamento.

O modelo de Nygard (2011), que li pelo resumo do FAQ do arc42 em 11/11/2026 e não no texto original, tem cinco partes: título; contexto, com as forças em jogo; decisão; estado (proposta, aceita e, depois, descontinuada ou substituída, com referência à que a substitui); e consequências, todas elas e não só as positivas. A página de Martin Fowler (lida em 11/11/2026) pede um documento curto, de uma página, no repositório do código (`doc/adr` é um local comum), em marcação leve, e diz que um ADR aceito nunca é reaberto nem alterado: é substituído por outro, o que mostra por quanto tempo cada decisão valeu. Ela cita ainda as alternativas sérias, o nível de confiança e os gatilhos de reavaliação.

O PlotFast usa as cinco partes de Nygard e acrescenta o que Fowler cita e o que o projeto precisa para ligar a decisão à evidência:

```markdown
# NNNN. Título curto

- Estado: proposta | aceita | rejeitada | substituída por NNNN
- Data: AAAA-MM-DD
- Decidido por: nome
- Confirmada pelo usuário: AAAA-MM-DD, no chat | não se aplica
- Relacionados: seção do plano, spike, issue, afirmação (Claim)
- Muda número: não | sim (Numerical-Impact: changed)

## Contexto
As forças em jogo: o que se quer, o que limita, o que se sabe e o que não se sabe.

## Alternativas
1. Opção A: prós e contras.
2. Opção B: prós e contras.

## Decisão
O que se faz, em uma ou duas frases.

## Consequências
Todas: as boas, as ruins e as neutras; o que fica mais difícil.

## Revisão
Confiança (alta, média ou baixa) e o que faria reavaliar a decisão.
```

- **Quando exige ADR.** Mudar tolerância ou oráculo e dispensar critério de lançamento (seção 19); escolher ferramenta de teste ou de CI (marco Q0); mudar convenção que altera um número; trocar o motor de ajuste; mudar o formato `.plotfast`, o `formula-v1` ou o `rng-v1` (cria-se a versão seguinte, nunca se altera a existente); escolher licença; mudar regras de ramo, de lançamento ou de versão; e toda decisão da seção 24 que o usuário confirmar.
- **Nome e número.** `docs/adr/NNNN-slug.md`, com número de quatro dígitos em sequência, nunca reaproveitado. O ramo da PR é `adr/NNNN-slug` (subseção de ramificação).
- **Aceito não se edita.** Só se corrigem links e erros de digitação. Mudar de ideia é escrever outro ADR, que marca o antigo como “substituída por NNNN”.
- **Curto.** Uma página. A evidência longa fica no relatório do spike (`docs/spikes/`), que o ADR cita.
- **Índice.** `docs/adr/README.md` lista número, título, estado e data. A CI confere que todo ADR citado em `claims/`, em notas de versão ou em commits existe (dedução minha).
- **Decisão confirmada no chat vira ADR.** Como o usuário confirma as escolhas dele pelo chat, o registro delas é o ADR, com a data da confirmação no cabeçalho, na PR que aplica a decisão (dedução minha).
- **ADR contra plano.** Se um ADR contradiz o plano (`docs/plan/`), vale o ADR e o plano é corrigido na revisão seguinte (dedução minha).
- **Idioma.** O do repositório (decisão 4).

Os ADRs que a Fase 0 já pede (os números saem na ordem em que forem escritos; a lista não os fixa):

| Assunto | Depende de | Quando |
| --- | --- | --- |
| Organização, visibilidade, licença e titularidade | Decisões 1 e 2 desta seção e seção 24 | Q0 |
| Monorepo e idioma do repositório | Decisões 3 e 4 desta seção | Q0 |
| Plataforma do app: Tauri 2 ou Electron | Spikes F0-1 a F0-5 (seção 4) | Fim da Fase 0 |
| Rasterizador do PNG, comparador de pixels e fonte das figuras | Spike F0-1 e decisão 9 da seção 19 | Q0 |
| Fluxo de módulos, atualizador e local do `latest.json` | Spike F0-5 e seção 21 | Q0 |
| Automação de versões e do changelog | Spike F0-5 (subseção de automação) | Q0 |
| Ferramentas de teste | Pendências da seção 19 | Q0 |
| Integração contínua, licenças e segredos | Pendências da seção 19 | Q0 |
| Formato do projeto `.plotfast` e proteção contra banco adulterado | Spike F0-4 | Fim da Fase 0 |
| Motor nativo e WASM com as mesmas opções | Spike F0-3 (seção 9) | Fim da Fase 0 |
| Nuvem: provedores e escopos do Drive | Spikes FD-1 a FD-5 e decisões da seção 18 | Antes da Fase 3 |

### Documentação viva e rotina diária

O Git diz o que mudou, quando e em qual PR. Não diz por que, o que foi tentado e largado, o que ficou pendente nem o que foi pedido a quem é de fora do projeto. Cada uma dessas coisas tem um lugar, e a regra de “um só lugar para cada informação” vale para elas também.

| Registro | Responde | Onde fica | Quando se escreve |
| --- | --- | --- | --- |
| Histórico do Git e PRs | O que mudou e em qual PR | `main` e as PRs | A cada mudança |
| Diário | O que se fez, o que se tentou e largou, o que está pendente | `docs/devlog/AAAA-MM-DD.md` | Ao fim da sessão de trabalho, se houve o que registrar |
| ADR | Por que se escolheu A e não B | `docs/adr/` | Quando a decisão vale além de uma PR |
| Relatório de spike | O que o ensaio mediu e o que ficou decidido | `docs/spikes/<id>.md` | Ao fechar o spike |
| “O que mudou” e registro de validação | O que o usuário precisa saber de cada versão | `docs/releases/` e `docs/validation/` | No lançamento |
| Pedidos a fabricantes | Quem foi contatado, quando, o que respondeu e em que condições a amostra pode ser usada | `plotfast-test-data` (privado) | Quando o usuário envia um pedido e quando chega a resposta |

- **Pedidos a fabricantes ficam no repositório privado**, porque têm nome e e-mail de gente de fora (dedução minha). O plano só prepara os pedidos (seção 7 e modelo de e-mail na seção 25); quem contata é o usuário.
- **O diário não repete o Git.** Uma página por dia de trabalho, em português (decisão 4), com quatro títulos fixos: Feito, Decidido, Em aberto e Próximo. Cada linha que mexe no código aponta para a PR, e nenhuma traz dado de terceiros. Dia sem decisão e sem pendência não precisa de entrada (dedução minha).
- **Quem escreve.** O usuário, ou o Claude Code ao fim da sessão, por instrução do `CLAUDE.md` (adiante); o usuário confere o texto antes da fusão. A entrada do dia vai na última PR do dia, para não abrir uma PR só para o diário (dedução minha).
- **Os mesmos títulos valem para o fechamento de cada marco**, com a lista dos critérios da seção 19 e a data em que foram cumpridos.

Modelo de uma entrada (os dados são ilustrativos):

```markdown
# 2026-12-04

## Feito
- PR #214: limite da linha de base do onset corrigido no TG-DTA (S2).
- Caso dourado de onset com ruído alto criado.

## Decidido
- ADR 0007 aceita: rasterizador do PNG.

## Em aberto
- Resposta do fabricante Z ainda não chegou (registrada no repositório privado).

## Próximo
- Spike F0-3: sidecar nativo com 1 milhão de pontos.
```

**A rotina é curta de propósito, para ser feita.**

| Quando | O que fazer |
| --- | --- |
| Ao começar a sessão | Ler a última entrada do diário e o marco aberto; atualizar o ramo; ver se `main` e a `nightly` estão verdes (seção 19) |
| Ao terminar a sessão | Commits pequenos no ramo e `git push` (o que não foi enviado existe numa máquina só); PR aberta se a mudança estiver completa; entrada do diário |
| Toda semana | Triar as issues novas (rótulos de módulo e gravidade); olhar as PRs do Dependabot; olhar a lista de pedidos a fabricantes; ver se o marco está no prazo |
| Todo mês | Rever os ADRs em “Proposta” e os spikes sem relatório; conferir `THIRD_PARTY.md` e o relatório de licenças; testar a restauração do espelho do repositório (“Segurança do repositório e dos fluxos”, adiante); atualizar o resumo do plano no Projeto PlotFast do Claude |
| A cada marco (Q0 a Q4) | Fechar o marco só com os critérios da seção 19 cumpridos e registrados; entrada de fechamento no diário; revisar `docs/plan/` |

- **O plano depois que o repositório existir.** Hoje o plano é este documento. Depois do marco Q0, a fonte passa a ser `docs/plan/` (o usuário exporta o documento em Markdown e o coloca lá), e as mudanças entram por PR, com ADR quando mudam uma decisão (dedução minha). O documento no Claude fica como a primeira versão datada.
- **O Projeto PlotFast no Claude e o repositório.** O Projeto guarda um resumo curto do plano, com o link do repositório, para as conversas começarem com o contexto certo, e é atualizado a cada marco, não a cada commit (dedução minha). Os documentos da fase do HTML continuam onde estão; o repositório ganha só o índice e os resumos em `docs/legacy-html/` (decisão 11).

### CLAUDE.md (atualizado em 14/12/2026 para `AGENTS.md` + `.kiro/`)

> **Nota de atualização (14/12/2026):** O projeto passou a adotar o fluxo híbrido **Kiro.dev + OpenAI Codex**. As instruções de projeto originalmente pensadas para `CLAUDE.md` e `.claude/rules/` foram consolidadas no padrão aberto **`AGENTS.md`** na raiz (lido nativamente por ambos) e em **`.kiro/steering/`**, mantendo integralmente as invariantes e regras abaixo. Consulte `docs/WORKFLOW_AI.md` e `docs/INDEX.md`.

O `CLAUDE.md` da raiz é o arquivo que o Claude Code lê no começo de cada conversa para saber como o projeto funciona. A página de memória do Claude Code (lida em 11/11/2026) diz que ele entra como contexto, e não como configuração imposta, e que o texto chega como uma mensagem do usuário depois do prompt do sistema. A consequência para o plano é direta: o arquivo orienta, mas não garante.

**Recomendo um `CLAUDE.md` curto, com as invariantes do produto, e a verificação das mesmas regras na CI.** A página recomenda arquivos com menos de 200 linhas; o plano adota esse teto. Os sete primeiros pontos abaixo são o conteúdo; os cinco últimos dizem como o arquivo é mantido e verificado.

- **Três linhas sobre o que é o PlotFast Desktop** e onde estão o plano (`docs/plan/`) e os ADRs (`docs/adr/`).
- **Como montar, testar e rodar a CI local**, com os comandos da seção 19.
- **As invariantes do produto.** Massa e massa molar são digitadas, nunca deduzidas do nome do arquivo nem do cabeçalho. Nenhum filtro de qualidade age sozinho; só há aviso. Erro ausente é “desconhecido”, nunca zero. ccfit2, PHI, MAGPACK e EasySpin são referências: nenhum código deles é copiado. Nenhum dado de terceiros entra no repositório aberto.
- **As convenções de commit e de PR** (subseção “Commits e títulos de PR”) e a lista de 10 itens da seção 19.
- **As regras de redação** dos documentos: “a conferir” para o que não foi verificado, “dedução minha” para dedução, verbos de medida (“calculei”, “medi”) só para número de verdade.
- **O que não se faz sem pedido explícito do usuário:** contatar fabricantes, editar o `PlotFast.html` ou o `plotfast-html`, publicar uma release, mexer em segredos ou em regras do repositório.
- **O que fazer ao fim da sessão:** a entrada do diário.
- **Regras por pasta.** A mesma página descreve arquivos em `.claude/rules/` com a chave `paths` num cabeçalho YAML, com uma lista de padrões glob; a regra só entra no contexto quando o assistente lê, grava ou edita um arquivo que combina com algum padrão, e as regras sem a chave entram no começo da sessão (página lida em 01/12/2026). No plano: `golden/` e `claims/` (valor esperado e tolerância só mudam com a base que a lista da PR exige), `native/` (padrão do C++) e `modules/*/profiles/` (nenhuma amostra de fabricante no repositório aberto).
- **`/init` e arquivo pessoal.** A página descreve o comando `/init`, que gera um rascunho a partir do código; no PlotFast ele serve só de ponto de partida, porque o texto final precisa das invariantes acima (dedução minha). O `CLAUDE.local.md` é o arquivo pessoal de cada pessoa e entra no `.gitignore`.
- **Quem muda.** `CLAUDE.md` e `.claude/` entram na lista dos donos do código (regras do ramo `main`), porque mudar a instrução muda o comportamento do assistente (dedução minha).
- **O que garante de verdade.** A página manda para hooks e configurações quando se quer garantia; não li essas páginas (a conferir). Enquanto isso, as regras que não podem falhar já têm verificação fora do modelo: os jobs da seção 19, as regras do ramo `main` e a lista da PR.
- **Exemplo completo** (abaixo de 200 linhas) na seção 25.

### Citação e DOI

Citar um programa de pesquisa precisa de duas coisas: um arquivo que diga como citar e um registro permanente que não mude.

**Recomendo só o `CITATION.cff` desde a primeira versão pública e o Zenodo depois do spike 5, quando se vir o que ele arquiva.**

- **`CITATION.cff` na raiz.** A página do GitHub (lida em 11/11/2026) diz que o arquivo na raiz do repositório faz o GitHub mostrar “Cite this repository”, com a citação em APA e em BibTeX, e que o campo `preferred-citation` aponta para um artigo, quando o autor prefere que citem o artigo e não o repositório. O arquivo cita o app, e a CI confere a versão e a data contra as do app (subseção “Princípios”). Autores, afiliação e ORCID são do usuário; o plano não os inventa.
- **Zenodo.** A documentação do Zenodo (lida em 11/11/2026) diz que se liga a conta do GitHub, se aperta “Sync now” e se liga o interruptor do repositório; dali em diante cada release nova é arquivada sozinha. Um arquivo `.zenodo.json` sobrepõe os metadados e faz o Zenodo ignorar o `CITATION.cff`. Por isso o plano mantém só o `CITATION.cff`, salvo se algum recurso exclusivo do Zenodo fizer falta (dedução minha).
- **O monorepo pesa aqui.** Cada release do app, de módulo e do SDK é uma release do GitHub (“Releases e artefatos”), e cada uma geraria um registro no Zenodo (dedução minha). A página lida não diz se dá para filtrar por tag, nem se o Zenodo guarda os arquivos anexados ou só o código da tag (a conferir). As saídas: aceitar um registro por release, depositar à mão só as releases do app, ou deixar o Zenodo de fora e citar o `CITATION.cff` com a tag (dedução minha). A escolha fica no spike 5 e na decisão 8.
- **Tipos de DOI.** Em geral o Zenodo dá um DOI por versão e outro que reúne todas; não li a página que explica isso (a conferir). Para um trabalho científico vale o DOI da versão usada, porque o resultado depende dela (dedução minha).
- **JOSS.** As páginas do Journal of Open Source Software (lidas em 11/11/2026) pedem licença aprovada pela OSI, repositório público com rastreador de issues público e desenvolvimento ativo por pelo menos seis meses, uso em pesquisa, um `paper.md` no repositório, arquivamento com DOI na aceitação e, pela política de IA, a declaração do uso de IA com supervisão humana. Para o plano: a licença da decisão 2 precisa ser OSI para o JOSS ser possível; o relógio dos seis meses começa quando o repositório abre (dedução minha); e o histórico com `Co-Authored-By` (subseção “Commits e títulos de PR”) já serve de base para a declaração.
- **Quem cita o app.** A Origem mostra as versões do app, do módulo e do motor (seção 5). Uma seção “Como citar” na documentação de cada módulo aponta o artigo do método e o DOI da versão (dedução minha).

### Segurança do repositório e dos fluxos

O repositório é público, publica instaladores e guarda as chaves que dizem ao app o que instalar. Esta subseção reúne os controles da conta, da CI e das chaves. As regras do ramo `main` e das tags estão em “Ramificação e regras do ramo principal”; os jobs e os três segredos, na seção 19. Onde a tabela diz “uso seguro”, a fonte é a página de uso seguro do GitHub Actions (lida em 11/11/2026).

**Recomendo fixar cada Action pelo SHA completo do commit, com o Dependabot atualizando, e testar o lockfile de workflows no spike 5.**

| Controle | Regra | Base |
| --- | --- | --- |
| Conta | Exigir 2FA na organização, com ao menos dois proprietários e os códigos de recuperação guardados fora do computador de trabalho. A exigência só liga depois de os proprietários terem 2FA | A página sobre exigir 2FA (lida em 11/11/2026) diz que membros sem 2FA perdem o acesso e que colaboradores externos são removidos; o resto é dedução minha |
| Actions de terceiros | Cada Action fixada pelo SHA completo, nunca por tag ou ramo | Uso seguro |
| Token do fluxo | `permissions: contents: read` no topo de cada workflow; escrita só no job que precisa | Uso seguro |
| Gatilhos | Nenhum `pull_request_target` nem `workflow_run` que execute código vindo de PR de fora | Uso seguro |
| Executores | Só os hospedados pelo GitHub; a máquina A (seção 19) fica fora da CI | A página diz que executor próprio quase nunca convém a repositório público |
| Scripts | Valores de eventos (título de PR, nome de ramo, texto de issue) passam por variável de ambiente, nunca dentro do `run:` (exemplo abaixo) | Uso seguro |
| Segredos | Um segredo para cada valor; os de lançamento só no ambiente `release`; giro periódico; segredo que aparece num log: apagar o log e girar o segredo | Uso seguro |
| Ambientes | `release` e `pages` com aprovadores obrigatórios (seção 19). Com um só mantenedor, se o autor pode aprovar a própria implantação é a conferir (decisão 12) | Seção 19 |
| Donos do código | `.github/CODEOWNERS` cobre `.github/`, `golden/`, `deny.toml`, `tools/`, `native/`, `CLAUDE.md` e `.claude/`; vale o último padrão que casar; o dono precisa de permissão de escrita | Página de CODEOWNERS (lida em 11/11/2026) |
| Dependências | `.github/dependabot.yml` com `cargo`, `npm` (o pnpm entra aí) e `github-actions`; `Cargo.lock` e `pnpm-lock.yaml` no Git, e a CI instala sem alterá-los | Página de opções do Dependabot (lida em 11/11/2026); o resto é dedução minha |
| Varredura | Varredura de segredos, proteção de envio e alertas do Dependabot ligados | A conferir: planos e disponibilidade em repositório público |
| Releases | Imutáveis, depois do ensaio do spike 5 (“Releases e artefatos”) | Seção 20 |
| Site | O `registry.json` é assinado (seção 6); quem controla o site sem a chave não oferece um módulo que o app aceite | Seção 6; o efeito é dedução minha |

- **Lockfile de workflows.** O GitHub anunciou um lockfile de dependências de workflows (arquivo `.github/workflows/actions.lock`, comando `gh actions-lock` e a regra “Require lockfile”), e a página de uso seguro diz que, onde ele for adotado, substitui o fixar por SHA. As fontes que li divergem na data (prévia em 14/10/2026, segundo o blog do GitHub; disponibilidade geral em 28/10/2026, segundo o InfoQ), e não li a documentação oficial dele: formato, o que cobre e como o Dependabot o atualiza são a conferir. Por isso o plano começa com o SHA completo e testa o lockfile no repositório de ensaio; se ele cobrir o que o plano usa, entra por ADR.
- **Dependabot.** A página de uso seguro diz que o Dependabot não cria alertas para Actions fixadas por SHA; por isso o ecossistema `github-actions` fica nas atualizações de versão. O arquivo usa `version: 2` e uma entrada por ecossistema, com o prefixo de commit `chore(deps)` para os títulos seguirem a subseção de commits (dedução minha). A opção `cooldown` descrita na página adia a PR de versões recém-lançadas, só nas atualizações de versão e não nas de segurança; o padrão do GitHub é de 3 dias, mesmo sem a opção (página lida em 01/12/2026), e o plano o declara no arquivo para ele ficar visível e não depender de uma mudança do padrão (dedução minha), com o fim de dar tempo de uma publicação maliciosa ser notada. A tabela de ecossistemas lista o pnpm dentro de `npm`; como ele trata os workspaces do monorepo é a conferir.
- **Quais Actions o repositório aceita.** Existe uma configuração que limita as Actions a uma lista; a página que a descreve eu não li (a conferir).
- **Espelho e cópia de segurança.** As releases imutáveis são a única cópia dos instaladores publicados, e as issues e as PRs vivem só no GitHub (dedução minha). O plano mantém, fora do GitHub e fora do computador de trabalho, uma cópia completa do repositório (`git clone --mirror`), os arquivos das releases (`gh release download`) e uma exportação das issues e das PRs (como fazê-la é a conferir). Todo mês o espelho é atualizado e clonado num diretório novo, para ver se abre: é o teste de restauração da rotina. Não li páginas de backup do GitHub (a conferir).

A regra de scripts, com o exemplo errado e o certo (o título da PR é de quem a abriu, então não pode virar texto do script):

```yaml
# errado: o título da PR vira parte do script
- run: echo "${{ github.event.pull_request.title }}"

# certo: o valor passa por variável de ambiente
- env:
    PR_TITLE: ${{ github.event.pull_request.title }}
  run: echo "$PR_TITLE"
```

**Se um segredo ou um dado de terceiros for parar no repositório**, o plano de resposta que as subseções de releases e de regras do ramo mencionam tem cinco passos, nesta ordem:

1. **Conter na hora.** Segredo: revogar e girar antes de qualquer outra coisa, porque apagar o commit não desfaz a exposição. Dado de terceiros: tirá-lo do ramo principal, das PRs e das releases (“Releases e artefatos”) e parar a divulgação. Se veio por PR de fora, a PR é fechada sem fundir e a pessoa é orientada a refazer o ramo sem o arquivo.
2. **Medir a exposição.** Desde quando e quem pôde ver: repositório público, forks, caches e logs de Actions. O log de auditoria da organização pode ajudar a ver quem fez o quê; o que ele registra no plano gratuito é a conferir (não li a página).
3. **Limpar o histórico**, quando couber: reescrevê-lo com `git filter-repo` ou ferramenta equivalente e pedir ao suporte do GitHub que limpe as visões em cache e as referências de PRs. Nem a reescrita nem o pedido apagam cópias que outras pessoas já fizeram (dedução minha). Não li a página oficial de remoção de dados sensíveis (a conferir).
4. **Avisar.** Dado de terceiros: o dono dos dados (laboratório, fabricante) é avisado por escrito, com o que foi exposto e por quanto tempo. Chave de assinatura: aviso S1 em `advisories` (seção 19) e nota no site; a troca da chave do atualizador e o que ela exige do app já instalado são tema da seção 21.
5. **Registrar.** Entrada no diário e um ADR curto: o que falhou e qual verificação passa a existir, sem culpa e sem repetir o dado vazado.

### Licença, titularidade e contribuições

Esta subseção prepara a decisão 2 (visibilidade e licença), a 9 (DCO ou CLA) e o tratamento do código que vem de fora. A escolha é do usuário (seção 24), e o texto não é parecer jurídico: é o que li e o que preciso que o usuário confira com quem entende.

#### De quem é o código

- **A lei do software.** O artigo 4 da Lei 9.609/1998, no texto da publicação original (página da Câmara dos Deputados, lida em 12/11/2026), diz que, salvo estipulação em contrário, os direitos sobre o programa desenvolvido durante contrato ou vínculo estatutário “expressamente destinado à pesquisa e desenvolvimento”, ou em que a atividade da pessoa seja prevista ou decorra da natureza dos encargos, pertencem ao empregador, ao contratante ou ao órgão público. O parágrafo 2 deixa com a pessoa o programa gerado sem relação com o vínculo e “sem a utilização de recursos, informações tecnológicas, segredos industriais e de negócios, materiais, instalações ou equipamentos” da outra parte. O parágrafo 3 aplica o mesmo tratamento a “bolsistas, estagiários e assemelhados”. O artigo 3 diz que o programa pode ser registrado a critério do titular. Não conferi se o texto foi alterado depois (a conferir).
- **Um exemplo de universidade.** A cartilha do CTIT da UFMG sobre programas de computador (lida em 12/11/2026) segue essa lógica: a universidade é titular dos direitos econômicos quando o programa nasce no vínculo, em atividade de pesquisa e desenvolvimento ou prevista nele; a pessoa continua autora, e o direito moral de paternidade é inalienável. Não achei nela se é preciso consultar a universidade antes de escolher uma licença aberta, e as regras de outra instituição podem ser diferentes (a conferir).
- **O que isso significa para o PlotFast** (dedução minha). Se o usuário tem vínculo com uma instituição (bolsa, estágio, emprego, cargo público) e o programa nasce da pesquisa dele ou usa a estrutura dela, a instituição pode ser titular dos direitos econômicos. Nesse caso, abrir o repositório, escolher a licença ou vender passa por ela. O `PlotFast.html` e os documentos do Projeto podem estar na mesma situação. Sem vínculo e sem uso de recursos, o titular é o próprio usuário, e quem mais escrever código é titular do que escreveu até ceder ou licenciar.
- **O que levar à conversa com o núcleo de inovação ou a assessoria jurídica:** o tipo de vínculo e a fonte de financiamento (o contrato de bolsa ou de projeto pode ter cláusula de propriedade intelectual, a conferir); onde e com que equipamento o código foi escrito; se os testes usam dados de laboratório; a intenção (código aberto, versão comercial ou as duas); e o que a instituição exige para publicar. A Lei de Inovação (10.973/2004) trata dos núcleos de inovação e do que a instituição pode fazer com as criações; não li o texto (a conferir).
- **Nome e marca.** A licença do código não dá direito sobre o nome “PlotFast”. A política de uso do nome por forks e módulos de terceiros, e se vale registrar a marca, ficam como pendência (a conferir).

#### Que licença

**Recomendo a Apache-2.0 para o código, salvo se o usuário quiser impedir versões fechadas, caso em que a GPL-3.0 é a alternativa; e, antes de qualquer uma, a conversa com a instituição, se houver vínculo.** A Apache-2.0 deixa abertas as duas portas (uso livre em pesquisa e uma versão comercial depois), traz a concessão expressa de patentes e não restringe os módulos de terceiros. O custo é que qualquer pessoa pode fazer uma versão fechada a partir do código aberto. A tabela usa a página choosealicense.com (lida em 12/11/2026).

| Caminho | O que a licença faz | Efeito no plano |
| --- | --- | --- |
| Permissiva com patentes (Apache-2.0) | Permite uso, modificação e redistribuição, inclusive em produto fechado; exige manter os avisos de direitos e de licença; traz concessão expressa de patentes de quem contribui | Compatível com a exigência de licença OSI do JOSS; deixa a versão comercial possível; a lista de licenças permitidas da seção 19 vale como está |
| Permissiva curta (MIT) | O mesmo efeito prático, em texto curto, sem a concessão expressa de patentes | Igual à anterior; o risco de patentes fica menos explícito (dedução minha) |
| Copyleft forte (GPL-3.0) | Quem distribui uma versão modificada tem de oferecer o código completo sob a mesma licença | Impede versões fechadas de terceiros; uma versão comercial fechada só seria possível se o usuário fosse titular de todo o código (dedução minha); a lista de pacotes proibidos da seção 19 precisa ser refeita |
| Copyleft de rede (AGPL-3.0) | Como a GPL, e o uso por rede conta como distribuição | Para um programa de desktop muda pouco em relação à GPL; pesa só se o PlotFast virar serviço na web (dedução minha) |
| Código fechado | Sem licença aberta; o uso é regido por um termo de uso | Fora do JOSS e dos módulos de terceiros abertos; o repositório público fica só com issues, documentação e releases; o Pages para negócio pede reavaliação (“Repositórios e organização”) |

- **Arquivos e verificação.** `LICENSE` na raiz com o texto completo; o identificador SPDX no campo `license` de `Cargo.toml`, dos `package.json` e do `manifest.json` de cada módulo, e a CI confere que são o mesmo; `THIRD_PARTY.md` com o aviso de cada dependência empacotada, a partir do SBOM (seção 19). Se a decisão 2 mudar, a lista de licenças permitidas e proibidas da seção 19 muda junto (dedução minha).
- **Referências de estudo.** ccfit2 (GPL-3.0), Veusz e Profex (GPL) e xylib (LGPL) servem para estudar (seção 3). Nenhum código deles entra, qualquer que seja a licença do PlotFast; a regra está no `CLAUDE.md`.
- **Documentação e dados sintéticos.** Podem ter licença própria, como as da Creative Commons (a conferir); o `LICENSE` do código não cobre dado de terceiros, que não entra no repositório aberto.

#### Contribuições

**Recomendo não exigir nada até a primeira contribuição de fora e, então, o DCO; a escolha por CLA fica ligada a uma versão comercial (decisão 9).**

- **DCO.** A página da Linux Foundation (lida em 11/11/2026) descreve o Developer Certificate of Origin: quem envia o commit declara, com a linha `Signed-off-by` (o comando `git commit -s` a acrescenta), que tem o direito de enviá-lo sob a licença do projeto. A mesma página diz que o DCO não é contrato nem licença. Com a licença de entrada igual à de saída, relicenciar depois pode exigir o consentimento de quem contribuiu (dedução minha). O Claude Code não assina o DCO: assina quem envia (dedução minha), e como o DCO trata código escrito com ajuda de IA é a conferir.
- **CLA.** Um acordo de licença do contribuidor permite ao projeto relicenciar, o que importa se a seção 24 escolher uma versão comercial. Não li as ferramentas nem os modelos (a conferir).
- **Perfis de instrumento de laboratórios e fabricantes** (dedução minha). O perfil é código novo, escrito por quem contribui, sem trechos de SDK, de biblioteca ou de documentação restrita do fabricante e sem código de pacote proibido (seção 19). Amostra de fabricante só entra no repositório aberto com autorização escrita para redistribuir; sem ela fica no repositório privado (seção 19) e o leitor aparece como “sem amostra” ou “experimental” (seção 7). Arquivo de laboratório de terceiros só com anonimização e consentimento do dono. Se um formato fechado só puder ser entendido por engenharia reversa, a legalidade depende do contrato e da lei, e eu não a li (a conferir antes).

### Migração do HTML

O PlotFast.html fica como versão leve (seção 2) e ganha um repositório próprio, `plotfast-html`. O que a pasta do projeto tem hoje, conferido em 12/11/2026: o `PlotFast.html` (cerca de 3,3 MB, com o título “PlotFast — IV · TG-DTA · XRD · Magnetismo”), `src/` (35 arquivos JavaScript e a pasta `vendor/`), `tests/` (55 scripts `.cjs`, 21 scripts `.py`, 29 `.json` e a pasta `fixtures/`) e `tools/`.

- **Primeiro commit e tag.** Na cópia que acessei não há pasta `.git`, então o primeiro commit é o estado congelado; se o usuário tem histórico do Git na pasta original, ele entra no lugar (a conferir com o usuário). O arquivo não traz um número de versão do app: só uma cadeia `1.1.0-weights`, que não parece ser a versão do app (dedução minha). A tag é `frozen-AAAA-MM-DD`, com a data em que o usuário declara o congelamento (dedução minha).
- **O que o HTML carrega de terceiros** (busca por avisos de licença no arquivo e leitura de `src/vendor/`, em 12/11/2026): o Plotly, pedido por `<script src>` ao endereço `cdn.plot.ly`, com a versão no próprio endereço; o COBYLA, extraído do `nlp.js` do JSXGraph (licença dupla, MIT ou LGPL) e guardado em `src/vendor/` com o texto da licença MIT e um registro de origem (`cobyla-provenance.json`, com o commit, o hash do original, a licença MIT e as adaptações); dentro dele, o jcobyla (MIT), que remete ao código Fortran de Powell; o ml-matrix e pacotes pequenos de apoio (MIT, com os avisos dentro do arquivo); e o módulo C++ compilado com Emscripten (código próprio, `createPlotFastCpp`). O Plotly é MIT, segundo a página do pacote plotly.js-dist no npm, lida em 29/11/2026 (apêndices H.3 e H.8); a cadeia do jcobyla até o Fortran original eu não conferi (a conferir).
- **O hábito do `vendor/` passa para o desktop.** Cada trecho de terceiros em `third_party/` traz o texto da licença e um registro de origem com commit, hash e adaptações, como o `cobyla-provenance.json` (dedução minha).
- **Dependência de rede.** Como o Plotly vem do CDN, a versão leve só abre sem internet se o navegador já tiver o arquivo em cache (dedução minha). O desktop é empacotado com o app (seção 4) e não depende de um CDN (dedução minha).

**Antes de abrir o repositório** (se a decisão 2 e a instituição permitirem), quatro conferências:

1. `.gitignore` para `__pycache__/` e `*.pyc`, que hoje estão em `tests/`.
2. Rever `tests/fixtures/colecole-txt/`: são dois arquivos de texto com curvas de Cole-Cole teóricas (colunas `Xprim_Theo` e `Xsec_Theo`) e nome de um composto (`DyKfox_AC1000Oe_CCP_.txt` e `DyKfox_CCP_.txt`). Se não forem do usuário, ou se ele não puder publicá-los, vão para o `plotfast-test-data` (privado) e o teste passa a pular quando faltarem.
3. Os scripts `tests/*.py` importam o ccfit2 (GPL-3.0) como oráculo (`audit_ccfit2.py`, `compare_ccfit2.py` e `field-bootstrap-reference.py`). Importar um pacote não copia o código dele, mas os `.json` com as saídas guardadas precisam de origem clara (a conferir).
4. `THIRD_PARTY.md` do HTML com os avisos listados acima (dedução minha).

- **Código do HTML reaproveitado pelo desktop** entra por PR própria que cita o commit de origem do `plotfast-html`. Os `tests/*.cjs` viram casos dourados (seção 19), com o commit e o hash do arquivo de origem gravados em cada caso. As partes de terceiros mantêm os avisos de licença (dedução minha).
- **Correções no HTML.** Só as críticas (S1 e S2, seção 19). Se o erro também existe no desktop, abre-se uma issue em cada repositório ligando as duas, e a correção do HTML não espera a do desktop (dedução minha).
- **Fim de vida.** Quando o desktop cobrir tudo, o repositório do HTML é arquivado, o que o deixa somente leitura (dedução minha; não li a página do GitHub sobre arquivar).

### Implantação inicial (Q0): o que eu preparo e o que só você faz

A implantação inicial é a primeira parte do marco Q0 (seção 19). A ordem importa: abrir o repositório ou ligar as releases imutáveis cedo demais não tem volta fácil. Na tabela, “Claude” é o que eu escrevo e entrego como arquivos (e abro como PR, se o usuário anexar o repositório à sessão e autorizar o acesso); “Usuário” é o que depende da conta ou de um segredo dele e que eu não faço por ele.

| Passo | O que fazer | Quem | Depende de |
| --- | --- | --- | --- |
| 1 | Conversa com a instituição, se houver vínculo (“De quem é o código”) | Usuário | Nada |
| 2 | Criar a organização, ligar o 2FA, guardar os códigos de recuperação fora do computador de trabalho e convidar o segundo proprietário | Usuário | 1 |
| 3 | Criar `plotfast-test-data` (privado), `plotfast` (privado até a abertura) e um repositório descartável para o spike 5 | Usuário | 2 |
| 4 | Ajustes da tabela de “Segurança do repositório e dos fluxos”: token só de leitura, varredura de segredos, ambientes `release` e `pages`, Pages publicado por Actions. Eu entrego a lista exata de campos a conferir na interface | Usuário | 3 |
| 5 | Pacote de arranque: `README.md`, `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `CLAUDE.md`, `CITATION.cff` (sem os autores), `.github/` (formulários, modelo de PR, `CODEOWNERS`, `dependabot.yml`, workflows), `release-please-config.json`, `.release-please-manifest.json`, `deny.toml`, `tools/` e o esqueleto de `docs/` com o modelo de ADR e os ADRs da Fase 0 | Claude | 1 e 2 (a licença) |
| 6 | Enviar o pacote por PR; ligar o ruleset de `main` e das tags só depois de o job `static` rodar uma vez, porque uma verificação obrigatória que nunca rodou trava a PR | Os dois | 4 e 5 |
| 7 | Criar os rótulos e os marcos com o script de `tools/` | Os dois | 6 |
| 8 | Spike 5 no repositório descartável: release-please com tag por módulo, release em rascunho, imutabilidade, Zenodo e lockfile de workflows; o resultado vira ADR | Os dois | 3 |
| 9 | Chaves de assinatura do atualizador e dos módulos: gerar fora do repositório, guardar duas cópias offline, pôr a chave pública no repositório e a privada no ambiente `release` (procedimento na seção 21). Segredo nunca passa por conversa nem por documento | Usuário | 4 |
| 10 | Ligar as releases imutáveis e, se a decisão 8 mandar, o Zenodo | Usuário | 8 |
| 11 | Abrir o repositório `plotfast` (lista abaixo) | Usuário | 1, 5 e 6 |
| 12 | Primeira entrada do diário, resumo do plano no Projeto PlotFast do Claude e primeiro espelho | Os dois | 11 |

**Enquanto o repositório for privado**, a página de regras de ramo (lida em 11/11/2026) diz que os rulesets em repositório privado só existem nos planos Pro, Team e Enterprise Cloud. No plano gratuito, a regra “nada entra sem PR e CI verde” vale por convenção até a abertura, e o plano só passa a confiar na CI depois de ligar o ruleset (dedução minha).

Lista de abertura do `plotfast`:

1. Titularidade conferida e licença decidida (decisão 2), com `LICENSE` e `THIRD_PARTY.md` no lugar.
2. Histórico inteiro varrido por segredos e por dados de terceiros (extensões de dados brutos, nomes de gente de fora, caminhos pessoais), e não só o último commit. Se algo aparecer, o histórico é reescrito antes de abrir, porque depois a limpeza é muito mais difícil (dedução minha).
3. `SECURITY.md` com o canal de relato privado; se esse recurso existe em repositório novo é a conferir.
4. Ruleset de `main` e das tags ativo, e CI verde no `main`.
5. Formulários de issue, modelo de PR, rótulos e marcos criados.
6. `CITATION.cff` com os autores, a afiliação e o ORCID que o usuário informar.
7. Na abertura, conferir numa janela anônima que o repositório não mostra nada do `plotfast-test-data` e que a página de issues abre os formulários.

### Decisões do usuário (seção 20)

São 12 decisões, todas com um padrão recomendado. O usuário confirma por aqui, como combinado, e a seção 24 reúne as de todo o plano.

| # | Decisão | Opções | Recomendação | Quando |
| --- | --- | --- | --- | --- |
| 1 | Organização e proprietários | Organização nova própria; organização da instituição; conta pessoal | Organização nova, com dois proprietários, a menos que a instituição exija a dela | Passo 2 |
| 2 | Visibilidade e licença | Público com Apache-2.0, MIT ou GPL-3.0; código fechado | Público com Apache-2.0, depois da conversa com a instituição, se houver vínculo | Antes do passo 11 |
| 3 | Monorepo ou um repositório por módulo | Monorepo; um repositório por módulo oficial | Monorepo, reavaliado na Fase 7 | Q0, em ADR |
| 4 | Idioma do repositório | Tudo em português; tudo em inglês; documentos em português e código em inglês | A terceira: documentos em português; código, identificadores, resumos de commit e changelog técnico em inglês | Q0 |
| 5 | Commits assinados e aprovações | Assinatura obrigatória ou opcional; 0 ou 1 aprovação | Assinatura opcional e 0 aprovações com um só mantenedor; 1 aprovação quando houver dois | Q0; rever com a segunda pessoa |
| 6 | Automação das versões | release-please; Changesets; git-cliff com scripts | release-please, confirmado no spike 5 | F0-5 |
| 7 | Idiomas das notas de versão | Três idiomas sempre; português e inglês nas versões sem erro científico | Três idiomas sempre, até o trabalho pesar | Primeira release |
| 8 | Zenodo e JOSS | Só `CITATION.cff`; também Zenodo; também JOSS | `CITATION.cff` desde a primeira versão pública; Zenodo depois do spike 5; JOSS só depois de seis meses de repositório aberto e do primeiro módulo em Q2 | Spike 5 e depois |
| 9 | DCO ou CLA | Nada; DCO; CLA | Nada até a primeira contribuição de fora, depois DCO; CLA só com versão comercial | Primeira contribuição |
| 10 | Como o HTML é publicado | Arquivo nas releases do `plotfast-html`; página no Pages; os dois | Os dois, enquanto o HTML for gratuito (o Pages não é para negócio) | Abertura do `plotfast-html` |
| 11 | O plano e os documentos da fase do HTML no repositório | Só índice e resumos; documentos completos depois de revisão; nada | `docs/plan/` com o plano e, em `docs/legacy-html/`, índice e resumos; os documentos completos só depois de o usuário revisar o que há de dado de terceiros | Q0 |
| 12 | Quem aprova o ambiente `release` | O próprio mantenedor; uma segunda pessoa; impedir a auto-aprovação (a conferir) | O próprio mantenedor, com a lista da PR, enquanto for um só; segunda pessoa e regra contra a auto-aprovação quando houver | Passo 4 |

### Pendências de conferência (seção 20)

O que a seção deixou como “a conferir”, por tema. Os itens do spike 5 saem do ensaio; os outros, de leitura da documentação ou de pergunta a quem entende.

- **release-please.** Se cria a release como rascunho e com tag por pacote; se os caminhos de `extra-files` são relativos ao pacote; como o `Cargo.lock` acompanha a versão; se o tipo `rust` atualiza o `Cargo.toml` sem a anotação; como os arquivos de um commit são ligados a cada pacote; qual é o token mais restrito que funciona (pessoal ou de um GitHub App). Tudo no spike 5.
- **Zenodo.** Os tipos de DOI (por versão e do conjunto); como trata rascunhos e pré-lançamentos; se dá para filtrar por tag; se guarda os arquivos anexados ou só o código da tag.
- **Releases imutáveis e atestados.** Quais planos e visibilidades de repositório aceitam o recurso; como ele convive com o rascunho do release-please; a documentação dos atestados de procedência do build.
- **Dependabot e Actions.** As colunas de atualização de versão e de segurança por ecossistema; o tratamento dos workspaces do pnpm; o formato, a cobertura e a atualização do lockfile de workflows, e a data de disponibilidade, que as fontes divergem; a configuração que limita as Actions permitidas.
- **Regras do repositório.** O que o GitHub assina no commit de squash e como isso conversa com “exigir commits assinados”; se os rulesets de envio (extensões e tamanho de arquivo) valem em repositório público no plano gratuito; se o autor pode aprovar a própria PR e a própria implantação; o comportamento das verificações obrigatórias com fluxos filtrados por caminho.
- **Issues, projetos e comunidade.** Os limites dos formulários de issue; os Projects e suas automações; o Discussions; os locais aceitos para o `SECURITY.md`; o relato privado de vulnerabilidades em repositório novo.
- **Commits e changelog.** A especificação completa do Conventional Commits (li só o índice); commitlint e Actions de título semântico; Changesets e git-cliff; como o GitHub trata o trailer `Co-Authored-By`.
- **Contribuições e titularidade.** As ferramentas e os modelos de DCO e de CLA; como o DCO trata código escrito com ajuda de IA; a Lei 10.973/2004 e as alterações posteriores da Lei 9.609/1998; as cláusulas de propriedade intelectual do contrato de bolsa ou de projeto; a política de uso do nome e o registro da marca; a licença da documentação.
- **Segurança e cópias.** O que o log de auditoria registra no plano gratuito; a página oficial de remoção de dados sensíveis; como exportar issues e PRs; a varredura de segredos e a proteção de envio em repositório público; o uso do Pages por um projeto comercial.
- **HTML.** O histórico do Git da pasta original; a origem dos dados de `tests/fixtures/` e dos `.json` com saídas do ccfit2; a cadeia do jcobyla até o Fortran de Powell (a licença do Plotly já está lida: apêndice H.3).
- **Claude Code.** Hooks e configurações que garantam as regras do `CLAUDE.md`; testar os padrões do plano (a sintaxe foi lida em 01/12/2026) em `.claude/rules/` com a chave `paths`.

As seções 21 a 25 (distribuição e atualização, roadmap, riscos, decisões do usuário e apêndices) estão na segunda aba: Plano (parte 2) — seções 21 a 25.
