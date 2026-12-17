# Memória de Preferências do Usuário — PlotFast Desktop

> **Regra obrigatória:** Consulte este arquivo antes de tomar decisões de interface, arquitetura, fluxo de trabalho ou escopo. **Preferências explicitamente declaradas nunca devem ser descartadas ou alteradas silenciosamente.** Caso uma nova orientação conflite com uma anterior, registre a nova como vigente e preserve a anterior na seção de histórico.

---

## 1. Preferências Explicitamente Declaradas (Vigentes)

### Comunicação e Fluxo de Trabalho com IA
- **Idioma:** Conversar e escrever documentação/diário em **português do Brasil**; código, identificadores, commits (*Conventional Commits*) e termos técnicos em **inglês**.
- **Passo a passo claro:** O usuário prefere instruções práticas em etapas sequenciais, com comandos exatos de Git para rodar e **prompts prontos para copiar e colar** quando estiver operando outros agentes (Kiro ou Codex).
- **Uso híbrido e intercambiável (Kiro + Codex):** O projeto utiliza **Kiro.dev (Student Plan)** e **OpenAI Codex (ChatGPT Plus)**. Caso os créditos ou cotas de um acabem, o outro **deve assumir integralmente suas funções** sem perda de continuidade (ativado em 16/12/2026 quando os créditos do Kiro chegaram a ~20 restantes).
- **Economia de contexto/cota:** Manter o modelo do Codex em `GPT-6-Luna-medium` por padrão, subindo para modelos mais pesados (`Sol` / `Astra`) apenas em tarefas visuais amplas ou refatorações complexas.
- **Portabilidade de caminho:** Os agentes devem sempre checar o caminho atual da pasta do projeto antes de executar comandos, pois o repositório pode mudar de diretório ou computador.
- **Gestão contínua pelo Coordenador:** O Agente Coordenador deve manter a visão global do projeto, planejar em etapas, revisar entregas criticamente e manter `coordinator/` atualizado continuamente.
- **Referências externas e autonomia criativa:** O usuário incentiva tomar como inspiração softwares consolidados (**Plotares** `https://plotares.com/`, **Origin**, **SciDAVIS**, **Plotly** e **Canva** para objetos) e conceder liberdade controlada para os agentes pesquisarem e sugerirem features úteis mesmo fora do escopo mínimo inicial, respeitando as invariantes científicas.

### Interface, Design e Experiência do Usuário (UX)
- **Fidelidade aos mockups visuais:** O usuário é autor dos mockups em `planejamento/mockup_visual/` (incluindo os `.dc.html` individuais e PNGs) e deseja que a interface do desktop seja **visualmente fiel aos mockups** (cores, espaçamentos, ícones vetoriais limpos, *hotbar*, Inspetor, tela Início), podendo reutilizar livremente o design/código dos mockups desde que respeite o plano.
- **Scroll em todas as abas:** Todas as abas (`Início`, `Tabela`, `Gráfico`, `Análise/Ajuste`, `Inspetor`) precisam ter rolagem adequada para que nenhuma função fique fora da área visível.
- **Seleção e criação nativa de projetos:** O usuário não quer digitar caminhos manualmente; o app deve oferecer diálogo nativo para abrir projeto existente (`Escolher arquivo...`) e opção para criar um **novo projeto `.plotfast`** diretamente pelo PlotFast.
- **Arquivo único `.plotfast` limpo:** Ao fechar o projeto/app, os arquivos auxiliares `-wal` e `-shm` do SQLite devem ser consolidados para manter a pasta do usuário organizada com um único arquivo `.plotfast`.
- **Importação intuitiva e Tabela estilo Origin:**
  - Suportar arrastar/soltar, seletor de arquivo, colagem manual (com visual limpo) e **criação de tabela vazia para digitação direta** como no Origin.
  - Barra da Tabela sem poluição visual: usar **ícones vetoriais com tooltips descritivos** (nome da função, para que serve, como usar e exemplo).
  - Operações esperadas na Tabela: adicionar novas colunas, aplicar fórmulas individuais por coluna (ex.: `col(A) * 10`), excluir/ocultar e mover linhas/colunas.
- **Gráfico interativo, janelas dedicadas e Inspetor avançado (atualizado em 17/12/2026):**
  - **Organização em janelas/diálogos dedicados (estilo Plotares / SciDAVIS):** Em vez de amontoar formulários no Inspetor, abrir janelas/diálogos organizados por função (ex.: gerenciador de quebras de eixo com lista/edição/exclusão; janela/galeria de famílias de gráfico; janela de configuração individual de eixos).
  - **Ferramentas de desenho interativas + Zoom:** Ao clicar em uma ferramenta (retângulo, seta, linha, texto, quebra de eixo), ela deve ficar **selecionada** para o usuário **puxar/desenhar diretamente no gráfico com o mouse** (escolhendo tamanho e direção), em vez de inserir um objeto pronto no clique. Incluir também **ferramenta de Zoom dedicada** (estilo Plotly/Origin).
  - **Seletor de famílias com prévia simulada real:** Ao abrir a lista/janela de famílias e passar o mouse sobre uma opção, exibir ao lado (estilo preview da barra de tarefas do Windows ou galeria do Plotares) descrição clara + **gráfico simulado real** (não apenas ícone vetorial abstrato).
  - **Quebra de eixo** acessível e intuitiva (arrastar com o mouse no gráfico + pop-up/guia visual explicando os passos + janela para listar, editar e remover quebras).
  - **Objetos manipuláveis estilo Canva:** Além de arrastar com o mouse, oferecer alças de redimensionamento, rotação, bloqueio, espessura, fonte, cor, estilo de borda e preenchimento (com/sem preenchimento).
  - **Personalização completa de eixos (estilo Origin/SciDAVIS):** Diferenciar **individualmente** os 4 eixos (superior, inferior, esquerdo, direito), editar fonte, tamanho, cor, orientação do texto (horizontal/vertical), subdivisões/ticks, e abrir a janela de configuração com **duplo clique no eixo**.
  - **Personalização de curvas/séries:** Incluir multiplicação de série por constante (além de cor, espessura, estilo, marcador, tamanho e deslocamento X/Y).
  - **Exportação PNG/SVG** salvando efetivamente o arquivo no disco via diálogo nativo (não apenas exibindo prévia).

### Decisões de Produto e Escopo Confirmadas
- **114 decisões da Seção 24:** Padrões recomendados aceitos em **08/12/2026**.
- **7 decisões da Seção 26 (`26.1` a `26.7`):** Padrões recomendados aceitos em **14/12/2026** (motor gráfico próprio sobre D3 sujeito ao Spike 1/gates, modo Barras em 4 leituras, Inspetor + layout acoplável, quebra de eixo nos eixos principais, 8 famílias, personalização gradual da hotbar e prazo de 22–36 meses a 20 h/semana).
- **Licença `MPL-2.0` para dependências transitivas:** Aprovada via `ADR-0004` em **15/12/2026** para destravar `cargo deny check` com Tauri/Eigen.
- **Protótipo legado (`plotfast-html/PlotFast.html`):** Mantido apenas como referência local; envio ao repositório `plotfast-html` no GitHub foi adiado para depois (`14/12/2026`).

---

## 2. Interpretações / Deduções de Trabalho (Não são ordens rígidas)
- *(Dedução)* Dividir alterações grandes da UI em etapas menores (como Etapa A e Etapa B) reduz erros e evita estourar o contexto dos agentes executores.
- *(Dedução)* Sempre testar alterações críticas de UI manualmente no `tauri dev` no Windows antes de mesclar `feat/f1-ui-plot` na `main`.

---

## 3. Histórico de Mudanças de Preferência
- **14/12/2026:** Plano original citava apenas `CLAUDE.md` / Claude Code → substituído pela adoção oficial de **Kiro.dev + OpenAI Codex** via `AGENTS.md` + `.kiro/steering/`.
- **16/12/2026:** Kiro atuava como executor principal e Codex como revisor → com os créditos do Kiro em ~20 restantes, o usuário aprovou a passagem integral da execução para o **Codex** até a renovação do ciclo mensal do Kiro.
