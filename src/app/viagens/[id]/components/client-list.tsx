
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
import { FileText, Search, CreditCard, Edit, UserPlus, Trash2, ShieldCheck, CalendarIcon, Accessibility, Users as UsersIcon, ChevronRight, FileDown, ArrowLeft, Check, CheckSquare, Square, MoreVertical, Bus as BusIcon } from "lucide-react"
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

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

  // Helper to count confirmed passengers in a bus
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
                    description: `O veículo ${bus.name} não suporta mais ${movingToConfirmed} confirmações. Mova os passageiros para outro veículo ou remova alguém antes.`,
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
    toast({ title: "Status atualizado em massa", description: `${selectedIds.length} passageiros foram atualizados.` });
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
                    description: `O veículo ${bus.name} tem apenas ${bus.capacity - currentConfirmed} vagas, mas você tentou mover ${movingToThisBusConfirmed} passageiros confirmados.`,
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
    toast({ title: "Ônibus alterado em massa", description: `${selectedIds.length} passageiros foram movidos.` });
  };

  const handleGenerateReceipt = (client: TripClient) => {
    const doc = new jsPDF();
    const amountPaid = getAmountPaid(client);
    const totalValue = getClientTotalValue(client, trip);
    const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
    const discountValue = client.discount || 0;
    const insuranceValue = client.hasInsurance ? (trip.insuranceValue || 0) : 0;
    const remainingBalance = totalValue - amountPaid;

    doc.setFontSize(22);
    doc.text("Recibo de Pagamento", 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Viagem: ${trip.title}`, 20, 40);
    doc.text(`Destino: ${trip.destination}`, 20, 50);
    doc.text(`Data: ${format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}`, 20, 60);
    doc.line(20, 70, 190, 70);

    doc.setFontSize(14);
    doc.text("Recebemos de:", 20, 80);
    doc.setFontSize(12);
    doc.text(client.name, 22, 87);
    if (client.cpf) doc.text(`CPF: ${client.cpf}`, 22, 94);

    doc.setFontSize(14);
    doc.text("Resumo Financeiro:", 20, 110);
    doc.setFontSize(12);
    let nextY = 117;
    doc.text(`Valor Base: ${formatCurrency(baseValue)}`, 22, nextY);
    nextY += 7;
    if (insuranceValue > 0) {
        doc.text(`Adicional Seguro Viagem: + ${formatCurrency(insuranceValue)}`, 22, nextY);
        nextY += 7;
    }
    if (discountValue > 0) {
        doc.text(`Desconto: - ${formatCurrency(discountValue)}`, 22, nextY);
        nextY += 7;
    }
    doc.text(`Valor Total: ${formatCurrency(totalValue)}`, 22, nextY);
    nextY += 7;
    doc.setTextColor(0, 128, 0);
    doc.text(`Valor Pago: ${formatCurrency(amountPaid)}`, 22, nextY);
    nextY += 7;
    doc.setTextColor(255, 0, 0);
    doc.text(`Saldo Devedor: ${formatCurrency(remainingBalance)}`, 22, nextY);
    nextY += 7;
    doc.setTextColor(0, 0, 0);

    if (client.payments && client.payments.length > 0) {
        doc.setFontSize(14);
        doc.text("Histórico de Pagamentos:", 20, nextY + 10);
        const paymentData = client.payments.map(p => [
            format(parseISO(p.date), "dd/MM/yyyy"), 
            p.type === 'insurance' ? 'Seguro' : 'Viagem',
            formatCurrency(p.amount)
        ]);
        (doc as any).autoTable({ startY: nextY + 15, head: [['Data', 'Tipo', 'Valor Pago']], body: paymentData, theme: 'striped' });
    }

    doc.save(`recibo-${client.name.replace(/\s/g, '_')}.pdf`);
  }

  const handleGenerateGroupReceipt = (group: TripClient[]) => {
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.text("Recibo de Pagamento (Grupo)", 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Viagem: ${trip.title}`, 20, 40);
    doc.text(`Destino: ${trip.destination}`, 20, 50);
    doc.text(`Data: ${format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}`, 20, 60);
    doc.line(20, 70, 190, 70);

    doc.setFontSize(14);
    doc.text("Passageiros do Grupo:", 20, 80);
    
    const tableData = group.map(client => {
      const total = getClientTotalValue(client, trip);
      const paid = getAmountPaid(client);
      return [
        client.name,
        formatCurrency(total),
        formatCurrency(paid),
        formatCurrency(total - paid)
      ];
    });

    const totalValue = group.reduce((sum, c) => sum + getClientTotalValue(c, trip), 0);
    const totalPaid = group.reduce((sum, c) => sum + getAmountPaid(c), 0);

    (doc as any).autoTable({
      startY: 85,
      head: [['Nome', 'Valor Total', 'Valor Pago', 'Saldo']],
      body: tableData,
      theme: 'striped',
      foot: [['TOTAL DO GRUPO', formatCurrency(totalValue), formatCurrency(totalPaid), formatCurrency(totalValue - totalPaid)]]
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
    setPaymentTypeToAdd('trip');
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
        id: `pay_${Date.now()}_${Math.random()}`, 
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
          id: `pay_${Date.now()}_${Math.random()}`, 
          amount: amountPerPerson, 
          date: newPaymentDate!.toISOString(),
          type: paymentTypeToAdd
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
    toast({ title: "Pagamento de Grupo Adicionado", description: `Valor de ${formatCurrency(amountPerPerson)} para cada integrante.` });
  };

  const handleRemovePayment = (paymentId: string) => {
    if (!selectedClient) return;
    const updatedPayments = selectedClient.payments?.filter(p => p.id !== paymentId) || [];
    const totalPaid = updatedPayments.reduce((acc, p) => acc + p.amount, 0);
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
    const client = trip.clients.find(c => c.id === clientId);
    if (newStatus === 'Confirmado' && client?.busId) {
        const bus = trip.buses?.find(b => b.id === client.busId);
        if (bus) {
            const occupancy = getBusOccupancy(bus.id);
            if (occupancy >= bus.capacity && client.reservationStatus !== 'Confirmado') {
                 toast({ 
                    title: "Ônibus Lotado", 
                    description: `O veículo ${bus.name} não possui assentos livres. Remova alguém ou troque o veículo antes de confirmar.`, 
                    variant: "destructive" 
                });
                 return;
            }
        }
    }

    const updatedClients = trip.clients.map(c => c.id === clientId ? { ...c, reservationStatus: newStatus } : c);
    onClientListUpdate(updatedClients);
    toast({ title: "Status da Reserva Atualizado" });
  };

  const handleUpdateBusAssignment = (clientId: string, busId: string) => {
    if (busId !== 'unassigned') {
        const bus = trip.buses?.find(b => b.id === busId);
        if (bus) {
            const client = trip.clients.find(c => c.id === clientId);
            const isConfirmed = !client?.reservationStatus || client?.reservationStatus === 'Confirmado';
            
            if (isConfirmed) {
                const occupancy = getBusOccupancy(busId);
                const isAlreadyInThisBus = client?.busId === busId;
                
                if (!isAlreadyInThisBus && occupancy >= bus.capacity) {
                    toast({ 
                        title: "Ônibus Lotado", 
                        description: `O veículo ${bus.name} já atingiu a capacidade máxima de ${bus.capacity} assentos ocupados.`,
                        variant: "destructive" 
                    });
                    return;
                }
            }
        }
    }

    const updatedClients = trip.clients.map(c => 
        c.id === clientId ? { ...c, busId: busId === 'unassigned' ? undefined : busId, seatNumber: undefined } : c
    );
    onClientListUpdate(updatedClients);
    toast({ title: "Veículo Atribuído" });
  };

  const handleConfirmAddClient = () => {
    if (!clientToConfigure) return;
    if (trip.clients.some(c => c.id === clientToConfigure.id)) {
        toast({ title: "Cliente já está na viagem", variant: "destructive" });
        return;
    }

    if (selectedBusId !== 'unassigned') {
        const bus = trip.buses?.find(b => b.id === selectedBusId);
        if (bus) {
            const occupancy = getBusOccupancy(selectedBusId);
            if (occupancy >= bus.capacity) {
                toast({ 
                    title: "Ônibus Lotado", 
                    description: `Não há assentos disponíveis no ${bus.name} para este novo passageiro.`,
                    variant: "destructive" 
                });
                return;
            }
        }
    }
    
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
    toast({ title: "Passageiro Adicionado!", description: `${clientToConfigure.name} foi vinculado à expedição.` });
    setIsAddClientDialogOpen(false);
  }

  const handleRemoveClientFromTrip = (clientId: string) => {
    onClientListUpdate(trip.clients.filter(c => c.id !== clientId));
  }
  
  const handleToggleInsurance = (clientId: string) => {
      onClientListUpdate(trip.clients.map(c => c.id === clientId ? { ...c, hasInsurance: !c.hasInsurance } : c));
  };

  const handleToggleGroupInsurance = (group: TripClient[]) => {
    const allHaveInsurance = group.every(c => c.hasInsurance);
    const groupIds = group.map(c => c.id);
    const updatedClients = trip.clients.map(c => 
      groupIds.includes(c.id) ? { ...c, hasInsurance: !allHaveInsurance } : c
    );
    onClientListUpdate(updatedClients);
    toast({ 
      title: allHaveInsurance ? "Seguro Removido do Grupo" : "Seguro Adicionado ao Grupo",
      variant: allHaveInsurance ? "destructive" : "default"
    });
  };

  const handleUpdateDiscount = (clientId: string, newDiscount: string) => {
    const client = trip.clients.find(c => c.id === clientId);
    if (!client) return;
    const discountValue = parseFloat(newDiscount);
    const validatedDiscount = isNaN(discountValue) ? 0 : discountValue;
    onClientListUpdate(trip.clients.map(c => c.id === clientId ? { ...c, discount: validatedDiscount } : c));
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
    const reservationOrder: Record<ReservationStatus, number> = {
      'Confirmado': 1,
      'Reservado': 1,
      'Lista de espera': 2,
      'Cancelado': 3
    };

    return trip.clients
      .filter(client => {
        const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const nameMatch = norm(client.name).includes(norm(searchTerm));
        const statusMatch = statusFilter === 'all' || client.paymentStatus === statusFilter;
        const reservationMatch = reservationFilter === 'all' || client.reservationStatus === reservationFilter;
        
        let busMatch = true;
        if (busFilter !== 'all') {
            if (busFilter === 'unassigned') {
                busMatch = !client.busId;
            } else {
                busMatch = client.busId === busFilter;
            }
        }

        return nameMatch && statusMatch && reservationMatch && busMatch;
      })
      .sort((a, b) => {
        const statusA = a.reservationStatus || 'Confirmado';
        const statusB = b.reservationStatus || 'Confirmado';
        
        if (reservationOrder[statusA] !== reservationOrder[statusB]) {
            return reservationOrder[statusA] - reservationOrder[statusB];
        }
        return a.name.localeCompare(b.name);
      });
  }, [trip.clients, searchTerm, statusFilter, reservationFilter, busFilter]);

  const clientGroups = useMemo(() => {
    const groups: TripClient[][] = [];
    const visited = new Set<string>();

    filteredPageClients.forEach((client) => {
      if (!visited.has(client.id)) {
        const group: TripClient[] = [];
        const queue: TripClient[] = [client];
        visited.add(client.id);

        while (queue.length > 0) {
          const current = queue.shift()!;
          group.push(current);

          const linkedIdsInTrip = (current.linkedClients || [])
            .map(l => l.clientId)
            .filter(id => filteredPageClients.some(c => c.id === id));
          
          filteredPageClients.forEach(other => {
            if (other.linkedClients?.some(l => l.clientId === current.id)) {
              linkedIdsInTrip.push(other.id);
            }
          });

          linkedIdsInTrip.forEach(id => {
            const found = filteredPageClients.find(c => c.id === id);
            if (found && !visited.has(id)) {
              visited.add(id);
              queue.push(found);
            }
          });
        }
        groups.push(group.sort((a, b) => a.name.localeCompare(b.name)));
      }
    });
    
    return groups.sort((a, b) => a[0].name.localeCompare(b[0].name));
  }, [filteredPageClients]);
  
  const availableClientsToAdd = useMemo(() => {
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return allClients.filter(mc => !trip.clients.some(c => c.id === mc.id) && norm(mc.name).includes(norm(searchClientTerm)));
  }, [searchClientTerm, trip.clients, allClients]);

  const handleExportReservationsPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`Lista Geral de Reservas: ${trip.title}`, 14, 20);
    
    const tableData = filteredPageClients.map((c, index) => [
        index + 1,
        c.name,
        c.reservationStatus || 'Confirmado',
        getBusName(c.busId),
        c.paymentStatus || 'Pendente',
        formatCurrency(getClientTotalValue(c, trip)),
        formatCurrency(getAmountPaid(c))
    ]);

    (doc as any).autoTable({
        startY: 30,
        head: [['Nº', 'Nome', 'Reserva', 'Ônibus', 'Pagamento', 'Total', 'Pago']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [52, 73, 94] }
    });

    doc.save(`lista-reservas-${trip.title.replace(/\s+/g, '_')}.pdf`);
  };

  const renderClientItem = (client: TripClient) => {
    const amountPaid = getAmountPaid(client);
    const totalValue = getClientTotalValue(client, trip);
    const remainingBalance = totalValue - amountPaid;
    const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
    const discountValue = client.discount || 0;
    const tripBaseValueWithDiscount = baseValue - discountValue;
    const insuranceValue = client.hasInsurance ? (trip.insuranceValue || 0) : 0;
    
    const paidForTrip = getAmountPaidByType(client, 'trip');
    const paidForInsurance = getAmountPaidByType(client, 'insurance');
    
    const isSelected = selectedIds.includes(client.id);

    return (
      <AccordionItem value={client.id} key={client.id} className="border-none">
        <div className="flex items-center pr-4">
            <div className="pl-4 pr-2">
                <Checkbox 
                  checked={isSelected} 
                  onCheckedChange={() => handleToggleSelection(client.id)}
                />
            </div>
            <AccordionTrigger className="flex-1 px-4 py-3 hover:bg-muted/50 border-b">
                <div className="flex flex-1 items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="font-medium text-base">{client.name}</span>
                        {client.hasInsurance && <Badge variant="outline" className="border-green-600 text-green-600"><ShieldCheck className="h-3 w-3 mr-1"/>Seguro</Badge>}
                        {client.hasDisability && (
                            <TooltipProvider><Tooltip><TooltipTrigger asChild><Accessibility className="h-4 w-4 text-blue-500" /></TooltipTrigger><TooltipContent><p>{client.disabilityDetails || 'PCD'}</p></TooltipContent></Tooltip></TooltipProvider>
                        )}
                        <Badge variant="outline" className="ml-2 bg-blue-50/50"><BusIcon className="h-3 w-3 mr-1"/>{getBusName(client.busId)}</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                        <Badge variant={getReservationVariant(client.reservationStatus)}>{client.reservationStatus || 'Confirmado'}</Badge>
                        <Badge variant={getStatusVariant(client.paymentStatus)}>{client.paymentStatus || 'Pendente'}</Badge>
                    </div>
                </div>
            </AccordionTrigger>
            
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10">
                        <Trash2 className="h-4 w-4"/>
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Remover Passageiro?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Tem certeza que deseja remover <strong>{client.name}</strong> desta viagem? 
                            Esta ação não removerá o cadastro do cliente, apenas sua participação nesta expedição.
                        </AlertDialogDescription>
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
        <AccordionContent className="p-4 bg-muted/10 border-b">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                    <h4 className="font-semibold text-sm uppercase text-muted-foreground">Financeiro Individual</h4>
                    <Table>
                        <TableHeader><TableRow><TableHead></TableHead><TableHead className="text-right">Viagem</TableHead><TableHead className="text-right">Seguro</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
                        <TableBody>
                            <TableRow><TableCell className="font-medium text-xs">Valor</TableCell><TableCell className="text-right text-xs">{formatCurrency(tripBaseValueWithDiscount)}</TableCell><TableCell className="text-right text-xs">{formatCurrency(insuranceValue)}</TableCell><TableCell className="text-right font-semibold text-xs">{formatCurrency(totalValue)}</TableCell></TableRow>
                            <TableRow><TableCell className="font-medium text-xs">Pago</TableCell><TableCell className="text-right text-green-600 text-xs">{formatCurrency(paidForTrip)}</TableCell><TableCell className="text-right text-green-600 text-xs">{formatCurrency(paidForInsurance)}</TableCell><TableCell className="text-right text-green-600 font-semibold text-xs">{formatCurrency(amountPaid)}</TableCell></TableRow>
                            <TableRow><TableCell className="font-medium text-xs">Saldo</TableCell><TableCell className="text-right text-red-600 text-xs">{formatCurrency(tripBaseValueWithDiscount - paidForTrip)}</TableCell><TableCell className="text-right text-red-600 text-xs">{formatCurrency(insuranceValue - paidForInsurance)}</TableCell><TableCell className="text-right text-red-600 font-bold text-xs">{formatCurrency(remainingBalance)}</TableCell></TableRow>
                        </TableBody>
                    </Table>
                </div>
                <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <Label className="text-xs">Reserva</Label>
                            <select value={client.reservationStatus || 'Confirmado'} onChange={(e) => handleUpdateReservationStatus(client.id, e.target.value as ReservationStatus)} className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                                <option value="Confirmado">Confirmado</option>
                                <option value="Lista de espera">Lista de espera</option>
                                <option value="Cancelado">Cancelado</option>
                            </select>
                        </div>
                        <div>
                            <Label className="text-xs">Ônibus</Label>
                            <select value={client.busId || 'unassigned'} onChange={(e) => handleUpdateBusAssignment(client.id, e.target.value)} className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                                <option value="unassigned">Sem ônibus</option>
                                {trip.buses?.map(bus => (
                                    <option key={bus.id} value={bus.id}>{bus.name}</option>
                                ))}
                            </select>
                        </div>
                        <div><Label className="text-xs">Desconto (R$)</Label><Input type="number" defaultValue={client.discount?.toString() || ''} onBlur={(e) => handleUpdateDiscount(client.id, e.target.value)} className="h-9" /></div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant={client.hasInsurance ? "secondary" : "outline"} size="sm" className="flex-1" onClick={() => handleToggleInsurance(client.id)}><ShieldCheck className="mr-2 h-4 w-4" />{client.hasInsurance ? 'Remover Seguro' : 'Adicionar Seguro'}</Button>
                    </div>
                    <div className="flex flex-wrap gap-2 justify-end mt-auto">
                        <Button variant="ghost" size="sm" onClick={() => handleOpenStatusDialog(client)}><Edit className="mr-2 h-4 w-4" /> Status Pag.</Button>
                        <Button variant="outline" size="sm" onClick={() => handleOpenPaymentDialog(client, 'trip')}><CreditCard className="mr-2 h-4 w-4" /> Pagamentos</Button>
                        {client.hasInsurance && (
                            <Button 
                                variant="outline" 
                                size="sm" 
                                className="border-green-600 text-green-600 hover:bg-green-50" 
                                onClick={() => handleOpenPaymentDialog(client, 'insurance')}
                            >
                                <ShieldCheck className="mr-2 h-4 w-4" /> Pagar Seguro
                            </Button>
                        )}
                        <Button variant="outline" size="sm" onClick={() => handleGenerateReceipt(client)} disabled={amountPaid <= 0}><FileText className="mr-2 h-4 w-4" /> Recibo</Button>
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

    const areAllSelected = sectionClients.length > 0 && sectionClients.every(c => selectedIds.includes(c.id));

    return (
      <Collapsible className="mb-6 border rounded-lg overflow-hidden bg-card shadow-sm" defaultOpen={false}>
        <div className="flex items-center px-4 py-3 bg-muted/20 border-b">
            <div className="flex items-center gap-3 mr-4">
                <Checkbox 
                    id={`select-all-${title}`}
                    checked={areAllSelected}
                    onCheckedChange={() => handleSelectAll(sectionClients)}
                />
            </div>
            <CollapsibleTrigger className="flex-1 flex items-center justify-between hover:opacity-80 transition-opacity">
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    {title} 
                    <Badge variant="outline" className="font-mono bg-background">{sectionClients.length}</Badge>
                </h3>
                <div className="flex items-center gap-2 text-xs font-bold text-primary bg-primary/10 px-3 py-1.5 rounded-md border border-primary/20 shadow-sm transition-all hover:bg-primary hover:text-primary-foreground">
                    <span>Clique para ver</span>
                    <ChevronRight className="h-4 w-4 transition-transform duration-200 data-[state=open]:rotate-90" />
                </div>
            </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
            <div className="bg-background">
                <Accordion type="single" collapsible className="w-full">
                    {sectionClients.map(client => renderClientItem(client))}
                </Accordion>
            </div>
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
                <CardDescription>Total de Passageiros: {trip.clients.length}</CardDescription>
            </div>
            <div className="flex items-center gap-4">
                <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Modo de Exibição</span>
                    <div className="flex border rounded-md p-1 bg-muted/50">
                        <Button 
                            variant={viewMode === 'list' ? 'secondary' : 'ghost'} 
                            size="sm" 
                            className="h-8 px-3 text-xs"
                            onClick={() => setViewMode('list')}
                        >
                            Em Lista
                        </Button>
                        <Button 
                            variant={viewMode === 'group' ? 'secondary' : 'ghost'} 
                            size="sm" 
                            className="h-8 px-3 text-xs"
                            onClick={() => setViewMode('group')}
                        >
                            <UsersIcon className="mr-2 h-3 w-3" />
                            Grupos
                        </Button>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button onClick={() => setIsAddClientDialogOpen(true)}>
                        <UserPlus className="mr-2 h-4 w-4"/>
                        Adicionar Passageiro
                    </Button>
                    <Button onClick={handleExportReservationsPDF} variant="outline" size="sm">
                        <FileDown className="mr-2 h-4 w-4" />
                        Exportar PDF
                    </Button>
                </div>
            </div>
      </CardHeader>
      <CardContent>
        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-primary text-primary-foreground px-6 py-3 rounded-full shadow-2xl flex items-center gap-6 animate-in slide-in-from-bottom-10">
                <span className="font-bold text-sm">{selectedIds.length} selecionados</span>
                <Separator orientation="vertical" className="h-6 bg-primary-foreground/20" />
                <div className="flex items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="secondary" size="sm" className="h-8">
                                Mudar Status...
                                <ChevronRight className="ml-2 h-3 w-3 rotate-90" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="center">
                            <DropdownMenuItem onClick={() => handleBulkUpdateStatus('Confirmado')}>
                                Confirmado
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleBulkUpdateStatus('Lista de espera')}>
                                Lista de espera
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleBulkUpdateStatus('Cancelado')} className="text-destructive">
                                Cancelado
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    {trip.buses && trip.buses.length > 0 && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="secondary" size="sm" className="h-8">
                                    Mover para Ônibus...
                                    <ChevronRight className="ml-2 h-3 w-3 rotate-90" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="center">
                                <DropdownMenuItem onClick={() => handleBulkUpdateBus('unassigned')}>
                                    Sem ônibus
                                </DropdownMenuItem>
                                {trip.buses.map(bus => (
                                    <DropdownMenuItem key={bus.id} onClick={() => handleBulkUpdateBus(bus.id)}>
                                        {bus.name}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}

                    <Button variant="ghost" size="sm" className="h-8 text-primary-foreground hover:bg-primary-foreground/10" onClick={() => setSelectedIds([])}>
                        Limpar Seleção
                    </Button>
                </div>
            </div>
        )}

        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-grow space-y-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Pesquisar</span>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Buscar na lista..." className="pl-10" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                </div>
            </div>
            <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Filtrar Veículo</span>
                <Select onValueChange={(value: string) => setBusFilter(value)} defaultValue="all">
                    <SelectTrigger className="w-full md:w-[150px]"><SelectValue placeholder="Veículos" /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="unassigned">Sem ônibus</SelectItem>
                        {trip.buses?.map(bus => (
                            <SelectItem key={bus.id} value={bus.id}>{bus.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Filtrar Pagamento</span>
                <Select onValueChange={(value: PaymentStatus | 'all') => setStatusFilter(value)} defaultValue="all">
                    <SelectTrigger className="w-full md:w-[150px]"><SelectValue placeholder="Pagamentos" /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="Pago">Pago</SelectItem>
                        <SelectItem value="Pendente">Pendente</SelectItem>
                        <SelectItem value="Atrasado">Atrasado</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground ml-1">Filtrar Reserva</span>
                <Select onValueChange={(value: ReservationStatus | 'all') => setReservationFilter(value)} defaultValue="all">
                    <SelectTrigger className="w-full md:w-[150px]"><SelectValue placeholder="Reservas" /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="Confirmado">Confirmado</SelectItem>
                        <SelectItem value="Lista de espera">Lista de espera</SelectItem>
                        <SelectItem value="Cancelado">Cancelado</SelectItem>
                    </SelectContent>
                </Select>
            </div>
        </div>
        
        {viewMode === 'list' ? (
            <div className="space-y-2">
                {filteredPageClients.length > 0 ? (
                    <>
                        {renderStatusSection("Confirmados", ["Confirmado", "Reservado"], filteredPageClients)}
                        {renderStatusSection("Lista de Espera / Cancelados", ["Lista de espera", "Cancelado"], filteredPageClients)}
                    </>
                ) : (
                    <div className="h-24 text-center flex items-center justify-center text-muted-foreground border rounded-lg">Sem passageiros encontrados.</div>
                )}
            </div>
        ) : (
            <div className="space-y-4">
                {clientGroups.length > 0 ? (
                    clientGroups.map((group, gIdx) => (
                        <Collapsible key={gIdx} className="border rounded-lg overflow-hidden">
                            <CollapsibleTrigger className="w-full bg-muted/30 hover:bg-muted/50 p-4 flex items-center justify-between transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                        <UsersIcon className="h-4 w-4 text-primary" />
                                    </div>
                                    <div className="text-left">
                                        <h4 className="font-semibold text-sm">
                                            {group[0].name} {group.length > 1 && `e mais ${group.length - 1}`}
                                        </h4>
                                        <p className="text-xs text-muted-foreground">
                                            {group.length === 1 ? 'Independente' : `${group.length} pessoas no grupo`}
                                        </p>
                                    </div>
                                </div>
                                <ChevronRight className="h-4 w-4 transition-transform data-[state=open]:rotate-90" />
                            </CollapsibleTrigger>
                            <CollapsibleContent className="bg-muted/5">
                                <div className="p-3 border-b flex flex-wrap gap-2 items-center bg-muted/10">
                                  <span className="text-xs font-semibold uppercase text-muted-foreground mr-2">Ações do Grupo:</span>
                                  <Button variant="outline" size="sm" className="h-8" onClick={() => handleOpenGroupPaymentDialog(group)}>
                                    <CreditCard className="mr-2 h-3 w-3" /> Pagar Grupo
                                  </Button>
                                  <Button 
                                    variant={group.every(c => c.hasInsurance) ? "secondary" : "outline"} 
                                    size="sm" 
                                    className="h-8" 
                                    onClick={() => handleToggleGroupInsurance(group)}
                                  >
                                    <ShieldCheck className="mr-2 h-3 w-3" /> Seguro (Todos)
                                  </Button>
                                  <Button variant="outline" size="sm" className="h-8" onClick={() => handleGenerateGroupReceipt(group)}>
                                    <FileText className="mr-2 h-3 w-3" /> Recibo Grupo
                                  </Button>
                                </div>
                                <Accordion type="single" collapsible className="w-full">
                                    {group.map(client => renderClientItem(client))}
                                </Accordion>
                            </CollapsibleContent>
                        </Collapsible>
                    ))
                ) : (
                    <div className="h-24 text-center flex items-center justify-center text-muted-foreground border rounded-lg">Sem passageiros encontrados.</div>
                )}
            </div>
        )}
      </CardContent>
    </Card>

    <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
            <DialogHeader><DialogTitle>Pagamentos de {selectedClient?.name} ({paymentTypeToAdd === 'insurance' ? 'Seguro' : 'Viagem'})</DialogTitle></DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                <div className="space-y-4">
                    <h4 className="font-medium">Histórico</h4>
                    <div className="max-h-60 overflow-y-auto pr-2 space-y-2 rounded-md border p-2">
                        {selectedClient?.payments?.map(payment => (
                            <div key={payment.id} className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded-md">
                                <div>
                                    <p className="font-semibold">{formatCurrency(payment.amount)} {payment.type === 'insurance' && <Badge variant="outline" className="ml-2 text-[10px] py-0 border-green-600 text-green-600">Seguro</Badge>}</p>
                                    <p className="text-xs text-muted-foreground">{format(parseISO(payment.date), "dd/MM/yyyy")}</p>
                                </div>
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                            <AlertDialogTitle>Excluir Registro de Pagamento?</AlertDialogTitle>
                                            <AlertDialogDescription>
                                                Esta ação irá remover permanentemente o registro de pagamento de {formatCurrency(payment.amount)} do histórico.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                            <AlertDialogAction 
                                                onClick={() => handleRemovePayment(payment.id)}
                                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                            >
                                                Excluir
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="space-y-4">
                    <h4 className="font-medium">Adicionar</h4>
                    <div className="space-y-2"><Label>Valor</Label><Input type="number" value={newPaymentAmount} onChange={(e) => setNewPaymentAmount(e.target.value)} /></div>
                    <div className="space-y-2"><Label>Data</Label><Popover><PopoverTrigger asChild><Button variant="outline" className="w-full justify-start text-left font-normal"><CalendarIcon className="mr-2 h-4 w-4" />{newPaymentDate ? format(newPaymentDate, "dd/MM/yyyy") : <span>Data</span>}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={newPaymentDate} onSelect={setNewPaymentDate} initialFocus /></PopoverContent></Popover></div>
                    <Button onClick={handleAddPayment} className="w-full">Registrar Pagamento</Button>
                </div>
            </div>
        </DialogContent>
    </Dialog>

    <Dialog open={isGroupPaymentDialogOpen} onOpenChange={setIsGroupPaymentDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Pagamento Coletivo (Grupo)</DialogTitle>
              <DialogDescription>
                O valor total informado será dividido igualmente entre os {selectedGroup?.length} integrantes do grupo.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Valor Total do Grupo (R$)</Label>
                  <Input type="number" value={newPaymentAmount} onChange={(e) => setNewPaymentAmount(e.target.value)} placeholder="0.00" />
                  {newPaymentAmount && selectedGroup && (
                    <p className="text-xs text-muted-foreground">
                      Cada integrante receberá um pagamento de <strong>{formatCurrency(parseFloat(newPaymentAmount) / selectedGroup.length)}</strong>.
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Tipo de Pagamento</Label>
                  <Select value={paymentTypeToAdd} onValueChange={(val: 'trip' | 'insurance') => setPaymentTypeToAdd(val)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="trip">Viagem</SelectItem>
                      <SelectItem value="insurance">Seguro Viagem</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Data</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {newPaymentDate ? format(newPaymentDate, "dd/MM/yyyy") : <span>Data</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={newPaymentDate} onSelect={setNewPaymentDate} initialFocus /></PopoverContent>
                  </Popover>
                </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setIsGroupPaymentDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleAddGroupPayment}>Registrar para o Grupo</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <Dialog open={isStatusDialogOpen} onOpenChange={setIsStatusDialogOpen}>
        <DialogContent>
            <DialogHeader><DialogTitle>Alterar Status</DialogTitle></DialogHeader>
            <div className="py-4 space-y-2"><Label>Status de {selectedClient?.name}</Label><Select value={currentPaymentStatus} onValueChange={(val: PaymentStatus) => setCurrentPaymentStatus(val)}><SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="Pago">Pago</SelectItem><SelectItem value="Pendente">Pendente</SelectItem><SelectItem value="Atrasado">Atrasado</SelectItem></SelectContent></Select></div>
            <DialogFooter><Button onClick={handleUpdatePaymentStatus}>Confirmar</Button></DialogFooter>
        </DialogContent>
    </Dialog>
    
    <Dialog open={isAddClientDialogOpen} onOpenChange={setIsAddClientDialogOpen}>
        <DialogContent className="max-w-2xl">
            <DialogHeader>
                <DialogTitle>Adicionar Passageiro</DialogTitle>
                <DialogDescription>
                    {clientToConfigure 
                        ? `Configure os detalhes da reserva para ${clientToConfigure.name}`
                        : "Pesquise e selecione um cliente cadastrado para incluir nesta viagem."}
                </DialogDescription>
            </DialogHeader>

            {!clientToConfigure ? (
                <>
                    <div className="relative my-4">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="Buscar por nome..." 
                            className="pl-10" 
                            value={searchClientTerm} 
                            onChange={(e) => setSearchClientTerm(e.target.value)} 
                        />
                    </div>
                    <div className="max-h-[350px] overflow-y-auto pr-2 space-y-1">
                        {availableClientsToAdd.length > 0 ? (
                            availableClientsToAdd.map(client => (
                                <div key={client.id} className="flex items-center justify-between p-2 rounded-md hover:bg-muted border border-transparent hover:border-border transition-colors">
                                    <div>
                                        <p className="font-medium">{client.name}</p>
                                        <p className="text-xs text-muted-foreground">{client.cpf ? `CPF: ${client.cpf}` : 'Sem CPF cadastrado'}</p>
                                    </div>
                                    <Button size="sm" onClick={() => setClientToConfigure(client)}>
                                        Vincular
                                    </Button>
                                </div>
                            ))
                        ) : (
                            <p className="text-center text-muted-foreground py-8">Nenhum cliente disponível encontrado.</p>
                        )}
                    </div>
                </>
            ) : (
                <div className="space-y-6 py-4 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                            <h4 className="font-semibold text-sm uppercase text-muted-foreground">Opções de Valor</h4>
                            <div className="flex items-center space-x-2 rounded-md border p-3">
                                <Checkbox 
                                    id="isHalfPrice" 
                                    checked={isHalfPrice} 
                                    onCheckedChange={(c) => setIsHalfPrice(!!c)} 
                                />
                                <label htmlFor="isHalfPrice" className="text-sm font-medium leading-none cursor-pointer">
                                    Meia-entrada?
                                </label>
                            </div>
                            <div className="flex items-center space-x-2 rounded-md border p-3">
                                <Checkbox 
                                    id="hasInsurance" 
                                    checked={hasInsurance} 
                                    onCheckedChange={(c) => setHasInsurance(!!c)} 
                                />
                                <label htmlFor="hasInsurance" className="text-sm font-medium leading-none cursor-pointer">
                                    Contratar Seguro Viagem?
                                </label>
                            </div>
                        </div>
                        <div className="space-y-4">
                            <h4 className="font-semibold text-sm uppercase text-muted-foreground">Atribuição de Ônibus</h4>
                            <div className="space-y-2">
                                <Label>Escolha o Veículo</Label>
                                <Select value={selectedBusId} onValueChange={setSelectedBusId}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Selecione..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="unassigned">Sem ônibus</SelectItem>
                                        {trip.buses?.map(bus => (
                                            <SelectItem key={bus.id} value={bus.id}>{bus.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <h4 className="font-semibold text-sm uppercase text-muted-foreground pt-2">Ajustes Financeiros</h4>
                            <div className="space-y-2">
                                <Label htmlFor="hotelValue">Valor Hotel (Controle Interno)</Label>
                                <Input 
                                    id="hotelValue"
                                    type="number" 
                                    value={hotelValue} 
                                    onChange={(e) => setHotelValue(e.target.value)} 
                                    placeholder="0.00"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="discount">Desconto (R$)</Label>
                                <Input 
                                    id="discount"
                                    type="number" 
                                    value={discount} 
                                    onChange={(e) => setDiscount(e.target.value)} 
                                    placeholder="0.00"
                                />
                            </div>
                        </div>
                    </div>
                    
                    <Separator />
                    
                    <div className="bg-primary/5 p-4 rounded-lg border border-primary/10">
                        <h4 className="text-sm font-bold mb-2">Resumo da Reserva:</h4>
                        <div className="flex justify-between text-sm">
                            <span>Valor Base:</span>
                            <span>{formatCurrency(isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue)}</span>
                        </div>
                        {hasInsurance && (
                            <div className="flex justify-between text-sm text-green-600">
                                <span>Seguro Viagem:</span>
                                <span>+ {formatCurrency(trip.insuranceValue || 0)}</span>
                            </div>
                        )}
                        {parseFloat(discount) > 0 && (
                            <div className="flex justify-between text-sm text-red-600">
                                <span>Desconto:</span>
                                <span>- {formatCurrency(parseFloat(discount))}</span>
                            </div>
                        )}
                        <Separator className="my-2" />
                        <div className="flex justify-between font-bold">
                            <span>Total a Pagar:</span>
                            <span>{formatCurrency(
                                (isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue) +
                                (hasInsurance ? (trip.insuranceValue || 0) : 0) -
                                (isNaN(parseFloat(discount)) ? 0 : parseFloat(discount))
                            )}</span>
                        </div>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button variant="ghost" onClick={() => setClientToConfigure(null)}>
                            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
                        </Button>
                        <Button onClick={handleConfirmAddClient}>
                            <Check className="mr-2 h-4 w-4" /> Confirmar Inclusão
                        </Button>
                    </DialogFooter>
                </div>
            )}
        </DialogContent>
    </Dialog>
    </>
  )
}
