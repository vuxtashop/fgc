# Arquitetura e Funcionamento — FGC Viagens (v2.0)

Este documento descreve como cada módulo, cálculo e fluxo do sistema **FGC Viagens** funciona, servindo como referência viva de contexto técnico e de negócio.

---

## 1. Stack Tecnológica

| Camada | Tecnologia | Função |
|---|---|---|
| Framework Web | **Next.js 15.3.8 (App Router)** | Renderização híbrida (SSR + Client Components + Server Actions) |
| Linguagem | **TypeScript 5 (Strict)** | Tipagem estrita validada em build (`ignoreBuildErrors: false`) |
| UI & Estilo | **Tailwind CSS + Radix UI + Lucide Icons** | Interface acessível, responsiva e de alto contraste |
| Tipografia | **Plus Jakarta Sans + JetBrains Mono** | Leitura confortável e alinhamento tabular de valores monetários |
| Banco de Dados | **Cloud Firestore (Firebase JS SDK v11)** | Persistência em nuvem no projeto `fgc-trips` |
| Hospedagem | **Firebase App Hosting** | Build e deploy contínuo automático a partir da branch `main` |
| Planilhas Excel | **SheetJS (`xlsx`)** | Importação e exportação compatível com `Viagens_FGC.xlsx` |
| PDFs | **jsPDF + jspdf-autotable** | Recibos individuais/em grupo e listas de impressão |
| Gráficos | **Recharts** | Relatórios de lucratividade, ocupação e demografia |
| IA Generativa | **Genkit + Google Gemini 2.5 Flash** | Consultoria estratégica da viagem e planejamento de roteiros |

---

## 2. Estrutura de Diretórios Principais

```text
src/
├── ai/
│   ├── genkit.ts                  # Instância Genkit com gemini-2.5-flash
│   └── flows/
│       ├── trip-advisor.ts        # Consultor estratégico de viagens
│       └── trip-planner.ts        # Gerador de novas ideias de excursões
├── lib/
│   ├── types.ts                   # Modelos de domínio (Trip, TripClient, Client, Bus, Partner...)
│   ├── trip-calculations.ts       # FONTE ÚNICA DE VERDADE para todos os cálculos e alocação
│   ├── excel-fgc.ts               # Parser e exportador compatível com Viagens_FGC.xlsx
│   ├── receipt-pdf.ts             # Gerador tipado de recibos PDF (individual e grupo)
│   ├── utils.ts                   # Formatação BRL, CPF, normalização de texto e WhatsApp
│   └── firebase/
│       ├── config.ts              # Singleton Firebase + Firestore com ignoreUndefinedProperties
│       └── firestore.ts           # Server Actions CRUD + sanitização profunda + batch import
├── components/
│   ├── main-layout.tsx            # Navegação principal (bypass automático em rotas de impressão)
│   ├── page-header.tsx            # Cabeçalho padronizado
│   ├── excel-import-dialog.tsx    # Modal de importação de Clientes e Viagens do Excel
│   └── ui/                        # Primitivos Radix UI utilizados pelo app
└── app/
    ├── page.tsx                   # Painel Inicial (próxima viagem, compromissos, saldos em aberto)
    ├── viagens/
    │   ├── page.tsx               # Listagem de viagens + Importar/Exportar Excel
    │   ├── nova/                  # Criação de viagem (com pré-preenchimento vindo da IA)
    │   └── [id]/
    │       ├── page.tsx           # Server Component (force-dynamic) com hidratação de clientes
    │       ├── components/
    │       │   ├── trip-page-content.tsx      # Orquestrador de 4 abas (padrão: Planilha)
    │       │   ├── trip-summary-sidebar.tsx   # Painel resumo fixo estilo Excel (esquerda)
    │       │   ├── trip-spreadsheet.tsx       # Planilha Viva FGC com edição em 1 clique
    │       │   ├── bus-seat-planner.tsx       # Frota + Mapa Visual Interativo de Poltronas
    │       │   ├── trip-costs-panel.tsx       # Hotel, Parceiros (reuso) e Gastos Adicionais
    │       │   ├── trip-financial-panel.tsx   # Resumo financeiro, extrato e central de listas
    │       │   └── edit-trip-form.tsx         # Edição completa dos metadados da viagem
    │       ├── lista-presenca/    # Lista de presença/embarque agrupada por família
    │       ├── lista-onibus/      # Mapa de poltronas pronto para impressão
    │       ├── lista-seguro/      # Lista para seguradora (com cobrado x custo)
    │       ├── lista-aniversariantes/ # Aniversariantes do mês da viagem
    │       └── relatorio-financeiro/  # Fechamento financeiro imprimível
    ├── clientes/                  # Base global de passageiros + UnifiedClientForm
    ├── parceiros/                 # Catálogo de fornecedores (com PIX copiável e WhatsApp)
    ├── agenda/                    # Calendário (viagens, vencimentos, aniversários e lembretes)
    ├── relatorios/                # Gráficos de lucro, aderência e faixas etárias reais
    └── planejamento/              # Roteirista de excursões com IA
```

---

## 3. Motor de Cálculos Centralizado (`src/lib/trip-calculations.ts`)

Todas as telas (Dashboard, Cards de Viagem, Planilha Viva, Custos, Relatório Financeiro, Relatórios Estratégicos e Exportação Excel) consomem **exclusivamente** as funções puras de `trip-calculations.ts`, garantindo que os números batam 100% em qualquer página.

### 3.1. Status de Passageiro (Paridade com o Excel FGC)
- **`C` (`Confirmado`)**: Ocupa vaga no ônibus, entra na receita esperada, gera custo de hotel e custos variáveis.
- **`G` (`isCourtesy: true`)**: Cortesia. Ocupa vaga no ônibus, mas valor de passagem = `R$ 0` e custo de hotel = `R$ 0`.
- **`R` (`Reservado`)**: Ocupa vaga (garante assento) e gera previsão de hotel/custos variáveis, mas não entra na receita confirmada até virar `C`.
- **`I` (`Lista de espera`)**: Interessado. Não ocupa vaga no ônibus, não gera custo nem receita.
- **`X` (`Cancelado`)**: Libera vaga, assento, receita e custos.

### 3.2. Cálculo de Vagas
- **Capacidade (`busCapacity`)**: Soma das capacidades dos ônibus configurados em `trip.buses` (ou fallback `trip.maxReservations || 46`).
- **Vagas Ocupadas (`occupiedSeats`)**: `Confirmados Pagantes + Cortesias (não canceladas) + Reservados`.
- **Vagas Disponíveis (`availableSeats`)**: `max(0, busCapacity - occupiedSeats)`.
  > *Nota*: Na planilha antiga havia dupla subtração da cortesia (`B14 = B9 - B10 - B11 - B13`, onde `B10` já somava `C + G`). No sistema essa fórmula foi corrigida para refletir exatamente os assentos livres reais.

### 3.3. Regra de Preço por Passageiro (`getClientTotalValue`)
Ordem de prioridade (altamente customizável):
1. Se `isCourtesy === true` ou `reservationStatus === 'Cancelado'` → `0`
2. Se `customValue` estiver preenchido → `max(0, customValue - discount)`
3. Se `isHalfPrice === true` (marcado manualmente ou aplicado automaticamente quando `idade <= trip.childAgeLimit`) → `max(0, (halfPriceValue || estimatedValue / 2) - discount)`
4. Caso contrário (Adulto) → `max(0, estimatedValue - discount)`

### 3.4. Custo de Hotel por Passageiro (`getClientHotelValue`)
1. Se `isCourtesy` ou `Cancelado` ou `Lista de espera` → `0`
2. Se `client.hotelValue` estiver definido individualmente → usa o valor individual
3. Se `isHalfPrice` → usa `trip.childHotelValue` (padrão: metade de `trip.hotelValue`)
4. Caso contrário → `trip.hotelValue`

### 3.5. Seguro Viagem e Diferença de Seguro
Reproduz com exatidão as colunas `SEGURO` e `AFFINITY / PORTO` da planilha:
- Faixas etárias configuráveis por viagem (`trip.insuranceTiers`, ex: até 64 anos R$ 52,00 / 65 a 85 anos R$ 57,00).
- **`insuranceValue`**: Valor cobrado do passageiro (pode ser `0` se a agência absorver o seguro, como no caso de cortesias/proprietários).
- **`insuranceCost`**: Custo real pago à seguradora (ex: Affinity / Porto Seguro).
- **`Dif. Seguro`**: `Total Cobrado - Total Pago à Seguradora`.

### 3.6. Lucro Líquido Estimado (Saldo) e Caixa Atual
- **Custos Variáveis (`OtherCost.isVariable`)**: Calculados dinamicamente como `unitValue × payingForVariableCostsCount` (confirmados pagantes + reservados).
- **Custo Operacional Total**: `Hotel + Parceiros + Outros Custos (Fixos e Variáveis)`.
- **Saldo / Lucro Líquido Estimado**: `Receita Confirmados - Custo Operacional Total + Dif. Seguro`.
- **Saldo Atual em Caixa**: `Total Recebido dos Passageiros (viagem) - Total Já Pago a Fornecedores/Hotel`.

---

## 4. Relacionamentos, Grupos e Alocação de Poltronas

### 4.1. Hidratação em Tempo Real (`hydrateTripClients`)
No Firestore, `trip.clients` guarda um snapshot dos dados do cliente junto com os campos específicos da viagem. Ao abrir qualquer viagem ou página de impressão, `hydrateTripClients` mescla os dados pessoais atualizados da coleção `clients` (nome, CPF, data de nascimento, WhatsApp, PCD e `linkedClients`), impedindo dados desatualizados.

### 4.2. Grupos Conectados (`computeConnectedGroups`)
Usa busca em largura (BFS) combinando:
1. Vínculos bidirecionais persistentes (`linkedClients` em `clients`);
2. Passageiros marcados com a mesma tag + cor de grupo (`groupTag` + `groupColor`) na viagem.

### 4.3. Alocação Inteligente de Ônibus (`buildBusSeatMap`)
1. Respeita primeiro todas as poltronas fixas manualmente (`seatNumber`);
2. Completa famílias/grupos que já tenham um integrante fixado, procurando: assento ao lado (mesmo par) → fileira à frente/atrás → mesmo corredor no lado oposto;
3. Posiciona os demais grupos por prioridade: **PCD → Idosos (75+) → Ordem alfabética**, mantendo casais e famílias sempre lado a lado;
4. Suporta ambos os padrões de numeração por ônibus:
   - **`standard` (Padrão rodoviário brasileiro)**: `01-02 | Corredor | 04-03`
   - **`sequential`**: `01-02 | Corredor | 03-04`

---

## 5. Importação e Exportação Excel (`src/lib/excel-fgc.ts`)

- **Importar `Viagens_FGC.xlsx`**:
  - Lê a aba `Clientes` convertendo datas seriais do Excel para `DD/MM/YYYY` e deduplicando por CPF ou nome normalizado;
  - Lê qualquer aba de viagem no padrão FGC (`POÇOS DE CALDAS-2026`, `Águas de Lindóia-2026`, `BERTIOGA-2026`, etc.), extraindo datas, hotel, capacidade (dividindo automaticamente em 2 ônibus quando > 54 vagas), custo do ônibus, gastos adicionais, pagamentos ao hotel, passageiros, status (`C/R/I/G`), grupo (`Coluna F`), tarifas especiais/descontos (inferidos da coluna `I` + parcelas), seguro cobrado, custo seguradora e até 10 parcelas com datas;
  - Validação realizada contra o arquivo real `Viagens_FGC.xlsx` confirmou **paridade exata ao centavo** nos saldos das 3 viagens.
- **Exportar Excel FGC**:
  - Gera `.xlsx` com 3 abas (`Passageiros`, `Resumo_FGC`, `Custos_Fornecedores`) mantendo o layout familiar de parcelas lado a lado e formatando CPF, Data de Nascimento e Telefone.

---

## 6. Padronização de Dados e Usabilidade (v2.1)

1. **Persistência Apenas Números vs. Exibição Formatada (`src/lib/utils.ts` e `src/lib/firebase/firestore.ts`)**:
   - **No Firestore**: `cpf`, `birthDate` (`DDMMYYYY`), `whatsapp`, `phone` e `emergencyContacts[].phone` são sempre normalizados para **apenas dígitos** em todas as gravações (`addClient`, `updateClient`, `importClientsBatch`, `addTrip`, `updateTrip`, `addPartner`, `updatePartner`).
   - **Na Tela, Inputs, PDFs e Excel**: sempre exibidos formatados (`000.000.000-00`, `DD/MM/AAAA`, `(XX) XXXXX-XXXX` / `(XX) XXXX-XXXX`) com máscaras progressivas em tempo real (`maskCpfInput`, `maskBirthDateInput`, `maskPhoneInput`).
   - **Retrocompatibilidade**: `parseBirthDate()` e `formatBirthDate()` aceitam `DDMMYYYY` (8 dígitos), `DD/MM/YYYY` e `YYYY-MM-DD`, preservando 100% dos registros legados.
2. **Cortesias Ocupam Poltrona no Ônibus (`isBusSeatedStatus`)**:
   - Qualquer passageiro marcado como Cortesia (`G`, `isCourtesy: true`) e não cancelado entra automaticamente na alocação de poltronas (`buildBusSeatMap`), na contagem de ocupação da frota, na fila de "Sem Ônibus", na Lista de Presença e no Mapa de Ônibus para impressão.
3. **Sugestão Individual de Acompanhantes**:
   - Ao incluir um cliente com vínculos familiares, o banner exibe cada acompanhante separadamente com botão **`+ Incluir`** na frente de cada pessoa (além da opção **`Incluir Todos`**), permitindo incluir apenas quem realmente vai viajar.
4. **Lançamento Contínuo de Pagamentos**:
   - Ao registrar uma parcela (tanto no botão **`+ R$`** da Planilha quanto no modal de custos), o formulário permanece aberto, mostra o saldo/histórico atualizado na hora e preserva a data selecionada para agilizar múltiplos lançamentos.
5. **Ordenação Dinâmica da Planilha**:
   - Seletor direto na barra de filtros permitindo ordenar por **Ordem de cadastro**, **Alfabética (A–Z / Z–A)** ou **Idade (Mais velhos / Mais novos)**.
