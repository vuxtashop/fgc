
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
import { Edit, PlusCircle, Trash2, CreditCard, CalendarIcon, Info, Check, Clock, ListOrdered, Bus, Users, ArrowUpDown, ArrowUp, ArrowDown, Search, X } from "lucide-react"
import { useState, useCallback, useMemo } from "react"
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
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

type CostItem = 
    | (TripPartner & { itemType: 'partner' }) 
    | (OtherCost & { itemType: 'otherCost' }) 
    | ({ itemType: 'hotel' } & { cost: number; payments?: Payment[]; scheduledPayments?: Payment[]; paymentStatus?: PaymentStatus; name: string });

type TransactionSortKey = 'date' | 'description' | 'type' | 'amount';

export function TripDetails({ trip, onTripUpdate, mode = 'all' }: TripDetailsProps) {
  const { toast } = useToast()
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  
  const [isCostPaymentDialogOpen, setIsCostPaymentDialogOpen] = useState(false);
  const [isScheduleDialogOpen, setIsScheduleDialogOpen] = useState(false);
  const [isEditBaseCostDialogOpen, setIsEditBaseCostDialogOpen] = useState(false);
  const [selectedCostItem, setSelectedCostItem] = useState<CostItem | null>(null);
  
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentDate, setNewPaymentDate] = useState<Date | undefined>(new Date());
  const [editBaseCostValue, setEditBaseCostValue] = useState('');
  const [editBusId, setEditBusId] = useState<string>('none');
  const [editIsVariable, setEditIsVariable] = useState(false);

  const [newPartner, setNewPartner] = useState({ name: '', type: 'Outro' as TripPartner['type'], cost: '', busId: 'none' });
  const [newCost, setNewCost] = useState({ description: '', cost: '', type: 'Fixo' as 'Fixo' | 'Variável' });

  // Estado de filtros do extrato
  const [filterName, setFilterName] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterDate, setFilterDate] = useState<Date | undefined>(undefined);

  // Estado de ordenação do extrato
  const [statementSort, setStatementSort] = useState<{ key: TransactionSortKey, direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });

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

  // Passageiros confirmados/reservados (excluindo cortesia) para cálculo de custos variáveis
  const confirmedCount = useMemo(() => {
    return (trip.clients || [])
        .filter(c => !c.isCourtesy && (c.reservationStatus === 'Confirmado' || c.reservationStatus === 'Reservado' || !c.reservationStatus))
        .length;
  }, [trip.clients]);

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
        busId: newPartner.busId !== 'none' ? newPartner.busId : undefined,
        payments: [],
        scheduledPayments: [],
        paymentStatus: 'Pendente',
    };
    const updatedPartners = [...(trip.partners || []), partnerToAdd];
    onTripUpdate({ partners: updatedPartners });
    setNewPartner({ name: '', type: 'Outro', cost: '', busId: 'none' });
    toast({ title: "Sucesso", description: "Parceiro adicionado." });
  }
  
  const handleRemovePartner = (id: string) => {
    const updatedPartners = trip.partners.filter(p => p.id !== id);
    onTripUpdate({ partners: updatedPartners });
  }

  const handleUpdatePartnerCost = useCallback((partnerId: string, newCost: string, busId?: string) => {
    const costValue = parseFloat(newCost);
    if (isNaN(costValue) || costValue < 0) {
      toast({ title: "Valor inválido", variant: "destructive" });
      return;
    }
    const updatedPartners = (trip.partners || []).map(p =>
      p.id === partnerId ? { ...p, cost: costValue, busId: busId === 'none' ? undefined : busId } : p
    );
    onTripUpdate({ partners: updatedPartners });
  }, [trip.partners, onTripUpdate, toast]);

  const handleAddCost = () => {
    if (!newCost.description || !newCost.cost) {
        toast({ title: "Erro", description: "Preencha a descrição e o valor.", variant: "destructive" });
        return;
    }
    const isVar = newCost.type === 'Variável';
    const val = parseFloat(newCost.cost);
    
    const costToAdd: OtherCost = {
        id: `c-${Date.now()}_${Math.random()}`,
        description: newCost.description,
        isVariable: isVar,
        unitValue: isVar ? val : undefined,
        cost: isVar ? (val * confirmedCount) : val,
        payments: [],
        scheduledPayments: [],
        paymentStatus: 'Pendente',
    };
    const updatedOtherCosts = [...(trip.otherCosts || []), costToAdd];
    onTripUpdate({ otherCosts: updatedOtherCosts });
    setNewCost({ description: '', cost: '', type: 'Fixo' });
    toast({ title: "Sucesso", description: "Custo adicional adicionado." });
  }
  
  const handleRemoveCost = (id: string) => {
    const updatedOtherCosts = trip.otherCosts.filter(c => c.id !== id);
    onTripUpdate({ otherCosts: updatedOtherCosts });
  }

  const handleUpdateOtherCost = useCallback((costId: string, newValue: string, isVar: boolean) => {
    const val = parseFloat(newValue);
    if (isNaN(val) || val < 0) {
      toast({ title: "Valor inválido", variant: "destructive" });
      return;
    }
    const updatedOtherCosts = (trip.otherCosts || []).map(c =>
      c.id === costId ? { 
          ...c, 
          isVariable: isVar, 
          unitValue: isVar ? val : undefined,
          cost: isVar ? (val * confirmedCount) : val 
      } : c
    );
    onTripUpdate({ otherCosts: updatedOtherCosts });
  }, [trip.otherCosts, onTripUpdate, toast, confirmedCount]);
  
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

  const handleOpenScheduleDialog = (item: CostItem) => {
    setSelectedCostItem(item);
    setIsScheduleDialogOpen(true);
    setNewPaymentAmount('');
    setNewPaymentDate(new Date());
  };

  const handleOpenEditBaseCostDialog = (item: CostItem) => {
    setSelectedCostItem(item);
    if (item.itemType === 'otherCost') {
        setEditBaseCostValue(item.isVariable ? (item.unitValue || 0).toString() : item.cost.toString());
        setEditIsVariable(!!item.isVariable);
    } else {
        setEditBaseCostValue(item.cost.toString());
        setEditIsVariable(false);
    }
    setEditBusId(item.itemType === 'partner' ? (item.busId || 'none') : 'none');
    setIsEditBaseCostDialogOpen(true);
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
    
    // Para custos variáveis, calculamos o custo alvo dinamicamente para decidir o status
    const targetCost = selectedCostItem.itemType === 'otherCost' && selectedCostItem.isVariable 
        ? (selectedCostItem.unitValue || 0) * confirmedCount 
        : selectedCostItem.cost;

    const newStatus: PaymentStatus = totalPaid >= targetCost ? 'Pago' : 'Pendente';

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

  const handleAddSchedule = () => {
    if (!selectedCostItem || !newPaymentAmount || !newPaymentDate) return;
    const amount = parseFloat(newPaymentAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Valor Inválido", variant: "destructive" });
      return;
    }

    const newSchedule: Payment = { id: `sch_${Date.now()}_${Math.random()}`, amount, date: newPaymentDate.toISOString() };
    
    if (selectedCostItem.itemType === 'partner') {
      const updatedPartners = trip.partners.map(p => p.id === selectedCostItem.id ? { ...p, scheduledPayments: [...(p.scheduledPayments || []), newSchedule] } : p);
      onTripUpdate({ partners: updatedPartners });
    } else if (selectedCostItem.itemType === 'otherCost') {
      const updatedOtherCosts = trip.otherCosts.map(c => c.id === selectedCostItem.id ? { ...c, scheduledPayments: [...(c.scheduledPayments || []), newSchedule] } : c);
      onTripUpdate({ otherCosts: updatedOtherCosts });
    } else if (selectedCostItem.itemType === 'hotel') {
        onTripUpdate({ hotelScheduledPayments: [...(trip.hotelScheduledPayments || []), newSchedule] });
    }
    toast({ title: "Pagamento Agendado" });
    setNewPaymentAmount('');
  };

  const handleSaveEditedBaseCost = () => {
    if (!selectedCostItem || !editBaseCostValue) return;
    
    if (selectedCostItem.itemType === 'partner') {
        handleUpdatePartnerCost(selectedCostItem.id, editBaseCostValue, editBusId);
    } else if (selectedCostItem.itemType === 'otherCost') {
        handleUpdateOtherCost(selectedCostItem.id, editBaseCostValue, editIsVariable);
    }
    setIsEditBaseCostDialogOpen(false);
  };

  const handleRemoveCostPaymentDirect = (itemType: 'partner' | 'otherCost' | 'hotel', itemId: string | undefined, paymentId: string) => {
    if (itemType === 'partner' && itemId) {
        const partner = trip.partners.find(p => p.id === itemId);
        if (!partner) return;
        const updatedPayments = partner.payments?.filter(p => p.id !== paymentId) || [];
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const newStatus: PaymentStatus = totalPaid >= partner.cost ? 'Pago' : 'Pendente';
        onTripUpdate({ partners: trip.partners.map(p => p.id === itemId ? { ...p, payments: updatedPayments, paymentStatus: newStatus } : p) });
    } else if (itemType === 'otherCost' && itemId) {
        const cost = trip.otherCosts.find(c => c.id === itemId);
        if (!cost) return;
        const updatedPayments = cost.payments?.filter(p => p.id !== paymentId) || [];
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const target = cost.isVariable ? (cost.unitValue || 0) * confirmedCount : cost.cost;
        const newStatus: PaymentStatus = totalPaid >= target ? 'Pago' : 'Pendente';
        onTripUpdate({ otherCosts: trip.otherCosts.map(c => c.id === itemId ? { ...c, payments: updatedPayments, paymentStatus: newStatus } : c) });
    } else if (itemType === 'hotel') {
        onTripUpdate({ hotelPayments: (trip.hotelPayments || []).filter(p => p.id !== paymentId) });
    }
    toast({ title: "Pagamento Removido", variant: "destructive" });
  };

  const handleRemoveScheduleDirect = (itemType: 'partner' | 'otherCost' | 'hotel', itemId: string | undefined, scheduleId: string) => {
    if (itemType === 'partner' && itemId) {
        onTripUpdate({ partners: trip.partners.map(p => p.id === itemId ? { ...p, scheduledPayments: (p.scheduledPayments || []).filter(s => s.id !== scheduleId) } : p) });
    } else if (itemType === 'otherCost' && itemId) {
        onTripUpdate({ otherCosts: trip.otherCosts.map(c => c.id === itemId ? { ...c, scheduledPayments: (c.scheduledPayments || []).filter(s => s.id !== scheduleId) } : c) });
    } else if (itemType === 'hotel') {
        onTripUpdate({ hotelScheduledPayments: (trip.hotelScheduledPayments || []).filter(s => s.id !== scheduleId) });
    }
    toast({ title: "Agendamento Removido", variant: "destructive" });
  };

  const handleFinalizeSchedule = (itemType: 'partner' | 'otherCost' | 'hotel', itemId: string | undefined, schedule: Payment) => {
    const newPayment: Payment = { ...schedule, id: `pay_${Date.now()}_${Math.random()}`, date: new Date().toISOString() };
    
    if (itemType === 'partner' && itemId) {
        const partner = trip.partners.find(p => p.id === itemId);
        if (!partner) return;
        const updatedSchedules = (partner.scheduledPayments || []).filter(s => s.id !== schedule.id);
        const updatedPayments = [...(partner.payments || []), newPayment];
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const newStatus: PaymentStatus = totalPaid >= partner.cost ? 'Pago' : 'Pendente';
        onTripUpdate({ partners: trip.partners.map(p => p.id === itemId ? { ...p, scheduledPayments: updatedSchedules, payments: updatedPayments, paymentStatus: newStatus } : p) });
    } else if (itemType === 'otherCost' && itemId) {
        const cost = trip.otherCosts.find(c => c.id === itemId);
        if (!cost) return;
        const updatedSchedules = (cost.scheduledPayments || []).filter(s => s.id !== schedule.id);
        const updatedPayments = [...(cost.payments || []), newPayment];
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const target = cost.isVariable ? (cost.unitValue || 0) * confirmedCount : cost.cost;
        const newStatus: PaymentStatus = totalPaid >= target ? 'Pago' : 'Pendente';
        onTripUpdate({ otherCosts: trip.otherCosts.map(c => c.id === itemId ? { ...c, scheduledPayments: updatedSchedules, payments: updatedPayments, paymentStatus: newStatus } : c) });
    } else if (itemType === 'hotel') {
        const updatedSchedules = (trip.hotelScheduledPayments || []).filter(s => s.id !== schedule.id);
        const updatedPayments = [...(trip.hotelPayments || []), newPayment];
        onTripUpdate({ hotelScheduledPayments: updatedSchedules, hotelPayments: updatedPayments });
    }
    toast({ title: "Pagamento Finalizado!" });
  };

  const totalHotelCost = confirmedCount > 0 ? (trip.clients || [])
    .filter(c => !c.isCourtesy && (c.reservationStatus === 'Confirmado' || c.reservationStatus === 'Reservado' || !c.reservationStatus))
    .reduce((sum, c) => {
        const val = c.hotelValue !== undefined ? Number(c.hotelValue) : Number(trip.hotelValue || 0);
        return sum + val;
    }, 0) : 0;
    
  const totalHotelPaid = getAmountPaid({ payments: trip.hotelPayments });
  const hotelPaymentStatus: PaymentStatus = totalHotelPaid >= totalHotelCost && totalHotelCost > 0 ? 'Pago' : 'Pendente';

  const totalPartnerCost = (trip.partners || []).reduce((sum, p) => sum + p.cost, 0);
  
  // Cálculo de Outros Custos considerando itens fixos e variáveis
  const totalOtherCostValue = (trip.otherCosts || []).reduce((sum, c) => {
      const currentVal = c.isVariable ? (c.unitValue || 0) * confirmedCount : c.cost;
      return sum + currentVal;
  }, 0);

  const totalCost = totalHotelCost + totalPartnerCost + totalOtherCostValue;
  
  const totalPaidToSuppliers = [...(trip.partners || []), ...(trip.otherCosts || [])].reduce((sum, item) => sum + getAmountPaid(item), 0) + totalHotelPaid;

  const estimatedRevenue = trip.clients
    .filter(c => c.reservationStatus === 'Confirmado' || !c.reservationStatus)
    .reduce((sum, client: TripClient) => {
      return sum + getClientTotalValue(client, trip);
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

  const transactions = useMemo(() => {
    const entries = trip.clients.flatMap(c => (c.payments || [])
        .filter(p => p.type !== 'insurance')
        .map(p => ({
            date: p.date,
            description: `Recebimento: ${c.name}`,
            type: 'Entrada' as const,
            amount: p.amount
        })));

    const partnerExps = (trip.partners || []).flatMap(p => (p.payments || []).map(pay => ({
        date: pay.date,
        description: `Pagamento: ${p.name} (${p.type})`,
        type: 'Saída' as const,
        amount: pay.amount
    })));

    const otherExps = (trip.otherCosts || []).flatMap(c => (c.payments || []).map(pay => ({
        date: pay.date,
        description: `Pagamento: ${c.description}`,
        type: 'Saída' as const,
        amount: pay.amount
    })));

    const hotelExps = (trip.hotelPayments || []).map(pay => ({
        date: pay.date,
        description: `Pagamento: Hotel (Consolidado)`,
        type: 'Saída' as const,
        amount: pay.amount
    }));

    let result = [...entries, ...partnerExps, ...otherExps, ...hotelExps];

    // Aplicar Filtros
    if (filterName) {
        const searchNorm = filterName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        result = result.filter(t => 
            t.description.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(searchNorm)
        );
    }

    if (filterType !== 'all') {
        result = result.filter(t => t.type === filterType);
    }

    if (filterDate) {
        const searchDateStr = format(filterDate, 'yyyy-MM-dd');
        result = result.filter(t => format(parseISO(t.date), 'yyyy-MM-dd') === searchDateStr);
    }

    // Ordenação do extrato
    result.sort((a, b) => {
        let valA: any = a[statementSort.key];
        let valB: any = b[statementSort.key];

        if (statementSort.key === 'date') {
            valA = new Date(a.date).getTime();
            valB = new Date(b.date).getTime();
        }

        if (statementSort.key === 'amount') {
            valA = a.amount;
            valB = b.amount;
        }

        if (valA < valB) return statementSort.direction === 'asc' ? -1 : 1;
        if (valA > valB) return statementSort.direction === 'asc' ? 1 : -1;
        return 0;
    });

    return result;
  }, [trip, statementSort, filterName, filterType, filterDate]);

  const handleStatementSort = (key: TransactionSortKey) => {
    setStatementSort(prev => ({
        key,
        direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const renderStatementSortIcon = (key: TransactionSortKey) => {
    if (statementSort.key !== key) return <ArrowUpDown className="h-3 w-3 opacity-30" />;
    return statementSort.direction === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;
  };

  const clearFilters = () => {
    setFilterName('');
    setFilterType('all');
    setFilterDate(undefined);
  };

  const isFiltering = filterName || filterType !== 'all' || filterDate;

  const PaymentHistory = ({ payments, scheduledPayments, itemType, itemId }: { payments?: Payment[], scheduledPayments?: Payment[], itemType: 'partner' | 'otherCost' | 'hotel', itemId?: string }) => {
    const hasHistory = payments && payments.length > 0;
    const hasSchedule = scheduledPayments && scheduledPayments.length > 0;
    
    if (!hasHistory && !hasSchedule) return null;

    return (
        <div className="mt-3 ml-2 space-y-4 animate-in fade-in slide-in-from-top-1">
            {hasHistory && (
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase text-green-600">Histórico de Pagos:</span>
                        <Separator className="flex-1 h-[0.5px]" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                        {payments.map(p => (
                            <div key={p.id} className="flex items-center justify-between bg-green-50/30 border border-green-100 rounded px-2 py-1 text-[11px]">
                                <span className="font-semibold text-green-700">{formatCurrency(p.amount)}</span>
                                <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground">{format(parseISO(p.date), "dd/MM/yy")}</span>
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-4 w-4 text-muted-foreground hover:text-destructive p-0">
                                                <Trash2 className="h-3 w-3" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Remover Pagamento?</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    Tem certeza que deseja excluir o registro de pagamento de {formatCurrency(p.amount)}?
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleRemoveCostPaymentDirect(itemType, itemId, p.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {hasSchedule && (
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase text-amber-600">Agendados / Vencimentos:</span>
                        <Separator className="flex-1 h-[0.5px]" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                        {scheduledPayments.map(s => (
                            <div key={s.id} className="flex items-center justify-between bg-amber-50/30 border border-amber-100 rounded px-2 py-1 text-[11px]">
                                <div className="flex flex-col">
                                    <span className="font-semibold text-amber-700">{formatCurrency(s.amount)}</span>
                                    <span className="text-[9px] text-muted-foreground flex items-center gap-1"><Clock className="h-2 w-2"/>{format(parseISO(s.date), "dd/MM/yy")}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <TooltipProvider>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-6 w-6 text-green-600 hover:bg-green-50" onClick={() => handleFinalizeSchedule(itemType, itemId, s)}>
                                                    <Check className="h-3.5 w-3.5" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent><p>Confirmar como Pago</p></TooltipContent>
                                        </Tooltip>
                                    </TooltipProvider>
                                    
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive">
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Excluir Agendamento?</AlertDialogTitle>
                                                <AlertDialogDescription>Deseja remover este vencimento de {formatCurrency(s.amount)}?</AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleRemoveScheduleDirect(itemType, itemId, s.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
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
            <CardDescription>Gerencie hotéis, parceiros e custos fixos ou variáveis da viagem.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
            {/* HOTEL SECTION */}
            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">Hotel</h3>
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                            </TooltipTrigger>
                            <TooltipContent>
                                <p className="max-w-xs">O custo total do hotel é a soma dos valores individuais definidos para cada passageiro na aba de Reservas (apenas passageiros confirmados ou reservados).</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </div>
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-md border bg-muted/20">
                    <div className="flex-1 min-w-[200px]">
                        <p className="font-medium">Hotel (Soma das Reservas Confirmadas/Reservadas)</p>
                        <p className="text-sm text-muted-foreground">Total: {formatCurrency(totalHotelCost)} | Pago: <span className="text-green-600 font-bold">{formatCurrency(totalHotelPaid)}</span></p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={getStatusVariant(hotelPaymentStatus)}>{hotelPaymentStatus}</Badge>
                        <Button variant="outline" size="sm" onClick={() => handleOpenScheduleDialog({itemType: 'hotel', cost: totalHotelCost, payments: trip.hotelPayments, scheduledPayments: trip.hotelScheduledPayments, name: 'Hotel'})} className="bg-background">
                            <Clock className="mr-2 h-4 w-4" /> Agendar Vencimento
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({itemType: 'hotel', cost: totalHotelCost, payments: trip.hotelPayments, scheduledPayments: trip.hotelScheduledPayments, name: 'Hotel'})} className="bg-background">
                            <CreditCard className="mr-2 h-4 w-4" /> Registrar Pago
                        </Button>
                    </div>
                </div>
                <PaymentHistory payments={trip.hotelPayments} scheduledPayments={trip.hotelScheduledPayments} itemType="hotel" />
            </div>

            <Separator />

            {/* PARTNERS SECTION */}
            <div className="space-y-4">
                <h3 className="font-semibold text-lg">Parceiros</h3>
                <div className="grid gap-3">
                    {(trip.partners || []).map(partner => (
                        <div key={partner.id} className="space-y-2">
                            <div className="flex flex-wrap items-center gap-4 p-3 rounded-md border">
                                <div className="flex-1 min-w-[180px]">
                                    <div className="flex items-center flex-wrap gap-2">
                                        <p className="font-medium">{partner.name} <span className="text-sm text-muted-foreground">({partner.type})</span></p>
                                        {partner.busId && (
                                            <Badge variant="outline" className="text-[10px] bg-primary/5 border-primary/20 text-primary">
                                                <Bus className="h-3 w-3 mr-1" /> {trip.buses?.find(b => b.id === partner.busId)?.name || 'Veículo removido'}
                                            </Badge>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-sm text-muted-foreground">Custo Total: <strong>{formatCurrency(partner.cost)}</strong></span>
                                        <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" onClick={() => handleOpenEditBaseCostDialog({...partner, itemType: 'partner'})}>
                                            <Edit className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <p className="text-sm text-muted-foreground">Pago: <span className="text-green-600 font-bold">{formatCurrency(getAmountPaid(partner))}</span></p>
                                </div>
                                <div className="flex items-center gap-3 flex-wrap">
                                    <Badge variant={getStatusVariant(partner.paymentStatus)}>{partner.paymentStatus}</Badge>
                                    
                                    <Button variant="outline" size="sm" onClick={() => handleOpenScheduleDialog({...partner, itemType: 'partner'})} className="bg-background">
                                        <Clock className="mr-2 h-4 w-4" /> Agendar
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({...partner, itemType: 'partner'})} className="bg-background">
                                        <CreditCard className="mr-2 h-4 w-4" /> Pagar
                                    </Button>
                                    
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Remover Parceiro?</AlertDialogTitle>
                                                <AlertDialogDescription>Tem certeza que deseja remover o parceiro <strong>{partner.name}</strong> desta viagem?</AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleRemovePartner(partner.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </div>
                            </div>
                            <PaymentHistory payments={partner.payments} scheduledPayments={partner.scheduledPayments} itemType="partner" itemId={partner.id} />
                        </div>
                    ))}
                </div>
                {/* ADD PARTNER FORM */}
                <div className="flex flex-col md:flex-row items-end gap-2 p-3 rounded-md border border-dashed">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 flex-1 w-full">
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
                        <Select value={newPartner.busId} onValueChange={(v) => setNewPartner({...newPartner, busId: v})}>
                            <SelectTrigger><SelectValue placeholder="Vincular Ônibus" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">Sem vínculo</SelectItem>
                                {trip.buses?.map(bus => (
                                    <SelectItem key={bus.id} value={bus.id}>{bus.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Input type="number" placeholder="Custo (R$)" value={newPartner.cost} onChange={e => setNewPartner({...newPartner, cost: e.target.value})} />
                    </div>
                    <Button onClick={handleAddPartner}><PlusCircle className="mr-2 h-4 w-4" /> Adicionar</Button>
                </div>
            </div>

            <Separator />

            {/* OTHER COSTS SECTION */}
            <div className="space-y-4">
                <h3 className="font-semibold text-lg">Outros Custos</h3>
                <div className="grid gap-3">
                    {(trip.otherCosts || []).map(cost => {
                        const itemTotalCost = cost.isVariable ? (cost.unitValue || 0) * confirmedCount : cost.cost;
                        const itemAmountPaid = getAmountPaid(cost);
                        const itemStatus = itemAmountPaid >= itemTotalCost && itemTotalCost > 0 ? 'Pago' : 'Pendente';

                        return (
                            <div key={cost.id} className="space-y-2">
                                <div className="flex flex-wrap items-center gap-4 p-3 rounded-md border">
                                    <div className="flex-1 min-w-[200px]">
                                        <div className="flex items-center gap-2">
                                            <p className="font-medium">{cost.description}</p>
                                            {cost.isVariable && <Badge variant="outline" className="text-[9px] bg-amber-50 text-amber-700 border-amber-200">Variável por Cliente</Badge>}
                                        </div>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="text-sm text-muted-foreground">
                                                Custo: <strong>{formatCurrency(itemTotalCost)}</strong> 
                                                {cost.isVariable && <span className="text-[10px] ml-1">({formatCurrency(cost.unitValue || 0)} x {confirmedCount} clientes)</span>}
                                            </span>
                                            <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" onClick={() => handleOpenEditBaseCostDialog({...cost, itemType: 'otherCost'})}>
                                                <Edit className="h-3 w-3" />
                                            </Button>
                                        </div>
                                        <p className="text-sm text-muted-foreground">Pago: <span className="text-green-600 font-bold">{formatCurrency(itemAmountPaid)}</span></p>
                                    </div>
                                    <div className="flex items-center gap-3 flex-wrap">
                                        <Badge variant={getStatusVariant(itemStatus)}>{itemStatus}</Badge>
                                        
                                        <Button variant="outline" size="sm" onClick={() => handleOpenScheduleDialog({...cost, itemType: 'otherCost'})} className="bg-background">
                                            <Clock className="mr-2 h-4 w-4" /> Agendar
                                        </Button>
                                        <Button variant="outline" size="sm" onClick={() => handleOpenCostPaymentDialog({...cost, itemType: 'otherCost'})} className="bg-background">
                                            <CreditCard className="mr-2 h-4 w-4" /> Pagar
                                        </Button>
                                        
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button variant="ghost" size="icon" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>Remover Custo?</AlertDialogTitle>
                                                    <AlertDialogDescription>Deseja realmente remover o custo "<strong>{cost.description}</strong>"?</AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => handleRemoveCost(cost.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </div>
                                <PaymentHistory payments={cost.payments} scheduledPayments={cost.scheduledPayments} itemType="otherCost" itemId={cost.id} />
                            </div>
                        );
                    })}
                </div>
                {/* ADD OTHER COST FORM */}
                <div className="flex flex-col md:flex-row items-end gap-2 p-3 rounded-md border border-dashed">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 flex-1 w-full">
                        <div className="grid gap-1.5">
                            <Label className="text-[10px] uppercase text-muted-foreground ml-1">Descrição</Label>
                            <Input placeholder="Ex: Taxa Ambiental" value={newCost.description} onChange={e => setNewCost({...newCost, description: e.target.value})} />
                        </div>
                        <div className="grid gap-1.5">
                            <Label className="text-[10px] uppercase text-muted-foreground ml-1">Tipo de Custo</Label>
                            <Select value={newCost.type} onValueChange={(v: 'Fixo' | 'Variável') => setNewCost({...newCost, type: v})}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Fixo">Custo Fixo</SelectItem>
                                    <SelectItem value="Variável">Variável (por Cliente)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-1.5">
                            <Label className="text-[10px] uppercase text-muted-foreground ml-1">{newCost.type === 'Variável' ? 'Valor por Cliente' : 'Valor Total'}</Label>
                            <Input type="number" placeholder="0,00" value={newCost.cost} onChange={e => setNewCost({...newCost, cost: e.target.value})} />
                        </div>
                        <div className="h-full flex items-end">
                            <Button onClick={handleAddCost} className="w-full"><PlusCircle className="mr-2 h-4 w-4" /> Adicionar</Button>
                        </div>
                    </div>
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
                    <p><strong>Nota sobre o Seguro Viagem:</strong></p>
                    <p>Os valores de seguro contratados pelos passageiros **não** são computados neste resumo estratégico, servindo apenas para controle individual de acerto de contas com cada cliente.</p>
                </div>
            </div>
        </CardContent>
    </Card>
  );

  const renderStatement = () => (
    <Card>
        <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <ListOrdered className="h-5 w-5 text-primary" />
                        Extrato de Movimentações
                    </CardTitle>
                    <CardDescription>Histórico detalhado de entradas e saídas da expedição.</CardDescription>
                </div>
                {isFiltering && (
                    <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs text-muted-foreground hover:text-primary">
                        <X className="h-3 w-3 mr-1" /> Limpar Filtros
                    </Button>
                )}
            </div>
        </CardHeader>
        <CardContent>
            {/* Filtros do Extrato */}
            <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-muted/20 p-4 rounded-lg border">
                <div className="space-y-1.5">
                    <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Descrição / Nome</Label>
                    <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input 
                            placeholder="Buscar..." 
                            value={filterName} 
                            onChange={e => setFilterName(e.target.value)} 
                            className="h-9 pl-8 text-sm"
                        />
                    </div>
                </div>
                <div className="space-y-1.5">
                    <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Tipo</Label>
                    <Select value={filterType} onValueChange={setFilterType}>
                        <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Todos" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos os Tipos</SelectItem>
                            <SelectItem value="Entrada">Entradas</SelectItem>
                            <SelectItem value="Saída">Saídas</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-1.5">
                    <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Data</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("h-9 w-full justify-start text-left text-sm font-normal", !filterDate && "text-muted-foreground")}>
                                <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                                {filterDate ? format(filterDate, "dd/MM/yyyy") : <span>Escolher data</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                            <Calendar mode="single" selected={filterDate} onSelect={setFilterDate} initialFocus locale={ptBR} />
                        </PopoverContent>
                    </Popover>
                </div>
                <div className="flex items-end">
                    <Button variant="outline" className="h-9 w-full sm:w-auto" onClick={clearFilters} disabled={!isFiltering}>
                        <X className="h-4 w-4 mr-2" /> Reset
                    </Button>
                </div>
            </div>

            {transactions.length > 0 ? (
                <div className="rounded-md border overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-muted/50">
                                <TableHead className="w-[140px]">
                                    <button 
                                        className="flex items-center gap-1 hover:text-primary transition-colors font-bold uppercase text-[10px]"
                                        onClick={() => handleStatementSort('date')}
                                    >
                                        Data {renderStatementSortIcon('date')}
                                    </button>
                                </TableHead>
                                <TableHead>
                                    <button 
                                        className="flex items-center gap-1 hover:text-primary transition-colors font-bold uppercase text-[10px]"
                                        onClick={() => handleStatementSort('description')}
                                    >
                                        Descrição {renderStatementSortIcon('description')}
                                    </button>
                                </TableHead>
                                <TableHead className="w-[120px] text-center">
                                    <button 
                                        className="flex items-center gap-1 hover:text-primary transition-colors font-bold uppercase text-[10px] mx-auto"
                                        onClick={() => handleStatementSort('type')}
                                    >
                                        Tipo {renderStatementSortIcon('type')}
                                    </button>
                                </TableHead>
                                <TableHead className="text-right w-[140px]">
                                    <button 
                                        className="flex items-center gap-1 hover:text-primary transition-colors font-bold uppercase text-[10px] ml-auto"
                                        onClick={() => handleStatementSort('amount')}
                                    >
                                        Valor {renderStatementSortIcon('amount')}
                                    </button>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {transactions.map((t, idx) => (
                                <TableRow key={idx} className="hover:bg-muted/20">
                                    <TableCell className="text-xs">{format(parseISO(t.date), "dd/MM/yyyy")}</TableCell>
                                    <TableCell className="text-sm font-medium">{t.description}</TableCell>
                                    <TableCell className="text-center">
                                        {t.type === 'Entrada' ? (
                                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-[10px] py-0">Entrada</Badge>
                                        ) : (
                                            <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-[10px] py-0">Saída</Badge>
                                        )}
                                    </TableCell>
                                    <TableCell className={`text-right font-bold text-sm ${t.type === 'Entrada' ? 'text-green-600' : 'text-red-600'}`}>
                                        {t.type === 'Entrada' ? '+' : '-'} {formatCurrency(t.amount)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            ) : (
                <div className="text-center py-12 border-2 border-dashed rounded-lg text-muted-foreground italic text-sm">
                    {isFiltering ? 'Nenhum resultado encontrado para os filtros selecionados.' : 'Nenhuma movimentação financeira operacional registrada até o momento.'}
                </div>
            )}
        </CardContent>
    </Card>
  );

  return (
    <>
    <div className="space-y-6">
        { (mode === 'all' || mode === 'info') && renderInfo() }
        { (mode === 'all' || mode === 'costs') && renderCosts() }
        { (mode === 'all' || mode === 'financial') && (
            <>
                {renderFinancial()}
                {renderStatement()}
            </>
        ) }
    </div>

    {/* Cost Payment Dialog (DIRECT PAYMENT) */}
    <Dialog open={isCostPaymentDialogOpen} onOpenChange={setIsCostPaymentDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
                <DialogTitle>Registrar Pagamento Efetuado</DialogTitle>
                <DialogDescription>Lançar um valor que já foi pago ao fornecedor <strong>{selectedCostItem?.name}</strong>.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                <div className="space-y-2">
                    <Label>Valor Pago (R$)</Label>
                    <Input type="number" placeholder="0,00" value={newPaymentAmount} onChange={(e) => setNewPaymentAmount(e.target.value)} />
                </div>
                <div className="space-y-2">
                    <Label>Data do Pagamento</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !newPaymentDate && "text-muted-foreground")}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {newPaymentDate ? format(newPaymentDate, "PPP", { locale: ptBR }) : <span>Escolha</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                            <Calendar mode="single" selected={newPaymentDate} onSelect={setNewPaymentDate} initialFocus locale={ptBR} />
                        </PopoverContent>
                    </Popover>
                </div>
                <Button onClick={() => { handleAddCostPayment(); setIsCostPaymentDialogOpen(false); }} className="w-full">Confirmar Pagamento</Button>
            </div>
        </DialogContent>
    </Dialog>

    {/* Schedule Payment Dialog (PLANNING) */}
    <Dialog open={isScheduleDialogOpen} onOpenChange={setIsScheduleDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
                <DialogTitle>Agendar Pagamento Futuro</DialogTitle>
                <DialogDescription>Defina uma data de vencimento para uma parcela do custo de <strong>{selectedCostItem?.name}</strong>.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                <div className="space-y-2">
                    <Label>Valor da Parcela (R$)</Label>
                    <Input type="number" placeholder="0,00" value={newPaymentAmount} onChange={(e) => setNewPaymentAmount(e.target.value)} />
                </div>
                <div className="space-y-2">
                    <Label>Data de Vencimento</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !newPaymentDate && "text-muted-foreground")}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {newPaymentDate ? format(newPaymentDate, "PPP", { locale: ptBR }) : <span>Escolha</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                            <Calendar mode="single" selected={newPaymentDate} onSelect={setNewPaymentDate} initialFocus locale={ptBR} />
                        </PopoverContent>
                    </Popover>
                </div>
                <Button onClick={() => { handleAddSchedule(); setIsScheduleDialogOpen(false); }} className="w-full" variant="secondary">Agendar Vencimento</Button>
            </div>
        </DialogContent>
    </Dialog>

    {/* Edit Base Cost Dialog */}
    <Dialog open={isEditBaseCostDialogOpen} onOpenChange={setIsEditBaseCostDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
                <DialogTitle>Editar Detalhes do Custo</DialogTitle>
                <DialogDescription>
                    Altere o valor, tipo ou o veículo vinculado a este custo.
                </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                {selectedCostItem?.itemType === 'otherCost' && (
                    <div className="space-y-2">
                        <Label>Tipo de Custo</Label>
                        <Select value={editIsVariable ? 'Variável' : 'Fixo'} onValueChange={(v) => setEditIsVariable(v === 'Variável')}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Fixo">Custo Fixo</SelectItem>
                                <SelectItem value="Variável">Variável (por Cliente)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}
                <div className="space-y-2">
                    <Label>{editIsVariable ? 'Novo Valor por Cliente (R$)' : 'Novo Valor Total (R$)'}</Label>
                    <Input 
                        type="number" 
                        value={editBaseCostValue} 
                        onChange={(e) => setEditBaseCostValue(e.target.value)} 
                        placeholder="0,00"
                    />
                </div>
                {selectedCostItem?.itemType === 'partner' && (
                    <div className="space-y-2">
                        <Label>Ônibus Vinculado</Label>
                        <Select value={editBusId} onValueChange={setEditBusId}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">Sem vínculo</SelectItem>
                                {trip.buses?.map(bus => (
                                    <SelectItem key={bus.id} value={bus.id}>{bus.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
                <Button onClick={handleSaveEditedBaseCost} className="w-full">
                    Salvar Alterações
                </Button>
            </div>
        </DialogContent>
    </Dialog>
    </>
  )
}
