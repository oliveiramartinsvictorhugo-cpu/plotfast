# Como contribuir — PlotFast Desktop

Obrigado por contribuir. Este guia resume o fluxo de trabalho, as convenções de
commit e as invariantes que toda mudança respeita. As regras completas para
agentes de IA (Kiro.dev e OpenAI Codex) estão em [`AGENTS.md`](./AGENTS.md).

## Idioma

- **Conversa, documentação e diário:** português do Brasil.
- **Código, identificadores, títulos de commit e changelog técnico:** inglês.

## Fluxo de trabalho

1. Abra um ramo curto a partir de `main`: `feat/nmr-fft`, `fix/ir-baseline`,
   `spike/f1-1`, `docs/s20`, `adr/0007-rasterizador`, `chore/q0-bootstrap`.
2. Faça uma mudança lógica por PR, pequena (hipótese: até ~400 linhas alteradas,
   sem contar arquivos gerados e casos dourados). Mudança que toca a ciência não
   vem misturada com refatoração.
3. Para erro científico: primeiro o teste que falha (caso dourado novo), depois a
   correção.
4. Abra a PR usando o modelo (`.github/pull_request_template.md`) e marque só os
   itens que você realmente verificou.
5. A fusão é por *squash*; o título da PR vira a mensagem do commit.

> Enquanto o repositório for privado (plano gratuito), a regra "nada entra sem PR
> e CI verde" vale por convenção; depois da abertura ela passa a ser imposta pelo
> *ruleset* de `main`.

## Commits (Conventional Commits)

Formato: `tipo(escopo): resumo em inglês, no imperativo, até 72 caracteres`.

- **Tipos:** `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`,
  `chore`, `revert`.
- **Escopos:** um módulo (`plot`, `ir`, `tga`, `xrd`, `magnetism`, `nmr`, `epr`,
  `lum`, `drive`), um pacote (`core`, `ui`, `figures`, `fit`, `sdk`) ou
  `native`, `desktop`, `registry`, `ci`, `deps`, `docs`, `plan`, `golden`.
- **Rodapés quando valem:** `Numerical-Impact: none|changed`, `Severity: S1..S4`
  (só em correção), `Claim:`, `Spike:`, `Refs: #123`, `BREAKING CHANGE:`.
- Se a mesma entrada passa a dar outro número, o commit traz
  `Numerical-Impact: changed`, a gravidade e a linha do registro de validação.
- Sem dado de terceiros, nome de pessoa de fora nem caminho pessoal na mensagem.

## Invariantes do produto (nunca violar)

- **Massa e massa molar** são digitadas pelo usuário, nunca deduzidas.
- **Filtros de qualidade** nunca agem sozinhos: só avisam.
- **Erro ausente** é `"desconhecido"`, nunca zero.
- **Reversibilidade:** todo comando que altera dados ou figura tem inverso
  (desfazer e refazer), testado.
- **Afirmações científicas** precisam de chave `claim.*` e entrada em
  `claims/`; sem evidência, saem como `"não verificado"`.
- **Oráculos** (`ccfit2`, `PHI`, `MAGPACK`, `EasySpin`, `Veusz`, `Profex`,
  `xylib`) são referência de estudo e teste. **Nenhum código deles é copiado.**
- **Privacidade:** nenhum dado bruto de fabricante, planilha privada, nome
  pessoal ou segredo entra no repositório aberto. Dados reais privados ficam em
  `plotfast-test-data` (privado).
- **Licenças:** dependência nova só entra após a checagem (`cargo deny`, script
  de licenças do JS e `THIRD_PARTY.md`).

## Rigor epistêmico na escrita

- `"a conferir"` para o que não foi verificado; `"dedução minha"` para
  inferências; `"estimativa minha, sem medição"` para esforço sem medida.
- `"calculei"`, `"medi"`, `"verifiquei"` só para número ou teste realmente
  executado. Ler uma página é `"li"`.
- Não afirme certificação ou aprovação de terceiros sem evidência:
  `"não verificado"` é um estado válido.

## Verificações locais (previstas)

Ver os comandos no [`README.md`](./README.md). Em resumo, antes de abrir a PR:
lint + tipos (`static`), testes (`core`/`ui`), Rust (`cargo test`), motor nativo
(`native`) e licenças (`cargo deny check`).

## O que exige pedido explícito do usuário

- Contatar fabricantes ou terceiros.
- Editar `plotfast-html/PlotFast.html` (protótipo congelado).
- Publicar releases ou mover tags.
- Mexer em segredos, chaves de assinatura ou regras do repositório.

## Licença da contribuição

Ao contribuir, você concorda que sua contribuição é licenciada sob a
[Apache-2.0](./LICENSE), conforme a Seção 5 da licença. Um mecanismo de DCO/CLA
poderá ser adotado na primeira contribuição externa (decisão 9 do plano).
