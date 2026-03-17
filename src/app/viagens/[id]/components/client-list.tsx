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
import { 
  FileText, 
  Search, 
  CreditCard, 
  Edit, 
  UserPlus, 
  Trash2, 
  ShieldCheck, 
  CalendarIcon, 
  Accessibility, 
  Users as UsersIcon, 
  ChevronRight, 
  FileDown, 
  ArrowLeft, 
  Check, 
  Bus as BusIcon, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  PlusCircle,
  Info 
} from "lucide-react"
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
import { useState, useMemo, useEffect } from "react"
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
import { Switch } from "@/components/ui/switch"

interface ClientListProps {
  trip: Trip;
  allClients: Client[];
  onClientListUpdate: (updatedClients: TripClient[]) => void;
}

type SortKey = 'name' | 'bus' | 'reservation' | 'payment';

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
  const [isCourtesy, setIsCourtesy] = useState(false);
  const [hasInsurance, setHasInsurance] = useState(false);
  const [discount, setDiscount] = useState('');
  const [hotelValue, setHotelValue] = useState('');
  const [selectedBusId, setSelectedBusId] = useState<string>('unassigned');
  const [newReservationStatus, setNewReservationStatus] = useState<ReservationStatus>('Confirmado');
  
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');
  const [reservationFilter, setReservationFilter] = useState<ReservationStatus | 'all'>('all');
  const [busFilter, setBusFilter] = useState<string | 'all'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'group'>('list');
  
  // Sort state
  const [sortConfig, setSortConfig] = useState<{ key: SortKey, direction: 'asc' | 'desc' } | null>({ key: 'name', direction: 'asc' });

  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentDate, setNewPaymentDate] = useState<Date | undefined>(new Date());

  // Reset fields when opening the dialog or selecting a new client to link
  useEffect(() => {
    if (isAddClientDialogOpen) {
        setSearchClientTerm('');
        setClientToConfigure(null);
        setIsHalfPrice(false);
        setIsCourtesy(false);
        setHasInsurance(false);
        setDiscount('');
        setHotelValue((trip.hotelValue || 0).toString());
        setSelectedBusId(trip.buses && trip.buses.length > 0 ? trip.buses[0].id : 'unassigned');
        setNewReservationStatus('Confirmado');
    }
  }, [isAddClientDialogOpen, trip.hotelValue, trip.buses]);

  const getBusOccupancy = (busId: string) => {
    return trip.clients.filter(c => c.busId === busId && (c.reservationStatus === 'Confirmado' || !c.reservationStatus)).length;
  };

  const getAmountPaid = (client: TripClient) => {
    return client.payments?.filter(p => p.type !== 'insurance').reduce((acc, p) => acc + p.amount, 0) || 0;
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
                const client = trip.clients.find(c => id === c.id);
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

  const handleBulkUpdateBus = (busId: string) => {
    if (busId !== 'unassigned') {
        const targetBus = trip.buses?.find(b => b.id === busId);
        if (targetBus) {
            const currentOccupancy = getBusOccupancy(busId);
            const moveCount = selectedIds.filter(id => {
                const client = trip.clients.find(c => c.id === id);
                return client?.reservationStatus === 'Confirmado' && client.busId !== busId;
            }).length;

            if (currentOccupancy + moveCount > targetBus.capacity) {
                toast({ 
                    title: "Capacidade Excedida", 
                    description: `O veículo ${targetBus.name} não suporta todos os passageiros selecionados.`,
                    variant: "destructive" 
                });
                return;
            }
        }
    }

    const updatedClients = trip.clients.map(c => 
      selectedIds.includes(c.id) ? { ...c, busId: busId === 'unassigned' ? undefined : busId, seatNumber: undefined } : c
    );
    onClientListUpdate(updatedClients);
    setSelectedIds([]);
    toast({ title: "Veículo atualizado em massa" });
  };

  const handleGenerateReceipt = (clients: TripClient[]) => {
    const doc = new jsPDF();
    let currentY = 20;

    // Header
    doc.setFontSize(22);
    doc.setTextColor(63, 81, 181); // Primary color #3F51B5
    doc.text("FGC Viagens", 105, currentY, { align: 'center' });
    currentY += 10;
    
    doc.setFontSize(16);
    doc.setTextColor(0, 0, 0);
    doc.text("Recibo de Pagamento", 105, currentY, { align: 'center' });
    currentY += 15;

    // Thank you text
    doc.setFontSize(11);
    doc.text("A FGC Viagens agradece a sua confiança em nossa agência para a realização desta expedição.", 20, currentY);
    currentY += 10;

    // Trip Info
    doc.setFont(undefined, 'bold');
    doc.text(`Destino: ${trip.destination}`, 20, currentY);
    currentY += 6;
    doc.text(`Período: ${format(new Date(trip.startDate), "dd/MM/yyyy")} a ${format(new Date(trip.endDate), "dd/MM/yyyy")}`, 20, currentY);
    doc.setFont(undefined, 'normal');
    currentY += 10;

    doc.line(20, currentY, 190, currentY);
    currentY += 10;

    clients.forEach((client, index) => {
      if (currentY > 240) {
        doc.addPage();
        currentY = 20;
      }

      doc.setFont(undefined, 'bold');
      doc.text(`Passageiro: ${client.name}`, 20, currentY);
      currentY += 6;
      if (client.cpf) {
        doc.text(`CPF: ${client.cpf}`, 20, currentY);
        currentY += 6;
      }
      doc.setFont(undefined, 'normal');
      currentY += 4;

      // Payment History Table
      const payments = client.payments?.filter(p => p.type !== 'insurance') || [];
      if (payments.length > 0) {
        doc.text("Histórico de Pagamentos:", 20, currentY);
        currentY += 4;
        (doc as any).autoTable({
          startY: currentY,
          head: [['Data', 'Valor']],
          body: payments.map(p => [format(parseISO(p.date), "dd/MM/yyyy"), formatCurrency(p.amount)]),
          theme: 'striped',
          headStyles: { fillColor: [63, 81, 181] },
          margin: { left: 20, right: 20 },
        });
        currentY = (doc as any).lastAutoTable.finalY + 10;
      } else {
        doc.text("Nenhum pagamento registrado.", 20, currentY);
        currentY += 10;
      }

      // Financial Summary for this client
      const totalValue = getClientTotalValue(client, trip);
      const amountPaid = getAmountPaid(client);
      const balance = totalValue - amountPaid;

      (doc as any).autoTable({
        startY: currentY,
        body: [
          ['Valor Total da Passagem', formatCurrency(totalValue)],
          ['Total Pago', formatCurrency(amountPaid)],
          ['Saldo Devedor', formatCurrency(balance)]
        ],
        theme: 'plain',
        styles: { fontStyle: 'bold' },
        margin: { left: 20, right: 20 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 15;
      
      if (index < clients.length - 1) {
        doc.line(20, currentY, 190, currentY);
        currentY += 10;
      }
    });

    // Final Footer
    if (currentY > 230) {
      doc.addPage();
      currentY = 20;
    } else {
      currentY += 10;
    }

    doc.text(`Gerado em: ${format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}`, 20, currentY);
    currentY += 30;

    doc.text("__________________________________________", 105, currentY, { align: 'center' });
    currentY += 6;
    doc.setFont(undefined, 'bold');
    doc.text("Carlos Augusto de Souza Júnior", 105, currentY, { align: 'center' });
    currentY += 5;
    doc.setFont(undefined, 'normal');
    doc.text("Proprietário - FGC Viagens", 105, currentY, { align: 'center' });

    doc.save(`recibo-${clients.length > 1 ? 'grupo' : clients[0].name.replace(/\s/g, '_')}.pdf`);
  };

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
    if (!selectedClient || !newPaymentAmount || !newPaymentDate) return;
    const amount = parseFloat(newPaymentAmount);
    if (isNaN(amount) || amount <= 0) return;

    const newPayment: Payment = { 
        id: `pay_${Date.now()}`, 
        amount, 
        date: newPaymentDate.toISOString(),
        type: 'trip'
    };
    const updatedPayments = [...(selectedClient.payments || []), newPayment];
    const totalPaid = updatedPayments.filter(p => p.type !== 'insurance').reduce((acc, p) => acc + p.amount, 0);
    const totalValue = getClientTotalValue(selectedClient, trip);
    const newStatus: PaymentStatus = totalPaid >= totalValue ? 'Pago' : 'Pendente';

    const updatedClient = { ...selectedClient, payments: updatedPayments, paymentStatus: newStatus };
    const updatedClients = trip.clients.map(c => c.id === selectedClient.id ? updatedClient : c);
    
    onClientListUpdate(updatedClients);
    setSelectedClient(updatedClient);
    toast({ title: "Pagamento Adicionado" });
    setNewPaymentAmount('');
  };

  const handleRemovePayment = (paymentId: string) => {
    if (!selectedClient) return;
    const updatedPayments = selectedClient.payments?.filter(p => p.id !== paymentId) || [];
    const totalPaid = updatedPayments.filter(p => p.type !== 'insurance').reduce((sum, p) => sum + p.amount, 0);
    const totalValue = getClientTotalValue(selectedClient, trip);
    const newStatus: PaymentStatus = totalPaid >= totalValue ? 'Pago' : 'Pendente';

    const updatedClient = { ...selectedClient, payments: updatedPayments, paymentStatus: newStatus };
    const updatedClients = trip.clients.map(c => c.id === selectedClient.id ? updatedClient : c);
    
    onClientListUpdate(updatedClients);
    setSelectedClient(updatedClient);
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

  const handleUpdateHotelValue = (clientId: string, value: string) => {
    const val = parseFloat(value);
    const updatedClients = trip.clients.map(c => 
        c.id === clientId ? { ...c, hotelValue: isNaN(val) ? 0 : val } : c
    );
    onClientListUpdate(updatedClients);
    toast({ title: "Valor do Hotel Atualizado", description: "O novo valor será refletido no cálculo da aba Custos." });
  };

  const handleUpdateInsurance = (clientId: string, insurance: boolean) => {
    const updatedClients = trip.clients.map(c => c.id === clientId ? { ...c, hasInsurance: insurance, insurancePaid: insurance ? c.insurancePaid : false } : c);
    onClientListUpdate(updatedClients);
    toast({ 
        title: insurance ? "Seguro Adicionado" : "Seguro Removido",
        description: `O controle de seguro foi ${insurance ? 'ativado' : 'removido'} para este passageiro.`
    });
  };

  const handleUpdateInsurancePaid = (clientId: string, paid: boolean) => {
    const updatedClients = trip.clients.map(c => c.id === clientId ? { ...c, insurancePaid: paid } : c);
    onClientListUpdate(updatedClients);
    toast({ 
        title: paid ? "Seguro Marcado como Pago" : "Pagamento de Seguro Removido",
        description: `O status do seguro de ${trip.clients.find(c => c.id === clientId)?.name} foi atualizado.`
    });
  };

  const handleUpdateCourtesy = (clientId: string, courtesy: boolean) => {
    const updatedClients = trip.clients.map(c => 
        c.id === clientId ? { ...c, isCourtesy: courtesy, paymentStatus: courtesy ? 'Pago' : c.paymentStatus } : c
    );
    onClientListUpdate(updatedClients);
    toast({ 
        title: courtesy ? "Cortesia Ativada" : "Cortesia Removida",
        description: `O status de cortesia de ${trip.clients.find(c => c.id === clientId)?.name} foi atualizado.`
    });
  };

  const handleConfirmAddClient = () => {
    if (!clientToConfigure) return;
    const discountValue = parseFloat(discount);
    const hotelVal = parseFloat(hotelValue);
    
    const clientWithDetails: TripClient = { 
        ...clientToConfigure, 
        isHalfPrice, 
        isCourtesy,
        hasInsurance,
        insurancePaid: false,
        discount: isNaN(discountValue) ? 0 : discountValue,
        hotelValue: isNaN(hotelVal) || isCourtesy ? 0 : hotelVal,
        busId: selectedBusId === 'unassigned' ? undefined : selectedBusId,
        paymentStatus: isCourtesy ? 'Pago' : 'Pendente', 
        reservationStatus: newReservationStatus,
        payments: []
    };
    
    onClientListUpdate([...trip.clients, clientWithDetails]);
    setIsAddClientDialogOpen(false);
  }

  const handleRemoveClientFromTrip = (clientId: string) => {
    onClientListUpdate(trip.clients.filter(c => c.id !== clientId));
  }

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

  const handleSort = (key: SortKey) => {
    setSortConfig(current => {
        if (current?.key === key) {
            return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
        }
        return { key, direction: 'asc' };
    });
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortConfig?.key !== key) return <ArrowUpDown className="h-3 w-3 opacity-30" />;
    return sortConfig.direction === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;
  };

  const filteredPageClients = useMemo(() => {
    let items = trip.clients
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

    if (sortConfig) {
        items.sort((a, b) => {
            let valA: string = '';
            let valB: string = '';

            switch (sortConfig.key) {
                case 'name':
                    valA = a.name.toLowerCase();
                    valB = b.name.toLowerCase();
                    break;
                case 'bus':
                    valA = getBusName(a.busId).toLowerCase();
                    valB = getBusName(b.busId).toLowerCase();
                    break;
                case 'reservation':
                    valA = (a.reservationStatus || 'Confirmado').toLowerCase();
                    valB = (b.reservationStatus || 'Confirmado').toLowerCase();
                    break;
                case 'payment':
                    valA = (a.paymentStatus || 'Pendente').toLowerCase();
                    valB = (b.paymentStatus || 'Pendente').toLowerCase();
                    break;
            }

            if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
            if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }

    return items;
  }, [trip.clients, searchTerm, statusFilter, reservationFilter, busFilter, sortConfig]);

  const clientGroups = useMemo(() => {
    const groups: TripClient[][] = [];
    const visited = new Set<string>();
    filteredPageClients.forEach((client) => {
      if (!visited.has(client.id)) {
        const group: TripClient[] = [client];
        visited.add(client.id);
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
    const isInsurancePaid = !!client.insurancePaid;

    return (
      <AccordionItem value={client.id} key={client.id} className="border-none">
        <div className="flex items-center px-4 border-b hover:bg-muted/20 transition-colors">
            <div className="w-[48px] flex items-center justify-center shrink-0">
                <Checkbox checked={isSelected} onCheckedChange={() => handleToggleSelection(client.id)} />
            </div>
            
            <div className="flex-1 grid grid-cols-12 gap-4 items-center pr-4">
                <div className="col-span-10">
                    <AccordionTrigger className="hover:no-underline py-3 px-0">
                        <div className="grid grid-cols-10 gap-4 items-center w-full text-left">
                            <div className="col-span-4 flex items-center gap-2 min-w-0">
                                <span className="font-medium text-sm truncate">{client.name}</span>
                                <div className="flex items-center gap-1 shrink-0">
                                    {client.hasDisability && (
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <div className="flex items-center justify-center h-5 w-5 rounded-full bg-blue-100 shrink-0">
                                                        <Accessibility className="h-3 w-3 text-blue-600" />
                                                    </div>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <p>{client.disabilityDetails || 'PCD'}</p>
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    )}
                                    {client.hasInsurance && (
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <div className={cn(
                                                        "flex items-center justify-center h-5 w-5 rounded-full shrink-0",
                                                        isInsurancePaid ? "bg-green-100" : "bg-amber-100"
                                                    )}>
                                                        <ShieldCheck className={cn("h-3 w-3", isInsurancePaid ? "text-green-600" : "text-amber-600")} />
                                                    </div>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <p>Seguro Viagem {isInsurancePaid ? "Pago" : "Pendente"}</p>
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    )}
                                    {client.isCourtesy && (
                                        <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-[8px] px-1.5 h-4 uppercase font-black">Cortesia</Badge>
                                    )}
                                </div>
                            </div>
                            <div className="col-span-2">
                                <Badge variant="outline" className="bg-blue-50/50 truncate max-w-full text-[10px]">
                                    <BusIcon className="h-3 w-3 mr-1 shrink-0"/>{getBusName(client.busId)}
                                </Badge>
                            </div>
                            <div className="col-span-2">
                                <Badge variant={getReservationVariant(client.reservationStatus)} className="text-[10px]">
                                    {client.reservationStatus || 'Confirmado'}
                                </Badge>
                            </div>
                            <div className="col-span-2">
                                <Badge variant={getStatusVariant(client.paymentStatus)} className="text-[10px]">
                                    {client.paymentStatus || 'Pendente'}
                                </Badge>
                            </div>
                        </div>
                    </AccordionTrigger>
                </div>

                <div className="col-span-2 flex justify-end gap-1">
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-8 w-8 text-primary" 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenPaymentDialog(client);
                                    }}
                                >
                                    <CreditCard className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>Lançar Pagamento</p></TooltipContent>
                        </Tooltip>
                    </TooltipProvider>

                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-destructive h-8 w-8">
                                <Trash2 className="h-4 w-4"/>
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Remover Passageiro?</AlertDialogTitle>
                                <AlertDialogDescription>Remover {client.name} desta viagem?</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleRemoveClientFromTrip(client.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                    Remover
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </div>
        </div>
        <AccordionContent className="p-4 bg-muted/10 border-b">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                    <h4 className="font-semibold text-xs uppercase text-muted-foreground mb-2">Resumo Financeiro</h4>
                    <div className="p-3 bg-background rounded-md border space-y-1">
                        <p className="text-sm flex justify-between"><span>Valor Total:</span> <span className="font-bold">{formatCurrency(getClientTotalValue(client, trip))}</span></p>
                        <p className="text-sm flex justify-between"><span>Valor Pago:</span> <span className="font-bold text-green-600">{formatCurrency(getAmountPaid(client))}</span></p>
                        {client.hasInsurance && (
                            <p className="text-sm flex justify-between">
                                <span>Seguro:</span> 
                                <span className={cn("font-bold", isInsurancePaid ? "text-green-600" : "text-amber-600")}>
                                    {isInsurancePaid ? "Pago" : "Pendente"}
                                </span>
                            </p>
                        )}
                        <Separator className="my-1" />
                        <p className="text-sm flex justify-between"><span>Saldo:</span> <span className="font-bold text-destructive">{formatCurrency(getClientTotalValue(client, trip) - getAmountPaid(client))}</span></p>
                    </div>
                </div>

                <div className="space-y-2">
                    <h4 className="font-semibold text-xs uppercase text-muted-foreground mb-2">Serviços e Indicadores</h4>
                    <div className="space-y-3">
                        <div className="flex items-center justify-between p-2 rounded-md border bg-background">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">Cortesia (Sem custo)</span>
                            </div>
                            <Switch 
                                checked={client.isCourtesy} 
                                onCheckedChange={(val) => handleUpdateCourtesy(client.id, val)}
                            />
                        </div>
                        <div className="flex items-center justify-between p-2 rounded-md border bg-background">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className={cn("h-4 w-4", client.hasInsurance ? (isInsurancePaid ? "text-green-600" : "text-amber-500") : "text-muted-foreground")} />
                                <span className="text-sm font-medium">Seguro Viagem</span>
                            </div>
                            <div className="flex items-center gap-2">
                                {client.hasInsurance && (
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className={cn(
                                            "h-7 text-[10px] px-2 transition-colors",
                                            isInsurancePaid 
                                                ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100" 
                                                : "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                                        )}
                                        onClick={() => handleUpdateInsurancePaid(client.id, !isInsurancePaid)}
                                    >
                                        {isInsurancePaid ? "Estornar Seguro" : "Pagar Seguro"}
                                    </Button>
                                )}
                                <Switch 
                                    checked={client.hasInsurance} 
                                    onCheckedChange={(val) => handleUpdateInsurance(client.id, val)}
                                />
                            </div>
                        </div>
                        {client.hasDisability && (
                            <div className="flex items-center gap-2 p-2 rounded-md border bg-blue-50/50 border-blue-100">
                                <Accessibility className="h-4 w-4 text-blue-600" />
                                <div className="text-xs">
                                    <p className="font-bold text-blue-700">PCD / Necessidade Especial</p>
                                    <p className="text-blue-600 line-clamp-1">{client.disabilityDetails || "Não especificado"}</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex flex-col gap-4">
                    <h4 className="font-semibold text-xs uppercase text-muted-foreground">Configurações</h4>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label className="text-[10px] uppercase text-muted-foreground">Reserva</Label>
                            <Select value={client.reservationStatus || 'Confirmado'} onValueChange={(val: ReservationStatus) => handleUpdateReservationStatus(client.id, val)}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Confirmado">Confirmado</SelectItem>
                                    <SelectItem value="Lista de espera">Lista de espera</SelectItem>
                                    <SelectItem value="Cancelado">Cancelado</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1">
                            <Label className="text-[10px] uppercase text-muted-foreground">Veículo</Label>
                            <Select value={client.busId || 'unassigned'} onValueChange={(val) => handleUpdateBusAssignment(client.id, val)}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="unassigned">Sem ônibus</SelectItem>
                                    {trip.buses?.map(bus => (
                                        <SelectItem key={bus.id} value={bus.id}>{bus.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        {!client.isCourtesy && (
                            <div className="space-y-1 col-span-2">
                                <Label className="text-[10px] uppercase text-muted-foreground">Valor Hotel (Custo Agency)</Label>
                                <Input 
                                    type="number" 
                                    className="h-8 text-xs" 
                                    defaultValue={client.hotelValue !== undefined ? client.hotelValue : (trip.hotelValue || 0)}
                                    onBlur={(e) => handleUpdateHotelValue(client.id, e.target.value)}
                                />
                            </div>
                        )}
                    </div>
                    <div className="flex gap-2 justify-end pt-2">
                        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => handleOpenStatusDialog(client)}>Status Pag.</Button>
                        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => handleOpenPaymentDialog(client)}>Lançar Pag.</Button>
                        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => handleGenerateReceipt([client])}>Recibo</Button>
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
            <div className="flex-1 ml-4 group">
                <CollapsibleTrigger className="w-full flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase">{title} <Badge variant="outline" className="ml-2">{sectionClients.length}</Badge></h3>
                    <div className="flex items-center gap-2 text-xs font-bold text-primary bg-primary/10 px-3 py-1.5 rounded-md border border-primary/20 group-hover:bg-primary/20 transition-colors">
                        <span>Clique para ver</span>
                        <ChevronRight className="h-4 w-4" />
                    </div>
                </CollapsibleTrigger>
            </div>
        </div>
        <CollapsibleContent>
            <div className="hidden md:flex items-center px-4 border-b bg-muted/5 h-10 text-[10px] uppercase font-bold text-muted-foreground">
                <div className="w-[48px] shrink-0" />
                <div className="grid grid-cols-12 gap-4 flex-1 pr-4">
                    <button className="col-span-4 flex items-center gap-1 hover:text-primary transition-colors text-left" onClick={() => handleSort('name')}>
                        Passageiro {renderSortIcon('name')}
                    </button>
                    <button className="col-span-2 flex items-center gap-1 hover:text-primary transition-colors text-left" onClick={() => handleSort('bus')}>
                        Veículo {renderSortIcon('bus')}
                    </button>
                    <button className="col-span-2 flex items-center gap-1 hover:text-primary transition-colors text-left" onClick={() => handleSort('reservation')}>
                        Reserva {renderSortIcon('reservation')}
                    </button>
                    <button className="col-span-2 flex items-center gap-1 hover:text-primary transition-colors text-left" onClick={() => handleSort('payment')}>
                        Pagamento {renderSortIcon('payment')}
                    </button>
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

  // Preview logic for payments
  const currentTotalToPay = selectedClient ? getClientTotalValue(selectedClient, trip) : 0;
  const currentTotalPaid = selectedClient ? getAmountPaid(selectedClient) : 0;
  const currentRemainingBalance = currentTotalToPay - currentTotalPaid;
  const typedAmount = parseFloat(newPaymentAmount) || 0;
  const projectedRemaining = currentRemainingBalance - typedAmount;

  return (
    <>
    <Card>
      <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <CardTitle>Lista de Reservas</CardTitle>
                <CardDescription>Total: {trip.clients.length}</CardDescription>
            </div>
            <div className="flex items-center gap-4">
                <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Modo de Exibição</span>
                    <div className="flex border rounded-md p-1 bg-muted/50">
                        <Button variant={viewMode === 'list' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('list')} className={viewMode === 'list' ? 'bg-primary text-primary-foreground hover:bg-primary/90' : ''}>Em Lista</Button>
                        <Button variant={viewMode === 'group' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('group')} className={viewMode === 'group' ? 'bg-primary text-primary-foreground hover:bg-primary/90' : ''}>Grupos</Button>
                    </div>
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
                    <DropdownMenuContent>
                        <DropdownMenuItem onClick={() => handleBulkUpdateStatus('Confirmado')}>Confirmado</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleBulkUpdateStatus('Cancelado')}>Cancelado</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="secondary" size="sm">Veículo</Button></DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuItem onClick={() => handleBulkUpdateBus('unassigned')}>Sem ônibus</DropdownMenuItem>
                        {trip.buses?.map(bus => (
                            <DropdownMenuItem key={bus.id} onClick={() => handleBulkUpdateBus(bus.id)}>
                                {bus.name}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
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
                    <div key={idx} className="border rounded-lg overflow-hidden bg-card">
                        <div className="w-full bg-muted/30 p-4 flex items-center justify-between">
                            <Collapsible className="flex-1">
                                <div className="flex items-center justify-between">
                                    <CollapsibleTrigger className="flex items-center text-left group">
                                        <span className="font-semibold">{group[0].name} e mais {group.length - 1}</span>
                                        <ChevronRight className="ml-2 h-4 w-4 transition-transform group-data-[state=open]:rotate-90" />
                                    </CollapsibleTrigger>
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="h-8 text-xs bg-background shrink-0 ml-4"
                                        onClick={() => handleGenerateReceipt(group)}
                                    >
                                        <FileText className="mr-2 h-3.5 w-3.5" />
                                        Recibo do Grupo
                                    </Button>
                                </div>
                                <CollapsibleContent>
                                    <Accordion type="single" collapsible className="w-full mt-4">{group.map(client => renderClientItem(client))}</Accordion>
                                </CollapsibleContent>
                            </Collapsible>
                        </div>
                    </div>
                ))}
            </div>
        )}
      </CardContent>
    </Card>

    <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent className="sm:max-w-[650px]">
            <DialogHeader>
                <DialogTitle>Lançamento de Pagamentos</DialogTitle>
                <DialogDescription>
                    Gerencie os recebimentos de <strong className="text-primary">{selectedClient?.name}</strong>.
                </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                {/* Left Column: History and Stats */}
                <div className="space-y-6">
                    <div>
                        <h4 className="text-xs font-bold uppercase text-muted-foreground mb-3 flex items-center gap-2">
                            <CreditCard className="h-3 w-3" /> Resumo do Saldo
                        </h4>
                        <div className="rounded-md border overflow-hidden">
                            <Table>
                                <TableBody>
                                    <TableRow className="bg-muted/30">
                                        <TableCell className="text-xs font-medium py-2">Valor Total</TableCell>
                                        <TableCell className="text-right text-xs py-2 font-bold">{formatCurrency(currentTotalToPay)}</TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell className="text-xs font-medium py-2">Já Pago</TableCell>
                                        <TableCell className="text-right text-xs py-2 font-bold text-green-600">{formatCurrency(currentTotalPaid)}</TableCell>
                                    </TableRow>
                                    <TableRow className="bg-destructive/5">
                                        <TableCell className="text-xs font-bold py-2">Saldo Atual</TableCell>
                                        <TableCell className="text-right text-xs py-2 font-bold text-destructive">{formatCurrency(currentRemainingBalance)}</TableCell>
                                    </TableRow>
                                </TableBody>
                            </Table>
                        </div>
                    </div>

                    <div>
                        <h4 className="text-xs font-bold uppercase text-muted-foreground mb-3">Histórico de Lançamentos</h4>
                        <div className="max-h-[250px] overflow-y-auto border rounded-md">
                            <Table>
                                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                                    <TableRow>
                                        <TableHead className="text-[10px] h-8">Valor</TableHead>
                                        <TableHead className="text-[10px] h-8">Data</TableHead>
                                        <TableHead className="text-[10px] h-8 text-right"></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {selectedClient?.payments?.filter(p => p.type !== 'insurance').length ? (
                                        selectedClient.payments.filter(p => p.type !== 'insurance').map(p => (
                                            <TableRow key={p.id} className="hover:bg-muted/20">
                                                <TableCell className="text-xs py-2 font-medium">{formatCurrency(p.amount)}</TableCell>
                                                <TableCell className="text-xs py-2 text-muted-foreground">{format(parseISO(p.date), "dd/MM/yyyy")}</TableCell>
                                                <TableCell className="text-right py-2">
                                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => handleRemovePayment(p.id)}>
                                                        <Trash2 className="h-3 w-3" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={3} className="text-center text-[10px] py-8 text-muted-foreground italic">
                                                Nenhum pagamento lançado ainda.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </div>

                {/* Right Column: New Payment Form */}
                <div className="space-y-6">
                    <div className="bg-primary/5 p-4 rounded-lg border border-primary/10 space-y-4">
                        <h4 className="text-xs font-bold uppercase text-primary mb-2 flex items-center gap-2">
                            <PlusCircle className="h-3 w-3" /> Novo Pagamento
                        </h4>
                        
                        <div className="space-y-2">
                            <Label className="text-xs">Valor (R$)</Label>
                            <Input 
                                type="number" 
                                placeholder="0,00" 
                                value={newPaymentAmount} 
                                onChange={e => setNewPaymentAmount(e.target.value)} 
                                className="font-bold border-primary/20"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-xs">Data do Recebimento</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" className="w-full justify-start text-left text-xs h-9 font-normal">
                                        <CalendarIcon className="mr-2 h-3 w-3" />
                                        {newPaymentDate ? format(newPaymentDate, "dd 'de' MMMM", { locale: ptBR }) : <span>Escolha</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                    <Calendar mode="single" selected={newPaymentDate} onSelect={setNewPaymentDate} initialFocus locale={ptBR} />
                                </PopoverContent>
                            </Popover>
                        </div>

                        {typedAmount > 0 && (
                            <div className="pt-2 border-t border-primary/10">
                                <div className="flex justify-between items-center text-[10px] font-bold uppercase text-primary">
                                    <span>Saldo após lançamento</span>
                                    <span className={projectedRemaining > 0 ? "text-primary" : "text-green-600"}>
                                        {formatCurrency(projectedRemaining)}
                                    </span>
                                </div>
                            </div>
                        )}

                        <Button onClick={handleAddPayment} className="w-full shadow-md" disabled={!newPaymentAmount || parseFloat(newPaymentAmount) <= 0}>
                            Confirmar Lançamento
                        </Button>
                    </div>

                    <div className="text-[10px] text-muted-foreground flex items-start gap-2 bg-muted/20 p-3 rounded italic">
                        <Info className="h-3 w-3 shrink-0 mt-0.5" />
                        <p>O status do passageiro mudará automaticamente para "Pago" quando o total recebido atingir o valor da viagem.</p>
                    </div>
                </div>
            </div>
            <DialogFooter className="border-t pt-4">
                <Button variant="ghost" onClick={() => setIsPaymentDialogOpen(false)}>Fechar Janela</Button>
            </DialogFooter>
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
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="flex items-center gap-2">
                            <Checkbox id="half" checked={isHalfPrice} onCheckedChange={val => setIsHalfPrice(!!val)} />
                            <Label htmlFor="half">Meia?</Label>
                        </div>
                        <div className="flex items-center gap-2">
                            <Checkbox id="courtesy" checked={isCourtesy} onCheckedChange={val => setIsCourtesy(!!val)} />
                            <Label htmlFor="courtesy">Cortesia?</Label>
                        </div>
                        <div className="flex items-center gap-2">
                            <Checkbox id="insurance" checked={hasInsurance} onCheckedChange={val => setHasInsurance(!!val)} />
                            <Label htmlFor="insurance">Seguro?</Label>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                            <Label>Status da Reserva</Label>
                            <Select value={newReservationStatus} onValueChange={(val: ReservationStatus) => setNewReservationStatus(val)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Confirmado">Confirmado</SelectItem>
                                    <SelectItem value="Lista de espera">Lista de espera</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label>Veículo</Label>
                            <Select value={selectedBusId} onValueChange={setSelectedBusId}>
                                <SelectTrigger><SelectValue placeholder="Veículo" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="unassigned">Sem ônibus</SelectItem>
                                    {trip.buses?.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    {!isCourtesy && (
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>Desconto (R$)</Label>
                                <Input type="number" value={discount} onChange={e => setDiscount(e.target.value)} />
                            </div>
                            <div className="grid gap-2">
                                <Label>Valor do Hotel (R$)</Label>
                                <Input type="number" value={hotelValue} onChange={e => setHotelValue(e.target.value)} />
                            </div>
                        </div>
                    )}
                    <div className="flex gap-2 pt-4">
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
