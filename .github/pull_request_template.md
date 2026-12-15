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
