'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Accessibility,
  ArrowUpDown,
  Bus as BusIcon,
  CalendarIcon,
  Check,
  CreditCard,
  FileDown,
  FileText,
  Link2,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  Client,
  GroupColor,
  Payment,
  ReservationStatus,
  Trip,
  TripClient,
} from '@/lib/types';
import {
  calculateAge,
  computeConnectedGroups,
  derivePaymentStatus,
  getClientAmountPaid,
  getClientBalance,
  getClientHotelValue,
  getClientInsuranceCharged,
  getClientInsuranceCost,
  getClientTotalValue,
  getExcelStatusCode,
  getSuggestedInsurancePrice,
  GROUP_COLOR_KEYS,
  GROUP_COLOR_STYLES,
  isBusSeatedStatus,
  isChildByAge,
} from '@/lib/trip-calculations';
import {
  cn,
  formatBirthDate,
  formatCpf,
  formatCurrency,
  formatPhone,
  maskBirthDateInput,
  maskCpfInput,
  maskPhoneInput,
  normalizeText,
  onlyDigits,
} from '@/lib/utils';
import { generatePaymentReceiptPdf } from '@/lib/receipt-pdf';
import { exportTripToFgcExcel } from '@/lib/excel-fgc';
import {
  addClient,
  checkCpfExists,
  linkClientsBidirectional,
  unlinkClientsBidirectional,
} from '@/lib/firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
} from '@/components/ui/alert-dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';

interface TripSpreadsheetProps {
  trip: Trip;
  allClients: Client[];
  onClientsUpdated: (updatedClients: TripClient[]) => Promise<void>;
  onGlobalClientsRefresh: () => Promise<void>;
}

type QuickFilter =
  | 'all'
  | 'C'
  | 'R'
  | 'I'
  | 'G'
  | 'pending'
  | 'paid';

type SortMode =
  | 'registration'
  | 'name_asc'
  | 'name_desc'
  | 'age_desc'
  | 'age_asc';

const RELATIONSHIP_OPTIONS = [
  'Cônjuge',
  'Pai/Mãe',
  'Filho(a)',
  'Irmão(ã)',
  'Familiar',
  'Amigo(a)',
  'Mesmo Grupo',
];

const STATUS_BADGE_MAP: Record<
  'C' | 'R' | 'I' | 'G' | 'X',
  { label: string; short: string; className: string }
> = {
  C: {
    label: 'Confirmado',
    short: 'C',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200',
  },
  R: {
    label: 'Reservado',
    short: 'R',
    className: 'bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200',
  },
  I: {
    label: 'Interessado',
    short: 'I',
    className: 'bg-slate-200 text-slate-700 border-slate-300 hover:bg-slate-300',
  },
  G: {
    label: 'Cortesia',
    short: 'G',
    className: 'bg-violet-100 text-violet-800 border-violet-300 hover:bg-violet-200',
  },
  X: {
    label: 'Cancelado',
    short: 'X',
    className: 'bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200',
  },
};

export function TripSpreadsheet({
  trip,
  allClients,
  onClientsUpdated,
  onGlobalClientsRefresh,
}: TripSpreadsheetProps) {
  const { toast } = useToast();

  // Busca rápida estilo VLOOKUP para adicionar passageiro em 1 clique
  const [quickAddQuery, setQuickAddQuery] = useState('');
  const [isQuickAddDropdownOpen, setIsQuickAddDropdownOpen] = useState(false);
  const quickAddRef = useRef<HTMLDivElement>(null);

  // Banner de sugestão automática de familiares/acompanhantes
  const [companionPrompt, setCompanionPrompt] = useState<{
    addedClient: Client;
    companions: Array<{ client: Client; relationship: string }>;
  } | null>(null);

  // Modal de cadastro rápido de novo cliente sem sair da viagem
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [newClientForm, setNewClientForm] = useState({
    name: '',
    cpf: '',
    birthDate: '',
    whatsapp: '',
    hasDisability: false,
    disabilityDetails: '',
  });
  const [isCreatingClient, setIsCreatingClient] = useState(false);

  // Filtros, ordenação e exibição
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [busFilter, setBusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortMode>('registration');
  const [viewMode, setViewMode] = useState<'spreadsheet' | 'groups'>('spreadsheet');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Drawer lateral de edição completa de um passageiro
  const [drawerClientId, setDrawerClientId] = useState<string | null>(null);

  // Fecha dropdown de busca rápida ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (quickAddRef.current && !quickAddRef.current.contains(e.target as Node)) {
        setIsQuickAddDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const tripClientIds = useMemo(
    () => new Set((trip.clients || []).map((c) => c.id)),
    [trip.clients]
  );

  // Clientes disponíveis para adicionar via busca rápida (estilo VLOOKUP)
  const quickAddMatches = useMemo(() => {
    const available = allClients.filter((c) => !tripClientIds.has(c.id));
    if (!quickAddQuery.trim()) return available.slice(0, 8);
    const normQ = normalizeText(quickAddQuery);
    const digitsQ = quickAddQuery.replace(/\D/g, '');
    return available
      .filter((c) => {
        const nameHit = normalizeText(c.name).includes(normQ);
        const cpfHit = digitsQ.length >= 3 && (c.cpf || '').replace(/\D/g, '').includes(digitsQ);
        return nameHit || cpfHit;
      })
      .slice(0, 10);
  }, [allClients, tripClientIds, quickAddQuery]);

  // Próximo ônibus com vaga disponível (considera confirmados e cortesias!)
  const getDefaultBusId = (): string | undefined => {
    const buses = trip.buses || [];
    if (buses.length === 0) return undefined;
    for (const bus of buses) {
      const count = (trip.clients || []).filter(
        (c) => c.busId === bus.id && isBusSeatedStatus(c)
      ).length;
      if (count < bus.capacity) return bus.id;
    }
    return buses[0].id;
  };

  // Próxima tag numérica de grupo disponível
  const getNextGroupTagAndColor = (): { tag: string; color: GroupColor } => {
    const existingNums = (trip.clients || [])
      .map((c) => parseInt(c.groupTag || '', 10))
      .filter((n) => !isNaN(n));
    const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
    const color = GROUP_COLOR_KEYS[(nextNum - 1) % GROUP_COLOR_KEYS.length];
    return { tag: String(nextNum), color };
  };

  const buildNewTripClient = (
    client: Client,
    overrides: Partial<TripClient> = {}
  ): TripClient => {
    const isChild = isChildByAge(client.birthDate, trip);
    const defaultHotel = trip.hotelValue ?? 0;
    const hotelVal = isChild
      ? (trip.childHotelValue ?? defaultHotel / 2)
      : defaultHotel;

    const base: TripClient = {
      ...client,
      isHalfPrice: isChild,
      isCourtesy: false,
      hasInsurance: false,
      insurancePaid: false,
      discount: 0,
      hotelValue: hotelVal,
      busId: getDefaultBusId(),
      reservationStatus: 'Confirmado',
      payments: [],
      ...overrides,
    };
    base.paymentStatus = derivePaymentStatus(base, trip);
    return base;
  };

  const handleQuickAddClient = async (client: Client) => {
    const newTc = buildNewTripClient(client);
    const updated = [...(trip.clients || []), newTc];
    await onClientsUpdated(updated);
    setQuickAddQuery('');
    setIsQuickAddDropdownOpen(false);

    toast({
      title: 'Passageiro adicionado',
      description: `${client.name} incluído(a) como Confirmado${newTc.isHalfPrice ? ' (tarifa criança automática)' : ''}.`,
    });

    // Verifica se este cliente tem familiares/vínculos ainda não incluídos nesta viagem!
    const missingCompanions: Array<{ client: Client; relationship: string }> = [];
    for (const link of client.linkedClients || []) {
      if (!tripClientIds.has(link.clientId) && link.clientId !== client.id) {
        const comp = allClients.find((c) => c.id === link.clientId);
        if (comp) missingCompanions.push({ client: comp, relationship: link.relationship });
      }
    }
    if (missingCompanions.length > 0) {
      setCompanionPrompt({ addedClient: client, companions: missingCompanions });
    }
  };

  const handleAddSingleCompanion = async (companionClient: Client) => {
    if (!companionPrompt) return;
    const { addedClient, companions } = companionPrompt;

    const existingAdded = trip.clients.find((c) => c.id === addedClient.id);
    const { tag, color } = existingAdded?.groupTag
      ? { tag: existingAdded.groupTag, color: existingAdded.groupColor || 'sky' }
      : getNextGroupTagAndColor();

    const updatedBase = trip.clients.map((c) =>
      c.id === addedClient.id ? { ...c, groupTag: tag, groupColor: color } : c
    );

    if (!updatedBase.some((c) => c.id === companionClient.id)) {
      const newCompanion = buildNewTripClient(companionClient, {
        groupTag: tag,
        groupColor: color,
        busId: existingAdded?.busId || getDefaultBusId(),
      });
      await onClientsUpdated([...updatedBase, newCompanion]);
      toast({
        title: `${companionClient.name} incluído(a)!`,
        description: `Agrupado(a) com ${addedClient.name} no Grupo ${tag}.`,
      });
    }

    const remaining = companions.filter((item) => item.client.id !== companionClient.id);
    setCompanionPrompt(remaining.length > 0 ? { addedClient, companions: remaining } : null);
  };

  const handleAddCompanionsTogether = async () => {
    if (!companionPrompt) return;
    const { addedClient, companions } = companionPrompt;

    // Cria ou reutiliza grupo colorido para manter todos juntos automaticamente!
    const existingAdded = trip.clients.find((c) => c.id === addedClient.id);
    const { tag, color } = existingAdded?.groupTag
      ? { tag: existingAdded.groupTag, color: existingAdded.groupColor || 'sky' }
      : getNextGroupTagAndColor();

    const updatedBase = trip.clients.map((c) =>
      c.id === addedClient.id ? { ...c, groupTag: tag, groupColor: color } : c
    );

    const newCompanions = companions
      .filter((item) => !updatedBase.some((c) => c.id === item.client.id))
      .map((item) =>
        buildNewTripClient(item.client, {
          groupTag: tag,
          groupColor: color,
          busId: existingAdded?.busId || getDefaultBusId(),
        })
      );

    await onClientsUpdated([...updatedBase, ...newCompanions]);
    toast({
      title: 'Família / grupo adicionado!',
      description: `${newCompanions.length} acompanhante(s) incluído(s) no Grupo ${tag}.`,
    });
    setCompanionPrompt(null);
  };

  const handleQuickCreateClient = async () => {
    if (newClientForm.name.trim().length < 2) {
      toast({ title: 'Digite o nome completo do cliente', variant: 'destructive' });
      return;
    }
    setIsCreatingClient(true);
    try {
      const cpfDigits = onlyDigits(newClientForm.cpf);
      if (cpfDigits) {
        const exists = await checkCpfExists(cpfDigits);
        if (exists) {
          toast({
            title: 'CPF já cadastrado',
            description: 'Busque este cliente na barra acima para adicioná-lo.',
            variant: 'destructive',
          });
          setIsCreatingClient(false);
          return;
        }
      }

      const payload: Omit<Client, 'id'> = {
        name: newClientForm.name.trim(),
        cpf: cpfDigits,
        birthDate: onlyDigits(newClientForm.birthDate),
        rg: '',
        address: '',
        whatsapp: onlyDigits(newClientForm.whatsapp),
        email: '',
        emergencyContacts: [],
        hasDisability: newClientForm.hasDisability,
        disabilityDetails: newClientForm.disabilityDetails.trim(),
        paymentStatus: 'Pendente',
        linkedClients: [],
        isHalfPrice: false,
      };

      const newId = await addClient(payload);
      const createdClient: Client = { id: newId, ...payload };

      const newTc = buildNewTripClient(createdClient);
      await onClientsUpdated([...(trip.clients || []), newTc]);
      await onGlobalClientsRefresh();

      toast({
        title: 'Cliente cadastrado e incluído!',
        description: `${createdClient.name} já está na base de clientes e nesta viagem.`,
      });

      setIsNewClientOpen(false);
      setNewClientForm({
        name: '',
        cpf: '',
        birthDate: '',
        whatsapp: '',
        hasDisability: false,
        disabilityDetails: '',
      });
      setQuickAddQuery('');
    } catch (error) {
      console.error(error);
      toast({ title: 'Erro ao cadastrar cliente', variant: 'destructive' });
    } finally {
      setIsCreatingClient(false);
    }
  };

  // Helper central de atualização de 1 passageiro
  const updateSingleClient = async (
    clientId: string,
    updater: (client: TripClient) => TripClient,
    toastMsg?: string
  ) => {
    const updated = (trip.clients || []).map((c) => {
      if (c.id !== clientId) return c;
      const next = updater(c);
      return {
        ...next,
        paymentStatus: derivePaymentStatus(next, trip),
      };
    });
    await onClientsUpdated(updated);
    if (toastMsg) toast({ title: toastMsg });
  };

  const handleSetExcelStatus = async (clientId: string, code: 'C' | 'R' | 'I' | 'G' | 'X') => {
    await updateSingleClient(clientId, (c) => {
      if (code === 'G') {
        return {
          ...c,
          reservationStatus: 'Confirmado',
          isCourtesy: true,
          hotelValue: 0,
          busId: c.busId || getDefaultBusId(),
        };
      }
      if (code === 'X') {
        return {
          ...c,
          reservationStatus: 'Cancelado',
          isCourtesy: false,
          seatNumber: undefined,
        };
      }
      if (code === 'I') {
        return {
          ...c,
          reservationStatus: 'Lista de espera',
          isCourtesy: false,
          seatNumber: undefined,
        };
      }
      const nextStatus: ReservationStatus = code === 'R' ? 'Reservado' : 'Confirmado';
      const restoredHotel =
        c.isCourtesy && (c.hotelValue === 0 || c.hotelValue === undefined)
          ? c.isHalfPrice
            ? (trip.childHotelValue ?? (trip.hotelValue || 0) / 2)
            : (trip.hotelValue || 0)
          : c.hotelValue;
      return {
        ...c,
        reservationStatus: nextStatus,
        isCourtesy: false,
        hotelValue: restoredHotel,
        busId: c.busId || (nextStatus === 'Confirmado' ? getDefaultBusId() : undefined),
      };
    });
  };

  const handleRemoveClient = async (clientId: string) => {
    await onClientsUpdated((trip.clients || []).filter((c) => c.id !== clientId));
    setSelectedIds((prev) => prev.filter((id) => id !== clientId));
    if (drawerClientId === clientId) setDrawerClientId(null);
    toast({ title: 'Passageiro removido da viagem' });
  };

  const handleAddInstallment = async (
    clientId: string,
    amount: number,
    date: Date,
    note?: string
  ) => {
    if (isNaN(amount) || amount <= 0) return;
    const payment: Payment = {
      id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      amount,
      date: date.toISOString(),
      type: 'trip',
      note: note?.trim() || undefined,
    };
    await updateSingleClient(
      clientId,
      (c) => ({
        ...c,
        payments: [...(c.payments || []), payment],
      }),
      `Recebimento de ${formatCurrency(amount)} registrado!`
    );
  };

  const handleDeleteInstallment = async (clientId: string, paymentId: string) => {
    await updateSingleClient(
      clientId,
      (c) => ({
        ...c,
        payments: (c.payments || []).filter((p) => p.id !== paymentId),
      }),
      'Parcela removida'
    );
  };

  const handleLinkInTrip = async (
    sourceId: string,
    targetId: string,
    relationship: string
  ) => {
    try {
      await linkClientsBidirectional(sourceId, targetId, relationship);

      // Também agrupa visualmente os dois na mesma tag/cor se um deles já tiver (ou cria nova)
      const source = trip.clients.find((c) => c.id === sourceId);
      const target = trip.clients.find((c) => c.id === targetId);
      const existingTag = source?.groupTag || target?.groupTag;
      const existingColor = source?.groupColor || target?.groupColor;
      const { tag, color } = existingTag
        ? { tag: existingTag, color: existingColor || 'sky' }
        : getNextGroupTagAndColor();

      const updated = trip.clients.map((c) => {
        if (c.id === sourceId) {
          const nextLinks = [
            ...(c.linkedClients || []).filter((l) => l.clientId !== targetId),
            { clientId: targetId, relationship },
          ];
          return { ...c, linkedClients: nextLinks, groupTag: tag, groupColor: color };
        }
        if (c.id === targetId) {
          const nextLinks = [
            ...(c.linkedClients || []).filter((l) => l.clientId !== sourceId),
            { clientId: sourceId, relationship },
          ];
          return { ...c, linkedClients: nextLinks, groupTag: tag, groupColor: color };
        }
        return c;
      });

      await onClientsUpdated(updated);
      await onGlobalClientsRefresh();
      toast({
        title: 'Vínculo salvo!',
        description: `Relacionamento (${relationship}) gravado no cadastro global e agrupado no Grupo ${tag}.`,
      });
    } catch (err) {
      console.error(err);
      toast({ title: 'Erro ao vincular clientes', variant: 'destructive' });
    }
  };

  const handleUnlinkInTrip = async (sourceId: string, targetId: string) => {
    try {
      await unlinkClientsBidirectional(sourceId, targetId);
      const updated = trip.clients.map((c) => {
        if (c.id === sourceId) {
          return {
            ...c,
            linkedClients: (c.linkedClients || []).filter((l) => l.clientId !== targetId),
          };
        }
        if (c.id === targetId) {
          return {
            ...c,
            linkedClients: (c.linkedClients || []).filter((l) => l.clientId !== sourceId),
          };
        }
        return c;
      });
      await onClientsUpdated(updated);
      await onGlobalClientsRefresh();
      toast({ title: 'Vínculo removido' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Erro ao remover vínculo', variant: 'destructive' });
    }
  };

  // Ações em lote
  const handleBulkGroup = async () => {
    if (selectedIds.length < 2) return;
    const { tag, color } = getNextGroupTagAndColor();
    const updated = trip.clients.map((c) =>
      selectedIds.includes(c.id) ? { ...c, groupTag: tag, groupColor: color } : c
    );
    await onClientsUpdated(updated);
    setSelectedIds([]);
    toast({
      title: `Grupo ${tag} criado!`,
      description: `${selectedIds.length} passageiros agrupados para sentarem juntos.`,
    });
  };

  const handleBulkStatus = async (code: 'C' | 'R' | 'I' | 'X') => {
    const updated = trip.clients.map((c) => {
      if (!selectedIds.includes(c.id)) return c;
      const nextStatus: ReservationStatus =
        code === 'C'
          ? 'Confirmado'
          : code === 'R'
            ? 'Reservado'
            : code === 'I'
              ? 'Lista de espera'
              : 'Cancelado';
      return {
        ...c,
        reservationStatus: nextStatus,
        isCourtesy: code === 'X' || code === 'I' ? false : c.isCourtesy,
        seatNumber: code === 'X' || code === 'I' ? undefined : c.seatNumber,
      };
    });
    await onClientsUpdated(updated);
    setSelectedIds([]);
    toast({ title: 'Status atualizado em lote' });
  };

  const handleBulkBus = async (busId: string) => {
    const updated = trip.clients.map((c) =>
      selectedIds.includes(c.id)
        ? { ...c, busId: busId === 'unassigned' ? undefined : busId, seatNumber: undefined }
        : c
    );
    await onClientsUpdated(updated);
    setSelectedIds([]);
    toast({ title: 'Veículo atualizado em lote' });
  };

  const handleBulkReceipt = () => {
    const chosen = trip.clients.filter((c) => selectedIds.includes(c.id));
    if (chosen.length > 0) {
      generatePaymentReceiptPdf(trip, chosen);
    }
  };

  // Contadores das pills de filtro
  const counts = useMemo(() => {
    const list = trip.clients || [];
    return {
      all: list.length,
      C: list.filter((c) => getExcelStatusCode(c) === 'C').length,
      R: list.filter((c) => getExcelStatusCode(c) === 'R').length,
      I: list.filter((c) => getExcelStatusCode(c) === 'I').length,
      G: list.filter((c) => getExcelStatusCode(c) === 'G').length,
      pending: list.filter(
        (c) => !c.isCourtesy && c.reservationStatus !== 'Cancelado' && getClientBalance(c, trip) > 0.01
      ).length,
      paid: list.filter(
        (c) => c.reservationStatus !== 'Cancelado' && (c.isCourtesy || getClientBalance(c, trip) <= 0.01)
      ).length,
    };
  }, [trip]);

  // Lista filtrada e ordenada
  const filteredClients = useMemo(() => {
    const normSearch = normalizeText(tableSearch);
    const digitsSearch = tableSearch.replace(/\D/g, '');

    const filtered = (trip.clients || []).filter((c) => {
      const code = getExcelStatusCode(c);
      if (quickFilter === 'C' && code !== 'C') return false;
      if (quickFilter === 'R' && code !== 'R') return false;
      if (quickFilter === 'I' && code !== 'I') return false;
      if (quickFilter === 'G' && code !== 'G') return false;
      if (quickFilter === 'pending') {
        if (c.isCourtesy || c.reservationStatus === 'Cancelado' || getClientBalance(c, trip) <= 0.01)
          return false;
      }
      if (quickFilter === 'paid') {
        if (c.reservationStatus === 'Cancelado') return false;
        if (!c.isCourtesy && getClientBalance(c, trip) > 0.01) return false;
      }

      if (busFilter !== 'all') {
        if (busFilter === 'unassigned' && c.busId) return false;
        if (busFilter !== 'unassigned' && c.busId !== busFilter) return false;
      }

      if (normSearch) {
        const hitName = normalizeText(c.name).includes(normSearch);
        const hitGroup = normalizeText(c.groupTag || '').includes(normSearch);
        const hitCpf =
          digitsSearch.length >= 3 && (c.cpf || '').replace(/\D/g, '').includes(digitsSearch);
        if (!hitName && !hitGroup && !hitCpf) return false;
      }

      return true;
    });

    if (sortBy === 'registration') {
      return filtered;
    }

    const sorted = [...filtered];
    if (sortBy === 'name_asc') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    } else if (sortBy === 'name_desc') {
      sorted.sort((a, b) => b.name.localeCompare(a.name, 'pt-BR'));
    } else if (sortBy === 'age_desc') {
      sorted.sort((a, b) => {
        const ageA = calculateAge(a.birthDate);
        const ageB = calculateAge(b.birthDate);
        if (ageA === null && ageB === null) return a.name.localeCompare(b.name, 'pt-BR');
        if (ageA === null) return 1;
        if (ageB === null) return -1;
        return ageB - ageA || a.name.localeCompare(b.name, 'pt-BR');
      });
    } else if (sortBy === 'age_asc') {
      sorted.sort((a, b) => {
        const ageA = calculateAge(a.birthDate);
        const ageB = calculateAge(b.birthDate);
        if (ageA === null && ageB === null) return a.name.localeCompare(b.name, 'pt-BR');
        if (ageA === null) return 1;
        if (ageB === null) return -1;
        return ageA - ageB || a.name.localeCompare(b.name, 'pt-BR');
      });
    }
    return sorted;
  }, [trip, quickFilter, busFilter, tableSearch, sortBy]);

  const connectedGroups = useMemo(
    () => computeConnectedGroups(filteredClients),
    [filteredClients]
  );

  const drawerClient = useMemo(
    () => (drawerClientId ? trip.clients.find((c) => c.id === drawerClientId) || null : null),
    [drawerClientId, trip.clients]
  );

  const allFilteredSelected =
    filteredClients.length > 0 && filteredClients.every((c) => selectedIds.includes(c.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredClients.some((c) => c.id === id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredClients.map((c) => c.id)])));
    }
  };

  return (
    <div className="space-y-4">
      {/* BARRA DE INCLUSÃO RÁPIDA (ESTILO VLOOKUP DO EXCEL + 1 CLIQUE) */}
      <div className="rounded-xl border bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div ref={quickAddRef} className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
            <Input
              value={quickAddQuery}
              onFocus={() => setIsQuickAddDropdownOpen(true)}
              onChange={(e) => {
                setQuickAddQuery(e.target.value);
                setIsQuickAddDropdownOpen(true);
              }}
              placeholder="Adicionar passageiro (nome ou CPF)..."
              className="h-11 pl-10 text-sm font-medium border-primary/25 focus-visible:ring-primary"
            />

            {isQuickAddDropdownOpen && (
              <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 rounded-xl border bg-white shadow-xl overflow-hidden">
                {quickAddMatches.length > 0 ? (
                  <div className="max-h-72 overflow-y-auto divide-y">
                    {quickAddMatches.map((client) => {
                      const age = calculateAge(client.birthDate);
                      const isChild = isChildByAge(client.birthDate, trip);
                      const linksCount = client.linkedClients?.length || 0;
                      return (
                        <button
                          type="button"
                          key={client.id}
                          onClick={() => handleQuickAddClient(client)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-primary/5 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {client.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {client.cpf ? formatCpf(client.cpf) : 'Sem CPF'}
                              {age !== null ? ` • ${age} anos` : ''}
                              {isChild ? ' • Tarifa Criança' : ''}
                              {linksCount > 0 ? ` • ${linksCount} vínculo(s)` : ''}
                            </p>
                          </div>
                          <Badge className="shrink-0 bg-emerald-600 hover:bg-emerald-700">
                            <Plus className="mr-1 h-3 w-3" /> Incluir
                          </Badge>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    Nenhum cliente encontrado com &quot;{quickAddQuery}&quot;.
                  </div>
                )}
                <div className="border-t bg-slate-50 p-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-center text-primary font-semibold"
                    onClick={() => {
                      setIsQuickAddDropdownOpen(false);
                      setNewClientForm((prev) => ({ ...prev, name: quickAddQuery.trim() }));
                      setIsNewClientOpen(true);
                    }}
                  >
                    <UserPlus className="mr-2 h-4 w-4" />
                    Cadastrar novo cliente &quot;{quickAddQuery.trim() || '...'}&quot; e incluir agora
                  </Button>
                </div>
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0 font-semibold"
            onClick={() => {
              setNewClientForm((prev) => ({ ...prev, name: quickAddQuery.trim() }));
              setIsNewClientOpen(true);
            }}
          >
            <UserPlus className="mr-2 h-4 w-4 text-primary" />
            Novo Cliente
          </Button>

          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0 font-semibold text-emerald-700 border-emerald-200 hover:bg-emerald-50"
            onClick={() => {
              exportTripToFgcExcel(trip);
              toast({
                title: 'Planilha exportada!',
                description: 'Arquivo Excel no padrão FGC baixado com sucesso.',
              });
            }}
          >
            <FileDown className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
        </div>

        {/* BANNER INTELIGENTE DE ACOMPANHANTES / FAMÍLIA (SEPARADO POR PESSOA) */}
        {companionPrompt && (
          <div className="rounded-lg border border-emerald-300 bg-emerald-50/90 p-3.5 space-y-2.5 animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-emerald-950">
                <Users className="h-4 w-4 shrink-0 text-emerald-700" />
                <p className="font-bold">
                  {companionPrompt.addedClient.name} costuma viajar com:
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {companionPrompt.companions.length > 1 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 border-emerald-300 bg-white text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                    onClick={handleAddCompanionsTogether}
                  >
                    <Plus className="mr-1 h-3 w-3" />
                    Incluir Todos ({companionPrompt.companions.length})
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-emerald-900 hover:bg-emerald-100"
                  onClick={() => setCompanionPrompt(null)}
                >
                  <X className="mr-1 h-3.5 w-3.5" />
                  Fechar
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {companionPrompt.companions.map((item) => {
                const compAge = calculateAge(item.client.birthDate);
                const compChild = isChildByAge(item.client.birthDate, trip);
                return (
                  <div
                    key={item.client.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {item.client.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.relationship}
                        {compAge !== null ? ` • ${compAge} anos` : ''}
                        {compChild ? ' • Meia/Criança' : ''}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 shrink-0 bg-emerald-600 px-2.5 text-xs font-bold hover:bg-emerald-700"
                      onClick={() => handleAddSingleCompanion(item.client)}
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      Incluir
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* FILTROS RÁPIDOS + MODO DE VISUALIZAÇÃO */}
      <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
        <div className="border-b bg-slate-50/70 p-3.5 space-y-3">
          {/* Pills de filtro rápido */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todos', count: counts.all },
                  { id: 'C', label: 'Confirmados (C)', count: counts.C },
                  { id: 'R', label: 'Reservados (R)', count: counts.R },
                  { id: 'I', label: 'Interessados (I)', count: counts.I },
                  { id: 'G', label: 'Cortesia (G)', count: counts.G },
                  { id: 'pending', label: 'Devendo', count: counts.pending },
                  { id: 'paid', label: 'Quitados', count: counts.paid },
                ] as Array<{ id: QuickFilter; label: string; count: number }>
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setQuickFilter(pill.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all',
                    quickFilter === pill.id
                      ? 'border-primary bg-primary text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  )}
                >
                  <span>{pill.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums',
                      quickFilter === pill.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {pill.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center rounded-lg border bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('spreadsheet')}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-bold transition-colors',
                  viewMode === 'spreadsheet' ? 'bg-primary text-white' : 'text-slate-600 hover:text-slate-900'
                )}
              >
                Planilha
              </button>
              <button
                type="button"
                onClick={() => setViewMode('groups')}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-bold transition-colors',
                  viewMode === 'groups' ? 'bg-primary text-white' : 'text-slate-600 hover:text-slate-900'
                )}
              >
                Grupos / Famílias
              </button>
            </div>
          </div>

          {/* Busca na lista + Ordenação + Filtro por ônibus */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Filtrar lista por nome, CPF ou nº do grupo..."
                className="h-9 bg-white pl-9 text-sm"
              />
            </div>

            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortMode)}>
              <SelectTrigger
                aria-label="Ordenar lista de passageiros"
                className="h-9 w-full sm:w-[195px] bg-white py-1 text-xs font-medium text-slate-800"
              >
                <div className="flex items-center gap-1.5 truncate">
                  <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <SelectValue placeholder="Ordenar lista">
                    {sortBy === 'registration'
                      ? 'Ordem de cadastro'
                      : sortBy === 'name_asc'
                        ? 'Alfabética (A–Z)'
                        : sortBy === 'name_desc'
                          ? 'Alfabética (Z–A)'
                          : sortBy === 'age_desc'
                            ? 'Idade (Mais velhos)'
                            : 'Idade (Mais novos)'}
                  </SelectValue>
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="registration">Ordem de cadastro</SelectItem>
                <SelectItem value="name_asc">Alfabética (A–Z)</SelectItem>
                <SelectItem value="name_desc">Alfabética (Z–A)</SelectItem>
                <SelectItem value="age_desc">Idade (Mais velhos)</SelectItem>
                <SelectItem value="age_asc">Idade (Mais novos)</SelectItem>
              </SelectContent>
            </Select>

            {(trip.buses || []).length > 0 && (
              <Select value={busFilter} onValueChange={setBusFilter}>
                <SelectTrigger
                  aria-label="Filtrar por ônibus"
                  className="h-9 w-full sm:w-[180px] bg-white py-1 text-xs font-medium text-slate-800"
                >
                  <SelectValue placeholder="Filtrar Ônibus">
                    {busFilter === 'all'
                      ? 'Todos os ônibus'
                      : busFilter === 'unassigned'
                        ? 'Sem ônibus'
                        : (trip.buses || []).find((b) => b.id === busFilter)?.name || 'Filtrar Ônibus'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os ônibus</SelectItem>
                  <SelectItem value="unassigned">Sem ônibus</SelectItem>
                  {(trip.buses || []).map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {/* MODO PLANILHA (TABELA FAMILIAR AO EXCEL) */}
        {viewMode === 'spreadsheet' ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-slate-100/90 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  <th className="w-8 px-2 py-2.5 text-center">
                    <Checkbox
                      aria-label="Selecionar todos os passageiros"
                      checked={allFilteredSelected}
                      onCheckedChange={toggleSelectAllFiltered}
                    />
                  </th>
                  <th className="w-8 px-1.5 py-2.5 text-center">Nº</th>
                  <th className="w-16 px-1.5 py-2.5 text-center">Grupo</th>
                  <th className="w-12 px-1.5 py-2.5 text-center">St.</th>
                  <th className="min-w-[165px] px-2.5 py-2.5">Passageiro</th>
                  <th className="whitespace-nowrap px-2 py-2.5 text-right">Saldo</th>
                  <th className="whitespace-nowrap px-2 py-2.5 text-right">Hotel</th>
                  <th className="whitespace-nowrap px-2 py-2.5 text-center">Seguro</th>
                  <th className="min-w-[135px] px-2.5 py-2.5">Parcelas</th>
                  <th className="sticky right-0 z-10 whitespace-nowrap bg-slate-100 px-2 py-2.5 text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.12)]">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredClients.length > 0 ? (
                  filteredClients.map((client, idx) => (
                    <SpreadsheetRow
                      key={client.id}
                      index={idx + 1}
                      client={client}
                      trip={trip}
                      isSelected={selectedIds.includes(client.id)}
                      onToggleSelect={() =>
                        setSelectedIds((prev) =>
                          prev.includes(client.id)
                            ? prev.filter((id) => id !== client.id)
                            : [...prev, client.id]
                        )
                      }
                      onSetStatus={(code) => handleSetExcelStatus(client.id, code)}
                      onUpdateClient={(updater, msg) => updateSingleClient(client.id, updater, msg)}
                      onAddInstallment={(amt, dt, note) =>
                        handleAddInstallment(client.id, amt, dt, note)
                      }
                      onDeleteInstallment={(payId) => handleDeleteInstallment(client.id, payId)}
                      onLinkClient={(targetId, rel) => handleLinkInTrip(client.id, targetId, rel)}
                      onUnlinkClient={(targetId) => handleUnlinkInTrip(client.id, targetId)}
                      onOpenDrawer={() => setDrawerClientId(client.id)}
                      onRemove={() => handleRemoveClient(client.id)}
                    />
                  ))
                ) : (
                  <tr>
                    <td colSpan={10} className="py-14 text-center text-muted-foreground">
                      <p className="font-semibold text-slate-700">
                        Nenhum passageiro encontrado neste filtro.
                      </p>
                      <p className="mt-1 text-xs">
                        Use a barra de busca acima para incluir clientes em 1 clique.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* MODO GRUPOS / FAMÍLIAS */
          <div className="p-4 space-y-3">
            {connectedGroups.length > 0 ? (
              connectedGroups.map((group, gIdx) => {
                const groupTotal = group.reduce((sum, c) => sum + getClientTotalValue(c, trip), 0);
                const groupPaid = group.reduce((sum, c) => sum + getClientAmountPaid(c), 0);
                const groupBalance = Math.max(0, groupTotal - groupPaid);
                const firstTag = group.find((c) => c.groupTag)?.groupTag;
                const firstColor = group.find((c) => c.groupColor)?.groupColor;
                const colorStyle = firstColor ? GROUP_COLOR_STYLES[firstColor] : null;

                return (
                  <div key={gIdx} className="rounded-xl border bg-white overflow-hidden shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-3 border-b">
                      <div className="flex items-center gap-2.5">
                        {firstTag ? (
                          <span
                            className={cn(
                              'rounded-md border px-2 py-0.5 text-xs font-extrabold',
                              colorStyle
                                ? `${colorStyle.bg} ${colorStyle.text} ${colorStyle.border}`
                                : 'bg-slate-200 text-slate-800'
                            )}
                          >
                            Grupo {firstTag}
                          </span>
                        ) : (
                          <Badge variant="outline" className="text-xs">
                            {group.length > 1 ? `Família (${group.length})` : 'Individual'}
                          </Badge>
                        )}
                        <span className="font-bold text-slate-900">
                          {group.length > 1
                            ? `${group[0].name} e mais ${group.length - 1}`
                            : group[0].name}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        <span className="tabular-nums text-slate-600">
                          Pago: <strong className="text-emerald-700">{formatCurrency(groupPaid)}</strong> /{' '}
                          {formatCurrency(groupTotal)}
                        </span>
                        <span
                          className={cn(
                            'font-extrabold tabular-nums',
                            groupBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                          )}
                        >
                          {groupBalance > 0 ? `Falta ${formatCurrency(groupBalance)}` : 'QUITADO'}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs bg-white"
                          onClick={() => generatePaymentReceiptPdf(trip, group)}
                        >
                          <FileText className="mr-1.5 h-3.5 w-3.5" />
                          {group.length > 1 ? 'Recibo da Família' : 'Recibo'}
                        </Button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <tbody className="divide-y divide-slate-100">
                          {group.map((client, idx) => (
                            <SpreadsheetRow
                              key={client.id}
                              index={idx + 1}
                              client={client}
                              trip={trip}
                              isSelected={selectedIds.includes(client.id)}
                              onToggleSelect={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(client.id)
                                    ? prev.filter((id) => id !== client.id)
                                    : [...prev, client.id]
                                )
                              }
                              onSetStatus={(code) => handleSetExcelStatus(client.id, code)}
                              onUpdateClient={(updater, msg) =>
                                updateSingleClient(client.id, updater, msg)
                              }
                              onAddInstallment={(amt, dt, note) =>
                                handleAddInstallment(client.id, amt, dt, note)
                              }
                              onDeleteInstallment={(payId) =>
                                handleDeleteInstallment(client.id, payId)
                              }
                              onLinkClient={(targetId, rel) =>
                                handleLinkInTrip(client.id, targetId, rel)
                              }
                              onUnlinkClient={(targetId) =>
                                handleUnlinkInTrip(client.id, targetId)
                              }
                              onOpenDrawer={() => setDrawerClientId(client.id)}
                              onRemove={() => handleRemoveClient(client.id)}
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center text-muted-foreground">
                Nenhum passageiro encontrado neste filtro.
              </div>
            )}
          </div>
        )}
      </div>

      {/* BARRA FLUTUANTE DE AÇÕES EM LOTE */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-white shadow-2xl">
          <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 mr-1">
            {selectedIds.length} selecionado(s)
          </span>

          {selectedIds.length >= 2 && (
            <Button
              size="sm"
              variant="secondary"
              className="h-8 text-xs font-bold"
              onClick={handleBulkGroup}
            >
              <Users className="mr-1.5 h-3.5 w-3.5" />
              Agrupar Juntos
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="secondary" className="h-8 text-xs font-bold">
                Status
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => handleBulkStatus('C')}>Confirmado (C)</DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleBulkStatus('R')}>Reservado (R)</DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleBulkStatus('I')}>Interessado (I)</DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleBulkStatus('X')}>Cancelado (X)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {(trip.buses || []).length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="secondary" className="h-8 text-xs font-bold">
                  Ônibus
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => handleBulkBus('unassigned')}>Sem ônibus</DropdownMenuItem>
                {(trip.buses || []).map((b) => (
                  <DropdownMenuItem key={b.id} onClick={() => handleBulkBus(b.id)}>
                    {b.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <Button
            size="sm"
            variant="secondary"
            className="h-8 text-xs font-bold"
            onClick={handleBulkReceipt}
          >
            <FileText className="mr-1.5 h-3.5 w-3.5" />
            Recibo PDF
          </Button>

          <Button
            size="sm"
            variant="ghost"
            className="h-8 text-xs text-slate-300 hover:text-white hover:bg-white/10"
            onClick={() => setSelectedIds([])}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* MODAL DE CADASTRO RÁPIDO DE NOVO CLIENTE */}
      <Dialog open={isNewClientOpen} onOpenChange={setIsNewClientOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              Cadastro Rápido de Cliente
            </DialogTitle>
            <DialogDescription>
              Cadastre os dados essenciais e o cliente já entra automaticamente na base geral e nesta viagem.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5 py-2">
            <div className="space-y-1.5">
              <Label>Nome Completo *</Label>
              <Input
                placeholder="Ex: Maria Aparecida Silva"
                value={newClientForm.name}
                onChange={(e) => setNewClientForm({ ...newClientForm, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>CPF</Label>
                <Input
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                  value={newClientForm.cpf}
                  onChange={(e) =>
                    setNewClientForm({ ...newClientForm, cpf: maskCpfInput(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Data de Nascimento</Label>
                <Input
                  placeholder="DD/MM/AAAA"
                  inputMode="numeric"
                  value={newClientForm.birthDate}
                  onChange={(e) =>
                    setNewClientForm({
                      ...newClientForm,
                      birthDate: maskBirthDateInput(e.target.value),
                    })
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>WhatsApp</Label>
              <Input
                placeholder="(11) 99999-9999"
                inputMode="tel"
                value={newClientForm.whatsapp}
                onChange={(e) =>
                  setNewClientForm({ ...newClientForm, whatsapp: maskPhoneInput(e.target.value) })
                }
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3 bg-slate-50">
              <Label htmlFor="quick-pcd" className="cursor-pointer text-sm">
                PCD / Prioridade de assento?
              </Label>
              <Switch
                id="quick-pcd"
                checked={newClientForm.hasDisability}
                onCheckedChange={(v) => setNewClientForm({ ...newClientForm, hasDisability: v })}
              />
            </div>
            {newClientForm.hasDisability && (
              <Input
                placeholder="Detalhes da necessidade especial..."
                value={newClientForm.disabilityDetails}
                onChange={(e) =>
                  setNewClientForm({ ...newClientForm, disabilityDetails: e.target.value })
                }
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsNewClientOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleQuickCreateClient} disabled={isCreatingClient}>
              {isCreatingClient ? 'Salvando...' : 'Cadastrar e Incluir na Viagem'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DRAWER LATERAL DE DETALHES COMPLETOS DO PASSAGEIRO */}
      <PassengerDetailSheet
        client={drawerClient}
        trip={trip}
        onClose={() => setDrawerClientId(null)}
        onUpdateClient={async (updater, msg) => {
          if (drawerClient) await updateSingleClient(drawerClient.id, updater, msg);
        }}
        onAddInstallment={async (amt, dt, note) => {
          if (drawerClient) await handleAddInstallment(drawerClient.id, amt, dt, note);
        }}
        onDeleteInstallment={async (payId) => {
          if (drawerClient) await handleDeleteInstallment(drawerClient.id, payId);
        }}
        onLinkClient={async (targetId, rel) => {
          if (drawerClient) await handleLinkInTrip(drawerClient.id, targetId, rel);
        }}
        onUnlinkClient={async (targetId) => {
          if (drawerClient) await handleUnlinkInTrip(drawerClient.id, targetId);
        }}
        onRemove={async () => {
          if (drawerClient) await handleRemoveClient(drawerClient.id);
        }}
      />
    </div>
  );
}

// =============================================================================
// LINHA DA PLANILHA (COM POPOVERS DE 1 CLIQUE PARA ZERO ATRITO)
// =============================================================================

interface SpreadsheetRowProps {
  index: number;
  client: TripClient;
  trip: Trip;
  isSelected: boolean;
  onToggleSelect: () => void;
  onSetStatus: (code: 'C' | 'R' | 'I' | 'G' | 'X') => Promise<void>;
  onUpdateClient: (updater: (c: TripClient) => TripClient, toastMsg?: string) => Promise<void>;
  onAddInstallment: (amount: number, date: Date, note?: string) => Promise<void>;
  onDeleteInstallment: (paymentId: string) => Promise<void>;
  onLinkClient: (targetId: string, relationship: string) => Promise<void>;
  onUnlinkClient: (targetId: string) => Promise<void>;
  onOpenDrawer: () => void;
  onRemove: () => Promise<void>;
}

function SpreadsheetRow({
  index,
  client,
  trip,
  isSelected,
  onToggleSelect,
  onSetStatus,
  onUpdateClient,
  onAddInstallment,
  onDeleteInstallment,
  onLinkClient,
  onUnlinkClient,
  onOpenDrawer,
  onRemove,
}: SpreadsheetRowProps) {
  const statusCode = getExcelStatusCode(client);
  const statusMeta = STATUS_BADGE_MAP[statusCode];
  const age = calculateAge(client.birthDate);
  const totalValue = getClientTotalValue(client, trip);
  const amountPaid = getClientAmountPaid(client);
  const balance = getClientBalance(client, trip);
  const hotelVal = getClientHotelValue(client, trip);
  const insCharged = getClientInsuranceCharged(client, trip);
  const insCost = getClientInsuranceCost(client);
  const busName = trip.buses?.find((b) => b.id === client.busId)?.name;
  const tripPayments = (client.payments || []).filter((p) => p.type !== 'insurance');
  const groupStyle = client.groupColor ? GROUP_COLOR_STYLES[client.groupColor] : null;

  // Popover estados locais
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState<Date | undefined>(new Date());
  const [payNotesDraft, setPayNotesDraft] = useState(client.paymentNotes || '');
  const payInputRef = useRef<HTMLInputElement>(null);

  const [priceOpen, setPriceOpen] = useState(false);
  const [customPriceDraft, setCustomPriceDraft] = useState(
    client.customValue !== undefined ? String(client.customValue) : ''
  );
  const [discountDraft, setDiscountDraft] = useState(String(client.discount || 0));

  const [hotelOpen, setHotelOpen] = useState(false);
  const [hotelDraft, setHotelDraft] = useState(String(hotelVal));

  const [insOpen, setInsOpen] = useState(false);
  const [insChargeDraft, setInsChargeDraft] = useState(String(insCharged));
  const [insCostDraft, setInsCostDraft] = useState(String(insCost));

  const [groupOpen, setGroupOpen] = useState(false);
  const [groupTagDraft, setGroupTagDraft] = useState(client.groupTag || '');
  const [groupColorDraft, setGroupColorDraft] = useState<GroupColor>(client.groupColor || 'sky');
  const [boardingDraft, setBoardingDraft] = useState(client.boardingPoint || '');
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkRel, setLinkRel] = useState('Cônjuge');

  const [statusOpen, setStatusOpen] = useState(false);

  const otherTripPassengers = useMemo(
    () =>
      (trip.clients || [])
        .filter((other) => other.id !== client.id)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [trip.clients, client.id]
  );

  const linkedInTrip = useMemo(() => {
    const tripIds = new Set(trip.clients.map((c) => c.id));
    return (client.linkedClients || [])
      .filter((l) => tripIds.has(l.clientId))
      .map((l) => ({
        ...l,
        name: trip.clients.find((c) => c.id === l.clientId)?.name || 'Cliente',
      }));
  }, [client.linkedClients, trip.clients]);

  const submitQuickPayment = async () => {
    const num = parseFloat(payAmount);
    if (isNaN(num) || num <= 0) return;
    await onAddInstallment(num, payDate || new Date());
    setPayAmount('');
    // Mantém o formulário aberto, atualizado e preservando a data selecionada
    setTimeout(() => payInputRef.current?.focus(), 0);
  };

  return (
    <tr
      className={cn(
        'group transition-colors hover:bg-slate-50/90',
        statusCode === 'X' && 'opacity-55 bg-rose-50/20',
        isSelected && 'bg-primary/5'
      )}
    >
      {/* Checkbox */}
      <td className="px-3 py-2.5 text-center">
        <Checkbox checked={isSelected} onCheckedChange={onToggleSelect} />
      </td>

      {/* Nº */}
      <td className="px-2 py-2.5 text-center text-xs font-bold tabular-nums text-slate-400">
        {index}
      </td>

      {/* Grupo / Família (Coluna I do Excel) */}
      <td className="px-2 py-2.5 text-center">
        <Popover
          open={groupOpen}
          onOpenChange={(open) => {
            if (open) {
              setGroupTagDraft(client.groupTag || '');
              setGroupColorDraft(client.groupColor || 'sky');
              setBoardingDraft(client.boardingPoint || '');
              setLinkTargetId('');
            }
            setGroupOpen(open);
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'inline-flex min-w-[42px] items-center justify-center gap-1 rounded-md border px-2 py-1 text-xs font-extrabold transition-all',
                client.groupTag
                  ? groupStyle
                    ? `${groupStyle.bg} ${groupStyle.text} ${groupStyle.border}`
                    : 'bg-slate-200 text-slate-800 border-slate-300'
                  : 'border-dashed border-slate-200 text-slate-400 hover:border-primary hover:text-primary'
              )}
              title="Definir grupo, cor, embarque ou vincular família"
            >
              {client.groupTag ? client.groupTag : '+'}
              {linkedInTrip.length > 0 && <Link2 className="h-3 w-3 shrink-0 opacity-75" />}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-4 space-y-4" align="start">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Grupo / Família / Embarque
              </p>
              <p className="text-[11px] text-muted-foreground">
                Pessoas com o mesmo grupo/vínculo sentam juntas no ônibus.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px]">Nº ou Nome do Grupo</Label>
                <Input
                  className="h-8 text-xs"
                  placeholder="Ex: 1, 2, Família Silva"
                  value={groupTagDraft}
                  onChange={(e) => setGroupTagDraft(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Embarque (Opc.)</Label>
                <Input
                  className="h-8 text-xs"
                  placeholder="Ex: Praça, Terminal"
                  value={boardingDraft}
                  onChange={(e) => setBoardingDraft(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px]">Cor de Identificação</Label>
              <div className="flex flex-wrap gap-1.5">
                {GROUP_COLOR_KEYS.map((colorKey) => {
                  const st = GROUP_COLOR_STYLES[colorKey];
                  return (
                    <button
                      type="button"
                      key={colorKey}
                      onClick={() => setGroupColorDraft(colorKey)}
                      className={cn(
                        'h-6 w-6 rounded-full border-2 transition-transform',
                        st.dot,
                        groupColorDraft === colorKey
                          ? 'scale-110 border-slate-900 ring-2 ring-slate-300'
                          : 'border-white'
                      )}
                      title={st.label}
                    />
                  );
                })}
              </div>
            </div>

            <Button
              size="sm"
              className="w-full h-8 text-xs"
              onClick={async () => {
                await onUpdateClient(
                  (c) => ({
                    ...c,
                    groupTag: groupTagDraft.trim() || undefined,
                    groupColor: groupTagDraft.trim() ? groupColorDraft : undefined,
                    boardingPoint: boardingDraft.trim() || undefined,
                  }),
                  'Grupo atualizado'
                );
                setGroupOpen(false);
              }}
            >
              Salvar Grupo
            </Button>

            <Separator />

            {/* Relacionamento direto com outros passageiros da viagem */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase text-slate-600 flex items-center gap-1">
                <Link2 className="h-3 w-3" /> Vínculos Familiares / Acompanhantes
              </p>

              {linkedInTrip.length > 0 && (
                <div className="space-y-1">
                  {linkedInTrip.map((l) => (
                    <div
                      key={l.clientId}
                      className="flex items-center justify-between rounded-md bg-slate-50 border px-2 py-1 text-xs"
                    >
                      <span className="truncate pr-2">
                        <strong>{l.name}</strong> ({l.relationship})
                      </span>
                      <button
                        type="button"
                        onClick={() => onUnlinkClient(l.clientId)}
                        className="text-rose-600 hover:text-rose-800"
                        title="Desvincular"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-1.5">
                <Select value={linkTargetId} onValueChange={setLinkTargetId}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Vincular com passageiro desta viagem..." />
                  </SelectTrigger>
                  <SelectContent>
                    {otherTripPassengers.map((other) => (
                      <SelectItem key={other.id} value={other.id}>
                        {other.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="flex gap-1.5">
                  <Select value={linkRel} onValueChange={setLinkRel}>
                    <SelectTrigger className="h-8 text-xs flex-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RELATIONSHIP_OPTIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-8 text-xs"
                    disabled={!linkTargetId}
                    onClick={async () => {
                      if (!linkTargetId) return;
                      await onLinkClient(linkTargetId, linkRel);
                      setLinkTargetId('');
                    }}
                  >
                    Vincular
                  </Button>
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </td>

      {/* Status (C / R / I / G / X) */}
      <td className="px-2 py-2.5 text-center">
        <Popover open={statusOpen} onOpenChange={setStatusOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-md border text-xs font-extrabold transition-all',
                statusMeta.className
              )}
              title={`${statusMeta.label} — clique para alterar`}
            >
              {statusMeta.short}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-48 p-1.5 space-y-1" align="start">
            {(['C', 'R', 'I', 'G', 'X'] as const).map((code) => {
              const m = STATUS_BADGE_MAP[code];
              return (
                <button
                  key={code}
                  type="button"
                  onClick={async () => {
                    await onSetStatus(code);
                    setStatusOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100',
                    statusCode === code && 'bg-slate-100 ring-1 ring-slate-300'
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-5 w-5 items-center justify-center rounded border text-[10px] font-extrabold',
                      m.className
                    )}
                  >
                    {m.short}
                  </span>
                  <span>{m.label}</span>
                  {statusCode === code && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>
      </td>

      {/* Passageiro */}
      <td className="px-3 py-2.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={onOpenDrawer}
              className="text-left font-bold text-slate-900 hover:text-primary hover:underline leading-tight"
            >
              {client.name}
            </button>
            {age !== null && (
              <span
                className={cn(
                  'rounded px-1.5 py-0.2 text-[10px] font-bold tabular-nums',
                  client.isHalfPrice
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-slate-100 text-slate-600'
                )}
              >
                {age}a{client.isHalfPrice ? ' • Meia' : ''}
              </span>
            )}
            {client.hasDisability && (
              <span
                className="inline-flex items-center rounded bg-blue-100 px-1 py-0.5 text-[10px] font-bold text-blue-700"
                title={client.disabilityDetails || 'PCD'}
              >
                <Accessibility className="h-3 w-3" />
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
            {client.cpf && <span className="font-code">{formatCpf(client.cpf)}</span>}
            {client.birthDate && <span>DN {formatBirthDate(client.birthDate)}</span>}
            {(busName || client.seatNumber) && (
              <span className="inline-flex items-center gap-1 font-semibold text-primary">
                <BusIcon className="h-3 w-3" />
                {busName || 'Ônibus'}
                {client.seatNumber ? ` • Polt. ${client.seatNumber}` : ''}
              </span>
            )}
            {client.boardingPoint && (
              <span className="text-slate-600">• Emb: {client.boardingPoint}</span>
            )}
            {client.paymentNotes && (
              <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 text-amber-800 font-medium border border-amber-200">
                <MessageSquare className="h-2.5 w-2.5" />
                {client.paymentNotes}
              </span>
            )}
          </div>
        </div>
      </td>

      {/* Saldo Viagem (Coluna I do Excel) + Customização de Preço em 1 clique */}
      <td className="px-2 py-2.5 text-right">
        <Popover
          open={priceOpen}
          onOpenChange={(open) => {
            if (open) {
              setCustomPriceDraft(
                client.customValue !== undefined ? String(client.customValue) : ''
              );
              setDiscountDraft(String(client.discount || 0));
            }
            setPriceOpen(open);
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className="w-full rounded-md px-2 py-1 text-right hover:bg-slate-100 transition-colors"
              title="Clique para ajustar valor (Inteira, Criança, Desconto ou Valor Personalizado)"
            >
              {client.isCourtesy ? (
                <span className="inline-block rounded bg-violet-100 px-2 py-0.5 text-xs font-extrabold text-violet-800">
                  GRÁTIS
                </span>
              ) : statusCode === 'X' ? (
                <span className="text-xs font-semibold text-slate-400">Cancelado</span>
              ) : balance <= 0.01 ? (
                <div>
                  <span className="inline-block rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800">
                    QUITADO
                  </span>
                  <span className="block text-[10px] tabular-nums text-muted-foreground mt-0.5">
                    {formatCurrency(totalValue)}
                  </span>
                </div>
              ) : (
                <div>
                  <span className="block text-sm font-extrabold tabular-nums text-rose-700">
                    {formatCurrency(balance)}
                  </span>
                  <span className="block text-[10px] tabular-nums text-muted-foreground">
                    Pago {formatCurrency(amountPaid)} / {formatCurrency(totalValue)}
                  </span>
                </div>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-4 space-y-3" align="end">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Valor da Passagem — {client.name.split(' ')[0]}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant={!client.isHalfPrice && !client.isCourtesy && client.customValue === undefined ? 'default' : 'outline'}
                className="h-8 text-xs"
                onClick={async () => {
                  await onUpdateClient((c) => ({
                    ...c,
                    isHalfPrice: false,
                    isCourtesy: false,
                    customValue: undefined,
                  }));
                  setPriceOpen(false);
                }}
              >
                Adulto ({formatCurrency(trip.estimatedValue)})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={client.isHalfPrice && !client.isCourtesy && client.customValue === undefined ? 'default' : 'outline'}
                className="h-8 text-xs"
                onClick={async () => {
                  await onUpdateClient((c) => ({
                    ...c,
                    isHalfPrice: true,
                    isCourtesy: false,
                    customValue: undefined,
                  }));
                  setPriceOpen(false);
                }}
              >
                Meia ({formatCurrency(trip.halfPriceValue ?? trip.estimatedValue / 2)})
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="space-y-1">
                <Label className="text-[11px]">Desconto (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  className="h-8 text-xs"
                  value={discountDraft}
                  onChange={(e) => setDiscountDraft(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Valor Fixo (Opc.)</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="Sobrepõe"
                  className="h-8 text-xs"
                  value={customPriceDraft}
                  onChange={(e) => setCustomPriceDraft(e.target.value)}
                />
              </div>
            </div>
            <Button
              size="sm"
              className="w-full h-8 text-xs"
              onClick={async () => {
                const disc = parseFloat(discountDraft) || 0;
                const custom =
                  customPriceDraft.trim() !== '' ? parseFloat(customPriceDraft) : undefined;
                await onUpdateClient(
                  (c) => ({
                    ...c,
                    isCourtesy: false,
                    discount: disc,
                    customValue: custom !== undefined && !isNaN(custom) ? custom : undefined,
                  }),
                  'Valor da passagem atualizado'
                );
                setPriceOpen(false);
              }}
            >
              Aplicar Valor
            </Button>
          </PopoverContent>
        </Popover>
      </td>

      {/* Hotel (Coluna J do Excel — editável em 1 clique) */}
      <td className="px-2 py-2.5 text-right">
        <Popover
          open={hotelOpen}
          onOpenChange={(open) => {
            if (open) setHotelDraft(String(hotelVal));
            setHotelOpen(open);
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className="rounded px-2 py-1 text-xs font-semibold tabular-nums text-slate-700 hover:bg-slate-100"
              title="Clique para editar custo do hotel deste passageiro"
            >
              {client.isCourtesy ? (
                <span className="text-violet-600">GRÁTIS</span>
              ) : (
                formatCurrency(hotelVal)
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-3 space-y-2.5" align="end">
            <Label className="text-xs font-bold">Custo Hotel (R$)</Label>
            <Input
              type="number"
              step="0.01"
              className="h-8 text-sm"
              value={hotelDraft}
              onChange={(e) => setHotelDraft(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === 'Enter') {
                  await onUpdateClient(
                    (c) => ({ ...c, hotelValue: parseFloat(hotelDraft) || 0 }),
                    'Hotel atualizado'
                  );
                  setHotelOpen(false);
                }
              }}
            />
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] flex-1"
                onClick={() => setHotelDraft(String(trip.hotelValue || 0))}
              >
                Padrão
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] flex-1"
                onClick={() => setHotelDraft(String((trip.hotelValue || 0) / 2))}
              >
                Meia
              </Button>
            </div>
            <Button
              size="sm"
              className="w-full h-8 text-xs"
              onClick={async () => {
                await onUpdateClient(
                  (c) => ({ ...c, hotelValue: parseFloat(hotelDraft) || 0 }),
                  'Valor de hotel salvo'
                );
                setHotelOpen(false);
              }}
            >
              Salvar
            </Button>
          </PopoverContent>
        </Popover>
      </td>

      {/* Seguro (Colunas N e O do Excel: Cobrado vs Custo Seguradora) */}
      <td className="px-2 py-2.5 text-center">
        <Popover
          open={insOpen}
          onOpenChange={(open) => {
            if (open) {
              const suggested = getSuggestedInsurancePrice(client.birthDate, trip);
              setInsChargeDraft(
                String(
                  client.insuranceValue !== undefined
                    ? client.insuranceValue
                    : client.hasInsurance
                      ? suggested
                      : suggested
                )
              );
              setInsCostDraft(String(client.insuranceCost ?? 0));
            }
            setInsOpen(open);
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'inline-flex flex-col items-center rounded-md border px-2 py-1 text-[11px] font-bold transition-colors',
                client.hasInsurance
                  ? client.insurancePaid
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-amber-300 bg-amber-50 text-amber-800'
                  : insCost > 0
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-dashed border-slate-200 text-slate-400 hover:border-primary hover:text-primary'
              )}
            >
              {client.hasInsurance || insCost > 0 ? (
                <>
                  <span className="flex items-center gap-1 tabular-nums">
                    <ShieldCheck className="h-3 w-3" />
                    {formatCurrency(insCharged)}
                  </span>
                  {insCost > 0 && (
                    <span className="text-[9px] font-medium opacity-80 tabular-nums">
                      Custo {formatCurrency(insCost)}
                    </span>
                  )}
                </>
              ) : (
                <span>+ Seguro</span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-4 space-y-3" align="end">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-extrabold uppercase">Seguro Viagem</Label>
              <Switch
                checked={Boolean(client.hasInsurance)}
                onCheckedChange={(checked) => {
                  const suggested = getSuggestedInsurancePrice(client.birthDate, trip);
                  if (checked) setInsChargeDraft(String(suggested));
                  onUpdateClient((c) => ({
                    ...c,
                    hasInsurance: checked,
                    insuranceValue: checked ? suggested : 0,
                    insurancePaid: checked ? c.insurancePaid : false,
                  }));
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px]">Cobrado Cliente (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  className="h-8 text-xs"
                  value={insChargeDraft}
                  onChange={(e) => setInsChargeDraft(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">
                  Custo {trip.insuranceProviderName || 'Seg.'} (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  className="h-8 text-xs"
                  value={insCostDraft}
                  onChange={(e) => setInsCostDraft(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md bg-slate-50 border px-2.5 py-1.5">
              <Label htmlFor={`ins-paid-${client.id}`} className="text-xs cursor-pointer">
                Cliente já pagou o seguro?
              </Label>
              <Switch
                id={`ins-paid-${client.id}`}
                checked={Boolean(client.insurancePaid)}
                onCheckedChange={(paid) =>
                  onUpdateClient((c) => ({ ...c, hasInsurance: true, insurancePaid: paid }))
                }
              />
            </div>

            <Button
              size="sm"
              className="w-full h-8 text-xs"
              onClick={async () => {
                const charged = parseFloat(insChargeDraft) || 0;
                const cost = parseFloat(insCostDraft) || 0;
                await onUpdateClient(
                  (c) => ({
                    ...c,
                    hasInsurance: charged > 0 || cost > 0 || Boolean(c.hasInsurance),
                    insuranceValue: charged,
                    insuranceCost: cost,
                  }),
                  'Seguro atualizado'
                );
                setInsOpen(false);
              }}
            >
              Salvar Seguro
            </Button>
          </PopoverContent>
        </Popover>
      </td>

      {/* Parcelas lado a lado + Botão rápido "+ R$" */}
      <td className="px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {tripPayments.map((p, pIdx) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 tabular-nums"
              title={`${pIdx + 1}ª Parcela — ${format(parseISO(p.date), 'dd/MM/yyyy')}`}
            >
              <span>{formatCurrency(p.amount)}</span>
              <span className="text-[10px] font-normal text-emerald-700/80">
                {format(parseISO(p.date), 'dd/MM')}
              </span>
            </span>
          ))}

          <Popover
            open={payOpen}
            onOpenChange={(open) => {
              if (open) {
                setPayAmount('');
                if (!payDate) setPayDate(new Date());
                setPayNotesDraft(client.paymentNotes || '');
              }
              setPayOpen(open);
            }}
          >
            <PopoverTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant={balance > 0 && !client.isCourtesy ? 'default' : 'outline'}
                className={cn(
                  'h-7 px-2 text-xs font-bold',
                  balance > 0 && !client.isCourtesy && 'bg-emerald-600 hover:bg-emerald-700'
                )}
              >
                <Plus className="mr-0.5 h-3 w-3" /> R$
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-4 space-y-3" align="end">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase text-slate-700">
                  Lançar Pagamento
                </p>
                {balance > 0.01 ? (
                  <button
                    type="button"
                    onClick={() => setPayAmount(balance.toFixed(2))}
                    className="text-[11px] font-bold text-emerald-700 hover:underline"
                  >
                    Quitar {formatCurrency(balance)}
                  </button>
                ) : (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                    QUITADO
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between rounded-md bg-slate-50 border px-2.5 py-1.5 text-[11px] tabular-nums">
                <span className="text-slate-600">
                  Pago: <strong className="text-emerald-700">{formatCurrency(amountPaid)}</strong>
                </span>
                <span className="text-slate-600">
                  Falta:{' '}
                  <strong className={balance > 0.01 ? 'text-rose-700' : 'text-emerald-700'}>
                    {formatCurrency(Math.max(0, balance))}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Valor (R$)</Label>
                  <Input
                    ref={payInputRef}
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    className="h-9 font-bold"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitQuickPayment()}
                    autoFocus
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Data</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="h-9 w-full justify-start text-xs font-normal px-2.5">
                        <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
                        {payDate ? format(payDate, 'dd/MM/yy') : 'Data'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={payDate}
                        onSelect={(d) => d && setPayDate(d)}
                        locale={ptBR}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                className="w-full h-9 bg-emerald-600 hover:bg-emerald-700 font-bold"
                disabled={!payAmount || parseFloat(payAmount) <= 0}
                onClick={submitQuickPayment}
              >
                <CreditCard className="mr-1.5 h-4 w-4" />
                Registrar Parcela
              </Button>

              {/* Histórico com exclusão rápida */}
              {tripPayments.length > 0 && (
                <div className="space-y-1 border-t pt-2.5">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">
                    Parcelas já lançadas
                  </span>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {tripPayments.map((p, idx) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded bg-slate-50 px-2 py-1 text-xs"
                      >
                        <span className="tabular-nums font-semibold">
                          {idx + 1}ª: {formatCurrency(p.amount)}{' '}
                          <span className="font-normal text-muted-foreground">
                            ({format(parseISO(p.date), 'dd/MM/yyyy')})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteInstallment(p.id)}
                          className="text-rose-600 hover:text-rose-800"
                          title="Excluir parcela"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Observação / combinado de pagamento (como comentários do Excel) */}
              <div className="space-y-1 border-t pt-2.5">
                <Label className="text-[11px] text-muted-foreground">
                  Combinado / Observação (ex: 4x R$ 350 a/c 10/11)
                </Label>
                <div className="flex gap-1.5">
                  <Input
                    className="h-8 text-xs"
                    placeholder="Anote aqui o combinado..."
                    value={payNotesDraft}
                    onChange={(e) => setPayNotesDraft(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-8 text-xs shrink-0"
                    onClick={() =>
                      onUpdateClient(
                        (c) => ({ ...c, paymentNotes: payNotesDraft.trim() || undefined }),
                        'Observação salva'
                      )
                    }
                  >
                    Salvar
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </td>

      {/* Ações rápidas (fixas à direita mesmo em telas menores) */}
      <td
        className={cn(
          'sticky right-0 z-10 px-1.5 py-2 text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.12)] transition-colors',
          isSelected
            ? 'bg-primary/5 group-hover:bg-slate-100'
            : 'bg-white group-hover:bg-slate-50'
        )}
      >
        <div className="flex items-center justify-end gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-slate-600 hover:text-primary"
            title="Emitir Recibo PDF"
            aria-label={`Emitir recibo PDF de ${client.name}`}
            onClick={() => generatePaymentReceiptPdf(trip, [client])}
          >
            <FileText className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-slate-600 hover:text-primary"
            title="Abrir ficha completa do passageiro"
            aria-label={`Abrir ficha de ${client.name}`}
            onClick={onOpenDrawer}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-slate-400 hover:text-destructive"
                title="Remover da viagem"
                aria-label={`Remover ${client.name} da viagem`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remover passageiro da viagem?</AlertDialogTitle>
                <AlertDialogDescription>
                  <strong>{client.name}</strong> será removido desta viagem (o cadastro global dele em Clientes continua salvo).
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={onRemove}
                  className="bg-destructive text-destructive-foreground"
                >
                  Remover
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </td>
    </tr>
  );
}

// =============================================================================
// PAINEL LATERAL COMPLETO (SHEET) PARA EDIÇÃO AVANÇADA DE UM PASSAGEIRO
// =============================================================================

interface PassengerDetailSheetProps {
  client: TripClient | null;
  trip: Trip;
  onClose: () => void;
  onUpdateClient: (updater: (c: TripClient) => TripClient, toastMsg?: string) => Promise<void>;
  onAddInstallment: (amount: number, date: Date, note?: string) => Promise<void>;
  onDeleteInstallment: (paymentId: string) => Promise<void>;
  onLinkClient: (targetId: string, relationship: string) => Promise<void>;
  onUnlinkClient: (targetId: string) => Promise<void>;
  onRemove: () => Promise<void>;
}

function PassengerDetailSheet({
  client,
  trip,
  onClose,
  onUpdateClient,
  onAddInstallment,
  onDeleteInstallment,
  onLinkClient,
  onUnlinkClient,
  onRemove,
}: PassengerDetailSheetProps) {
  const [newPayAmt, setNewPayAmt] = useState('');
  const [newPayDate, setNewPayDate] = useState<Date | undefined>(new Date());
  const [seatInput, setSeatInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [linkTarget, setLinkTarget] = useState('');
  const [linkRel, setLinkRel] = useState('Cônjuge');

  const clientId = client?.id;
  const clientSeatNumber = client?.seatNumber;
  const clientPaymentNotes = client?.paymentNotes;

  useEffect(() => {
    if (clientId) {
      setSeatInput(clientSeatNumber ? String(clientSeatNumber) : '');
      setNotesInput(clientPaymentNotes || '');
    }
  }, [clientId, clientSeatNumber, clientPaymentNotes]);

  useEffect(() => {
    setNewPayAmt('');
    setLinkTarget('');
  }, [clientId]);

  if (!client) return null;

  const totalValue = getClientTotalValue(client, trip);
  const paid = getClientAmountPaid(client);
  const balance = getClientBalance(client, trip);
  const age = calculateAge(client.birthDate);
  const payments = (client.payments || []).filter((p) => p.type !== 'insurance');
  const otherPassengers = trip.clients
    .filter((c) => c.id !== client.id)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  return (
    <Sheet open={Boolean(client)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="border-b pb-4">
          <SheetTitle className="text-xl font-extrabold text-slate-900">
            {client.name}
          </SheetTitle>
          <SheetDescription className="flex flex-wrap gap-2 text-xs">
            {client.cpf && <span>CPF: {formatCpf(client.cpf)}</span>}
            {client.birthDate && <span>• DN: {formatBirthDate(client.birthDate)}</span>}
            {age !== null && <span>({age} anos)</span>}
            {client.whatsapp && <span>• WhatsApp: {formatPhone(client.whatsapp)}</span>}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 py-5">
          {/* Resumo Financeiro */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border bg-slate-50 p-3 text-center">
              <span className="block text-[10px] font-bold uppercase text-muted-foreground">Total</span>
              <span className="text-sm font-extrabold tabular-nums">
                {client.isCourtesy ? 'GRÁTIS' : formatCurrency(totalValue)}
              </span>
            </div>
            <div className="rounded-lg border bg-emerald-50 p-3 text-center">
              <span className="block text-[10px] font-bold uppercase text-emerald-700">Pago</span>
              <span className="text-sm font-extrabold tabular-nums text-emerald-800">
                {formatCurrency(paid)}
              </span>
            </div>
            <div className="rounded-lg border bg-rose-50 p-3 text-center">
              <span className="block text-[10px] font-bold uppercase text-rose-700">Saldo</span>
              <span className="text-sm font-extrabold tabular-nums text-rose-800">
                {formatCurrency(Math.max(0, balance))}
              </span>
            </div>
          </div>

          {/* Ônibus & Poltrona */}
          <div className="space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Ônibus, Poltrona e Reserva
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Veículo</Label>
                <Select
                  value={client.busId || 'unassigned'}
                  onValueChange={(val) =>
                    onUpdateClient(
                      (c) => ({
                        ...c,
                        busId: val === 'unassigned' ? undefined : val,
                        seatNumber: undefined,
                      }),
                      'Veículo alterado'
                    )
                  }
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Sem ônibus</SelectItem>
                    {(trip.buses || []).map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Poltrona Fixa (vazio = auto)</Label>
                <div className="flex gap-1.5">
                  <Input
                    type="number"
                    className="h-9 text-xs"
                    placeholder="Auto"
                    value={seatInput}
                    onChange={(e) => setSeatInput(e.target.value)}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-9 text-xs"
                    onClick={() => {
                      const num = seatInput.trim() === '' ? undefined : parseInt(seatInput, 10);
                      onUpdateClient(
                        (c) => ({ ...c, seatNumber: num && num > 0 ? num : undefined }),
                        'Poltrona atualizada'
                      );
                    }}
                  >
                    OK
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Pagamentos */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Lançar Parcela
              </h4>
              {balance > 0.01 && (
                <button
                  type="button"
                  className="text-xs font-bold text-emerald-700 hover:underline"
                  onClick={() => setNewPayAmt(balance.toFixed(2))}
                >
                  Preencher saldo ({formatCurrency(balance)})
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <Input
                type="number"
                step="0.01"
                placeholder="Valor R$"
                value={newPayAmt}
                onChange={(e) => setNewPayAmt(e.target.value)}
                className="flex-1"
              />
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-28 text-xs">
                    {newPayDate ? format(newPayDate, 'dd/MM/yy') : 'Data'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="single"
                    selected={newPayDate}
                    onSelect={setNewPayDate}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700"
                disabled={!newPayAmt || parseFloat(newPayAmt) <= 0}
                onClick={async () => {
                  await onAddInstallment(parseFloat(newPayAmt), newPayDate || new Date());
                  setNewPayAmt('');
                }}
              >
                Lançar
              </Button>
            </div>

            {payments.length > 0 && (
              <div className="rounded-lg border divide-y">
                {payments.map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span>
                      <strong>{idx + 1}ª Parcela:</strong> {formatCurrency(p.amount)} em{' '}
                      {format(parseISO(p.date), 'dd/MM/yyyy')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteInstallment(p.id)}
                      className="text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs">Combinado / Observações de Pagamento</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Ex: 4x R$ 350 a/c 10/11/2026"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    onUpdateClient(
                      (c) => ({ ...c, paymentNotes: notesInput.trim() || undefined }),
                      'Combinado salvo'
                    )
                  }
                >
                  Salvar
                </Button>
              </div>
            </div>
          </div>

          <Separator />

          {/* Relacionamentos */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Relacionamento com outros Passageiros
            </h4>
            {(client.linkedClients || []).length > 0 && (
              <div className="space-y-1.5">
                {(client.linkedClients || []).map((l) => {
                  const person = trip.clients.find((c) => c.id === l.clientId);
                  if (!person) return null;
                  return (
                    <div
                      key={l.clientId}
                      className="flex items-center justify-between rounded-md border bg-slate-50 px-3 py-1.5 text-xs"
                    >
                      <span>
                        <strong>{person.name}</strong> — {l.relationship}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUnlinkClient(l.clientId)}
                        className="text-rose-600 hover:text-rose-800"
                      >
                        Remover
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex gap-2">
              <Select value={linkTarget} onValueChange={setLinkTarget}>
                <SelectTrigger className="h-9 text-xs flex-1">
                  <SelectValue placeholder="Escolher acompanhante..." />
                </SelectTrigger>
                <SelectContent>
                  {otherPassengers.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={linkRel} onValueChange={setLinkRel}>
                <SelectTrigger className="h-9 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RELATIONSHIP_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                className="h-9"
                disabled={!linkTarget}
                onClick={async () => {
                  await onLinkClient(linkTarget, linkRel);
                  setLinkTarget('');
                }}
              >
                +
              </Button>
            </div>
          </div>

          <Separator />

          {/* Rodapé de Ações */}
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              variant="outline"
              onClick={() => generatePaymentReceiptPdf(trip, [client])}
            >
              <FileText className="mr-2 h-4 w-4" />
              Gerar Recibo PDF
            </Button>
            <Button variant="destructive" onClick={onRemove}>
              <Trash2 className="mr-2 h-4 w-4" />
              Remover da Viagem
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
