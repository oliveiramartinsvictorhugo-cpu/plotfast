# Política de Segurança — PlotFast Desktop

## Relato de vulnerabilidades (canal privado)

**Não abra uma issue pública para falhas de segurança.** Use o canal privado de
aviso de segurança do GitHub:

- https://github.com/<org>/plotfast/security/advisories/new

> O endereço acima depende de o recurso "Private vulnerability reporting" estar
> ligado nas configurações do repositório — a conferir na abertura do
> repositório (passo do marco Q0). Até lá, combine o canal privado com o
> mantenedor.

Ao relatar, inclua: versão do app, módulo e motor nativo (menu
Ajuda → Copiar informações da versão), passos para reproduzir e o impacto
esperado. **Não envie dados de terceiros nem de pessoas**: use entrada mínima,
anonimizada ou sintética.

## Escopo

Esta política cobre o aplicativo `PlotFast Desktop`, seus módulos oficiais e o
motor nativo em C++. O protótipo legado `plotfast-html/PlotFast.html` está
congelado e tem repositório próprio.

Interessam especialmente:

- Execução de código a partir de arquivo de projeto ou de módulo adulterado.
- Falhas na verificação de assinatura/hash de módulos ou do atualizador.
- Vazamento de dados do usuário (arquivos locais, caminhos, credenciais).
- Qualquer requisição de rede fora da lista fechada permitida.

## Versões com suporte

Enquanto não há versão pública (estado pré-Q0), não há faixa de versões com
suporte formal. A tabela será preenchida na primeira release:

| Versão | Suporte |
| --- | --- |
| (nenhuma versão pública ainda) | — |

## Resposta a exposição de segredo ou dado de terceiros

Se um segredo ou dado de terceiros for parar no repositório, o procedimento é
(resumo da Seção 20 do plano):

1. **Conter na hora:** revogar e girar o segredo antes de tudo; tirar o dado de
   terceiros do ramo principal, das PRs e das releases.
2. **Medir a exposição:** desde quando e quem pôde ver.
3. **Limpar o histórico** quando couber (ex.: `git filter-repo`) e pedir ao
   suporte do GitHub a limpeza de caches.
4. **Avisar** o dono do dado por escrito; para chave de assinatura, emitir aviso
   S1 e nota no site.
5. **Registrar** uma entrada no diário e um ADR curto: o que falhou e qual
   verificação passa a existir.

## Boas práticas do projeto

- Actions de terceiros fixadas por SHA completo; `permissions: contents: read`
  por padrão nos workflows; segredos de lançamento só no ambiente `release`.
- Varredura de segredos e alertas do Dependabot ligados.
- Segredos, chaves e tokens nunca entram no repositório nem nos logs.
