"use client"

import type { Trip, PaymentStatus, Client } from "@/lib/types"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileText, Search, CreditCard, Edit, UserPlus, Trash2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useState, useMemo } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { mockClients } from "@/lib/data"

interface ClientListProps {
  trip: Trip;
  onClientListUpdate: (updatedClients: Client[]) => void;
}

export function ClientList({ trip, onClientListUpdate }: ClientListProps) {
  const { toast } = useToast()
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [installments, setInstallments] = useState<string>("1")
  const [paidInstallments, setPaidInstallments] = useState<number>(0)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false)
  const [currentPaymentStatus, setCurrentPaymentStatus] = useState<PaymentStatus | undefined>(undefined)
  const [isAddClientDialogOpen, setIsAddClientDialogOpen] = useState(false);
  const [searchClientTerm, setSearchClientTerm] = useState('');
  const [isHalfPrice, setIsHalfPrice] = useState(false);
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');


  const handleGenerateReceipt = (clientName: string) => {
    toast({
      title: "Recibo Gerado",
      description: `O recibo para ${clientName} foi gerado com sucesso (simulação).`,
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

    const numInstallments = parseInt(installments, 10);
    let newStatus: PaymentStatus = 'Pendente';
    if (numInstallments === 1 && paidInstallments === 1) {
        newStatus = 'Pago';
    } else if (paidInstallments > 0 && paidInstallments < numInstallments) {
        newStatus = 'Parcelado';
    } else if (paidInstallments === numInstallments && numInstallments > 0) {
        newStatus = 'Pago';
    }

    const updatedClients = trip.clients.map(c => c.id === selectedClient.id ? {
        ...c,
        installments: numInstallments,
        paidInstallments,
        paymentStatus: newStatus,
    } : c);
    onClientListUpdate(updatedClients);

    console.log(`Processando pagamento para ${selectedClient.name} em ${installments}x`)
    toast({
        title: "Pagamento Processado",
        description: `O pagamento para ${selectedClient.name} foi atualizado.`,
    })
    
    setIsPaymentDialogOpen(false)
    setSelectedClient(null)
    setInstallments("1")
    setPaidInstallments(0)
  }
    
  const handleUpdatePaymentStatus = () => {
    if (!selectedClient || !currentPaymentStatus) return

    const updatedClients = trip.clients.map(c => c.id === selectedClient.id ? { ...c, paymentStatus: currentPaymentStatus } : c);
    onClientListUpdate(updatedClients);


    toast({
        title: "Status Atualizado",
        description: `O status de pagamento de ${selectedClient.name} foi atualizado para ${currentPaymentStatus}.`,
    })

    setIsStatusDialogOpen(false)
    setSelectedClient(null)
    setCurrentPaymentStatus(undefined)
  }

  const handleAddClientToTrip = (clientToAdd: Client) => {
    if (trip.clients.some(c => c.id === clientToAdd.id)) {
        toast({
            title: "Cliente já adicionado",
            description: `${clientToAdd.name} já está na lista desta viagem.`,
            variant: "destructive"
        })
        return;
    }
    const clientWithPriceType = { ...clientToAdd, isHalfPrice };
    const updatedClients = [...trip.clients, clientWithPriceType];
    onClientListUpdate(updatedClients);

    toast({
        title: "Cliente Adicionado!",
        description: `${clientToAdd.name} foi adicionado(a) à viagem.`
    })
    setIsAddClientDialogOpen(false);
  }

  const handleRemoveClientFromTrip = (clientId: string) => {
    const updatedClients = trip.clients.filter(c => c.id !== clientId);
    onClientListUpdate(updatedClients);

    toast({
        title: "Cliente Removido",
        description: "O cliente foi removido da viagem.",
        variant: 'destructive'
    })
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

  const filteredPageClients = useMemo(() => {
    return trip.clients.filter(client => {
      const searchTermMatch = client.name.toLowerCase().includes(searchTerm.toLowerCase()) || client.cpf.includes(searchTerm);
      const statusMatch = statusFilter === 'all' || client.paymentStatus === statusFilter;
      return searchTermMatch && statusMatch;
    });
  }, [trip.clients, searchTerm, statusFilter]);
  
  const availableClientsToAdd = mockClients.filter(
      mc => !trip.clients.some(c => c.id === mc.id) &&
      (mc.name.toLowerCase().includes(searchClientTerm.toLowerCase()) || mc.cpf.includes(searchClientTerm))
  );

  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle>Clientes na Viagem ({trip.clients.length} / {trip.maxReservations})</CardTitle>
        <CardDescription>Adicione e gerencie os clientes para esta viagem.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-6 flex flex-col gap-4 md:flex-row">
            <div className="relative flex-grow">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                    placeholder="Buscar cliente na viagem por nome ou CPF..." 
                    className="pl-10"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
             <Select onValueChange={(value: PaymentStatus | 'all') => setStatusFilter(value)} defaultValue="all">
                <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="Filtrar por status" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">Todos os Status</SelectItem>
                    <SelectItem value="Pago">Pago</SelectItem>
                    <SelectItem value="Pendente">Pendente</SelectItem>
                    <SelectItem value="Atrasado">Atrasado</SelectItem>
                    <SelectItem value="Parcelado">Parcelado</SelectItem>
                </SelectContent>
            </Select>
            <Button onClick={() => setIsAddClientDialogOpen(true)}>
                <UserPlus className="mr-2 h-4 w-4"/>
                Adicionar Cliente
            </Button>
        </div>
        <div className="rounded-md border">
            {filteredPageClients.length > 0 ? (
                <Accordion type="single" collapsible className="w-full">
                    {filteredPageClients.map((client) => (
                        <AccordionItem value={client.id} key={client.id}>
                           <div className="flex items-center pr-4">
                                <AccordionTrigger className="flex-1 px-4 py-2 hover:bg-muted/50">
                                    <div className="flex flex-1 items-center justify-between">
                                        <span className="font-medium">{client.name}</span>
                                        <Badge variant={getStatusVariant(client.paymentStatus)}>
                                            {client.paymentStatus || 'N/A'}
                                        </Badge>
                                    </div>
                                </AccordionTrigger>
                                <div onClick={(e) => e.stopPropagation()}>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="text-destructive hover:bg-destructive/10"
                                        onClick={() => handleRemoveClientFromTrip(client.id)}
                                    >
                                        <Trash2 className="h-4 w-4"/>
                                        <span className="sr-only">Remover da Viagem</span>
                                    </Button>
                                </div>
                            </div>
                            <AccordionContent className="p-4 bg-muted/20">
                                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                                    <div>
                                        <h4 className="font-semibold mb-2">Detalhes do Pagamento</h4>
                                        <div className="text-sm">Status: <Badge variant={getStatusVariant(client.paymentStatus)}>{client.paymentStatus}</Badge></div>
                                        {client.paymentStatus === 'Parcelado' && client.installments && (
                                            <div className="text-sm">
                                                Parcelas: {client.paidInstallments || 0} de {client.installments} pagas
                                            </div>
                                        )}
                                        <div className="text-sm">
                                            Valor: {client.isHalfPrice ? `R$ ${(trip.halfPriceValue || trip.estimatedValue).toFixed(2)} (Meia)` : `R$ ${trip.estimatedValue.toFixed(2)} (Inteira)`}
                                        </div>
                                    </div>
                                    <div className="flex flex-col md:flex-row gap-2 md:items-center">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleOpenStatusDialog(client)}
                                        >
                                            <Edit className="mr-2 h-4 w-4" />
                                            Alterar Status
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleOpenPaymentDialog(client)}
                                        >
                                            <CreditCard className="mr-2 h-4 w-4" />
                                            Processar Pagamento
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleGenerateReceipt(client.name)}
                                            disabled={client.paymentStatus !== 'Pago' && client.paymentStatus !== 'Parcelado'}
                                        >
                                            <FileText className="mr-2 h-4 w-4" />
                                            Gerar Recibo
                                        </Button>
                                    </div>
                                </div>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            ) : (
                <div className="h-24 text-center flex items-center justify-center">
                    <p>Nenhum cliente encontrado com os filtros atuais.</p>
                </div>
            )}
        </div>
      </CardContent>
    </Card>

    {/* Payment Dialog */}
    <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Processar Pagamento</DialogTitle>
                <DialogDescription>
                    Gerencie o pagamento de {selectedClient?.name}.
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
                                    {i + 1}x
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                {parseInt(installments, 10) > 0 && (
                  <div>
                    <Label>Parcelas Pagas ({paidInstallments}/{installments})</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2 rounded-md border p-2 mt-2">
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
                          <Label htmlFor={`inst-${i}`}>Parcela {i + 1}</Label>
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

    {/* Status Dialog */}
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
    
    {/* Add Client Dialog */}
    <Dialog open={isAddClientDialogOpen} onOpenChange={setIsAddClientDialogOpen}>
        <DialogContent className="max-w-2xl">
            <DialogHeader>
                <DialogTitle>Adicionar Cliente à Viagem</DialogTitle>
                <DialogDescription>
                    Busque por nome ou CPF e adicione clientes a esta viagem.
                </DialogDescription>
            </DialogHeader>
             <div className="flex items-center space-x-2 my-4">
                <Checkbox id="isHalfPrice" checked={isHalfPrice} onCheckedChange={(checked) => setIsHalfPrice(Boolean(checked))} />
                <label
                    htmlFor="isHalfPrice"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                    Este cliente pagará meia-entrada?
                </label>
            </div>
            <div className="relative my-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Buscar cliente por nome ou CPF..."
                    className="pl-10"
                    value={searchClientTerm}
                    onChange={(e) => setSearchClientTerm(e.target.value)}
                />
            </div>
            <div className="max-h-[300px] overflow-y-auto pr-4">
                {availableClientsToAdd.length > 0 ? (
                    availableClientsToAdd.map(client => (
                        <div key={client.id} className="flex items-center justify-between p-2 rounded-md hover:bg-muted">
                            <div>
                                <p className="font-medium">{client.name}</p>
                                <p className="text-sm text-muted-foreground">{client.cpf}</p>
                            </div>
                            <Button size="sm" onClick={() => handleAddClientToTrip(client)}>
                                <UserPlus className="mr-2 h-4 w-4"/>
                                Adicionar
                            </Button>
                        </div>
                    ))
                ) : (
                    <p className="text-center text-muted-foreground py-4">Nenhum cliente encontrado ou todos já foram adicionados.</p>
                )}
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsAddClientDialogOpen(false)}>Fechar</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  )
}
