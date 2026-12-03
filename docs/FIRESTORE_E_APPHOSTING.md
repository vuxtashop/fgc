# Firestore e Firebase App Hosting — Verificação e Guia de Deploy

Este documento registra a verificação completa da integração com **Cloud Firestore** e **Firebase App Hosting** no projeto `fgc-trips`.

---

## 1. Configuração do Firebase App Hosting (`apphosting.yaml`)

```yaml
runConfig:
  cpu: 1
  memoryMiB: 1024
  concurrency: 80
  minInstances: 0
  maxInstances: 2
```

### Decisões técnicas importantes
1. **Memória (`1024 MiB`)**: O padrão de 512 MiB pode ficar apertado durante SSR do Next.js 15 somado a chamadas Genkit/IA e exportação/importação de planilhas grandes. `1024 MiB` com `1 CPU` oferece folga confortável sem custo fixo (já que `minInstances: 0` escala para zero quando ocioso).
2. **`maxInstances: 2`**: Permite uso simultâneo tranquilo (ex: pai e filho editando ou gerando relatórios ao mesmo tempo) mantendo limite seguro de custo.
3. **Secrets / Variáveis de Ambiente**:
   - Como a `GEMINI_API_KEY` já está configurada diretamente no **Console do Firebase App Hosting**, **não** declaramos `secret:` no `apphosting.yaml` para evitar conflito de nome de secret no Cloud Secret Manager. Na hierarquia oficial do App Hosting, variáveis/secrets configurados no Console têm prioridade máxima e são preservados automaticamente em cada rollout.
   - `FIREBASE_WEBAPP_CONFIG` é injetada automaticamente pelo Firebase App Hosting em build e runtime. Nossa função `resolveFirebaseConfig()` em `src/lib/firebase/config.ts` lê `FIREBASE_WEBAPP_CONFIG` primeiro, depois `NEXT_PUBLIC_FIREBASE_*`, e usa o fallback do projeto `fgc-trips` em desenvolvimento local.

---

## 2. Verificação do Cloud Firestore

### Coleções utilizadas (100% retrocompatíveis com dados existentes)
| Coleção | Uso | Observações de compatibilidade |
|---|---|---|
| `trips` | Viagens, passageiros da viagem (`clients[]`), ônibus (`buses[]`), custos e pagamentos | Todos os novos campos (`hotelName`, `childAgeLimit`, `insuranceTiers`, `customValue`, `insuranceCost`, `groupTag`, `groupColor`, `paymentNotes`, `boardingPoint`) são opcionais com defaults seguros em `docToTrip`. Nenhum dado antigo é perdido ou quebrado. |
| `clients` | Base global de clientes e vínculos bidirecionais (`linkedClients[]`) | `updateClient` agora preserva `cpf` em atualizações parciais. `importClientsBatch` grava em lotes de até 400 operações (`writeBatch`), respeitando o limite de 500 operações por batch do Firestore. |
| `partners` | Catálogo de fornecedores (ônibus, hotéis, guias, seguradoras) | Agora reaproveitável diretamente ao adicionar custos em qualquer viagem. |
| `manualEvents` | Lembretes manuais da Agenda | Agora possui leitura, criação e exclusão integradas na página `/agenda` e exibidas no Dashboard. |
| `planning` | Ideias de excursões geradas pela IA | Consulta usa apenas `where('status', '==', 'active')` com ordenação em memória, dispensando índices compostos manuais no Firestore. |

### Proteções contra falhas em produção
1. **Singleton seguro (`src/lib/firebase/config.ts`)**: Evita `app === undefined` em warm containers do Cloud Run / App Hosting.
2. **Dupla proteção contra `undefined`**: `initializeFirestore(app, { ignoreUndefinedProperties: true })` + sanitização recursiva `sanitizeForFirestore()` em todas as escritas.
3. **Dados sempre atualizados (`export const dynamic = 'force-dynamic'`)**: Aplicado nas rotas dinâmicas `/viagens/[id]` e `/clientes/[id]/editar`, substituindo o antigo `revalidate = 60` que podia exibir saldos ou poltronas desatualizados por até 1 minuto após uma edição no App Hosting.
4. **Revalidação completa de rotas**: Mutações em `firestore.ts` chamam `revalidatePath` nas rotas afetadas (`/`, `/viagens`, `/viagens/${id}`, `/clientes`, `/agenda`, `/relatorios`, `/parceiros`, `/planejamento`).

---

## 3. Fluxo de Deploy Automático (GitHub → App Hosting)

1. Validação local obrigatória antes de todo push:
   - `npm run typecheck` (0 erros)
   - `npm run lint` (0 erros)
   - `npm run build` (build de produção completo sem erros)
2. `git push origin main` dispara automaticamente o Cloud Build do Firebase App Hosting conectado ao repositório `vuxtashop/fgc`.
3. Acompanhe o status do rollout no **Firebase Console → App Hosting → Backend → Rollouts**.

---

## 4. Nota de Segurança (Próximo Passo Recomendado)

Atualmente o sistema opera sem tela de login (Firebase Authentication), portanto as regras do Firestore precisam permitir leitura/escrita para o projeto funcionar. Quando desejarem restringir o acesso apenas à equipe da FGC Viagens (pai e filho):
1. Ative **Firebase Authentication** (Login com Google ou E-mail/Senha);
2. Restrinja as regras do Firestore para permitir acesso apenas aos e-mails autorizados (ex: `request.auth != null && request.auth.token.email in ['email1@...', 'email2@...']`);
3. Nunca suba chaves privadas de Service Account ou `.env` no Git (`.env*` já está no `.gitignore`).
