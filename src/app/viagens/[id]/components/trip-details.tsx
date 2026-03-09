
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
import { Edit, PlusCircle, Trash2, CreditCard, CalendarIcon, Info } from "lucide-react"
import { useState, useCallback } from "react"
import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import { EditTripForm } from "./edit-trip-form"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { getClientTotalValue, formatCurrency } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface TripDetailsProps {
  trip: Trip
  onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
  mode?: 'all' | 'info' | 'costs' | 'financial'
}

type CostItem = (TripPartner & { itemType: 'partner' }) | (OtherCost & { itemType: 'otherCost' }) | ({ itemType: 'hotel' } & { cost: number; payments?: Payment[]; paymentStatus?: PaymentStatus; name: string });


export function TripDetails({ trip, onTripUpdate, mode = 'all' }: TripDetailsProps) {
  const { toast } = useToast()
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  
  const [isCostPaymentDialogOpen, setIsCostPaymentDialogOpen] = useState(false);
  const [selectedCostItem, setSelectedCostItem] = useState<CostItem | null>(null);
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentDate, setNewPaymentDate] = useState<Date | undefined>(new Date());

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
        id: `p-${Date.now()}_${Math.random()}`,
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
  }, [trip.partners, onTripUpdate, toast]);

  const handleAddCost = () => {
    if (!newCost.description || !newCost.cost) {
        toast({ title: "Erro", description: "Preencha a descrição e o custo.", variant: "destructive" });
        return;
    }
    const costToAdd: OtherCost = {
        id: `c-${Date.now()}_${Math.random()}`,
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

  const handleRemoveCostPaymentDirect = (itemType: 'partner' | 'otherCost' | 'hotel', itemId: string | undefined, paymentId: string) => {
    let updatedPayments: Payment[] = [];
    
    if (itemType === 'partner' && itemId) {
        const partner = trip.partners.find(p => p.id === itemId);
        if (!partner) return;
        updatedPayments = partner.payments?.filter(p => p.id !== paymentId) || [];
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const newStatus: PaymentStatus = totalPaid >= partner.cost ? 'Pago' : 'Pendente';
        const updatedPartners = trip.partners.map(p => p.id === itemId ? { ...p, payments: updatedPayments, paymentStatus: newStatus } : p);
        onTripUpdate({ partners: updatedPartners });
    } else if (itemType === 'otherCost' && itemId) {
        const cost = trip.otherCosts.find(c => c.id === itemId);
        if (!cost) return;
        updatedPayments = cost.payments?.filter(p => p.id !== paymentId) || [];
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const newStatus: PaymentStatus = totalPaid >= cost.cost ? 'Pago' : 'Pendente';
        const updatedOtherCosts = trip.otherCosts.map(c => c.id === itemId ? { ...c, payments: updatedPayments, paymentStatus: newStatus } : c);
        onTripUpdate({ otherCosts: updatedOtherCosts });
    } else if (itemType === 'hotel') {
        updatedPayments = trip.hotelPayments?.filter(p => p.id !== paymentId) || [];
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
    return sum + (baseValue - discountValue);
  }, 0);

  const totalReceived = trip.clients.reduce((sum, client) => {
    const clientTotalPaid = client.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
    return sum + clientTotalPaid;
  }, 0);
  
  const totalReceivedFromInsurance = trip.clients.reduce((sum, client) => {
      const paidForInsurance = client.payments?.filter(p => p.type === 'insurance').reduce((acc, p) => acc + p.amount, 0) || 0;
      return sum + paidForInsurance;
  }, 0);

  const totalReceivedFromTrip = totalReceived - totalReceivedFromInsurance;
  const estimatedProfit = estimatedRevenue - totalCost;

  const PaymentHistory = ({ payments, itemType, itemId }: { payments?: Payment[], itemType: 'partner' | 'otherCost' | 'hotel', itemId?: string }) => {
    if (!payments || payments.length === 0) return null;
    return (
        <div className="mt-3 ml-2 space-y-2 animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase text-muted-foreground">Histórico de Pagamentos:</span>
                <Separator className="flex-1 h-[0.5px]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                {payments.map(p => (
                    <div key={p.id} className="flex items-center justify-between bg-muted/40 border rounded px-2 py-1 text-[11px]">
                        <span className="font-semibold text-green-700">{formatCurrency(p.amount)}</span>
                        <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">{format(parseISO(p.date), "dd/MM/yy")}</span>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-4 w-4 text-muted-foreground hover:text-destructive p-0"
                                    >
                                        <Trash2 className="h-3 w-3" />
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>Remover Pagamento?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            Tem certeza que deseja excluir o registro de pagamento de {formatCurrency(p.amount)} do dia {format(parseISO(p.date), "dd/MM/yyyy")}?
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction 
                                            onClick={() => handleRemoveCostPaymentDirect(itemType, itemId, p.id)}
                                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                        >
                                            Remover
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
  };

  const renderInfo = () => (
    <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <Card>
            <CardHeader className="flex-row items-start justify-between">
                <div>
                    <CardTitle>Informações Gerais</CardTitle>
                    <CardDescription>Resumo dos dados básicos da viagem.</CardDescription>
                </div>
                <DialogTrigger asChild>
                     <Button variant="outline" size="icon" className="h-8 w-8">
                        <Edit className="h-4 w-4" />
                        <span className="sr-only">Editar Viagem</span>
                    </Button>
                </DialogTrigger>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-y-4 text-sm">
                <p><strong>Destino:</strong> {trip.destination}</p>
                <p><strong>Período:</strong> {format(new Date(trip.startDate), "PPP", { locale: ptBR })} a {format(new Date(trip.endDate), "PPP", { locale: ptBR })}</p>
                <p><strong>Valor (Inteira):</strong> {formatCurrency(trip.estimatedValue)}</p>
                <p><strong>Valor (Meia):</strong> {formatCurrency(trip.halfPriceValue || 0)}</p>
                <p><strong>Valor Hotel (Padrão):</strong> {formatCurrency(trip.hotelValue || 0)}</p>
                <p><strong>Seguro Viagem:</strong> {formatCurrency(trip.insuranceValue || 0)}</p>
                <p><strong>Total de Reservas:</strong> {trip.clients.length}</p>
            </CardContent>
        </Card>
         <DialogContent>
            <DialogHeader>
                <DialogTitle>Editar Viagem</DialogTitle>
            </DialogHeader>
            <EditTripForm trip={trip} onSave={handleSaveTripChanges} />
        </DialogContent>
    </Dialog>
  );

  const renderCosts = () => (
    <Card>
        <CardHeader>
            <CardTitle>Gestão de Custos e Parceiros</CardTitle>
            <CardDescription>Gerencie hotéis, parceiros e custos fixos da viagem.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">Hotel</h3>
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                            </TooltipTrigger>
                            <TooltipContent>
                                <p className="max-w-xs">O custo total do hotel é a soma dos valores individuais definidos para cada passageiro na aba de Reservas.</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </div>
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-md border bg-muted/20">
                    <div className="flex-1 min-w-[200px]">
                        <p className="font-medium">Custo Estimado do Hotel (Soma das Reservas)</p>
                        <p className="text-sm text-muted-foreground">Total: {formatCurrency(totalHotelCost)} | Pago ao Hotel: <span className="text-green-600">{formatCurrency(totalHotelPaid)}</span></p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={getStatusVariant(hotelPaymentStatus)}>{hotelPaymentStatus}</Badge>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" size="sm" className={cn("w-[160px] justify-start text-left font-normal", !trip.hotelPaymentDueDate && "text-muted-foreground")}>
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {trip.hotelPaymentDueDate ? format(parseISO(trip.hotelPaymentDueDate), "dd/MM/yyyy") : <span>Vencimento</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar mode="single" selected={trip.hotelPaymentDueDate ? parseISO(trip.hotelPaymentDueDate) : undefined} onSelect={handleUpdateHotelDueDate} initialFocus />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({itemType: 'hotel', cost: totalHotelCost, payments: trip.hotelPayments, name: 'Hotel'})}><CreditCard className="mr-2 h-4 w-4" /> Registrar Pag.</Button>
                    </div>
                </div>
                <PaymentHistory payments={trip.hotelPayments} itemType="hotel" />
            </div>

            <Separator />

            <div className="space-y-4">
                <h3 className="font-semibold text-lg">Parceiros</h3>
                <div className="grid gap-3">
                    {(trip.partners || []).map(partner => (
                        <div key={partner.id} className="space-y-2">
                            <div className="flex flex-wrap items-center gap-4 p-3 rounded-md border">
                                <div className="flex-1 min-w-[180px]">
                                    <p className="font-medium">{partner.name} <span className="text-sm text-muted-foreground">({partner.type})</span></p>
                                    <p className="text-sm text-muted-foreground">Pago: <span className="text-green-600">{formatCurrency(getAmountPaid(partner))}</span></p>
                                </div>
                                <div className="flex items-center gap-3 flex-wrap">
                                    <div className="w-28">
                                        <Input type="number" defaultValue={partner.cost.toFixed(2)} onBlur={(e) => handleUpdatePartnerCost(partner.id, e.target.value)} className="h-9" />
                                    </div>
                                    <Badge variant={getStatusVariant(partner.paymentStatus)}>{partner.paymentStatus}</Badge>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" size="sm" className={cn("w-[160px] justify-start text-left font-normal", !partner.paymentDueDate && "text-muted-foreground")}>
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {partner.paymentDueDate ? format(parseISO(partner.paymentDueDate), "dd/MM/yyyy") : <span>Vencimento</span>}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar mode="single" selected={partner.paymentDueDate ? parseISO(partner.paymentDueDate) : undefined} onSelect={(date) => handleUpdatePartnerDueDate(partner.id, date)} initialFocus />
                                        </PopoverContent>
                                    </Popover>
                                    <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({...partner, itemType: 'partner'})}><CreditCard className="mr-2 h-4 w-4" /> Registrar Pag.</Button>
                                    
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Remover Parceiro?</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    Tem certeza que deseja remover o parceiro <strong>{partner.name}</strong> desta viagem? Isso não apagará o parceiro da sua lista geral, apenas desta expedição.
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleRemovePartner(partner.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            </div>
                            <PaymentHistory payments={partner.payments} itemType="partner" itemId={partner.id} />
                        </div>
                    ))}
                </div>
                <div className="flex flex-col md:flex-row items-end gap-2 p-3 rounded-md border border-dashed">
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
                    <Button onClick={handleAddPartner}><PlusCircle className="mr-2 h-4 w-4" /> Adicionar</Button>
                </div>
            </div>

            <Separator />

            <div className="space-y-4">
                <h3 className="font-semibold text-lg">Outros Custos</h3>
                <div className="grid gap-3">
                    {(trip.otherCosts || []).map(cost => (
                        <div key={cost.id} className="space-y-2">
                            <div className="flex flex-wrap items-center gap-4 p-3 rounded-md border">
                                <div className="flex-1 min-w-[200px]">
                                    <p className="font-medium">{cost.description}</p>
                                    <p className="text-sm text-muted-foreground">Pago: <span className="text-green-600">{formatCurrency(getAmountPaid(cost))}</span></p>
                                </div>
                                <div className="flex items-center gap-3 flex-wrap">
                                    <div className="w-28">
                                        <Input type="number" defaultValue={cost.cost.toFixed(2)} onBlur={(e) => handleUpdateOtherCost(cost.id, e.target.value)} className="h-9" />
                                    </div>
                                    <Badge variant={getStatusVariant(cost.paymentStatus)}>{cost.paymentStatus}</Badge>
                                    <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({...cost, itemType: 'otherCost'})}><CreditCard className="mr-2 h-4 w-4" /> Registrar Pag.</Button>
                                    
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Remover Custo?</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    Deseja realmente remover o custo "<strong>{cost.description}</strong>" desta viagem?
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleRemoveCost(cost.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            </div>
                            <PaymentHistory payments={cost.payments} itemType="otherCost" itemId={cost.id} />
                        </div>
                    ))}
                </div>
                <div className="flex flex-col md:flex-row items-end gap-2 p-3 rounded-md border border-dashed">
                    <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-2 flex-1 w-full">
                        <Input placeholder="Descrição do Custo" value={newCost.description} onChange={e => setNewCost({...newCost, description: e.target.value})} />
                        <Input type="number" placeholder="Custo (R$)" value={newCost.cost} onChange={e => setNewCost({...newCost, cost: e.target.value})} />
                    </div>
                    <Button onClick={handleAddCost}><PlusCircle className="mr-2 h-4 w-4" /> Adicionar</Button>
                </div>
            </div>
        </CardContent>
    </Card>
  );

  const renderFinancial = () => (
    <Card>
        <CardHeader>
            <CardTitle>Resumo Financeiro Consolidado</CardTitle>
            <CardDescription>Visão geral de receitas, custos e lucros (excluindo seguro).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                {/* Grupo Atual */}
                <div className="space-y-4">
                    <h3 className="font-bold text-lg text-primary border-b pb-2">Situação Atual (Realizado)</h3>
                    <div className="space-y-3">
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Recebido dos Clientes</span>
                            <span className="font-medium text-green-600">{formatCurrency(totalReceivedFromTrip)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Pago aos Fornecedores</span>
                            <span className="font-medium text-red-600">- {formatCurrency(totalPaidToSuppliers)}</span>
                        </div>
                        <Separator className="my-2" />
                        <div className="flex justify-between items-center bg-muted/20 p-3 rounded-md">
                            <span className="text-xs font-bold uppercase tracking-wider">Saldo Atual em Caixa</span>
                            <span className={`text-xl font-bold ${totalReceivedFromTrip - totalPaidToSuppliers >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {formatCurrency(totalReceivedFromTrip - totalPaidToSuppliers)}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Grupo Estimado */}
                <div className="space-y-4">
                    <h3 className="font-bold text-lg text-primary border-b pb-2">Projeção Final (Estimado)</h3>
                    <div className="space-y-3">
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Receita Total Esperada</span>
                            <span className="font-medium">{formatCurrency(estimatedRevenue)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Custo Operacional Total</span>
                            <span className="font-medium text-red-600">- {formatCurrency(totalCost)}</span>
                        </div>
                        <Separator className="my-2" />
                        <div className="flex justify-between items-center bg-primary/10 p-3 rounded-md border border-primary/20">
                            <span className="text-xs font-bold uppercase tracking-wider">Lucro Líquido Estimado</span>
                            <span className={`text-xl font-bold ${estimatedProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {formatCurrency(estimatedProfit)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
            
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg flex items-start gap-3">
                <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-800 space-y-1">
                    <p><strong>Diferença entre Atual e Estimado:</strong></p>
                    <ul className="list-disc ml-4 space-y-1">
                        <li>O <strong>Saldo Atual em Caixa</strong> reflete apenas o dinheiro real que já entrou (clientes) e já saiu (fornecedores) até este momento.</li>
                        <li>A <strong>Projeção Final</strong> considera todos os contratos fechados, mesmo os que ainda possuem parcelas a vencer.</li>
                    </ul>
                </div>
            </div>
        </CardContent>
    </Card>
  );

  return (
    <>
    <div className="space-y-6">
        { (mode === 'all' || mode === 'info') && renderInfo() }
        { (mode === 'all' || mode === 'costs') && renderCosts() }
        { (mode === 'all' || mode === 'financial') && renderFinancial() }
    </div>

    {/* Cost Payment Dialog */}
    <Dialog open={isCostPaymentDialogOpen} onOpenChange={setIsCostPaymentDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
                <DialogTitle>Pagamentos: {selectedCostItem?.itemType === 'partner' ? selectedCostItem.name : selectedCostItem?.name}</DialogTitle>
                <DialogDescription>Gerencie as parcelas pagas para este custo.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                <div className="space-y-4">
                    <h4 className="font-medium">Histórico</h4>
                     <div className="max-h-60 overflow-y-auto pr-2 space-y-2 rounded-md border p-2">
                        {selectedCostItem?.payments && selectedCostItem.payments.length > 0 ? (
                            selectedCostItem.payments.map(payment => (
                                <div key={payment.id} className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded-md">
                                    <div>
                                        <p className="font-semibold">{formatCurrency(payment.amount)}</p>
                                        <p className="text-xs text-muted-foreground">{format(parseISO(payment.date), "dd/MM/yyyy")}</p>
                                    </div>
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-7 w-7">
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Excluir Pagamento?</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    Tem certeza que deseja remover este pagamento de {formatCurrency(payment.amount)} do histórico?
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                <AlertDialogAction 
                                                    onClick={() => handleRemoveCostPayment(payment.id)}
                                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                                >
                                                    Remover
                                                </AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            ))
                        ) : (
                            <p className="text-sm text-muted-foreground text-center py-4">Sem registros.</p>
                        )}
                    </div>
                </div>
                <div className="space-y-4">
                    <h4 className="font-medium">Novo Pagamento</h4>
                    <div className="space-y-2">
                        <Label>Valor (R$)</Label>
                        <Input type="number" placeholder="0.00" value={newPaymentAmount} onChange={(e) => setNewPaymentAmount(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                        <Label>Data</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !newPaymentDate && "text-muted-foreground")}>
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {newPaymentDate ? format(newPaymentDate, "PPP", { locale: ptBR }) : <span>Escolha</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar mode="single" selected={newPaymentDate} onSelect={setNewPaymentDate} initialFocus locale={ptBR} />
                            </PopoverContent>
                        </Popover>
                    </div>
                    <Button onClick={handleAddCostPayment} className="w-full">Registrar</Button>
                </div>
            </div>
            <DialogFooter><Button variant="outline" onClick={() => setIsCostPaymentDialogOpen(false)}>Fechar</Button></DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  )
}
