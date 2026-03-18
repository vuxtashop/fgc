
'use server';
/**
 * @fileOverview Um roteirista de IA especializado em criar produtos turísticos de excursão.
 *
 * - planExcursions - Função que gera ideias de destinos e roteiros.
 * - PlanExcursionsInput - Tipo de entrada.
 * - PlanExcursionsOutput - Tipo de retorno.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const PlanExcursionsInputSchema = z.object({
  ageGroup: z.string().optional().describe('Faixa etária predominante (ex: Terceira Idade, Jovens, Famílias).'),
  season: z.string().optional().describe('Período do ano estimado (ex: Inverno, Férias de Julho).'),
  estimatedCost: z.number().optional().describe('Custo estimado desejado por passageiro.'),
  userPrompt: z.string().optional().describe('Instruções adicionais ou preferências.'),
});

export type PlanExcursionsInput = z.infer<typeof PlanExcursionsInputSchema>;

const ExcursionIdeaSchema = z.object({
  title: z.string().describe('Um título chamativo para a excursão.'),
  destination: z.string().describe('Nome da cidade/destino principal.'),
  itinerary: z.string().describe('Resumo do roteiro dia a dia.'),
  gifts: z.string().describe('Sugestões de mimos ou brindes temáticos.'),
  tours: z.string().describe('Lista de passeios imperdíveis para este perfil.'),
  restaurants: z.string().describe('Sugestões de restaurantes ou tipos de gastronomia local.'),
  climate: z.string().describe('Informações sobre o clima no período sugerido.'),
  history: z.string().describe('Curiosidades ou dados históricos do local.'),
});

const PlanExcursionsOutputSchema = z.object({
  ideas: z.array(ExcursionIdeaSchema).describe('Lista de 3 ideias de destinos.'),
});

export type PlanExcursionsOutput = z.infer<typeof PlanExcursionsOutputSchema>;

export async function planExcursions(input: PlanExcursionsInput): Promise<PlanExcursionsOutput> {
  return planExcursionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'planExcursionsPrompt',
  input: {schema: PlanExcursionsInputSchema},
  output: {schema: PlanExcursionsOutputSchema},
  prompt: `Você é um Especialista em Planejamento de Produtos Turísticos para Agências de Excursão Rodoviária. 
Sua tarefa é sugerir 3 destinos incríveis para novas viagens de ônibus, baseando-se nos critérios fornecidos.

CRITÉRIOS RECEBIDOS:
- Perfil do Público: {{#if ageGroup}}{{{ageGroup}}}{{else}}Diversificado{{/if}}
- Época Sugerida: {{#if season}}{{{season}}}{{else}}Qualquer época do ano{{/if}}
- Orçamento Alvo: {{#if estimatedCost}}R$ {{{estimatedCost}}}{{else}}Não especificado{{/if}}
- Desejo do Cliente: {{#if userPrompt}}{{{userPrompt}}}{{else}}Surpreenda-me com destinos lucrativos e encantadores{{/if}}

Para cada destino, forneça:
1. Um título comercial atraente.
2. O destino principal.
3. Um roteiro básico (dia a dia).
4. Ideias de brindes/mimos criativos que gerem "uau" no passageiro.
5. Passeios estratégicos.
6. Dicas de gastronomia.
7. Informações climáticas e históricas.

Foque em destinos viáveis para viagens de ônibus saindo de grandes centros urbanos do Brasil. 
Seja inspirador e foque na excelência operacional.`,
});

const planExcursionsFlow = ai.defineFlow(
  {
    name: 'planExcursionsFlow',
    inputSchema: PlanExcursionsInputSchema,
    outputSchema: PlanExcursionsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
