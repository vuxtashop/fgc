
"use client"

import type { Trip, PaymentStatus, Client, TripClient } from "@/lib/types"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileText, Search, CreditCard, Edit, UserPlus, Trash2, FileDown, ListChecks, AlertCircle, ShieldCheck } from "lucide-react"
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
import { useState, useMemo, useCallback } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import * as XLSX from 'xlsx';
import Link from "next/link"
import { Alert, AlertDescription } from "@/components/ui/alert"
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Switch } from "@/components/ui/switch"
import { getClientTotalValue } from "@/lib/utils"

interface ClientListProps {
  trip: Trip;
  allClients: Client[]; // All clients from the database
  onClientListUpdate: (updatedClients: TripClient[]) => void;
}

export function ClientList({ trip, allClients, onClientListUpdate }: ClientListProps) {
  const { toast } = useToast()
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClient, setSelectedClient] = useState<TripClient | null>(null)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false)
  const [currentPaymentStatus, setCurrentPaymentStatus] = useState<PaymentStatus | undefined>(undefined)
  const [isAddClientDialogOpen, setIsAddClientDialogOpen] = useState(false);
  const [searchClientTerm, setSearchClientTerm] = useState('');
  const [isHalfPrice, setIsHalfPrice] = useState(false);
  const [hasInsurance, setHasInsurance] = useState(false);
  const [discount, setDiscount] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');
  const [paymentValue, setPaymentValue] = useState<string>('');
  const [isOverwriteTotal, setIsOverwriteTotal] = useState(false);
  
  const remainingBalance = useMemo(() => {
    if (!selectedClient) return 0;
    const totalValue = getClientTotalValue(selectedClient, trip);
    const amountPaid = selectedClient.amountPaid || 0;
    return totalValue - amountPaid;
  }, [selectedClient, trip]);

  const showPaymentWarning = useMemo(() => {
    if (!paymentValue || !selectedClient) return false;
    const paymentAmount = parseFloat(paymentValue);
    
    if (isOverwriteTotal) {
        const totalValue = getClientTotalValue(selectedClient, trip);
        return paymentAmount > totalValue;
    } else {
        return paymentAmount > remainingBalance;
    }
  }, [paymentValue, selectedClient, remainingBalance, isOverwriteTotal, trip]);

  const handleGenerateReceipt = (client: TripClient) => {
    const doc = new jsPDF();
    const amountPaid = client.amountPaid || 0;
    const totalValue = getClientTotalValue(client, trip);
    const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
    const discountValue = client.discount || 0;
    const remainingBalance = totalValue - amountPaid;

    // Cabeçalho
    doc.setFontSize(22);
    doc.text("Recibo de Pagamento", 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Viagem: ${trip.title}`, 20, 40);
    doc.text(`Destino: ${trip.destination}`, 20, 50);
    doc.text(`Data: ${format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}`, 20, 60);
    doc.line(20, 70, 190, 70);

    // Informações do Cliente
    doc.setFontSize(14);
    doc.text("Recebemos de:", 20, 80);
    doc.setFontSize(12);
    doc.text(client.name, 22, 87);
    if (client.cpf) doc.text(`CPF: ${client.cpf}`, 22, 94);

    // Valores
    doc.setFontSize(14);
    doc.text("Resumo Financeiro:", 20, 110);
    doc.setFontSize(12);
    doc.text(`Valor Base: R$ ${baseValue.toFixed(2)}`, 22, 117);
    if (discountValue > 0) {
      doc.text(`Desconto: - R$ ${discountValue.toFixed(2)}`, 22, 124);
      doc.text(`Valor Total: R$ ${totalValue.toFixed(2)}`, 22, 131);
      doc.setTextColor(0, 128, 0); // Verde
      doc.text(`Valor Pago: R$ ${amountPaid.toFixed(2)}`, 22, 138);
      doc.setTextColor(255, 0, 0); // Vermelho
      doc.text(`Saldo Devedor: R$ ${remainingBalance.toFixed(2)}`, 22, 145);
    } else {
      doc.text(`Valor Total: R$ ${totalValue.toFixed(2)}`, 22, 124);
      doc.setTextColor(0, 128, 0); // Verde
      doc.text(`Valor Pago: R$ ${amountPaid.toFixed(2)}`, 22, 131);
      doc.setTextColor(255, 0, 0); // Vermelho
      doc.text(`Saldo Devedor: R$ ${remainingBalance.toFixed(2)}`, 22, 138);
    }
    doc.setTextColor(0, 0, 0); // Preto

    // Clientes Vinculados
    const linkedClientIds = client.linkedClients?.map(lc => lc.clientId) || [];
    const linkedClientsOnTrip = trip.clients.filter(c => linkedClientIds.includes(c.id));
    let nextY = discountValue > 0 ? 165 : 158;

    if (linkedClientsOnTrip.length > 0) {
        doc.setFontSize(14);
        doc.text("Valores Vinculados:", 20, nextY);
        
        const tableData = linkedClientsOnTrip.map(linkedClient => {
            const linkedTotalValue = getClientTotalValue(linkedClient, trip);
            const relation = client.linkedClients?.find(l => l.clientId === linkedClient.id)?.relationship;
            const nameAndRelation = relation ? `${linkedClient.name} (${relation})` : linkedClient.name;
            return [nameAndRelation, `R$ ${linkedTotalValue.toFixed(2)}`];
        });

        (doc as any).autoTable({
            startY: nextY + 5,
            head: [['Nome', 'Valor Total']],
            body: tableData,
            theme: 'striped',
            headStyles: { fillColor: [22, 163, 74] },
        });
    }

    doc.save(`recibo-${client.name.replace(/\s/g, '_')}.pdf`);
    toast({
      title: "Recibo Gerado",
      description: `O recibo para ${client.name} foi gerado e o download foi iniciado.`,
    })
  }

  const handleOpenPaymentDialog = (client: TripClient) => {
    setSelectedClient(client)
    setIsPaymentDialogOpen(true)
    setPaymentValue('');
    setIsOverwriteTotal(false);
  }

  const handleOpenStatusDialog = (client: TripClient) => {
    setSelectedClient(client)
    setCurrentPaymentStatus(client.paymentStatus)
    setIsStatusDialogOpen(true);
  }

  const handleProcessPayment = () => {
    if (!selectedClient) return

    const amountPaid = parseFloat(paymentValue);
    if (isNaN(amountPaid) || amountPaid < 0) {
      toast({ title: "Valor Inválido", description: "Por favor, insira um valor de pagamento válido.", variant: "destructive" });
      return;
    }
    
    const totalPaid = isOverwriteTotal ? amountPaid : (selectedClient.amountPaid || 0) + amountPaid;
    const totalValue = getClientTotalValue(selectedClient, trip);

    let newStatus: PaymentStatus = 'Pendente';
    if (totalPaid >= totalValue) {
        newStatus = 'Pago';
    }

    const updatedClients = trip.clients.map(c => c.id === selectedClient.id ? {
        ...c,
        amountPaid: totalPaid,
        paymentStatus: newStatus,
    } : c);
    onClientListUpdate(updatedClients);

    toast({
        title: "Pagamento Processado",
        description: `O pagamento para ${selectedClient.name} foi atualizado.`,
    })
    
    setIsPaymentDialogOpen(false)
    setSelectedClient(null)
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

    const discountValue = parseFloat(discount);

    const clientWithDetails: TripClient = { 
        ...clientToAdd, 
        isHalfPrice, 
        hasInsurance,
        discount: isNaN(discountValue) ? 0 : discountValue,
        paymentStatus: 'Pendente', 
        amountPaid: 0 
    };
    const updatedClients = [...trip.clients, clientWithDetails];
    onClientListUpdate(updatedClients);

    toast({
        title: "Cliente Adicionado!",
        description: `${clientToAdd.name} foi adicionado(a) à viagem.`
    })
    setSearchClientTerm('');
    setDiscount('');
    setIsHalfPrice(false);
    setHasInsurance(false);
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
  
  const handleToggleInsurance = useCallback((clientId: string) => {
      const updatedClients = trip.clients.map(c => 
        c.id === clientId ? { ...c, hasInsurance: !c.hasInsurance } : c
      );
      onClientListUpdate(updatedClients);
  }, [trip.clients, onClientListUpdate]);

  const handleUpdateDiscount = useCallback((clientId: string, newDiscount: string) => {
    const client = trip.clients.find(c => c.id === clientId);
    if (!client) return;
  
    const discountValue = parseFloat(newDiscount);
    const validatedDiscount = isNaN(discountValue) ? 0 : discountValue;
  
    const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
    const amountPaid = client.amountPaid || 0;
    const remainingBalance = baseValue - amountPaid;
  
    if (validatedDiscount > remainingBalance) {
      toast({
        title: "Desconto excessivo",
        description: `O desconto não pode ser maior que o saldo devedor de R$ ${remainingBalance.toFixed(2)}.`,
        variant: "destructive",
      });
      // Optionally, reset the input field
      const input = document.getElementById(`discount-${clientId}`) as HTMLInputElement;
      if (input) input.value = client.discount?.toString() || '';
      return;
    }
  
    const newTotalValue = baseValue - validatedDiscount;
    const newStatus = newTotalValue <= amountPaid ? 'Pago' : client.paymentStatus;
  
    const updatedClients = trip.clients.map(c =>
      c.id === clientId ? { ...c, discount: validatedDiscount, paymentStatus: newStatus } : c
    );
    onClientListUpdate(updatedClients);
  }, [trip, onClientListUpdate, toast]);


  const getStatusVariant = (status: PaymentStatus | undefined) => {
    switch (status) {
      case 'Pago':
        return 'default'
      case 'Pendente':
        return 'secondary'
      case 'Atrasado':
        return 'destructive'
      default:
        return 'outline'
    }
  }

  const filteredPageClients = useMemo(() => {
    return trip.clients.filter(client => {
        const normalizedSearchTerm = searchTerm
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        const nameMatch = client.name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .includes(normalizedSearchTerm);
      
      const statusMatch = statusFilter === 'all' || client.paymentStatus === statusFilter;
      return nameMatch && statusMatch;
    });
  }, [trip.clients, searchTerm, statusFilter]);
  
  const availableClientsToAdd = useMemo(() => {
    const allAvailable = allClients.filter(mc => !trip.clients.some(c => c.id === mc.id));
    
    if (!searchClientTerm) {
        return allAvailable;
    }

    const normalizedSearchTerm = searchClientTerm
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    return allAvailable.filter(
        mc => mc.name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .startsWith(normalizedSearchTerm)
    );
  }, [searchClientTerm, trip.clients, allClients]);

  const handleExport = () => {
    const worksheet = XLSX.utils.json_to_sheet(filteredPageClients.map(c => {
        const totalValue = getClientTotalValue(c, trip);
        const amountPaid = c.amountPaid || 0;
        const remainingBalance = totalValue - amountPaid;
        return {
            Nome: c.name,
            CPF: c.cpf,
            'Status Pagamento': c.paymentStatus,
            'Valor Total': totalValue,
            'Valor Pago': amountPaid,
            'Saldo Devedor': remainingBalance,
            'Desconto': c.discount || 0,
            'Paga Meia?': c.isHalfPrice ? 'Sim' : 'Não',
            'Seguro Viagem?': c.hasInsurance ? 'Sim' : 'Não',
        }
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Clientes-${trip.title}`);
    XLSX.writeFile(workbook, `Clientes-${trip.title.replace(/\s+/g, '_')}.xlsx`);
  };

  return (
    <>
    <Card>
      <CardHeader>
        <div className="flex justify-between items-start">
            <div>
                <CardTitle>Clientes na Viagem ({trip.clients.length} / {trip.maxReservations})</CardTitle>
                <CardDescription>Adicione e gerencie os clientes para esta viagem.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
                 <Button asChild variant="secondary">
                    <Link href={`/viagens/${trip.id}/lista-presenca`} target="_blank">
                        <ListChecks className="mr-2 h-4 w-4"/>
                        Lista de Presença
                    </Link>
                 </Button>
                 <Button asChild variant="secondary">
                    <Link href={`/viagens/${trip.id}/lista-seguro`} target="_blank">
                        <ShieldCheck className="mr-2 h-4 w-4"/>
                        Lista Seguro
                    </Link>
                 </Button>
                 <Button onClick={handleExport} variant="outline">
                    <FileDown className="mr-2 h-4 w-4"/>
                    Exportar XLS
                </Button>
                <Button onClick={() => setIsAddClientDialogOpen(true)}>
                    <UserPlus className="mr-2 h-4 w-4"/>
                    Adicionar Cliente
                </Button>
            </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-6 flex flex-col gap-4 md:flex-row">
            <div className="relative flex-grow">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                    placeholder="Buscar cliente na viagem por nome..." 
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
                </SelectContent>
            </Select>
        </div>
        <div className="rounded-md border">
            {filteredPageClients.length > 0 ? (
                <Accordion type="single" collapsible className="w-full">
                    {filteredPageClients.map((client) => {
                       const totalValue = getClientTotalValue(client, trip);
                       const amountPaid = client.amountPaid || 0;
                       const remainingBalance = totalValue - amountPaid;
                       const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
                       const discountValue = client.discount || 0;

                        return (
                        <AccordionItem value={client.id} key={client.id}>
                           <div className="flex items-center pr-4">
                                <AccordionTrigger className="flex-1 px-4 py-2 hover:bg-muted/50">
                                    <div className="flex flex-1 items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium">{client.name}</span>
                                            {client.hasInsurance && <Badge variant="outline" className="border-green-600 text-green-600"><ShieldCheck className="h-3 w-3 mr-1"/>Com Seguro</Badge>}
                                        </div>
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
                                        <div className="text-sm">
                                            Valor Base: R$ {baseValue.toFixed(2)} ({client.isHalfPrice ? 'Meia' : 'Inteira'})
                                        </div>
                                         {discountValue > 0 && (
                                            <div className="text-sm">
                                                Desconto: <span className="text-blue-600">- R$ {discountValue.toFixed(2)}</span>
                                            </div>
                                        )}
                                        <div className="text-sm font-medium">
                                            Valor Total: R$ {totalValue.toFixed(2)}
                                        </div>
                                         <div className="text-sm">
                                            Valor Pago: <span className="text-green-600">R$ {amountPaid.toFixed(2)}</span>
                                        </div>
                                         <div className="text-sm">
                                            Saldo Devedor: <span className="text-red-600">R$ {remainingBalance.toFixed(2)}</span>
                                        </div>
                                    </div>
                                    <div className="flex flex-col md:flex-row gap-2 md:items-center">
                                         <div className="flex items-center gap-2">
                                            <Label htmlFor={`discount-${client.id}`} className="text-sm">Desconto</Label>
                                            <Input 
                                                id={`discount-${client.id}`}
                                                type="number"
                                                className="w-24 h-8"
                                                placeholder="R$"
                                                defaultValue={client.discount || ''}
                                                onBlur={(e) => handleUpdateDiscount(client.id, e.target.value)}
                                            />
                                         </div>
                                         <Button
                                            variant={client.hasInsurance ? "secondary" : "outline"}
                                            size="sm"
                                            onClick={() => handleToggleInsurance(client.id)}
                                        >
                                            <ShieldCheck className="mr-2 h-4 w-4" />
                                            {client.hasInsurance ? 'Remover Seguro' : 'Adicionar Seguro'}
                                        </Button>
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
                                            Lançar/Editar Pag.
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleGenerateReceipt(client)}
                                            disabled={!amountPaid || amountPaid <= 0}
                                        >
                                            <FileText className="mr-2 h-4 w-4" />
                                            Gerar Recibo
                                        </Button>
                                    </div>
                                </div>
                            </AccordionContent>
                        </AccordionItem>
                    )})}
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
                <DialogTitle>Lançar/Editar Pagamento</DialogTitle>
                <DialogDescription>
                    Registre um novo pagamento ou corrija o valor total pago por {selectedClient?.name}.
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
                <div className="text-center">
                    <p className="text-sm text-muted-foreground">Valor Total Pago Atualmente</p>
                    <p className="text-2xl font-bold text-green-600">R$ {(selectedClient?.amountPaid || 0).toFixed(2)}</p>
                    <p className="text-sm text-muted-foreground mt-2">Saldo Remanescente</p>
                    <p className="text-lg font-bold text-red-600">R$ {remainingBalance.toFixed(2)}</p>
                </div>
                <div className="flex items-center space-x-2 justify-center">
                    <Label htmlFor="payment-mode">Adicionar Pagamento</Label>
                    <Switch
                        id="payment-mode"
                        checked={isOverwriteTotal}
                        onCheckedChange={setIsOverwriteTotal}
                    />
                    <Label htmlFor="payment-mode">Corrigir Valor Total</Label>
                </div>
                <div>
                    <Label htmlFor="payment-value">
                         {isOverwriteTotal ? 'Novo Valor Total Pago (R$)' : 'Valor do Pagamento a Adicionar (R$)'}
                    </Label>
                    <Input 
                        id="payment-value" 
                        type="number"
                        placeholder="Ex: 500.00"
                        value={paymentValue}
                        onChange={(e) => setPaymentValue(e.target.value)}
                    />
                </div>
                 {showPaymentWarning && (
                    <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                           O valor inserido é maior que o saldo devedor.
                        </AlertDescription>
                    </Alert>
                )}
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsPaymentDialogOpen(false)}>Cancelar</Button>
                <Button onClick={handleProcessPayment}>Confirmar</Button>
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
                    Busque por nome e adicione clientes a esta viagem.
                </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
                 <div className="flex items-center space-x-2">
                    <Checkbox id="isHalfPrice" checked={isHalfPrice} onCheckedChange={(checked) => setIsHalfPrice(Boolean(checked))} />
                    <label
                        htmlFor="isHalfPrice"
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                        Paga meia-entrada?
                    </label>
                </div>
                <div className="flex items-center space-x-2">
                    <Checkbox id="hasInsurance" checked={hasInsurance} onCheckedChange={(checked) => setHasInsurance(Boolean(checked))} />
                    <label
                        htmlFor="hasInsurance"
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                        Contratou seguro?
                    </label>
                </div>
                <div className="sm:col-span-2">
                    <Label htmlFor="discount">Desconto (R$)</Label>
                    <Input 
                        id="discount"
                        type="number"
                        placeholder="Ex: 50.00"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                    />
                </div>
            </div>
            <div className="relative my-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Buscar cliente por nome..."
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
