# Auditoria Técnica, Correções de Bugs e Limpeza — FGC Viagens

Este arquivo registra todos os erros, inconsistências, arquivos obsoletos e tecnologias/configurações problemáticas encontrados durante a revisão completa do sistema, junto com suas respectivas soluções.

---

## 1. Bugs Críticos Encontrados e Corrigidos

### 1.1. Inicialização quebrada do Firebase (`src/lib/firebase/config.ts`)
- **Causa raiz**: O código fazia `let app; if (!getApps().length) { app = initializeApp(firebaseConfig); } const db = getFirestore(app);`. Em reloads (HMR) ou instâncias quentes no Firebase App Hosting (Cloud Run), `getApps().length` já é `> 0`, deixando `app` como `undefined`.
- **Solução**: Implementado padrão Singleton seguro com `getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)`, suporte automático a `FIREBASE_WEBAPP_CONFIG` (App Hosting) e `NEXT_PUBLIC_FIREBASE_*`, e `initializeFirestore(app, { ignoreUndefinedProperties: true })` com fallback para `getFirestore(app)`.

### 1.2. Erros de `undefined` no Firestore (`src/lib/firebase/firestore.ts`)
- **Causa raiz**: Diversas ações enviavam propriedades opcionais com valor `undefined` (`busId: undefined`, `seatNumber: undefined`, `estimatedCost: undefined`, `unitValue: undefined`). O Firestore rejeita `undefined` em `addDoc`/`updateDoc`, causando falhas silenciosas (como na criação de ideias em `/planejamento` e ao remover ônibus/assento).
- **Solução**: Criada função recursiva `sanitizeForFirestore()` aplicada antes de todas as gravações (`addDoc`, `updateDoc`, `batch.set`), além de `ignoreUndefinedProperties: true` na inicialização do Firestore.

### 1.3. Perda acidental de CPF em atualizações parciais (`updateClient`)
- **Causa raiz**: `updateClient` fazia `const dataToSave = { ...clientData, cpf: cpfDigits || '' }` incondicionalmente. Qualquer update parcial sem o campo `cpf` apagava o CPF do cliente no Firestore.
- **Solução**: O campo `cpf` só é normalizado e enviado quando `'cpf' in clientData`.

### 1.4. Crash em tempo de execução no Relatório Financeiro (`relatorio-financeiro/page.tsx`)
- **Causa raiz**: A linha 167 renderizava `<Badge>` sem importar o componente `Badge`. Isso gerava `ReferenceError: Badge is not defined` sempre que uma viagem tinha passageiro de cortesia. Estava oculto porque `next.config.ts` tinha `typescript.ignoreBuildErrors: true`.
- **Solução**: Importado `Badge`, removida a flag `ignoreBuildErrors: true` do `next.config.ts` e unificados os cálculos com `computeTripSummary`.

### 1.5. Divergência de cálculos financeiros entre telas
- **Causa raiz**: Cada tela (`viagens/page.tsx`, `trip-details.tsx`, `relatorio-financeiro/page.tsx`, `relatorios/page.tsx`, `client-list.tsx`) duplicava fórmulas diferentes. Em `relatorio-financeiro` e na exportação de `/viagens`, custos adicionais variáveis (`isVariable`) ignoravam `unitValue × passageiros`; além disso, `relatorio-financeiro` somava pagamentos de seguro no total pago da passagem e incluía cancelados/lista de espera no total da tabela.
- **Solução**: Centralizada toda a matemática em `src/lib/trip-calculations.ts` (`computeTripSummary`, `getClientTotalValue`, `getClientAmountPaid`, `getOtherCostTotal`).

### 1.6. Quebra de compatibilidade com Next.js 15 (`params` assíncrono)
- **Causa raiz**: Next.js 15 exige `await params` em Server Components e `useParams()` em Client Components. As rotas `/viagens/[id]`, `/clientes/[id]/editar` e todas as 5 rotas de impressão acessavam `params.id` de forma síncrona.
- **Solução**: Atualizadas todas as páginas Server Component para `params: Promise<{ id: string }>` e todas as páginas Client Component de impressão para `useParams<{ id: string }>()`.

### 1.7. Mapa de Ônibus em branco quando `trip.buses` era `[]` (`lista-onibus/page.tsx`)
- **Causa raiz**: `docToTrip` sempre retorna `buses: []` quando nenhum ônibus foi criado. Em `lista-onibus`, o fallback `trip.buses || [defaultBus]` avaliava `[]` como *truthy*, exibindo uma tela vazia sem nenhum ônibus.
- **Solução**: Corrigida verificação para `trip.buses && trip.buses.length > 0 ? trip.buses : [defaultBus]`.

### 1.8. Dashboard não mostrava vencimentos agendados nem pendências reais (`src/app/page.tsx`)
- **Causa raiz**:
  1. `paymentEvents` lia apenas o campo legado `partner.paymentDueDate`, ignorando completamente `scheduledPayments` de parceiros, hotel e outros custos;
  2. `pendingItems` filtrava por `paymentStatus === 'Atrasado'`, mas nenhuma tela do sistema permitia marcar o status `'Atrasado'`, deixando o card sempre vazio;
  3. Erros de tipagem no wrapper condicional `Link` vs `'div'` e no predicate de `birthdayEvents`.
- **Solução**: Dashboard atualizado para consolidar todos os `scheduledPayments` + lembretes manuais + aniversários + lista real de passageiros confirmados em viagens ativas com saldo a pagar (`getClientBalance > 0`).

### 1.9. Conversão de Ideia IA → Nova Viagem ignorava parâmetros (`viagens/nova/page.tsx`)
- **Causa raiz**: `/planejamento` enviava `?title=...&destination=...&value=...` para `/viagens/nova`, mas `nova/page.tsx` não lia `useSearchParams()`, abria o formulário em branco e nunca marcava a ideia como `'converted'`. Além disso, erros no `addTrip` eram engolidos em `catch` vazio, exibindo toast de "Sucesso!" mesmo quando falhava.
- **Solução**: Leitura completa de `useSearchParams`, pré-preenchimento do formulário, marcação da ideia como `'converted'` após criação bem-sucedida e propagação correta de erros.

### 1.10. Bug no Select de categoria ao editar parceiros (`partner-form.tsx`)
- **Causa raiz**: `<Select defaultValue={field.value}>` não atualizava visualmente ao abrir a edição de um segundo parceiro de categoria diferente.
- **Solução**: Alterado para componente controlado `<Select value={field.value}>`.

### 1.11. Dados de clientes desatualizados dentro de viagens antigas
- **Causa raiz**: `trip.clients` armazenava cópia estática do objeto `Client`. Alterar CPF, nascimento, WhatsApp ou vínculos familiares em `/clientes` não refletia nas viagens já criadas.
- **Solução**: Criada função `hydrateTripClients(trip.clients, allClients)` usada tanto na página da viagem quanto nas rotas de impressão/relatório.

### 1.12. Demografia nos Relatórios descartava menores de 18 anos (`relatorios/page.tsx`)
- **Causa raiz**: O gráfico demográfico só contava `age >= 18` e agrupava todos acima de 45 anos em uma única fatia (`45+`), além de travar o filtro em `ano >= 2026`.
- **Solução**: Criadas faixas aderentes ao público FGC (`Até 17 anos`, `18 a 39`, `40 a 59`, `60 a 69`, `70 a 79`, `80+`) e filtro dinâmico com todos os anos disponíveis.

### 1.13. Risco de crash em `Agenda` com datas invertidas e lembretes manuais sem UI (`agenda/page.tsx`)
- **Causa raiz**: `isWithinInterval` lançava `RangeError` se `endDate < startDate`; e a coleção `manualEvents` existia no Firestore sem nenhuma interface para criar ou excluir lembretes.
- **Solução**: Proteção de intervalo de datas e interface completa para criar e excluir lembretes diretamente na Agenda.

### 1.14. Erros de TypeScript no gerador de PDF (`jsPDF.setFont`) e em `trip-details` (`OtherCost.name`)
- **Causa raiz**: `doc.setFont(undefined, 'bold')` e acesso `selectedCostItem?.name` em itens do tipo `OtherCost` (que possuem `description`, exibindo nome vazio no modal de pagamento).
- **Solução**: Criado módulo tipado `src/lib/receipt-pdf.ts` (`'helvetica'`) e normalizado o campo `label` unificado em `trip-costs-panel.tsx`.

---

## 2. Arquivos, Componentes e Dependências Obsoletas Removidas

### Arquivos mortos / duplicados removidos
- `src/lib/data.ts` (arquivo vazio de mocks antigos)
- `.modified` (arquivo temporário vazio do Firebase Studio)
- `src/app/clientes/novo/components/client-form.tsx` e `src/app/clientes/[id]/editar/components/edit-client-form.tsx` (duplicados ~500 linhas cada — unificados em `src/app/clientes/components/unified-client-form.tsx`)
- `src/app/viagens/[id]/components/client-list.tsx`, `trip-details.tsx` e `bus-management.tsx` (substituídos pela arquitetura modular Planilha Viva + `BusSeatPlanner` + `TripCostsPanel` + `TripFinancialPanel`)
- Ícone SVG `Lightbulb` duplicado manualmente no final de `src/app/planejamento/page.tsx`

### Componentes UI sem uso removidos (`src/components/ui/`)
- `avatar.tsx`, `carousel.tsx`, `chart.tsx`, `command.tsx`, `menubar.tsx`, `radio-group.tsx`, `slider.tsx`, `accordion.tsx`, `collapsible.tsx`

### Dependências removidas do `package.json`
- `next-themes`, `patch-package`, `embla-carousel-react`, `cmdk`
- `@genkit-ai/firebase`, `@genkit-ai/next`
- `@radix-ui/react-accordion`, `@radix-ui/react-avatar`, `@radix-ui/react-collapsible`, `@radix-ui/react-menubar`, `@radix-ui/react-radio-group`, `@radix-ui/react-slider`
- Adicionado `eslint` + `eslint-config-next` e `.eslintrc.json` para lint real em CI/build; renomeado pacote de `"nextn"` para `"fgc-viagens"`.
- Removido `typescript.ignoreBuildErrors: true`, `eslint.ignoreDuringBuilds: true` e `placehold.co` de `next.config.ts`.

---

## 3. Melhorias e Correções da Versão v2.1 (Feedback de Uso Real)

1. **Cortesias no Ônibus (`isBusSeatedStatus`)**: Corrigido filtro de poltronas em `trip-calculations.ts`, `bus-seat-planner.tsx`, `lista-onibus/page.tsx` e `lista-presenca/page.tsx` para garantir que qualquer cortesia não cancelada ocupe lugar no ônibus e receba veículo padrão ao ser marcada como `G`.
2. **Apenas Números no Banco + Formatação na Tela**: Normalização automática de `cpf`, `birthDate` (`DDMMYYYY`), `whatsapp`, `phone` e `emergencyContacts[].phone` para dígitos puros em todas as escritas do Firestore (`firestore.ts`), com máscaras progressivas nos formulários e exibição formatada em todas as telas, PDFs e planilhas Excel (`formatCpf`, `formatBirthDate`, `formatPhone`). `parseBirthDate` atualizado para ler `DDMMYYYY`, `DD/MM/YYYY` e `YYYY-MM-DD`.
3. **Sugestões Individuais de Acompanhantes**: Banner de familiares vinculados reformulado para exibir cada pessoa com botão individual `+ Incluir` (mantendo também `Incluir Todos`).
4. **Formulário de Pagamento Persistente**: Popover `+ R$` na Planilha e modal de pagamento de custos agora permanecem abertos após registrar uma parcela, atualizando saldo/histórico imediatamente e mantendo a data selecionada.
5. **Reordenação da Lista de Passageiros**: Adicionado seletor de ordenação na Planilha (Ordem de cadastro, Alfabética A–Z / Z–A e Idade Mais velhos / Mais novos).
