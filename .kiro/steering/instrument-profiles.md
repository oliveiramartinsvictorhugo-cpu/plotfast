---
inclusion: fileMatch
fileMatchPattern:
  - "modules/*/profiles/**/*"
---

# Perfis de Instrumento e Leitores de Fabricante

- **Nenhuma amostra real de fabricante entra no repositório aberto:** o perfil descreve apenas a estrutura/formato do parser; arquivos de teste reais ficam no repositório privado `plotfast-test-data`.
- Um leitor só recebe o status `"verificado"` após conferência com arquivo real autorizado; antes disso, permanece como `"sem amostra"` ou `"experimental"`.
- O nome do fabricante e do equipamento aparece apenas para identificar qual formato o leitor suporta, sem logotipos e sem sugerir endosso ou parceria.
- Massa e massa molar **nunca** são extraídas do nome do arquivo ou do cabeçalho do instrumento: o perfil deve ignorá-las como entrada automática e exigir digitação explícita do usuário.
