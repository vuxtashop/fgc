# FGC Viagens — Blueprint do Produto (v2.0)

## Proposta de Valor
Unir a familiaridade e velocidade visual de uma planilha Excel de excursões (`Viagens_FGC.xlsx`) com a confiabilidade, automação e inteligência de uma plataforma web moderna hospedada no Firebase App Hosting.

## Pilares Principais
1. **Planilha Viva da Viagem**: Resumo fixo à esquerda (contagem regressiva, quadro de vagas, financeiro ao vivo, tabela de preços e faixas etárias) + grade de passageiros editável em 1 clique à direita.
2. **Zero Redigitação (Import/Export Excel + Reaproveitamento)**:
   - Importação direta de abas `Clientes` e viagens do `Viagens_FGC.xlsx` com paridade financeira exata;
   - Cadastro rápido de cliente sem sair da viagem;
   - Sugestão automática de familiares/acompanhantes vinculados em 1 clique;
   - Reaproveitamento direto de fornecedores cadastrados em `/parceiros`.
3. **Alta Customização**:
   - Tarifa Adulto, Criança (com idade limite automática), Desconto em R$, Cortesia (`G`) ou Valor Personalizado por passageiro;
   - Valor individual de Hotel e Seguro Viagem por faixa etária (cobrado x custo real da seguradora);
   - Custos adicionais fixos ou variáveis por passageiro.
4. **Logística Visual de Assentos**:
   - Mapa interativo de 1 ou vários ônibus com clique-para-trocar, trava de poltrona, padrões de numeração `1-2 | 4-3` ou `1-2 | 3-4` e alocação inteligente mantendo grupos/famílias juntos e priorizando PCD/idosos.
5. **Relatórios, Listas e IA**:
   - Recibos PDF (individuais e por família), Lista de Presença, Lista de Seguro, Aniversariantes, Mapa de Ônibus, Relatório Financeiro, Relatórios Estratégicos e Consultoria/Planejamento com Gemini 2.5 Flash.

## Documentação de Contexto
- [Arquitetura e Funcionamento](./ARQUITETURA_E_FUNCIONAMENTO.md)
- [Auditoria e Correções](./AUDITORIA_E_CORRECOES.md)
- [Firestore e Firebase App Hosting](./FIRESTORE_E_APPHOSTING.md)
- [Guia do Usuário (Excel → Sistema)](./GUIA_DO_USUARIO_FGC.md)