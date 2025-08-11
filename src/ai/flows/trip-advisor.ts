// src/ai/flows/trip-advisor.ts
'use server';
/**
 * @fileOverview A trip advisor AI agent that analyzes trip details and notifies if requirements are missing.
 *
 * - adviseTrip - A function that handles the trip advising process.
 * - AdviseTripInput - The input type for the adviseTrip function.
 * - AdviseTripOutput - The return type for the adviseTrip function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const AdviseTripInputSchema = z.object({
  tripTitle: z.string().describe('The title of the trip.'),
  destination: z.string().describe('The destination of the trip.'),
  estimatedValue: z.number().describe('The estimated value of the trip.'),
  numberOfReservations: z.number().describe('The number of reservations for the trip.'),
  clientList: z.array(z.string()).describe('A list of client names or IDs who have reservations.'),
  paperworkComplete: z.boolean().describe('Whether all required paperwork is complete.'),
  paymentsComplete: z.boolean().describe('Whether all payments are complete.'),
  schedulingConflicts: z.boolean().describe('Whether there are any scheduling conflicts.'),
});

export type AdviseTripInput = z.infer<typeof AdviseTripInputSchema>;

const AdviseTripOutputSchema = z.object({
  advice: z.string().describe('Advice on what is missing or needs attention for the trip.'),
});

export type AdviseTripOutput = z.infer<typeof AdviseTripOutputSchema>;

export async function adviseTrip(input: AdviseTripInput): Promise<AdviseTripOutput> {
  return adviseTripFlow(input);
}

const prompt = ai.definePrompt({
  name: 'adviseTripPrompt',
  input: {schema: AdviseTripInputSchema},
  output: {schema: AdviseTripOutputSchema},
  prompt: `You are a travel advisor AI, specialized in proactively identifying missing requirements for trips.

  Based on the following trip details, provide advice on what is missing or needs attention to ensure a smooth trip:

  Trip Title: {{{tripTitle}}}
  Destination: {{{destination}}}
  Estimated Value: {{{estimatedValue}}}
  Number of Reservations: {{{numberOfReservations}}}
  Client List: {{#each clientList}}{{{this}}}{{#unless @last}}, {{/unless}}{{/each}}
  Paperwork Complete: {{#if paperworkComplete}}Yes{{else}}No{{/if}}
  Payments Complete: {{#if paymentsComplete}}Yes{{else}}No{{/if}}
  Scheduling Conflicts: {{#if schedulingConflicts}}Yes{{else}}No{{/if}}

  Provide concise and actionable advice.
  `,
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

