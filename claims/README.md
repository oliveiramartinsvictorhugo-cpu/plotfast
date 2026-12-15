# claims/

Afirmações científicas exibidas ao usuário. Cada afirmação tem uma chave
`claim.*` e uma entrada em `claims/<módulo>.json`, com o oráculo e a evidência
que a sustentam (Seção 19).

Regra invariante (ver `AGENTS.md`):

- Sem oráculo e evidência validada, a afirmação aparece como `"não verificado"`
  no registro e no aplicativo. `"não verificado"` é um estado válido.
- Oráculos externos (`ccfit2`, `PHI`, `MAGPACK`, `EasySpin`, `Veusz`, `Profex`,
  `xylib`) geram referências independentes em `oracle/`, nunca empacotados e sem
  cópia de código.

Esqueleto no marco Q0: ainda sem afirmações.
