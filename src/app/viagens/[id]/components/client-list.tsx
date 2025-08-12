"use client"

import type { Trip, PaymentStatus, Client } from "@/lib/types"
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
import { FileText, Search, CreditCard, Edit, CheckCircle } from "lucide-react"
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
import { Checkbox } from "@/components/ui/checkbox"

interface ClientListProps {
  trip: Trip
}

export function ClientList({ trip }: ClientListProps) {
  const { toast } = useToast()
  const [clients, setClients] = useState<Client[]>(trip.clients)
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [installments, setInstallments] = useState<string>("1")
  const [paidInstallments, setPaidInstallments] = useState<number>(0)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false)
  const [currentPaymentStatus, setCurrentPaymentStatus] = useState<PaymentStatus | undefined>(undefined)

  const handleGenerateReceipt = (clientName: string) => {
    toast({
      title: "Recibo Gerado",
      description: `O recibo para ${clientName} foi gerado com sucesso.`,
    })
    console.log(`Gerar recibo em PDF para ${clientName}`)
  }

  const handleOpenPaymentDialog = (client: Client) => {
    setSelectedClient(client)
    setIsPaymentDialogOpen(true)
    setInstallments(client.installments?.toString() || "1")
    setPaidInstallments(client.paidInstallments || 0)
  }

  const handleOpenStatusDialog = (client: Client) => {
    setSelectedClient(client)
    setCurrentPaymentStatus(client.paymentStatus)
    setIsStatusDialogOpen(true);
  }

  const handleProcessPayment = () => {
    if (!selectedClient) return

    setClients(clients.map(c => c.id === selectedClient.id ? {
        ...c,
        installments: parseInt(installments, 10),
        paidInstallments,
        paymentStatus: parseInt(installments, 10) > 1 ? 'Parcelado' : 'Pago'
    } : c));

    console.log(`Processando pagamento para ${selectedClient.name} em ${installments}x`)
    toast({
        title: "Pagamento em Processamento",
        description: `O pagamento para ${selectedClient.name} em ${installments}x foi iniciado.`,
    })
    
    setIsPaymentDialogOpen(false)
    setSelectedClient(null)
    setInstallments("1")
    setPaidInstallments(0)
  }
    
  const handleUpdatePaymentStatus = () => {
    if (!selectedClient || !currentPaymentStatus) return

    setClients(clients.map(c => c.id === selectedClient.id ? { ...c, paymentStatus: currentPaymentStatus } : c));

    toast({
        title: "Status Atualizado",
        description: `O status de pagamento de ${selectedClient.name} foi atualizado para ${currentPaymentStatus}.`,
    })

    setIsStatusDialogOpen(false)
    setSelectedClient(null)
    setCurrentPaymentStatus(undefined)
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

  const getPendingInstallments = (client: Client) => {
    if (client.paymentStatus !== 'Parcelado' || !client.installments) {
        return null;
    }
    const paid = client.paidInstallments || 0;
    const total = client.installments;
    const pending = total - paid;
    return `${pending} de ${total}`;
  };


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
                <TableHead>Pagamento</TableHead>
                <TableHead className="hidden lg:table-cell">Parcelas Pendentes</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.length > 0 ? (
                clients.map((client) => (
                  <TableRow key={client.id}>
                    <TableCell className="font-medium">{client.name}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(client.paymentStatus)}>
                        {client.paymentStatus || 'N/A'}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                        {getPendingInstallments(client) || '-'}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                       <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenStatusDialog(client)}
                        >
                            <Edit className="h-4 w-4" />
                            <span className="sr-only">Editar Status</span>
                        </Button>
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
                  <TableCell colSpan={5} className="h-24 text-center">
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
            <div className="grid gap-4 py-4">
                <div>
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
                {parseInt(installments, 10) > 1 && (
                  <div>
                    <Label>Parcelas Pagas ({paidInstallments}/{installments})</Label>
                    <div className="grid grid-cols-5 gap-2 rounded-md border p-2 mt-2">
                      {Array.from({length: parseInt(installments, 10)}, (_, i) => (
                        <div key={i} className="flex items-center space-x-2">
                          <Checkbox 
                            id={`inst-${i}`} 
                            checked={i < paidInstallments}
                            onCheckedChange={(checked) => {
                                const newPaidCount = checked
                                ? Math.max(paidInstallments, i + 1)
                                : i;
                                setPaidInstallments(newPaidCount)
                            }}
                          />
                          <Label htmlFor={`inst-${i}`}>{i + 1}</Label>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsPaymentDialogOpen(false)}>Cancelar</Button>
                <Button onClick={handleProcessPayment}>Confirmar Pagamento</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <Dialog open={isStatusDialogOpen} onOpenChange={setIsStatusDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Alterar Status do Pagamento</DialogTitle>
                <DialogDescription>
                    Atualize o status de pagamento para {selectedClient?.name}.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4">
                <Label htmlFor="payment-status">Status</Label>
                 <Select value={currentPaymentStatus} onValueChange={(val: PaymentStatus) => setCurrentPaymentStatus(val)}>
                    <SelectTrigger id="payment-status">
                        <SelectValue placeholder="Selecione o status" />
                    </SelectTrigger>
                    <SelectContent>
                       <SelectItem value="Pago">Pago</SelectItem>
                       <SelectItem value="Pendente">Pendente</SelectItem>
                       <SelectItem value="Atrasado">Atrasado</SelectItem>
                       <SelectItem value="Parcelado">Parcelado</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsStatusDialogOpen(false)}>Cancelar</Button>
                <Button onClick={handleUpdatePaymentStatus}>Salvar Alterações</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  )
}
