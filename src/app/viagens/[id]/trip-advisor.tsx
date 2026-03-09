"use client"

import { useState } from "react"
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
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useToast } from "@/hooks/use-toast"
import { Separator } from "@/components/ui/separator"
import { getClientTotalValue } from "@/lib/utils"

interface TripAdvisorProps {
  trip: Trip
}

export function TripAdvisor({ trip }: TripAdvisorProps) {
  const { toast } = useToast()
  
  const [paperworkComplete, setPaperworkComplete] = useState(false);
  const [paymentsComplete, setPaymentsComplete] = useState(false);
  const [schedulingConflicts, setSchedulingConflicts] = useState(false);

  const [isLoading, setIsLoading] = useState(false)
  const [advice, setAdvice] = useState<AdviseTripOutput | null>(null)

  const handleAdviseTrip = async () => {
    setIsLoading(true)
    setAdvice(null)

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
    const totalRevenue = trip.clients.reduce((sum, c) => sum + getClientTotalValue(c, trip), 0);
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
      paperworkComplete,
      paymentsComplete,
      schedulingConflicts,
    }

    try {
      const result = await adviseTrip(input)
      setAdvice(result)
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4 rounded-xl border bg-muted/30 p-5">
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" /> Status Operacional
                </h3>
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <Label htmlFor="paperwork-complete" className="cursor-pointer">Documentação OK?</Label>
                        <Switch id="paperwork-complete" checked={paperworkComplete} onCheckedChange={setPaperworkComplete} />
                    </div>
                    <div className="flex items-center justify-between">
                        <Label htmlFor="payments-complete" className="cursor-pointer">Pagamentos OK?</Label>
                        <Switch id="payments-complete" checked={paymentsComplete} onCheckedChange={setPaymentsComplete} />
                    </div>
                    <div className="flex items-center justify-between">
                        <Label htmlFor="scheduling-conflicts" className="cursor-pointer">Conflitos de Agenda?</Label>
                        <Switch id="scheduling-conflicts" checked={schedulingConflicts} onCheckedChange={setSchedulingConflicts} />
                    </div>
                </div>
            </div>

            <div className="space-y-4 p-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" /> Dados Alimentados
                </h3>
                <div className="grid grid-cols-2 gap-2">
                    <div className="p-3 border rounded-lg bg-background">
                        <p className="text-[10px] text-muted-foreground font-bold uppercase">Passageiros</p>
                        <p className="text-lg font-bold flex items-center gap-1"><Users className="h-4 w-4 text-primary"/> {trip.clients.length}</p>
                    </div>
                    <div className="p-3 border rounded-lg bg-background">
                        <p className="text-[10px] text-muted-foreground font-bold uppercase">Em Caixa</p>
                        <p className="text-lg font-bold flex items-center gap-1 text-green-600"><Wallet className="h-4 w-4"/> OK</p>
                    </div>
                </div>
                <p className="text-[10px] text-muted-foreground italic">
                    A IA analisará automaticamente as idades dos passageiros e o faturamento total da viagem.
                </p>
            </div>
        </div>
        
        <Separator />

        <Button onClick={handleAdviseTrip} disabled={isLoading} className="w-full h-12 text-lg font-bold shadow-lg transition-all hover:scale-[1.01]">
          {isLoading ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          ) : (
            <Sparkles className="mr-2 h-5 w-5" />
          )}
          {isLoading ? 'Consultando Especialista...' : 'Gerar Consultoria Estratégica'}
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

        {advice && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <Alert className="border-primary/30 bg-primary/5">
                <Sparkles className="h-5 w-5 text-primary" />
                <AlertTitle className="text-lg font-bold text-primary mb-4">Parecer do Especialista em Turismo</AlertTitle>
                <AlertDescription className="whitespace-pre-wrap leading-relaxed text-slate-800 text-sm md:text-base">
                    {advice.advice}
                </AlertDescription>
              </Alert>
              <div className="mt-4 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">FGC Viagens - Inteligência Operacional</p>
              </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
