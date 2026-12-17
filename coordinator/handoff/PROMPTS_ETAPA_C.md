# Guia de Execução — Etapa C (UX, Ferramentas Interativas e Janelas Dedicadas)

> Criado em **17/12/2026** para execução no **OpenAI Codex** (recomendado: `GPT-6-Sol` ou `GPT-6-Astra`).

---

## 1. Preparação Recomendada para UI/Design no Codex

O principal motivo de o Codex errar detalhes visuais é editar CSS sem ver o resultado renderizado. Recomenda-se instalar estes dois recursos antes de rodar a Etapa C:

1. **Playwright MCP** (permite que o Codex abra o dev server, tire *screenshots* e inspecione a tela):
   ```powershell
   codex mcp add playwright -- npx -y @playwright/mcp@latest
   codex mcp list
   ```
2. **Skill de `frontend-design` no Codex (`~/.agents/skills/`):**
   ```powershell
   mkdir "$env:USERPROFILE\.agents\skills" -Force
   git clone https://github.com/vipulgupta2048/codex-skills.git "$env:TEMP\codex-skills"
   Copy-Item -Recurse "$env:TEMP\codex-skills\frontend-design" "$env:USERPROFILE\.agents\skills\"
   ```
   *(Outros repositórios úteis de referência no GitHub: `openai/skills` e `muzimu217/ui-design-agent-kit`.)*

---

## 2. Salvar Estado Atual Antes de Começar

```powershell
cd C:\Users\CynthiaLopes\Desktop\plotfast_desktop
git add .
git commit -m "feat(ui,coordinator): complete Stage B and add persistent coordinator structure"
```

---

## 3. Prompts Prontos para o Codex (em 3 Rodadas Focadas)

### Prompt 1 — Etapa C1 (Ferramentas interativas por arraste + Zoom + Objetos estilo Canva)

```text
Verifique primeiro o diretório atual do projeto (`pwd`) e leia AGENTS.md, coordinator/memory/USER_PREFERENCES.md e coordinator/handoff/LATEST_SESSION.md.
Implemente a Etapa C1 em packages/ui, packages/figures e apps/desktop:

1. Ferramentas desenháveis no gráfico (não aplicar no clique do botão):
   - Ao clicar em Retângulo, Linha, Seta ou Texto na hotbar, a ferramenta apenas fica ATIVA/SELECIONADA (com cursor apropriado).
   - O usuário então clica e arrasta diretamente sobre a área do gráfico para definir posição, tamanho e direção do objeto (com prévia em tempo real durante o arraste), gravando o comando reversível ao soltar o mouse.
2. Ferramenta de Zoom dedicada:
   - Adicione ferramenta de Zoom na barra/hotbar (estilo Plotly/Origin): arrastar uma caixa no gráfico faz zoom na região, com opção de restaurar zoom no duplo clique ou botão "Resetar zoom".
3. Manipulação avançada de objetos (estilo Canva):
   - Ao selecionar qualquer objeto no gráfico, exiba alças visuais para redimensionar e rotacionar, além de controles no Inspetor (e mini-barra) para: espessura/largura de borda, cor da borda, estilo da borda (contínua/tracejada/pontilhada), preenchimento (com/sem preenchimento e cor/opacidade), fonte/tamanho/cor do texto, rotação (ângulo) e bloquear/desbloquear objeto (impede arraste/edição acidental).

Se o Playwright MCP estiver ativo, suba o dev server do frontend e valide visualmente as interações antes de concluir. Rode pnpm run typecheck, pnpm test e cargo test --workspace --locked, e atualize coordinator/handoff/LATEST_SESSION.md e docs/devlog/2026-12-17.md.
```

---

### Prompt 2 — Etapa C2 (Galeria/Preview de Famílias com gráficos simulados reais)

```text
Verifique o diretório atual do projeto (`pwd`) e leia AGENTS.md e coordinator/memory/USER_PREFERENCES.md.
Implemente a Etapa C2 em packages/ui, packages/figures e apps/desktop:

- Substitua o `<select>` atual de "Família" por um seletor visual rico ou janela/galeria dedicada (inspirada no Plotares e no preview da barra de tarefas do Windows):
  - Ao abrir a lista/janela de famílias e passar o mouse sobre qualquer tipo de gráfico (Linha, Dispersão, Degraus, Área, Barras, Barras de erro, Histograma 1D/2D, Box, Violino, Heatmap, Contorno, Q–Q, etc.), exiba imediatamente ao lado um painel de prévia com:
    1. Descrição clara do gráfico, quando usar e colunas esperadas;
    2. Um **gráfico simulado real** renderizado com dados sintéticos de exemplo (eixos, curvas/pontos/barras reais — não apenas um ícone abstrato).

Valide visualmente (com Playwright MCP se disponível), rode pnpm run typecheck, pnpm test e cargo test --workspace --locked, e atualize coordinator/handoff/LATEST_SESSION.md e docs/devlog/2026-12-17.md.
```

---

### Prompt 3 — Etapa C3 (Janelas dedicadas: Quebras de Eixo, Eixos estilo SciDAVIS + Duplo Clique, e Série × Constante)

```text
Verifique o diretório atual do projeto (`pwd`) e leia AGENTS.md e coordinator/memory/USER_PREFERENCES.md.
Implemente a Etapa C3 em packages/ui, packages/figures e apps/desktop, mantendo total liberdade para incorporar boas práticas de Plotares, Origin e SciDAVIS sem violar as invariantes de AGENTS.md:

1. Janela dedicada para Quebras de Eixo (estilo Plotares):
   - Ao clicar na ferramenta/botão de Quebra de Eixo (ou em "Gerenciar quebras"), disponibilize também uma janela/painel dedicado onde o usuário vê todas as quebras ativas (eixo, De, Até, posição %, marca, espaço), pode criar nova quebra, editar valores, alternar visibilidade ou excluir cada uma facilmente, além do guia visual interativo.
2. Janela dedicada de Eixos Individuais (estilo SciDAVIS) com Duplo Clique:
   - Adicione uma janela/diálogo organizado com abas independentes para cada eixo: **Inferior (X)**, **Superior (Top X)**, **Esquerdo (Y)** e **Direito (Right Y)** — permitindo diferenciar totalmente um do outro (ex.: ligar/desligar eixo e ticks independentemente, escala, min/max, ticks principais/secundários, fonte, tamanho, cor e **orientação horizontal/vertical** do título e dos rótulos).
   - Fazer **duplo clique diretamente sobre qualquer eixo ou título de eixo no gráfico** deve abrir essa janela já na aba daquele eixo.
3. Melhorias nas Séries (Inspetor → Série):
   - Adicione campo para **multiplicar série por constante** (fator de escala visual/de apresentação ou expressão explícita reversível) além de cor, espessura, estilo, marcador, tamanho e offsets X/Y.

Valide visualmente, rode pnpm run typecheck, pnpm test e cargo test --workspace --locked, e atualize coordinator/planning/TASKS.md, coordinator/handoff/LATEST_SESSION.md e docs/devlog/2026-12-17.md.
```
