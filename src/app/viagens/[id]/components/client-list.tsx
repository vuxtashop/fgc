
"use client"

import type { Trip, PaymentStatus, Client, TripClient, Payment } from "@/lib/types"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileText, Search, CreditCard, Edit, UserPlus, Trash2, FileDown, ListChecks, ShieldCheck, CalendarIcon, Accessibility, DollarSign } from "lucide-react"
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
import { useState, useMemo, useCallback, useEffect } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import * as XLSX from 'xlsx';
import Link from "next/link"
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getClientTotalValue } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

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
  const [hotelValue, setHotelValue] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');
  
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentDate, setNewPaymentDate] = useState<Date | undefined>(new Date());

  useEffect(() => {
    if (isAddClientDialogOpen) {
        setHotelValue((trip.hotelValue || 0).toString());
    }
  }, [isAddClientDialogOpen, trip.hotelValue]);

  const getAmountPaid = (client: TripClient) => {
    return client.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
  }

  const handleGenerateReceipt = (client: TripClient) => {
    const doc = new jsPDF();
    const amountPaid = getAmountPaid(client);
    const totalValue = getClientTotalValue(client, trip);
    const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
    const discountValue = client.discount || 0;
    const insuranceValue = client.hasInsurance ? (trip.insuranceValue || 0) : 0;
    const remainingBalance = totalValue - amountPaid;

    // Header
    doc.setFontSize(22);
    doc.text("Recibo de Pagamento", 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Viagem: ${trip.title}`, 20, 40);
    doc.text(`Destino: ${trip.destination}`, 20, 50);
    doc.text(`Data: ${format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}`, 20, 60);
    doc.line(20, 70, 190, 70);

    // Client Info
    doc.setFontSize(14);
    doc.text("Recebemos de:", 20, 80);
    doc.setFontSize(12);
    doc.text(client.name, 22, 87);
    if (client.cpf) doc.text(`CPF: ${client.cpf}`, 22, 94);

    // Values
    doc.setFontSize(14);
    doc.text("Resumo Financeiro:", 20, 110);
    doc.setFontSize(12);
    
    let nextY = 117;
    doc.text(`Valor Base: R$ ${baseValue.toFixed(2)}`, 22, nextY);
    nextY += 7;
    if (insuranceValue > 0) {
        doc.text(`Adicional Seguro Viagem: + R$ ${insuranceValue.toFixed(2)}`, 22, nextY);
        nextY += 7;
    }
    if (discountValue > 0) {
        doc.text(`Desconto: - R$ ${discountValue.toFixed(2)}`, 22, nextY);
        nextY += 7;
    }
    doc.text(`Valor Total: R$ ${totalValue.toFixed(2)}`, 22, nextY);
    nextY += 7;
    doc.setTextColor(0, 128, 0); // Green
    doc.text(`Valor Pago: R$ ${amountPaid.toFixed(2)}`, 22, nextY);
    nextY += 7;
    doc.setTextColor(255, 0, 0); // Red
    doc.text(`Saldo Devedor: R$ ${remainingBalance.toFixed(2)}`, 22, nextY);
    nextY += 7;
    doc.setTextColor(0, 0, 0); // Black

    nextY += 3;

    // Payment History
    if (client.payments && client.payments.length > 0) {
        doc.setFontSize(14);
        doc.text("Histórico de Pagamentos:", 20, nextY);
        const paymentData = client.payments.map(p => [
            format(parseISO(p.date), "dd/MM/yyyy"),
            `R$ ${p.amount.toFixed(2)}`
        ]);
        (doc as any).autoTable({
            startY: nextY + 5,
            head: [['Data', 'Valor Pago']],
            body: paymentData,
            theme: 'striped',
        });
        nextY = (doc as any).lastAutoTable.finalY + 15;
    }

    // Linked Clients
    const linkedClientIds = client.linkedClients?.map(lc => lc.clientId) || [];
    const linkedClientsOnTrip = trip.clients.filter(c => linkedClientIds.includes(c.id));

    if (linkedClientsOnTrip.length > 0) {
        doc.setFontSize(14);
        doc.text("Valores Vinculados:", 20, nextY);
        
        const tableData = linkedClientsOnTrip.map(linkedClient => {
            const linkedTotalValue = getClientTotalValue(linkedClient, trip);
            const linkedAmountPaid = getAmountPaid(linkedClient);
            const linkedRemainingBalance = linkedTotalValue - linkedAmountPaid;
            const relation = client.linkedClients?.find(l => l.clientId === linkedClient.id)?.relationship;
            
            const linkedBaseValue = linkedClient.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
            const linkedDiscountValue = linkedClient.discount || 0;
            const linkedInsuranceValue = linkedClient.hasInsurance ? (trip.insuranceValue || 0) : 0;
            
            let details = `Base: R$ ${linkedBaseValue.toFixed(2)}`;
            if(linkedInsuranceValue > 0) details += `\nSeguro: + R$ ${linkedInsuranceValue.toFixed(2)}`;
            if(discountValue > 0) details += `\nDesc: - R$ ${discountValue.toFixed(2)}`;

            const nameAndRelation = relation ? `${linkedClient.name}\n(${relation})` : linkedClient.name;
            return [
                nameAndRelation,
                details,
                `R$ ${linkedTotalValue.toFixed(2)}`,
                `R$ ${linkedAmountPaid.toFixed(2)}`,
                { content: `R$ ${linkedRemainingBalance.toFixed(2)}`, styles: { textColor: linkedRemainingBalance > 0 ? [255, 0, 0] : [0, 128, 0] } }
            ];
        });

        (doc as any).autoTable({
            startY: nextY + 5,
            head: [['Nome', 'Detalhes', 'Valor Total', 'Valor Pago', 'Saldo Devedor']],
            body: tableData,
            theme: 'grid',
            headStyles: { fillColor: [22, 163, 74] },
            columnStyles: {
                0: { cellWidth: 40 },
                1: { cellWidth: 40 },
                2: { cellWidth: 30 },
                3: { cellWidth: 30 },
                4: { cellWidth: 30 },
            }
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
    setNewPaymentAmount('');
    setNewPaymentDate(new Date());
  }

  const handleOpenStatusDialog = (client: TripClient) => {
    setSelectedClient(client)
    setCurrentPaymentStatus(client.paymentStatus)
    setIsStatusDialogOpen(true);
  }

  const handleAddPayment = () => {
    if (!selectedClient || !newPaymentAmount || !newPaymentDate) {
      toast({ title: "Erro", description: "Preencha o valor e a data do pagamento.", variant: "destructive" });
      return;
    }

    const amount = parseFloat(newPaymentAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Valor Inválido", description: "O valor do pagamento deve ser positivo.", variant: "destructive" });
      return;
    }

    const newPayment: Payment = {
      id: `pay_${Date.now()}_${Math.random()}`,
      amount,
      date: newPaymentDate.toISOString(),
    };
    
    const existingPayments = selectedClient.payments || [];
    const updatedPayments = [...existingPayments, newPayment];
    
    const totalPaid = updatedPayments.reduce((acc, p) => acc + p.amount, 0);
    const totalValue = getClientTotalValue(selectedClient, trip);

    let newStatus: PaymentStatus = totalPaid >= totalValue ? 'Pago' : 'Pendente';

    const updatedClients = trip.clients.map(c => 
      c.id === selectedClient.id 
        ? { ...c, payments: updatedPayments, paymentStatus: newStatus } 
        : c
    );
    onClientListUpdate(updatedClients);
    
    toast({ title: "Pagamento Adicionado", description: `Pagamento de R$ ${amount.toFixed(2)} registrado para ${selectedClient.name}.` });
    
    const refreshedClient = updatedClients.find(c => c.id === selectedClient.id);
    if (refreshedClient) setSelectedClient(refreshedClient);

    setNewPaymentAmount('');
    setNewPaymentDate(new Date());
  };

  const handleRemovePayment = (paymentId: string) => {
    if (!selectedClient) return;

    const updatedPayments = selectedClient.payments?.filter(p => p.id !== paymentId) || [];
    
    const totalPaid = updatedPayments.reduce((acc, p) => acc + p.amount, 0);
    const totalValue = getClientTotalValue(selectedClient, trip);

    let newStatus: PaymentStatus = totalPaid >= totalValue ? 'Pago' : 'Pendente';

    const updatedClients = trip.clients.map(c => 
      c.id === selectedClient.id 
        ? { ...c, payments: updatedPayments, paymentStatus: newStatus } 
        : c
    );
    onClientListUpdate(updatedClients);

    toast({ title: "Pagamento Removido", description: `O pagamento foi removido do histórico de ${selectedClient.name}.`, variant: "destructive" });

    const refreshedClient = updatedClients.find(c => c.id === selectedClient.id);
    if (refreshedClient) setSelectedClient(refreshedClient);
  };
    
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
    const hotelVal = parseFloat(hotelValue);

    const clientWithDetails: TripClient = { 
        ...clientToAdd, 
        isHalfPrice, 
        hasInsurance,
        discount: isNaN(discountValue) ? 0 : discountValue,
        hotelValue: isNaN(hotelVal) ? 0 : hotelVal,
        paymentStatus: 'Pendente', 
        payments: []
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
    setHotelValue((trip.hotelValue || 0).toString());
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

  const handlePayInsurance = useCallback((client: TripClient) => {
    const insuranceValue = trip.insuranceValue || 0;
    if (!client.hasInsurance || insuranceValue <= 0) return;

    const newPayment: Payment = {
        id: `pay_ins_${Date.now()}_${Math.random()}`,
        amount: insuranceValue,
        date: new Date().toISOString(),
    };

    const existingPayments = client.payments || [];
    const updatedPayments = [...existingPayments, newPayment];

    const totalPaid = updatedPayments.reduce((acc, p) => acc + p.amount, 0);
    const totalValue = getClientTotalValue(client, trip);

    let newStatus: PaymentStatus = totalPaid >= totalValue ? 'Pago' : 'Pendente';

    const updatedClients = trip.clients.map(c =>
        c.id === client.id
            ? { ...c, payments: updatedPayments, paymentStatus: newStatus }
            : c
    );
    onClientListUpdate(updatedClients);

    toast({ title: "Pagamento de Seguro Adicionado", description: `Pagamento de R$ ${insuranceValue.toFixed(2)} registrado para ${client.name}.` });
}, [trip, onClientListUpdate, toast]);


  const handleUpdateDiscount = useCallback((clientId: string, newDiscount: string) => {
    const client = trip.clients.find(c => c.id === clientId);
    if (!client) return;
  
    const discountValue = parseFloat(newDiscount);
    const validatedDiscount = isNaN(discountValue) ? 0 : discountValue;
  
    const totalValue = getClientTotalValue(client, trip);
    const amountPaid = getAmountPaid(client);
    const remainingBalance = totalValue - amountPaid;
  
    if (validatedDiscount > remainingBalance + (client.discount || 0)) {
      toast({
        title: "Desconto excessivo",
        description: `O desconto não pode ser maior que o saldo devedor de R$ ${remainingBalance.toFixed(2)}.`,
        variant: "destructive",
      });
      const input = document.getElementById(`discount-${clientId}`) as HTMLInputElement;
      if (input) input.value = client.discount?.toString() || '';
      return;
    }
  
    const newTotalValue = (client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue) - validatedDiscount;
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
    // Export ALL clients of the trip, ignoring search filters, with detailed internal data
    const worksheet = XLSX.utils.json_to_sheet(trip.clients.map(c => {
        const totalValue = getClientTotalValue(c, trip);
        const amountPaid = getAmountPaid(c);
        const remainingBalance = totalValue - amountPaid;
        return {
            Nome: c.name,
            CPF: c.cpf,
            RG: c.rg || '',
            'Data de Nascimento': c.birthDate || '',
            WhatsApp: c.whatsapp || '',
            Email: c.email || '',
            'Endereço': c.address || '',
            'PCD?': c.hasDisability ? 'Sim' : 'Não',
            'Detalhes PCD': c.disabilityDetails || '',
            'Status Pagamento': c.paymentStatus,
            'Valor Total (Viagem + Seguro)': totalValue,
            'Valor Pago': amountPaid,
            'Saldo Devedor': remainingBalance,
            'Desconto Aplicado': c.discount || 0,
            'Valor Hotel (Controle)': c.hotelValue || 0,
            'Paga Meia?': c.isHalfPrice ? 'Sim' : 'Não',
            'Contratou Seguro?': c.hasInsurance ? 'Sim' : 'Não',
            'Contatos de Emergência': c.emergencyContacts?.map(ec => `${ec.name} (${ec.phone} - ${ec.relationship})`).join('; ') || '',
            'Histórico de Pagamentos': c.payments?.map(p => `R$ ${p.amount.toFixed(2)} (${format(parseISO(p.date), 'dd/MM/yy')})`).join(' | ') || ''
        }
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Lista_Completa_${trip.title}`);
    XLSX.writeFile(workbook, `Lista_Clientes_${trip.title.replace(/\s+/g, '_')}.xlsx`);
    
    toast({
        title: "Exportação Concluída",
        description: "A lista completa com todos os dados internos foi exportada."
    });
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
                    <Link href={`/viagens/${trip.id}/relatorio-financeiro`} target="_blank">
                        <DollarSign className="mr-2 h-4 w-4"/>
                        Relatório Financeiro
                    </Link>
                 </Button>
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
                       const amountPaid = getAmountPaid(client);
                       const totalValue = getClientTotalValue(client, trip);
                       const remainingBalance = totalValue - amountPaid;
                       
                       const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
                       const discountValue = client.discount || 0;
                       const tripBaseValueWithDiscount = baseValue - discountValue;
                       
                       const insuranceValue = client.hasInsurance ? (trip.insuranceValue || 0) : 0;
                       const clientHotelValue = client.hotelValue || 0;

                       const paidForTrip = Math.min(amountPaid, tripBaseValueWithDiscount);
                       const paidForInsurance = Math.max(0, amountPaid - tripBaseValueWithDiscount);

                        return (
                        <AccordionItem value={client.id} key={client.id}>
                           <div className="flex items-center pr-4">
                                <AccordionTrigger className="flex-1 px-4 py-2 hover:bg-muted/50">
                                    <div className="flex flex-1 items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium">{client.name}</span>
                                            {client.hasInsurance && <Badge variant="outline" className="border-green-600 text-green-600"><ShieldCheck className="h-3 w-3 mr-1"/>Com Seguro</Badge>}
                                            {client.hasDisability && (
                                                <TooltipProvider>
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Accessibility className="h-4 w-4 text-blue-500 cursor-pointer" />
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                            <p className="max-w-xs break-words">{client.disabilityDetails || 'Nenhuma observação.'}</p>
                                                        </TooltipContent>
                                                    </Tooltip>
                                                </TooltipProvider>
                                            )}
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
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Financial Table */}
                                    <div className="space-y-2">
                                        <h4 className="font-semibold">Resumo Financeiro</h4>
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead></TableHead>
                                                    <TableHead className="text-right">Viagem</TableHead>
                                                    <TableHead className="text-right">Seguro</TableHead>
                                                    <TableHead className="text-right">Total</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                <TableRow>
                                                    <TableCell className="font-medium">Estimado</TableCell>
                                                    <TableCell className="text-right">R$ {tripBaseValueWithDiscount.toFixed(2)}</TableCell>
                                                    <TableCell className="text-right">R$ {insuranceValue.toFixed(2)}</TableCell>
                                                    <TableCell className="text-right">R$ {totalValue.toFixed(2)}</TableCell>
                                                </TableRow>
                                                <TableRow>
                                                    <TableCell className="font-medium">Pago</TableCell>
                                                    <TableCell className="text-right text-green-600">R$ {paidForTrip.toFixed(2)}</TableCell>
                                                    <TableCell className="text-right text-green-600">R$ {paidForInsurance.toFixed(2)}</TableCell>
                                                    <TableCell className="text-right text-green-600">R$ {amountPaid.toFixed(2)}</TableCell>
                                                </TableRow>
                                                <TableRow>
                                                    <TableCell className="font-medium">Saldo Devedor</TableCell>
                                                    <TableCell className="text-right text-red-600">R$ {(tripBaseValueWithDiscount - paidForTrip).toFixed(2)}</TableCell>
                                                    <TableCell className="text-right text-red-600">R$ {(insuranceValue - paidForInsurance).toFixed(2)}</TableCell>
                                                    <TableCell className="text-right text-red-600 font-bold">R$ {remainingBalance.toFixed(2)}</TableCell>
                                                </TableRow>
                                            </TableBody>
                                        </Table>
                                        <p className="text-xs text-muted-foreground pt-1">
                                            Valor base da viagem: R$ {baseValue.toFixed(2)} {client.isHalfPrice && "(Meia)"}. Desconto: R$ {discountValue.toFixed(2)}. Valor Hotel (Controle): R$ {clientHotelValue.toFixed(2)}.
                                        </p>
                                    </div>
                                    {/* Action Buttons */}
                                    <div className="flex flex-col gap-2 justify-between">
                                        <div className="flex flex-col gap-2">
                                            <div className="flex items-center gap-2">
                                                <Label htmlFor={`discount-${client.id}`} className="text-sm shrink-0">Desconto (R$)</Label>
                                                <Input 
                                                    id={`discount-${client.id}`}
                                                    type="number"
                                                    className="w-full h-9"
                                                    placeholder="0.00"
                                                    defaultValue={client.discount?.toString() || ''}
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
                                        </div>
                                        <div className="flex flex-wrap gap-2 justify-end">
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
                                                Lançar Pag.
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleGenerateReceipt(client)}
                                                disabled={amountPaid <= 0}
                                            >
                                                <FileText className="mr-2 h-4 w-4" />
                                                Gerar Recibo
                                            </Button>
                                        </div>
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
        <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
                <DialogTitle>Gerenciar Pagamentos de {selectedClient?.name}</DialogTitle>
                <DialogDescription>
                    Adicione ou remova pagamentos do histórico do cliente.
                </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                {/* Payment History */}
                <div className="space-y-4">
                    <h4 className="font-medium">Histórico de Pagamentos</h4>
                    <div className="max-h-60 overflow-y-auto pr-2 space-y-2 rounded-md border p-2">
                        {selectedClient?.payments && selectedClient.payments.length > 0 ? (
                            selectedClient.payments.map(payment => (
                                <div key={payment.id} className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded-md">
                                    <div>
                                        <p className="font-semibold">R$ {payment.amount.toFixed(2)}</p>
                                        <p className="text-xs text-muted-foreground">{format(parseISO(payment.date), "dd/MM/yyyy")}</p>
                                    </div>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleRemovePayment(payment.id)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                </div>
                            ))
                        ) : (
                            <p className="text-sm text-muted-foreground text-center py-4">Nenhum pagamento registrado.</p>
                        )}
                    </div>
                </div>

                {/* Add New Payment */}
                <div className="space-y-4">
                    <h4 className="font-medium">Adicionar Novo Pagamento</h4>
                    <div className="space-y-2">
                        <Label htmlFor="payment-amount">Valor (R$)</Label>
                        <Input
                            id="payment-amount"
                            type="number"
                            placeholder="Ex: 500.00"
                            value={newPaymentAmount}
                            onChange={(e) => setNewPaymentAmount(e.target.value)}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Data do Pagamento</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                variant={"outline"}
                                className={cn(
                                    "w-full justify-start text-left font-normal",
                                    !newPaymentDate && "text-muted-foreground"
                                )}
                                >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {newPaymentDate ? format(newPaymentDate, "PPP", { locale: ptBR }) : <span>Escolha uma data</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar
                                mode="single"
                                selected={newPaymentDate}
                                onSelect={setNewPaymentDate}
                                initialFocus
                                locale={ptBR}
                                />
                            </PopoverContent>
                        </Popover>
                    </div>
                    <Button onClick={handleAddPayment} className="w-full">Adicionar Pagamento</Button>
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsPaymentDialogOpen(false)}>Fechar</Button>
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
                <div className="sm:col-span-1">
                    <Label htmlFor="discount">Desconto (R$)</Label>
                    <Input 
                        id="discount"
                        type="number"
                        placeholder="Ex: 50.00"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                    />
                </div>
                 <div className="sm:col-span-1">
                    <Label htmlFor="hotelValue">Valor do Hotel (Controle)</Label>
                    <Input 
                        id="hotelValue"
                        type="number"
                        placeholder="Ex: 800.00"
                        value={hotelValue}
                        onChange={(e) => setHotelValue(e.target.value)}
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
