"use client"

import { useState } from "react"
import { Loader2, Sparkles } from "lucide-react"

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
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useToast } from "@/hooks/use-toast"

interface TripAdvisorProps {
  trip: Trip
}

export function TripAdvisor({ trip }: TripAdvisorProps) {
  const { toast } = useToast()
  const [paperworkComplete, setPaperworkComplete] = useState(
    trip.paperworkComplete
  )
  const [paymentsComplete, setPaymentsComplete] = useState(
    trip.paymentsComplete
  )
  const [schedulingConflicts, setSchedulingConflicts] = useState(
    trip.schedulingConflicts
  )

  const [isLoading, setIsLoading] = useState(false)
  const [advice, setAdvice] = useState<AdviseTripOutput | null>(null)

  const handleAdviseTrip = async () => {
    setIsLoading(true)
    setAdvice(null)

    const input: AdviseTripInput = {
      tripTitle: trip.title,
      destination: trip.destination,
      estimatedValue: trip.estimatedValue,
      numberOfReservations: trip.clients.length,
      clientList: trip.clients.map((c) => c.name),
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
        title: "Erro",
        description: "Não foi possível obter a consultoria da IA.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Consultor de Viagem AI</CardTitle>
        <CardDescription>
          Use a inteligência artificial para verificar proativamente se há
          pendências na sua viagem.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4 rounded-md border p-4">
          <h3 className="font-medium">Status da Viagem</h3>
          <p className="text-sm text-muted-foreground">
            Atualize o status dos requisitos abaixo para obter uma análise
            precisa.
          </p>
          <div className="flex items-center justify-between">
            <Label htmlFor="paperwork-complete">
              Documentação completa?
            </Label>
            <Switch
              id="paperwork-complete"
              checked={paperworkComplete}
              onCheckedChange={setPaperworkComplete}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="payments-complete">
              Pagamentos finalizados?
            </Label>
            <Switch
              id="payments-complete"
              checked={paymentsComplete}
              onCheckedChange={setPaymentsComplete}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="scheduling-conflicts">
              Existem conflitos de agenda?
            </Label>
            <Switch
              id="scheduling-conflicts"
              checked={schedulingConflicts}
              onCheckedChange={setSchedulingConflicts}
            />
          </div>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center rounded-md border p-6">
            <Loader2 className="mr-2 h-6 w-6 animate-spin" />
            <p>Analisando dados da viagem...</p>
          </div>
        )}

        {advice && (
          <Alert>
            <Sparkles className="h-4 w-4" />
            <AlertTitle>Recomendação da IA</AlertTitle>
            <AlertDescription>{advice.advice}</AlertDescription>
          </Alert>
        )}
      </CardContent>
      <CardFooter>
        <Button onClick={handleAdviseTrip} disabled={isLoading}>
          {isLoading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="mr-2 h-4 w-4" />
          )}
          Analisar Viagem
        </Button>
      </CardFooter>
    </Card>
  )
}
