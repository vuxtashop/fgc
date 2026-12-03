'use client';

import { useState, useEffect } from 'react';
import { Loader2, Sparkles, TrendingUp, Users, Wallet } from 'lucide-react';
import type { Trip } from '@/lib/types';
import { adviseTrip, type AdviseTripInput } from '@/ai/flows/trip-advisor';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import {
  calculateAge,
  computeTripSummary,
  getClientBalance,
  isConfirmedStatus,
} from '@/lib/trip-calculations';

interface TripAdvisorProps {
  trip: Trip;
  onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
}

export function TripAdvisor({ trip, onTripUpdate }: TripAdvisorProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [advice, setAdvice] = useState<string | null>(trip.aiAdvice || null);

  useEffect(() => {
    if (trip.aiAdvice) setAdvice(trip.aiAdvice);
  }, [trip.aiAdvice]);

  const handleAdviseTrip = async () => {
    setIsLoading(true);

    const summary = computeTripSummary(trip);
    const activeClients = (trip.clients || []).filter((c) =>
      isConfirmedStatus(c.reservationStatus)
    );
    const clientAges = activeClients.map((c) => calculateAge(c.birthDate) ?? 55);
    const paidCount = activeClients.filter(
      (c) => c.isCourtesy || getClientBalance(c, trip) <= 0.01
    ).length;
    const pendingCount = activeClients.length - paidCount;

    const input: AdviseTripInput = {
      tripTitle: trip.title,
      destination: trip.destination,
      estimatedValue: summary.expectedRevenue,
      numberOfReservations: summary.confirmedTotalCount,
      clientAges,
      paymentStats: {
        paidCount,
        pendingCount,
        totalReceived: summary.totalReceivedFromClients,
      },
    };

    try {
      const result = await adviseTrip(input);
      setAdvice(result.advice);
      await onTripUpdate({ aiAdvice: result.advice });
      toast({
        title: 'Consultoria Atualizada',
        description: 'A análise estratégica foi salva na viagem.',
      });
    } catch (error) {
      console.error('Error getting trip advice:', error);
      toast({
        title: 'Erro na Consultoria IA',
        description:
          'Não foi possível obter a análise da IA. Verifique a GEMINI_API_KEY no App Hosting.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-primary/20 shadow-sm">
      <CardHeader className="border-b bg-primary/5 pb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <div>
            <CardTitle className="text-lg">Consultoria Estratégica IA</CardTitle>
            <CardDescription>
              Análise do destino, perfil etário do grupo, brindes e margem financeira.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pt-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-slate-50 p-3">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Confirmados</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-lg font-extrabold">
              <Users className="h-4 w-4 text-primary" />
              {computeTripSummary(trip).confirmedTotalCount}
            </p>
          </div>
          <div className="rounded-lg border bg-slate-50 p-3">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Dados Financeiros</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-emerald-700">
              <Wallet className="h-4 w-4" /> Integrado em tempo real
            </p>
          </div>
          <div className="flex items-center rounded-lg border bg-slate-50 p-3 text-xs text-muted-foreground">
            <TrendingUp className="mr-2 h-4 w-4 shrink-0 text-primary" />
            Cruza idades, destino e arrecadação automaticamente.
          </div>
        </div>

        <Separator />

        <Button
          onClick={handleAdviseTrip}
          disabled={isLoading}
          className="h-11 w-full text-sm font-bold"
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="mr-2 h-4 w-4" />
          )}
          {isLoading
            ? 'Analisando viagem...'
            : advice
              ? 'Atualizar Consultoria Estratégica'
              : 'Gerar Consultoria Estratégica'}
        </Button>

        {advice && !isLoading && (
          <Alert className="border-primary/25 bg-primary/5">
            <Sparkles className="h-4 w-4 text-primary" />
            <AlertTitle className="mb-3 text-base font-bold text-primary">
              Parecer do Especialista em Turismo
            </AlertTitle>
            <AlertDescription className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {advice}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
