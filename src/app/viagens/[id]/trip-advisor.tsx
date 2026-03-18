
"use client"

import { useState, useEffect } from "react"
import { Loader2, Sparkles, TrendingUp, Users, Wallet } from "lucide-react"
import { differenceInYears, parse } from "date-fns"

import type { Trip } from "@/lib/types"
import {
  adviseTrip,
  type AdviseTripInput,
  type AdviseTripOutput,
} from "@/ai/flows/trip-advisor"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useToast } from "@/hooks/use-toast"
import { Separator } from "@/components/ui/separator"
import { getClientTotalValue } from "@/lib/utils"

interface TripAdvisorProps {
  trip: Trip;
  onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
}

export function TripAdvisor({ trip, onTripUpdate }: TripAdvisorProps) {
  const { toast } = useToast()
  
  const [isLoading, setIsLoading] = useState(false)
  const [advice, setAdvice] = useState<string | null>(trip.aiAdvice || null)

  // Sincronizar estado local se a prop da viagem mudar externamente
  useEffect(() => {
    if (trip.aiAdvice) {
        setAdvice(trip.aiAdvice);
    }
  }, [trip.aiAdvice]);

  const handleAdviseTrip = async () => {
    setIsLoading(true)
    // Opcionalmente limpamos o conselho antigo para mostrar que está gerando um novo
    // setAdvice(null) 

    // Calculando idades dos clientes
    const today = new Date();
    const clientAges = trip.clients.map(c => {
        try {
            const birthDate = parse(c.birthDate, 'dd/MM/yyyy', new Date());
            const age = differenceInYears(today, birthDate);
            return isNaN(age) ? 35 : age;
        } catch(e) {
            return 35;
        }
    });

    // Calculando estatísticas financeiras
    const totalRevenue = trip.clients
        .filter(c => c.reservationStatus === 'Confirmado' || !c.reservationStatus)
        .reduce((sum, c) => sum + getClientTotalValue(c, trip), 0);
        
    const totalReceived = trip.clients.reduce((sum, c) => {
        return sum + (c.payments?.reduce((pSum, p) => pSum + p.amount, 0) || 0);
    }, 0);
    const paidCount = trip.clients.filter(c => c.paymentStatus === 'Pago').length;
    const pendingCount = trip.clients.length - paidCount;

    const input: AdviseTripInput = {
      tripTitle: trip.title,
      destination: trip.destination,
      estimatedValue: totalRevenue,
      numberOfReservations: trip.clients.length,
      clientAges,
      paymentStats: {
          paidCount,
          pendingCount,
          totalReceived,
      },
    }

    try {
      const result = await adviseTrip(input)
      setAdvice(result.advice)
      // Salvar a consultoria no Firestore vinculada à viagem
      await onTripUpdate({ aiAdvice: result.advice });
      toast({
          title: "Consultoria Atualizada",
          description: "A nova análise foi salva com sucesso na expedição."
      });
    } catch (error) {
      console.error("Error getting trip advice:", error)
      toast({
        title: "Erro na Consultoria",
        description: "Não foi possível obter a análise da IA. Verifique sua conexão.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="border-primary/20 shadow-md">
      <CardHeader className="bg-primary/5 border-b pb-4">
        <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary animate-pulse" />
            <div>
                <CardTitle>Consultoria Estratégica IA</CardTitle>
                <CardDescription>
                  Análise de especialista em turismo para maximizar experiência e lucro.
                </CardDescription>
            </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        <div className="rounded-xl border bg-muted/30 p-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 mb-4">
                <TrendingUp className="h-4 w-4" /> Dados Alimentados para Análise
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-3 border rounded-lg bg-background">
                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Passageiros</p>
                    <p className="text-lg font-bold flex items-center gap-1"><Users className="h-4 w-4 text-primary"/> {trip.clients.length}</p>
                </div>
                <div className="p-3 border rounded-lg bg-background">
                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Financeiro</p>
                    <p className="text-lg font-bold flex items-center gap-1 text-green-600"><Wallet className="h-4 w-4"/> Sincronizado</p>
                </div>
                <div className="p-3 border rounded-lg bg-background flex items-center">
                    <p className="text-[10px] text-muted-foreground italic leading-tight">
                        A IA analisa automaticamente idades, destino e faturamento.
                    </p>
                </div>
            </div>
        </div>
        
        <Separator />

        <Button onClick={handleAdviseTrip} disabled={isLoading} className="w-full h-12 text-lg font-bold shadow-lg transition-all hover:scale-[1.01]">
          {isLoading ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          ) : (
            <Sparkles className="mr-2 h-5 w-5" />
          )}
          {isLoading ? 'Consultando Especialista...' : advice ? 'Atualizar Consultoria Estratégica' : 'Gerar Consultoria Estratégica'}
        </Button>

        {isLoading && (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 bg-primary/5 space-y-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <div className="text-center">
                <p className="font-bold text-primary">O Especialista está analisando sua expedição...</p>
                <p className="text-xs text-muted-foreground">Cruzando dados de destino, perfil de público e financeiro.</p>
            </div>
          </div>
        )}

        {advice && !isLoading && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <Alert className="border-primary/30 bg-primary/5">
                <Sparkles className="h-5 w-5 text-primary" />
                <AlertTitle className="text-lg font-bold text-primary mb-4">Parecer do Especialista em Turismo</AlertTitle>
                <AlertDescription className="whitespace-pre-wrap leading-relaxed text-slate-800 text-sm md:text-base">
                    {advice}
                </AlertDescription>
              </Alert>
              <div className="mt-4 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">FGC Viagens - Inteligência Operacional (Consultoria Salva)</p>
              </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
