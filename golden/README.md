# golden/

Casos dourados: entradas com o valor esperado, a tolerância e a **base** dela
(derivada, medida ou hipótese). São a referência numérica do projeto (Seção 19).

Regras (ver `AGENTS.md` e a futura regra de pasta):

- Valor esperado e tolerância só mudam em PR que traga a base; o commit leva
  `Numerical-Impact: changed` quando o número muda.
- Caso novo nasce com `reviewedBy` vazio até a revisão de quem conhece o domínio.
- Nenhum comando "atualize tudo" sobrescreve valores esperados em lote: a
  diferença é gerada por script e lida por uma pessoa.
- Nenhum dado de terceiros: só arquivos sintéticos ou com autorização registrada.

Casos sintéticos iniciais de `FitRequest`/`FitResult` ficam em [`fit/`](./fit/)
e são descritos e validados pelo `fit/README.md` e `fit/check.mjs`.
