# Problemas Conhecidos, Lacunas e Riscos Ativos

> Última atualização: **14/12/2026** (auditoria inicial do projeto)

## 1. Estado do Repositório e Infraestrutura (Pré-Q0)
- **Código desktop ainda inexistente:** O projeto ainda não possui Git inicializado, `package.json`, `Cargo.toml`, `CMakeLists.txt` nem pipelines de CI. Os comandos previstos em `AGENTS.md` e no Apêndice C só serão validados ao concluir o marco Q0.
- **ADRs pendentes de criação:** Nenhuma decisão foi materializada em `docs/adr/` ainda; os arquivos serão gerados na implantação do repositório (Seção 20).

## 2. Riscos Técnicos Abertos (para validar na Fase 0)
- **Motor gráfico próprio (Spike 1):** O protótipo de decimação Canvas + quebra de eixo da Seção 26 foi medido apenas em Chromium sem GPU (100k–5M pontos). Ainda **não** foi testado nos webviews reais do Tauri (**WebView2** no Windows, **WKWebView** no macOS e **WebKitGTK** no Linux).
- **WebGL e aceleração no Linux (Spike 2):** O WebKitGTK apresenta histórico de fragilidade com WebGL; o plano adota Canvas 2D sem WebGL como caminho comum, mas o desempenho precisa ser medido na Máquina A e nos três webviews.
- **Texto científico determinístico (Spike 1d):** Subscritos/sobrescritos via `<tspan>` e rasterização via `resvg`/`usvg` (para PNG/TIFF) ainda dependem de teste cruzado entre os três sistemas operacionais.

## 3. Pendências Externas / Jurídicas (Dependem do Usuário)
Conforme o Apêndice K.5 da Parte 2 do plano:
- Conversa institucional sobre titularidade do código (decisão `24.1`) e respostas às nove perguntas jurídicas (decisão `23.1`).
- Envio de pedidos de amostras de dados reais a fabricantes (modelos no Apêndice A; agentes de IA **não** enviam contatos).
- Inscrição no Apple Developer Program e definição de assinatura no Windows (SignPath Foundation ou certificado OV).
