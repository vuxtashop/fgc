"use client"

import type { Trip, PaymentStatus } from "@/lib/types"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileText, Search, CreditCard } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useState } from "react"

interface ClientListProps {
  trip: Trip
}

export function ClientList({ trip }: ClientListProps) {
  const { toast } = useToast()
  const [selectedClient, setSelectedClient] = useState<any>(null)
  const [installments, setInstallments] = useState<string>("1")
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)

  const handleGenerateReceipt = (clientName: string) => {
    toast({
      title: "Recibo Gerado",
      description: `O recibo para ${clientName} foi gerado com sucesso.`,
    })
    console.log(`Gerar recibo em PDF para ${clientName}`)
  }

  const handleOpenPaymentDialog = (client: any) => {
    setSelectedClient(client)
    setIsPaymentDialogOpen(true)
  }

  const handleProcessPayment = () => {
    if (!selectedClient) return

    console.log(`Processando pagamento para ${selectedClient.name} em ${installments}x`)
    toast({
        title: "Pagamento em Processamento",
        description: `O pagamento para ${selectedClient.name} em ${installments}x foi iniciado.`,
    })

    // Aqui você atualizaria o status do pagamento do cliente
    // (simulação)
    
    setIsPaymentDialogOpen(false)
    setSelectedClient(null)
    setInstallments("1")
  }

  const getStatusVariant = (status: PaymentStatus | undefined) => {
    switch (status) {
      case 'Pago':
        return 'default'
      case 'Pendente':
        return 'secondary'
      case 'Atrasado':
        return 'destructive'
      case 'Parcelado':
        return 'outline'
      default:
        return 'outline'
    }
  }

  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle>Clientes na Viagem</CardTitle>
        <CardDescription>Adicione e gerencie os clientes para esta viagem.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-6 flex flex-col gap-4 md:flex-row">
            <div className="relative flex-grow">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Buscar cliente por nome ou CPF..." className="pl-10" />
            </div>
            <Button>Adicionar Cliente</Button>
        </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead className="hidden md:table-cell">CPF</TableHead>
                <TableHead>Pagamento</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trip.clients.length > 0 ? (
                trip.clients.map((client) => (
                  <TableRow key={client.id}>
                    <TableCell className="font-medium">{client.name}</TableCell>
                    <TableCell className="hidden md:table-cell">{client.cpf}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(client.paymentStatus)}>
                        {client.paymentStatus || 'N/A'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                       <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenPaymentDialog(client)}
                      >
                        <CreditCard className="mr-2 h-4 w-4" />
                        Pagar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleGenerateReceipt(client.name)}
                        disabled={client.paymentStatus !== 'Pago' && client.paymentStatus !== 'Parcelado'}
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        Recibo
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    Nenhum cliente adicionado a esta viagem ainda.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>

    <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Processar Pagamento</DialogTitle>
                <DialogDescription>
                    Selecione o número de parcelas para o cliente {selectedClient?.name}.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4">
                <Label htmlFor="installments">Número de Parcelas</Label>
                <Select value={installments} onValueChange={setInstallments}>
                    <SelectTrigger id="installments">
                        <SelectValue placeholder="Selecione as parcelas" />
                    </SelectTrigger>
                    <SelectContent>
                        {Array.from({ length: 10 }, (_, i) => (
                            <SelectItem key={i + 1} value={`${i + 1}`}>
                                {i + 1}x sem juros
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsPaymentDialogOpen(false)}>Cancelar</Button>
                <Button onClick={handleProcessPayment}>Confirmar Pagamento</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  )
}
