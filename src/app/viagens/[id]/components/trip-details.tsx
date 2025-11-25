
"use client"

import type { Trip, TripPartner, OtherCost, Payment, PaymentStatus, TripClient } from "@/lib/types"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { useToast } from "@/hooks/use-toast"
import { Edit, PlusCircle, Trash2, CreditCard, CalendarIcon } from "lucide-react"
import { useState, useCallback } from "react"
import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import { EditTripForm } from "./edit-trip-form"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { getClientTotalValue } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

interface TripDetailsProps {
  trip: Trip
  onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
}

type CostItem = (TripPartner & { itemType: 'partner' }) | (OtherCost & { itemType: 'otherCost' }) | ({ itemType: 'hotel' } & { cost: number; payments?: Payment[]; paymentStatus?: PaymentStatus; name: string });


export function TripDetails({ trip, onTripUpdate }: TripDetailsProps) {
  const { toast } = useToast()
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  
  const [isCostPaymentDialogOpen, setIsCostPaymentDialogOpen] = useState(false);
  const [selectedCostItem, setSelectedCostItem] = useState<CostItem | null>(null);
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentDate, setNewPaymentDate] = useState<Date | undefined>(new Date());

  // States for adding new items
  const [newPartner, setNewPartner] = useState({ name: '', type: 'Outro' as TripPartner['type'], cost: '' });
  const [newCost, setNewCost] = useState({ description: '', cost: '' });

  const getAmountPaid = (item: TripPartner | OtherCost | { payments?: Payment[] }) => {
    return item.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
  };

  const getStatusVariant = (status: PaymentStatus | undefined) => {
    switch (status) {
      case 'Pago': return 'default';
      case 'Pendente': return 'secondary';
      case 'Atrasado': return 'destructive';
      default: return 'outline';
    }
  };

  const handleAddPartner = () => {
    if (!newPartner.name || !newPartner.cost) {
        toast({ title: "Erro", description: "Preencha o nome e o custo do parceiro.", variant: "destructive" });
        return;
    }
    const partnerToAdd: TripPartner = {
        id: `p-${Date.now()}`,
        name: newPartner.name,
        type: newPartner.type,
        cost: parseFloat(newPartner.cost),
        payments: [],
        paymentStatus: 'Pendente',
    };
    const updatedPartners = [...(trip.partners || []), partnerToAdd];
    onTripUpdate({ partners: updatedPartners });
    setNewPartner({ name: '', type: 'Outro', cost: '' });
    toast({ title: "Sucesso", description: "Parceiro adicionado." });
  }
  
  const handleRemovePartner = (id: string) => {
    const updatedPartners = trip.partners.filter(p => p.id !== id);
    onTripUpdate({ partners: updatedPartners });
  }

  const handleUpdatePartnerCost = useCallback((partnerId: string, newCost: string) => {
    const costValue = parseFloat(newCost);
    if (isNaN(costValue) || costValue < 0) {
      toast({ title: "Valor inválido", variant: "destructive" });
      return;
    }
    const updatedPartners = (trip.partners || []).map(p =>
      p.id === partnerId ? { ...p, cost: costValue } : p
    );
    onTripUpdate({ partners: updatedPartners });
    toast({ title: "Custo do parceiro atualizado!" });
  }, [trip.partners, onTripUpdate, toast]);

  const handleAddCost = () => {
    if (!newCost.description || !newCost.cost) {
        toast({ title: "Erro", description: "Preencha a descrição e o custo.", variant: "destructive" });
        return;
    }
    const costToAdd: OtherCost = {
        id: `c-${Date.now()}`,
        description: newCost.description,
        cost: parseFloat(newCost.cost),
        payments: [],
        paymentStatus: 'Pendente',
    };
    const updatedOtherCosts = [...(trip.otherCosts || []), costToAdd];
    onTripUpdate({ otherCosts: updatedOtherCosts });
    setNewCost({ description: '', cost: '' });
    toast({ title: "Sucesso", description: "Custo adicional adicionado." });
  }
  
  const handleUpdatePartnerDueDate = (partnerId: string, date: Date | undefined) => {
    const updatedPartners = (trip.partners || []).map(p =>
      p.id === partnerId ? { ...p, paymentDueDate: date?.toISOString() } : p
    );
    onTripUpdate({ partners: updatedPartners });
  };
  
  const handleUpdateHotelDueDate = (date: Date | undefined) => {
    onTripUpdate({ hotelPaymentDueDate: date?.toISOString() });
  };


  const handleRemoveCost = (id: string) => {
    const updatedOtherCosts = trip.otherCosts.filter(c => c.id !== id);
    onTripUpdate({ otherCosts: updatedOtherCosts });
  }

  const handleUpdateOtherCost = useCallback((costId: string, newCost: string) => {
    const costValue = parseFloat(newCost);
    if (isNaN(costValue) || costValue < 0) {
      toast({ title: "Valor inválido", variant: "destructive" });
      return;
    }
    const updatedOtherCosts = (trip.otherCosts || []).map(c =>
      c.id === costId ? { ...c, cost: costValue } : c
    );
    onTripUpdate({ otherCosts: updatedOtherCosts });
    toast({ title: "Custo atualizado!" });
  }, [trip.otherCosts, onTripUpdate, toast]);
  
  const handleSaveTripChanges = async (updatedTripData: Partial<Omit<Trip, 'id'>>) => {
    await onTripUpdate(updatedTripData);
    setIsEditDialogOpen(false);
  }
  
  const handleOpenCostPaymentDialog = (item: CostItem) => {
    setSelectedCostItem(item);
    setIsCostPaymentDialogOpen(true);
    setNewPaymentAmount('');
    setNewPaymentDate(new Date());
  };
  
  const handleAddCostPayment = () => {
    if (!selectedCostItem || !newPaymentAmount || !newPaymentDate) return;
    const amount = parseFloat(newPaymentAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Valor Inválido", variant: "destructive" });
      return;
    }

    const newPayment: Payment = { id: `pay_${Date.now()}_${Math.random()}`, amount, date: newPaymentDate.toISOString() };
    const existingPayments = selectedCostItem.payments || [];
    const updatedPayments = [...existingPayments, newPayment];
    const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
    const newStatus: PaymentStatus = totalPaid >= selectedCostItem.cost ? 'Pago' : 'Pendente';

    if (selectedCostItem.itemType === 'partner') {
      const updatedPartners = trip.partners.map(p => p.id === selectedCostItem.id ? { ...p, payments: updatedPayments, paymentStatus: newStatus } : p);
      onTripUpdate({ partners: updatedPartners });
    } else if (selectedCostItem.itemType === 'otherCost') {
      const updatedOtherCosts = trip.otherCosts.map(c => c.id === selectedCostItem.id ? { ...c, payments: updatedPayments, paymentStatus: newStatus } : c);
      onTripUpdate({ otherCosts: updatedOtherCosts });
    } else if (selectedCostItem.itemType === 'hotel') {
        onTripUpdate({ hotelPayments: updatedPayments });
    }
    toast({ title: "Pagamento Adicionado" });
    setNewPaymentAmount('');
  };

  const handleRemoveCostPayment = (paymentId: string) => {
    if (!selectedCostItem) return;

    const updatedPayments = selectedCostItem.payments?.filter(p => p.id !== paymentId) || [];
    
    if (selectedCostItem.itemType === 'partner') {
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const newStatus: PaymentStatus = totalPaid >= selectedCostItem.cost ? 'Pago' : 'Pendente';
        const updatedPartners = trip.partners.map(p => p.id === selectedCostItem.id ? { ...p, payments: updatedPayments, paymentStatus: newStatus } : p);
        onTripUpdate({ partners: updatedPartners });
    } else if (selectedCostItem.itemType === 'otherCost') {
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const newStatus: PaymentStatus = totalPaid >= selectedCostItem.cost ? 'Pago' : 'Pendente';
        const updatedOtherCosts = trip.otherCosts.map(c => c.id === selectedCostItem.id ? { ...c, payments: updatedPayments, paymentStatus: newStatus } : c);
        onTripUpdate({ otherCosts: updatedOtherCosts });
    } else if (selectedCostItem.itemType === 'hotel') {
        onTripUpdate({ hotelPayments: updatedPayments });
    }
    toast({ title: "Pagamento Removido", variant: "destructive" });
  };
  
  const totalHotelCost = (trip.clients || []).reduce((sum, c) => sum + (c.hotelValue || 0), 0);
  const totalHotelPaid = getAmountPaid({ payments: trip.hotelPayments });
  const hotelPaymentStatus: PaymentStatus = totalHotelPaid >= totalHotelCost && totalHotelCost > 0 ? 'Pago' : 'Pendente';

  const totalPartnerCost = (trip.partners || []).reduce((sum, p) => sum + p.cost, 0);
  const totalOtherCost = (trip.otherCosts || []).reduce((sum, c) => sum + c.cost, 0);
  const totalCost = totalHotelCost + totalPartnerCost + totalOtherCost;
  
  const totalPaidToSuppliers = [...(trip.partners || []), ...(trip.otherCosts || [])].reduce((sum, item) => sum + getAmountPaid(item), 0) + totalHotelPaid;
  const pendingToPay = totalCost - totalPaidToSuppliers;

  const estimatedRevenue = trip.clients.reduce((sum, client: TripClient) => {
    const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
    const discountValue = client.discount || 0;
    // Insurance is not part of the estimated revenue for profit calculation
    return sum + (baseValue - discountValue);
  }, 0);

  const totalReceived = trip.clients.reduce((sum, client) => {
    const clientTotalPaid = client.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
    return sum + clientTotalPaid;
  }, 0);
  
  const totalInsuranceCost = trip.clients
    .filter(c => c.hasInsurance)
    .reduce((sum) => sum + (trip.insuranceValue || 0), 0);
  
  const totalReceivedFromInsurance = trip.clients.reduce((sum, client) => {
      const amountPaid = client.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
      const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
      const discountValue = client.discount || 0;
      const tripBaseValueWithDiscount = baseValue - discountValue;
      const paidForInsurance = Math.max(0, amountPaid - tripBaseValueWithDiscount);
      return sum + paidForInsurance;
  }, 0);

  const totalReceivedFromTrip = totalReceived - totalReceivedFromInsurance;
  
  const estimatedProfit = estimatedRevenue - totalCost;

  return (
    <>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Custos da Viagem</CardTitle>
                    <CardDescription>Gerencie os parceiros e custos associados a esta viagem.</CardDescription>
                </CardHeader>
                <CardContent>
                    {/* Hotel */}
                    <div className="space-y-4">
                        <h3 className="font-semibold">Hotel</h3>
                        <div className="flex flex-wrap items-center gap-2 p-2 rounded-md border">
                            <div className="flex-1 min-w-[200px]">
                                <p className="font-medium">Custo Estimado do Hotel</p>
                                <p className="text-sm">Custo: R$ {totalHotelCost.toFixed(2)} | Pago: <span className="text-green-600">R$ {totalHotelPaid.toFixed(2)}</span></p>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant={getStatusVariant(hotelPaymentStatus)}>{hotelPaymentStatus}</Badge>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                        variant={"outline"}
                                        size="sm"
                                        className={cn(
                                            "w-[200px] justify-start text-left font-normal",
                                            !trip.hotelPaymentDueDate && "text-muted-foreground"
                                        )}
                                        >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {trip.hotelPaymentDueDate ? format(parseISO(trip.hotelPaymentDueDate), "dd/MM/yyyy") : <span>Lembrete de Pag.</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0">
                                        <Calendar
                                        mode="single"
                                        selected={trip.hotelPaymentDueDate ? parseISO(trip.hotelPaymentDueDate) : undefined}
                                        onSelect={(date) => handleUpdateHotelDueDate(date)}
                                        initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                                <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({itemType: 'hotel', cost: totalHotelCost, payments: trip.hotelPayments, name: 'Hotel'})}><CreditCard className="mr-2 h-4 w-4" /> Pagamentos</Button>
                            </div>
                        </div>
                    </div>

                    <Separator className="my-6" />

                    {/* Partners */}
                    <div className="space-y-4">
                        <h3 className="font-semibold">Parceiros</h3>
                        {(trip.partners || []).map(partner => {
                            const amountPaid = getAmountPaid(partner);
                            return (
                            <div key={partner.id} className="flex flex-wrap items-center gap-4 p-2 rounded-md border">
                                <div className="flex-1 min-w-[200px] space-y-1">
                                    <p className="font-medium">{partner.name} <span className="text-sm text-muted-foreground">({partner.type})</span></p>
                                    <p className="text-sm">Pago: <span className="text-green-600">R$ {amountPaid.toFixed(2)}</span></p>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <div className="w-32">
                                        <Label htmlFor={`partner-cost-${partner.id}`} className="text-xs text-muted-foreground">Custo (R$)</Label>
                                        <Input
                                            id={`partner-cost-${partner.id}`}
                                            type="number"
                                            defaultValue={partner.cost.toFixed(2)}
                                            onBlur={(e) => handleUpdatePartnerCost(partner.id, e.target.value)}
                                            className="h-8"
                                        />
                                    </div>
                                    <Badge variant={getStatusVariant(partner.paymentStatus)}>{partner.paymentStatus}</Badge>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button
                                            variant={"outline"}
                                            size="sm"
                                            className={cn(
                                                "w-[200px] justify-start text-left font-normal",
                                                !partner.paymentDueDate && "text-muted-foreground"
                                            )}
                                            >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {partner.paymentDueDate ? format(parseISO(partner.paymentDueDate), "dd/MM/yyyy") : <span>Lembrete de Pag.</span>}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar
                                            mode="single"
                                            selected={partner.paymentDueDate ? parseISO(partner.paymentDueDate) : undefined}
                                            onSelect={(date) => handleUpdatePartnerDueDate(partner.id, date)}
                                            initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                    <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({...partner, itemType: 'partner'})}><CreditCard className="mr-2 h-4 w-4" /> Pagamentos</Button>
                                    <Button variant="ghost" size="icon" onClick={() => handleRemovePartner(partner.id)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                </div>
                            </div>
                        )})}
                        <div className="flex flex-col md:flex-row items-end gap-2 p-2 rounded-md border border-dashed">
                             <div className="grid grid-cols-1 md:grid-cols-3 gap-2 flex-1 w-full">
                                <Input placeholder="Nome do Parceiro" value={newPartner.name} onChange={e => setNewPartner({...newPartner, name: e.target.value})} />
                                <Select value={newPartner.type} onValueChange={(v: TripPartner['type']) => setNewPartner({...newPartner, type: v})}>
                                    <SelectTrigger><SelectValue placeholder="Tipo" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Transporte">Transporte</SelectItem>
                                        <SelectItem value="Hospedagem">Hospedagem</SelectItem>
                                        <SelectItem value="Alimentação">Alimentação</SelectItem>
                                        <SelectItem value="Passeio">Passeio</SelectItem>
                                        <SelectItem value="Outro">Outro</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Input type="number" placeholder="Custo (R$)" value={newPartner.cost} onChange={e => setNewPartner({...newPartner, cost: e.target.value})} />
                             </div>
                            <Button size="sm" onClick={handleAddPartner}><PlusCircle className="mr-2 h-4 w-4" /> Adicionar</Button>
                        </div>
                    </div>
                    <Separator className="my-6" />
                     {/* Other Costs */}
                     <div className="space-y-4">
                        <h3 className="font-semibold">Outros Custos</h3>
                         {(trip.otherCosts || []).map(cost => {
                             const amountPaid = getAmountPaid(cost);
                             return (
                            <div key={cost.id} className="flex flex-wrap items-center gap-4 p-2 rounded-md border">
                                <div className="flex-1 min-w-[200px] space-y-1">
                                    <p className="font-medium">{cost.description}</p>
                                    <p className="text-sm">Pago: <span className="text-green-600">R$ {amountPaid.toFixed(2)}</span></p>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <div className="w-32">
                                        <Label htmlFor={`other-cost-${cost.id}`} className="text-xs text-muted-foreground">Custo (R$)</Label>
                                        <Input
                                            id={`other-cost-${cost.id}`}
                                            type="number"
                                            defaultValue={cost.cost.toFixed(2)}
                                            onBlur={(e) => handleUpdateOtherCost(cost.id, e.target.value)}
                                            className="h-8"
                                        />
                                    </div>
                                    <Badge variant={getStatusVariant(cost.paymentStatus)}>{cost.paymentStatus}</Badge>
                                    <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({...cost, itemType: 'otherCost'})}><CreditCard className="mr-2 h-4 w-4" /> Pagamentos</Button>
                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveCost(cost.id)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                </div>
                            </div>
                         )})}
                        <div className="flex flex-col md:flex-row items-end gap-2 p-2 rounded-md border border-dashed">
                            <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-2 flex-1 w-full">
                                <Input placeholder="Descrição do Custo" value={newCost.description} onChange={e => setNewCost({...newCost, description: e.target.value})} />
                                <Input type="number" placeholder="Custo (R$)" value={newCost.cost} onChange={e => setNewCost({...newCost, cost: e.target.value})} />
                            </div>
                            <Button size="sm" onClick={handleAddCost}><PlusCircle className="mr-2 h-4 w-4" /> Adicionar</Button>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
        <div className="space-y-6">
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <Card>
                    <CardHeader className="flex-row items-start justify-between">
                        <div>
                            <CardTitle>Informações Gerais</CardTitle>
                        </div>
                        <DialogTrigger asChild>
                             <Button variant="outline" size="icon" className="h-8 w-8">
                                <Edit className="h-4 w-4" />
                                <span className="sr-only">Editar Viagem</span>
                            </Button>
                        </DialogTrigger>
                    </CardHeader>
                    <CardContent className="space-y-4 text-sm">
                        <p><strong>Destino:</strong> {trip.destination}</p>
                        <p><strong>Período:</strong> {format(new Date(trip.startDate), "PPP", { locale: ptBR })} a {format(new Date(trip.endDate), "PPP", { locale: ptBR })}</p>
                        <p><strong>Valor por pessoa (Inteira):</strong> R$ {trip.estimatedValue.toFixed(2)}</p>
                        <p><strong>Valor por pessoa (Meia):</strong> R$ {(trip.halfPriceValue || 0).toFixed(2)}</p>
                        <p><strong>Valor do Hotel (padrão):</strong> R$ {(trip.hotelValue || 0).toFixed(2)}</p>
                        <p><strong>Valor do Seguro Viagem:</strong> R$ {(trip.insuranceValue || 0).toFixed(2)}</p>
                        <p><strong>Reservas:</strong> {trip.clients.length} / {trip.maxReservations}</p>
                    </CardContent>
                </Card>
                 <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Editar Viagem</DialogTitle>
                    </DialogHeader>
                    <EditTripForm trip={trip} onSave={handleSaveTripChanges} />
                </DialogContent>
            </Dialog>
            <Card>
                <CardHeader>
                    <CardTitle>Resumo Financeiro</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                     <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Receita Estimada (sem seguro)</span>
                        <span className="font-medium">R$ {estimatedRevenue.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Valor Recebido (Clientes)</span>
                        <span className="font-medium text-blue-600">R$ {totalReceivedFromTrip.toFixed(2)}</span>
                    </div>
                     <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Custo Estimado Seguro</span>
                        <span className="font-medium text-red-600">- R$ {totalInsuranceCost.toFixed(2)}</span>
                    </div>
                     <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Valor Recebido (Seguro)</span>
                        <span className="font-medium text-blue-600">R$ {totalReceivedFromInsurance.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Custo Total (Hotel/Parceiros/Outros)</span>
                        <span className="font-medium text-red-600">- R$ {totalCost.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Saldo a Pagar (Fornecedores)</span>
                        <span className="font-medium text-red-600">- R$ {pendingToPay.toFixed(2)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between items-center text-base">
                        <span className="font-semibold">Lucro Estimado</span>
                        <span className={`font-bold ${estimatedProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            R$ {estimatedProfit.toFixed(2)}
                        </span>
                    </div>
                </CardContent>
            </Card>
        </div>
    </div>

    {/* Cost Payment Dialog */}
    <Dialog open={isCostPaymentDialogOpen} onOpenChange={setIsCostPaymentDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
                <DialogTitle>Gerenciar Pagamentos de {selectedCostItem?.itemType === 'partner' ? selectedCostItem.name : selectedCostItem?.name}</DialogTitle>
                <DialogDescription>
                    Adicione ou remova pagamentos para este custo.
                </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                {/* Payment History */}
                <div className="space-y-4">
                    <h4 className="font-medium">Histórico de Pagamentos</h4>
                     <div className="max-h-60 overflow-y-auto pr-2 space-y-2 rounded-md border p-2">
                        {selectedCostItem?.payments && selectedCostItem.payments.length > 0 ? (
                            selectedCostItem.payments.map(payment => (
                                <div key={payment.id} className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded-md">
                                    <div>
                                        <p className="font-semibold">R$ {payment.amount.toFixed(2)}</p>
                                        <p className="text-xs text-muted-foreground">{format(parseISO(payment.date), "dd/MM/yyyy")}</p>
                                    </div>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleRemoveCostPayment(payment.id)}>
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
                    <Button onClick={handleAddCostPayment} className="w-full">Adicionar Pagamento</Button>
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsCostPaymentDialogOpen(false)}>Fechar</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  )
}

    