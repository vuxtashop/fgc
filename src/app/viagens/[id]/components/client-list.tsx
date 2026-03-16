
"use client"

import type { Trip, PaymentStatus, Client, TripClient, Payment, ReservationStatus, Bus } from "@/lib/types"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileText, Search, CreditCard, Edit, UserPlus, Trash2, ShieldCheck, CalendarIcon, Accessibility, Users as UsersIcon, ChevronRight, FileDown, ArrowLeft, Check, Bus as BusIcon } from "lucide-react"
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
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useState, useMemo, useEffect, useCallback } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getClientTotalValue, formatCurrency } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

interface ClientListProps {
  trip: Trip;
  allClients: Client[];
  onClientListUpdate: (updatedClients: TripClient[]) => void;
}

export function ClientList({ trip, allClients, onClientListUpdate }: ClientListProps) {
  const { toast } = useToast()
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClient, setSelectedClient] = useState<TripClient | null>(null)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false)
  const [currentPaymentStatus, setCurrentPaymentStatus] = useState<PaymentStatus | undefined>(undefined)
  
  // Selection states
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Add Client Dialog states
  const [isAddClientDialogOpen, setIsAddClientDialogOpen] = useState(false);
  const [searchClientTerm, setSearchClientTerm] = useState('');
  const [clientToConfigure, setClientToConfigure] = useState<Client | null>(null);
  
  // Configuration states for the new passenger
  const [isHalfPrice, setIsHalfPrice] = useState(false);
  const [hasInsurance, setHasInsurance] = useState(false);
  const [discount, setDiscount] = useState('');
  const [hotelValue, setHotelValue] = useState('');
  const [selectedBusId, setSelectedBusId] = useState<string>('unassigned');
  
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');
  const [reservationFilter, setReservationFilter] = useState<ReservationStatus | 'all'>('all');
  const [busFilter, setBusFilter] = useState<string | 'all'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'group'>('list');
  
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentDate, setNewPaymentDate] = useState<Date | undefined>(new Date());
  const [paymentTypeToAdd, setPaymentTypeToAdd] = useState<'trip' | 'insurance'>('trip');

  // Group actions state
  const [isGroupPaymentDialogOpen, setIsGroupPaymentDialogOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<TripClient[] | null>(null);

  // Reset fields when opening the dialog or selecting a new client to link
  useEffect(() => {
    if (isAddClientDialogOpen) {
        setSearchClientTerm('');
        setClientToConfigure(null);
        setIsHalfPrice(false);
        setHasInsurance(false);
        setDiscount('');
        setHotelValue((trip.hotelValue || 0).toString());
        setSelectedBusId(trip.buses && trip.buses.length > 0 ? trip.buses[0].id : 'unassigned');
    }
  }, [isAddClientDialogOpen, trip.hotelValue, trip.buses]);

  const getBusOccupancy = (busId: string) => {
    return trip.clients.filter(c => c.busId === busId && (c.reservationStatus === 'Confirmado' || !c.reservationStatus)).length;
  };

  const getAmountPaid = (client: TripClient) => {
    return client.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
  }

  const getAmountPaidByType = (client: TripClient, type: 'trip' | 'insurance') => {
    if (type === 'trip') {
       return client.payments?.filter(p => !p.type || p.type === 'trip').reduce((acc, p) => acc + p.amount, 0) || 0;
    }
    return client.payments?.filter(p => p.type === 'insurance').reduce((acc, p) => acc + p.amount, 0) || 0;
  }

  const handleToggleSelection = (clientId: string) => {
    setSelectedIds(prev => 
      prev.includes(clientId) 
        ? prev.filter(id => id !== clientId) 
        : [...prev, clientId]
    );
  };

  const handleSelectAll = (clients: TripClient[]) => {
    const allIds = clients.map(c => c.id);
    const areAllSelected = allIds.every(id => selectedIds.includes(id));
    
    if (areAllSelected) {
      setSelectedIds(prev => prev.filter(id => !allIds.includes(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...allIds])));
    }
  };

  const handleBulkUpdateStatus = (newStatus: ReservationStatus) => {
    if (newStatus === 'Confirmado') {
        const buses = trip.buses || [];
        for (const bus of buses) {
            const currentConfirmed = getBusOccupancy(bus.id);
            const movingToConfirmed = selectedIds.filter(id => {
                const client = trip.clients.find(c => c.id === id);
                return client?.busId === bus.id && client.reservationStatus !== 'Confirmado';
            }).length;

            if (currentConfirmed + movingToConfirmed > bus.capacity) {
                toast({ 
                    title: "Capacidade Excedida", 
                    description: `O veículo ${bus.name} não suporta mais confirmações.`,
                    variant: "destructive" 
                });
                return;
            }
        }
    }

    const updatedClients = trip.clients.map(c => 
      selectedIds.includes(c.id) ? { ...c, reservationStatus: newStatus } : c
    );
    onClientListUpdate(updatedClients);
    setSelectedIds([]);
    toast({ title: "Status atualizado em massa" });
  };

  const handleBulkUpdateBus = (newBusId: string) => {
    if (newBusId !== 'unassigned') {
        const bus = trip.buses?.find(b => b.id === newBusId);
        if (bus) {
            const currentConfirmed = getBusOccupancy(newBusId);
            const movingToThisBusConfirmed = selectedIds.filter(id => {
                const client = trip.clients.find(c => c.id === id);
                const isConfirmed = !client?.reservationStatus || client?.reservationStatus === 'Confirmado';
                return isConfirmed && client?.busId !== newBusId;
            }).length;

            if (currentConfirmed + movingToThisBusConfirmed > bus.capacity) {
                toast({ 
                    title: "Ônibus Lotado", 
                    description: `O veículo ${bus.name} não comporta todos os passageiros selecionados.`,
                    variant: "destructive" 
                });
                return;
            }
        }
    }

    const updatedClients = trip.clients.map(c => 
      selectedIds.includes(c.id) ? { ...c, busId: newBusId === 'unassigned' ? undefined : newBusId, seatNumber: undefined } : c
    );
    onClientListUpdate(updatedClients);
    setSelectedIds([]);
    toast({ title: "Ônibus alterado em massa" });
  };

  const handleGenerateReceipt = (client: TripClient) => {
    const doc = new jsPDF();
    const amountPaid = getAmountPaid(client);
    const totalValue = getClientTotalValue(client, trip);
    const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
    const remainingBalance = totalValue - amountPaid;

    doc.setFontSize(22);
    doc.text("Recibo de Pagamento", 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Viagem: ${trip.title}`, 20, 40);
    doc.text(`Destino: ${trip.destination}`, 20, 50);
    doc.text(`Data: ${format(new Date(), "dd/MM/yyyy")}`, 20, 60);
    doc.line(20, 70, 190, 70);

    doc.setFontSize(14);
    doc.text("Recebemos de:", 20, 80);
    doc.setFontSize(12);
    doc.text(client.name, 22, 87);
    if (client.cpf) doc.text(`CPF: ${client.cpf}`, 22, 94);

    doc.setFontSize(14);
    doc.text("Resumo Financeiro:", 20, 110);
    doc.setFontSize(12);
    doc.text(`Valor Total: ${formatCurrency(totalValue)}`, 22, 117);
    doc.text(`Valor Pago: ${formatCurrency(amountPaid)}`, 22, 124);
    doc.text(`Saldo Devedor: ${formatCurrency(remainingBalance)}`, 22, 131);

    doc.save(`recibo-${client.name.replace(/\s/g, '_')}.pdf`);
  }

  const handleGenerateGroupReceipt = (group: TripClient[]) => {
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.text("Recibo de Pagamento (Grupo)", 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Viagem: ${trip.title}`, 20, 40);
    doc.text(`Data: ${format(new Date(), "dd/MM/yyyy")}`, 20, 50);
    
    const tableData = group.map(client => [
      client.name,
      formatCurrency(getClientTotalValue(client, trip)),
      formatCurrency(getAmountPaid(client)),
      formatCurrency(getClientTotalValue(client, trip) - getAmountPaid(client))
    ]);

    (doc as any).autoTable({
      startY: 60,
      head: [['Nome', 'Total', 'Pago', 'Saldo']],
      body: tableData,
      theme: 'striped'
    });

    doc.save(`recibo-grupo-${group[0].name.replace(/\s/g, '_')}.pdf`);
  };

  const handleOpenPaymentDialog = (client: TripClient, type: 'trip' | 'insurance' = 'trip') => {
    setSelectedClient(client)
    setPaymentTypeToAdd(type)
    setIsPaymentDialogOpen(true)
    setNewPaymentAmount('');
    setNewPaymentDate(new Date());
  }

  const handleOpenGroupPaymentDialog = (group: TripClient[]) => {
    setSelectedGroup(group);
    setIsGroupPaymentDialogOpen(true);
    setNewPaymentAmount('');
    setNewPaymentDate(new Date());
  };

  const handleOpenStatusDialog = (client: TripClient) => {
    setSelectedClient(client)
    setCurrentPaymentStatus(client.paymentStatus)
    setIsStatusDialogOpen(true);
  }

  const handleAddPayment = () => {
    if (!selectedClient || !newPaymentAmount || !newPaymentDate) return;
    const amount = parseFloat(newPaymentAmount);
    if (isNaN(amount) || amount <= 0) return;

    const newPayment: Payment = { 
        id: `pay_${Date.now()}`, 
        amount, 
        date: newPaymentDate.toISOString(),
        type: paymentTypeToAdd
    };
    const updatedPayments = [...(selectedClient.payments || []), newPayment];
    const totalPaid = updatedPayments.reduce((acc, p) => acc + p.amount, 0);
    const totalValue = getClientTotalValue(selectedClient, trip);
    const newStatus: PaymentStatus = totalPaid >= totalValue ? 'Pago' : 'Pendente';

    const updatedClients = trip.clients.map(c => c.id === selectedClient.id ? { ...c, payments: updatedPayments, paymentStatus: newStatus } : c);
    onClientListUpdate(updatedClients);
    toast({ title: "Pagamento Adicionado" });
    setNewPaymentAmount('');
  };

  const handleAddGroupPayment = () => {
    if (!selectedGroup || !newPaymentAmount || !newPaymentDate) return;
    const totalAmount = parseFloat(newPaymentAmount);
    if (isNaN(totalAmount) || totalAmount <= 0) return;

    const amountPerPerson = totalAmount / selectedGroup.length;
    const groupIds = selectedGroup.map(c => c.id);

    const updatedClients = trip.clients.map(c => {
      if (groupIds.includes(c.id)) {
        const newPayment: Payment = { 
          id: `pay_${Date.now()}`, 
          amount: amountPerPerson, 
          date: newPaymentDate!.toISOString()
        };
        const updatedPayments = [...(c.payments || []), newPayment];
        const totalPaid = updatedPayments.reduce((acc, p) => acc + p.amount, 0);
        const totalValue = getClientTotalValue(c, trip);
        const newStatus: PaymentStatus = totalPaid >= totalValue ? 'Pago' : 'Pendente';
        return { ...c, payments: updatedPayments, paymentStatus: newStatus };
      }
      return c;
    });

    onClientListUpdate(updatedClients);
    setIsGroupPaymentDialogOpen(false);
    toast({ title: "Pagamento de Grupo Adicionado" });
  };

  const handleRemovePayment = (paymentId: string) => {
    if (!selectedClient) return;
    const updatedPayments = selectedClient.payments?.filter(p => p.id !== paymentId) || [];
    const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
    const totalValue = getClientTotalValue(selectedClient, trip);
    const newStatus: PaymentStatus = totalPaid >= totalValue ? 'Pago' : 'Pendente';

    const updatedClients = trip.clients.map(c => c.id === selectedClient.id ? { ...c, payments: updatedPayments, paymentStatus: newStatus } : c);
    onClientListUpdate(updatedClients);
    toast({ title: "Pagamento Removido", variant: "destructive" });
  };
    
  const handleUpdatePaymentStatus = () => {
    if (!selectedClient || !currentPaymentStatus) return
    const updatedClients = trip.clients.map(c => c.id === selectedClient.id ? { ...c, paymentStatus: currentPaymentStatus } : c);
    onClientListUpdate(updatedClients);
    setIsStatusDialogOpen(false)
  }

  const handleUpdateReservationStatus = (clientId: string, newStatus: ReservationStatus) => {
    const updatedClients = trip.clients.map(c => c.id === clientId ? { ...c, reservationStatus: newStatus } : c);
    onClientListUpdate(updatedClients);
    toast({ title: "Status da Reserva Atualizado" });
  };

  const handleUpdateBusAssignment = (clientId: string, busId: string) => {
    const updatedClients = trip.clients.map(c => 
        c.id === clientId ? { ...c, busId: busId === 'unassigned' ? undefined : busId, seatNumber: undefined } : c
    );
    onClientListUpdate(updatedClients);
    toast({ title: "Veículo Atribuído" });
  };

  const handleConfirmAddClient = () => {
    if (!clientToConfigure) return;
    const discountValue = parseFloat(discount);
    const hotelVal = parseFloat(hotelValue);
    
    const clientWithDetails: TripClient = { 
        ...clientToConfigure, 
        isHalfPrice, 
        hasInsurance,
        discount: isNaN(discountValue) ? 0 : discountValue,
        hotelValue: isNaN(hotelVal) ? 0 : hotelVal,
        busId: selectedBusId === 'unassigned' ? undefined : selectedBusId,
        paymentStatus: 'Pendente', 
        reservationStatus: 'Confirmado',
        payments: []
    };
    
    onClientListUpdate([...trip.clients, clientWithDetails]);
    setIsAddClientDialogOpen(false);
  }

  const handleRemoveClientFromTrip = (clientId: string) => {
    onClientListUpdate(trip.clients.filter(c => c.id !== clientId));
  }

  const handleUpdateDiscount = (clientId: string, newDiscount: string) => {
    const discountValue = parseFloat(newDiscount);
    onClientListUpdate(trip.clients.map(c => c.id === clientId ? { ...c, discount: isNaN(discountValue) ? 0 : discountValue } : c));
  };

  const getStatusVariant = (status: PaymentStatus | undefined) => {
    switch (status) {
      case 'Pago': return 'default';
      case 'Pendente': return 'secondary';
      case 'Atrasado': return 'destructive';
      default: return 'outline';
    }
  }

  const getReservationVariant = (status: ReservationStatus | undefined) => {
    switch (status) {
      case 'Confirmado': return 'default';
      case 'Reservado': return 'secondary';
      case 'Lista de espera': return 'outline';
      case 'Cancelado': return 'destructive';
      default: return 'outline';
    }
  }

  const getBusName = (busId: string | undefined) => {
    if (!busId) return 'Sem ônibus';
    return trip.buses?.find(b => b.id === busId)?.name || 'Desconhecido';
  };

  const filteredPageClients = useMemo(() => {
    return trip.clients
      .filter(client => {
        const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const nameMatch = norm(client.name).includes(norm(searchTerm));
        const statusMatch = statusFilter === 'all' || client.paymentStatus === statusFilter;
        const reservationMatch = reservationFilter === 'all' || client.reservationStatus === reservationFilter;
        let busMatch = true;
        if (busFilter !== 'all') {
            busMatch = busFilter === 'unassigned' ? !client.busId : client.busId === busFilter;
        }
        return nameMatch && statusMatch && reservationMatch && busMatch;
      });
  }, [trip.clients, searchTerm, statusFilter, reservationFilter, busFilter]);

  const clientGroups = useMemo(() => {
    const groups: TripClient[][] = [];
    const visited = new Set<string>();
    filteredPageClients.forEach((client) => {
      if (!visited.has(client.id)) {
        const group: TripClient[] = [client];
        visited.add(client.id);
        // Lógica de vinculação simplificada para visualização
        filteredPageClients.forEach(other => {
            if (!visited.has(other.id) && client.linkedClients?.some(l => l.clientId === other.id)) {
                group.push(other);
                visited.add(other.id);
            }
        });
        groups.push(group);
      }
    });
    return groups;
  }, [filteredPageClients]);
  
  const availableClientsToAdd = useMemo(() => {
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return allClients.filter(mc => !trip.clients.some(c => c.id === mc.id) && norm(mc.name).includes(norm(searchClientTerm)));
  }, [searchClientTerm, trip.clients, allClients]);

  const handleExportReservationsPDF = () => {
    const doc = new jsPDF();
    doc.text(`Lista de Reservas: ${trip.title}`, 14, 20);
    const tableData = filteredPageClients.map(c => [c.name, getBusName(c.busId), c.reservationStatus || 'Confirmado', c.paymentStatus || 'Pendente']);
    (doc as any).autoTable({ startY: 30, head: [['Nome', 'Ônibus', 'Reserva', 'Pagamento']], body: tableData });
    doc.save(`reservas-${trip.title}.pdf`);
  };

  const renderClientItem = (client: TripClient) => {
    const isSelected = selectedIds.includes(client.id);
    return (
      <AccordionItem value={client.id} key={client.id} className="border-none">
        <div className="flex items-center px-4 border-b hover:bg-muted/20 transition-colors">
            <div className="w-[48px] flex items-center justify-center shrink-0">
                <Checkbox checked={isSelected} onCheckedChange={() => handleToggleSelection(client.id)} />
            </div>
            <div className="flex-1">
                <AccordionTrigger className="hover:no-underline text-left py-3 px-0">
                    <div className="grid grid-cols-12 gap-4 items-center w-full pr-4">
                        <div className="col-span-4 flex items-center gap-2 min-w-0">
                            <span className="font-medium text-sm truncate">{client.name}</span>
                            {client.hasDisability && (
                                <TooltipProvider><Tooltip><TooltipTrigger asChild><Accessibility className="h-4 w-4 text-blue-500 shrink-0" /></TooltipTrigger><TooltipContent><p>{client.disabilityDetails || 'PCD'}</p></TooltipContent></Tooltip></TooltipProvider>
                            )}
                        </div>
                        <div className="col-span-2 flex items-center overflow-hidden">
                            <Badge variant="outline" className="bg-blue-50/50 truncate max-w-full text-[10px]"><BusIcon className="h-3 w-3 mr-1 shrink-0"/>{getBusName(client.busId)}</Badge>
                        </div>
                        <div className="col-span-2 flex justify-start">
                            <Badge variant={getReservationVariant(client.reservationStatus)} className="text-[10px] md:text-xs">{client.reservationStatus || 'Confirmado'}</Badge>
                        </div>
                        <div className="col-span-2 flex justify-start">
                            <Badge variant={getStatusVariant(client.paymentStatus)} className="text-[10px] md:text-xs">{client.paymentStatus || 'Pendente'}</Badge>
                        </div>
                        <div className="col-span-2 flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="text-destructive h-8 w-8"><Trash2 className="h-4 w-4"/></Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>Remover Passageiro?</AlertDialogTitle>
                                        <AlertDialogDescription>Remover {client.name} desta viagem?</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => handleRemoveClientFromTrip(client.id)} className="bg-destructive">Remover</AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                    </div>
                </AccordionTrigger>
            </div>
        </div>
        <AccordionContent className="p-4 bg-muted/10 border-b">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                    <h4 className="font-semibold text-sm uppercase">Financeiro</h4>
                    <p className="text-sm">Total: {formatCurrency(getClientTotalValue(client, trip))}</p>
                    <p className="text-sm">Pago: {formatCurrency(getAmountPaid(client))}</p>
                </div>
                <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-2 gap-4">
                        <Select value={client.reservationStatus || 'Confirmado'} onValueChange={(val: ReservationStatus) => handleUpdateReservationStatus(client.id, val)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Confirmado">Confirmado</SelectItem>
                                <SelectItem value="Lista de espera">Lista de espera</SelectItem>
                                <SelectItem value="Cancelado">Cancelado</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={client.busId || 'unassigned'} onValueChange={(val) => handleUpdateBusAssignment(client.id, val)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="unassigned">Sem ônibus</SelectItem>
                                {trip.buses?.map(bus => (
                                    <SelectItem key={bus.id} value={bus.id}>{bus.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex gap-2 justify-end">
                        <Button variant="outline" size="sm" onClick={() => handleOpenStatusDialog(client)}>Status</Button>
                        <Button variant="outline" size="sm" onClick={() => handleOpenPaymentDialog(client)}>Pagamentos</Button>
                        <Button variant="outline" size="sm" onClick={() => handleGenerateReceipt(client)}>Recibo</Button>
                    </div>
                </div>
            </div>
        </AccordionContent>
      </AccordionItem>
    );
  };

  const renderStatusSection = (title: string, statusList: ReservationStatus[], clients: TripClient[]) => {
    const sectionClients = clients.filter(c => statusList.includes(c.reservationStatus || 'Confirmado'));
    if (sectionClients.length === 0) return null;
    return (
      <Collapsible className="mb-6 border rounded-lg overflow-hidden bg-card" defaultOpen={true}>
        <div className="flex items-center px-4 py-3 bg-muted/20 border-b">
            <Checkbox checked={sectionClients.every(c => selectedIds.includes(c.id))} onCheckedChange={() => handleSelectAll(sectionClients)} />
            <CollapsibleTrigger className="flex-1 flex items-center justify-between ml-4">
                <h3 className="text-sm font-bold uppercase">{title} <Badge variant="outline">{sectionClients.length}</Badge></h3>
                <div className="flex items-center gap-2 text-xs font-bold text-primary bg-primary/10 px-3 py-1.5 rounded-md border border-primary/20">
                    <span>Clique para ver</span>
                    <ChevronRight className="h-4 w-4" />
                </div>
            </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
            <div className="hidden md:flex items-center px-4 border-b bg-muted/5 h-10 text-[10px] uppercase font-bold text-muted-foreground">
                <div className="w-[48px]"></div>
                <div className="grid grid-cols-12 gap-4 flex-1 pr-4">
                    <div className="col-span-4">Passageiro</div>
                    <div className="col-span-2">Veículo</div>
                    <div className="col-span-2">Reserva</div>
                    <div className="col-span-2">Pagamento</div>
                    <div className="col-span-2 text-right">Ações</div>
                </div>
            </div>
            <Accordion type="single" collapsible className="w-full">
                {sectionClients.map(client => renderClientItem(client))}
            </Accordion>
        </CollapsibleContent>
      </Collapsible>
    );
  }

  return (
    <>
    <Card>
      <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <CardTitle>Lista de Reservas</CardTitle>
                <CardDescription>Total: {trip.clients.length}</CardDescription>
            </div>
            <div className="flex items-center gap-4">
                <div className="flex border rounded-md p-1 bg-muted/50">
                    <Button variant={viewMode === 'list' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('list')}>Lista</Button>
                    <Button variant={viewMode === 'group' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('group')}>Grupos</Button>
                </div>
                <Button onClick={() => setIsAddClientDialogOpen(true)}><UserPlus className="mr-2 h-4 w-4"/> Adicionar</Button>
                <Button onClick={handleExportReservationsPDF} variant="outline" size="sm"><FileDown className="mr-2 h-4 w-4" /> PDF</Button>
            </div>
      </CardHeader>
      <CardContent>
        {selectedIds.length > 0 && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-primary text-primary-foreground px-6 py-3 rounded-full shadow-2xl flex items-center gap-4">
                <span className="font-bold text-sm">{selectedIds.length} selecionados</span>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="secondary" size="sm">Status</Button></DropdownMenuTrigger>
                    <DropdownMenuContent><DropdownMenuItem onClick={() => handleBulkUpdateStatus('Confirmado')}>Confirmado</DropdownMenuItem><DropdownMenuItem onClick={() => handleBulkUpdateStatus('Cancelado')}>Cancelado</DropdownMenuItem></DropdownMenuContent>
                </DropdownMenu>
                <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>Limpar</Button>
            </div>
        )}
        <div className="mb-6 flex flex-col gap-4 md:flex-row">
            <div className="flex-grow"><Input placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></div>
            <Select onValueChange={(val) => setBusFilter(val)} defaultValue="all">
                <SelectTrigger className="w-[150px]"><SelectValue placeholder="Veículo" /></SelectTrigger>
                <SelectContent><SelectItem value="all">Todos</SelectItem>{trip.buses?.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
            </Select>
        </div>
        {viewMode === 'list' ? (
            <div className="space-y-2">
                {renderStatusSection("Confirmados", ["Confirmado", "Reservado"], filteredPageClients)}
                {renderStatusSection("Espera/Cancelados", ["Lista de espera", "Cancelado"], filteredPageClients)}
            </div>
        ) : (
            <div className="space-y-4">
                {clientGroups.map((group, idx) => (
                    <Collapsible key={idx} className="border rounded-lg overflow-hidden">
                        <CollapsibleTrigger className="w-full bg-muted/30 p-4 flex items-center justify-between">
                            <span className="font-semibold">{group[0].name} e mais {group.length - 1}</span>
                            <ChevronRight className="h-4 w-4" />
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                            <Accordion type="single" collapsible className="w-full">{group.map(client => renderClientItem(client))}</Accordion>
                        </CollapsibleContent>
                    </Collapsible>
                ))}
            </div>
        )}
      </CardContent>
    </Card>

    <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent>
            <DialogHeader><DialogTitle>Pagamentos: {selectedClient?.name}</DialogTitle></DialogHeader>
            <div className="space-y-4 py-4">
                <div className="max-h-40 overflow-y-auto space-y-2">
                    {selectedClient?.payments?.map(p => (
                        <div key={p.id} className="flex justify-between items-center p-2 bg-muted/50 rounded">
                            <span>{formatCurrency(p.amount)} - {format(parseISO(p.date), "dd/MM/yyyy")}</span>
                            <Button variant="ghost" size="icon" onClick={() => handleRemovePayment(p.id)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                    ))}
                </div>
                <div className="grid gap-2">
                    <Label>Valor</Label>
                    <Input type="number" value={newPaymentAmount} onChange={e => setNewPaymentAmount(e.target.value)} />
                    <Button onClick={handleAddPayment}>Adicionar Pagamento</Button>
                </div>
            </div>
        </DialogContent>
    </Dialog>

    <Dialog open={isGroupPaymentDialogOpen} onOpenChange={setIsGroupPaymentDialogOpen}>
        <DialogContent>
            <DialogHeader><DialogTitle>Pagamento de Grupo</DialogTitle></DialogHeader>
            <div className="space-y-4 py-4">
                <Label>Valor Total</Label>
                <Input type="number" value={newPaymentAmount} onChange={e => setNewPaymentAmount(e.target.value)} />
                <Button onClick={handleAddGroupPayment} className="w-full">Registrar</Button>
            </div>
        </DialogContent>
    </Dialog>

    <Dialog open={isStatusDialogOpen} onOpenChange={setIsStatusDialogOpen}>
        <DialogContent>
            <DialogHeader><DialogTitle>Alterar Status</DialogTitle></DialogHeader>
            <Select value={currentPaymentStatus} onValueChange={(val: PaymentStatus) => setCurrentPaymentStatus(val)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="Pago">Pago</SelectItem><SelectItem value="Pendente">Pendente</SelectItem></SelectContent>
            </Select>
            <Button onClick={handleUpdatePaymentStatus} className="w-full mt-4">Confirmar</Button>
        </DialogContent>
    </Dialog>
    
    <Dialog open={isAddClientDialogOpen} onOpenChange={setIsAddClientDialogOpen}>
        <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Adicionar Passageiro</DialogTitle></DialogHeader>
            {!clientToConfigure ? (
                <div className="space-y-4">
                    <Input placeholder="Pesquisar cliente..." value={searchClientTerm} onChange={e => setSearchClientTerm(e.target.value)} />
                    <div className="max-h-60 overflow-y-auto space-y-1">
                        {availableClientsToAdd.map(c => (
                            <div key={c.id} className="flex justify-between items-center p-2 hover:bg-muted rounded">
                                <span>{c.name}</span>
                                <Button size="sm" onClick={() => setClientToConfigure(c)}>Selecionar</Button>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="space-y-4 py-4">
                    <h4 className="font-bold">{clientToConfigure.name}</h4>
                    <div className="flex items-center gap-2">
                        <Checkbox id="half" checked={isHalfPrice} onCheckedChange={val => setIsHalfPrice(!!val)} />
                        <Label htmlFor="half">Meia-entrada?</Label>
                    </div>
                    <Select value={selectedBusId} onValueChange={setSelectedBusId}>
                        <SelectTrigger><SelectValue placeholder="Veículo" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="unassigned">Sem ônibus</SelectItem>
                            {trip.buses?.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <div className="grid gap-2">
                        <Label>Desconto (R$)</Label>
                        <Input type="number" value={discount} onChange={e => setDiscount(e.target.value)} />
                    </div>
                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={() => setClientToConfigure(null)}>Voltar</Button>
                        <Button onClick={handleConfirmAddClient} className="flex-1">Confirmar Inclusão</Button>
                    </div>
                </div>
            )}
        </DialogContent>
    </Dialog>
    </>
  )
}
