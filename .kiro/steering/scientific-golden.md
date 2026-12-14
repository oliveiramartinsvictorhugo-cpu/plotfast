---
inclusion: fileMatch
fileMatchPattern:
  - "golden/**/*"
  - "claims/**/*"
  - "oracle/**/*"
---

# Casos Dourados, Oráculos e Afirmações Científicas

- O valor esperado e a tolerância de um caso dourado só mudam em PR que traga a base explícita: derivação analítica, medida experimental autorizada ou hipótese documentada.
- Caso dourado novo nasce com `reviewedBy` vazio até a revisão de quem conhece o domínio científico. Se uma PR sair sem essa revisão, ela deve explicar o motivo.
- Nenhum comando ou script em lote pode sobrescrever valores esperados automaticamente: diferenças devem ser inspecionadas por uma pessoa.
- Nenhum dado de terceiros sem autorização: use apenas arquivos sintéticos ou com permissão escrita registrada em `datasets.json` (dados privados ficam fora do repositório aberto, em `plotfast-test-data`).
- Toda afirmação científica exibida ao usuário tem chave `claim.*` em `claims/<módulo>.json`. Sem evidência validada por oráculo, o estado permanece `"não verificado"`.
- Oráculos externos (`ccfit2`, `PHI`, `MAGPACK`, `EasySpin`) servem apenas para gerar referências independentes em `oracle/` (nunca empacotados no app e sem cópia de código).
