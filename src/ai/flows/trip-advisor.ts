'use server';
/**
 * @fileOverview Um agente de IA especialista em viagens e administração de turismo.
 *
 * - adviseTrip - Função que lida com o processo de consultoria da viagem.
 * - AdviseTripInput - Tipo de entrada para a função adviseTrip.
 * - AdviseTripOutput - Tipo de retorno para a função adviseTrip.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const AdviseTripInputSchema = z.object({
  tripTitle: z.string().describe('Título da viagem.'),
  destination: z.string().describe('Destino da viagem.'),
  estimatedValue: z.number().describe('Receita bruta total esperada.'),
  numberOfReservations: z.number().describe('Número de reservas confirmadas.'),
  clientAges: z.array(z.number()).describe('Lista de idades dos passageiros.'),
  paymentStats: z.object({
    paidCount: z.number().describe('Quantidade de clientes que já pagaram tudo.'),
    pendingCount: z.number().describe('Quantidade de clientes com pendências.'),
    totalReceived: z.number().describe('Valor total já recebido em caixa.'),
  }),
  paperworkComplete: z.boolean().describe('Status da documentação.'),
  paymentsComplete: z.boolean().describe('Status geral dos pagamentos.'),
  schedulingConflicts: z.boolean().describe('Se há conflitos de agenda.'),
});

export type AdviseTripInput = z.infer<typeof AdviseTripInputSchema>;

const AdviseTripOutputSchema = z.object({
  advice: z.string().describe('Consultoria detalhada em formato Markdown.'),
});

export type AdviseTripOutput = z.infer<typeof AdviseTripOutputSchema>;

export async function adviseTrip(input: AdviseTripInput): Promise<AdviseTripOutput> {
  return adviseTripFlow(input);
}

const prompt = ai.definePrompt({
  name: 'adviseTripPrompt',
  input: {schema: AdviseTripInputSchema},
  output: {schema: AdviseTripOutputSchema},
  prompt: `Você é um Especialista em Viagens e Administrador de Empresas de Turismo de elite. 
Sua missão é garantir que a expedição seja perfeita tanto na experiência do cliente quanto na lucratividade da agência.

Analise os seguintes dados da viagem:
- Destino: {{{destination}}}
- Título da Expedição: {{{tripTitle}}}
- Faturamento Estimado: R$ {{{estimatedValue}}}
- Total de Passageiros: {{{numberOfReservations}}}
- Perfil Etário (Idades): {{#each clientAges}}{{{this}}}{{#unless @last}}, {{/unless}}{{/each}}
- Estatísticas Financeiras: {{{paymentStats.paidCount}}} totalmente pagos, {{{paymentStats.pendingCount}}} com saldo a pagar. Total em caixa: R$ {{{paymentStats.totalReceived}}}
- Status de Documentação: {{#if paperworkComplete}}OK{{else}}Pendente{{/if}}
- Status de Pagamento Geral: {{#if paymentsComplete}}Finalizado{{else}}Em aberto{{/if}}
- Conflitos Logísticos: {{#if schedulingConflicts}}Sim (Atenção!){{else}}Não{{/if}}

Forneça uma análise estratégica rigorosa dividida nos seguintes pontos (use Markdown):

1. **Análise do Destino e Logística**: Clima, sazonalidade e desafios específicos de {{{destination}}}.
2. **Perfil do Grupo e Adaptações**: Baseado na faixa etária do grupo (idades citadas), sugira ajustes no ritmo ou no roteiro.
3. **Saúde Financeira e ROI**: Comente sobre a arrecadação atual vs. estimada. Dê uma dica para garantir a margem de lucro.
4. **Estratégia de Encantamento (Brindes)**: Sugira 3 ideias de brindes/mimos criativos e temáticos para este destino e este perfil de público.
5. **Roteiro Estratégico**: Sugira 3 experiências ou passeios em {{{destination}}} que aumentem o valor percebido da viagem.
6. **Checklist do Administrador**: Uma recomendação crítica de gestão que não pode ser esquecida para esta expedição.

Seja profissional, direto, inspirador e focado na excelência operacional.`,
});

const adviseTripFlow = ai.defineFlow(
  {
    name: 'adviseTripFlow',
    inputSchema: AdviseTripInputSchema,
    outputSchema: AdviseTripOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
