import { differenceInCalendarDays, differenceInYears, parse, parseISO, startOfToday } from 'date-fns';
import type {
  Bus,
  Client,
  GroupColor,
  InsuranceTier,
  OtherCost,
  PaymentStatus,
  ReservationStatus,
  Trip,
  TripClient,
  TripPartner,
} from './types';

// --- GROUP COLORS PALETTE (inspirado nas cores de grupo da planilha FGC) ---

export const GROUP_COLOR_STYLES: Record<
  GroupColor,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  sky: {
    label: 'Azul',
    bg: 'bg-sky-100',
    text: 'text-sky-800',
    border: 'border-sky-300',
    dot: 'bg-sky-500',
  },
  emerald: {
    label: 'Verde',
    bg: 'bg-emerald-100',
    text: 'text-emerald-800',
    border: 'border-emerald-300',
    dot: 'bg-emerald-500',
  },
  rose: {
    label: 'Rosa',
    bg: 'bg-rose-100',
    text: 'text-rose-800',
    border: 'border-rose-300',
    dot: 'bg-rose-500',
  },
  amber: {
    label: 'Amarelo',
    bg: 'bg-amber-100',
    text: 'text-amber-900',
    border: 'border-amber-300',
    dot: 'bg-amber-500',
  },
  violet: {
    label: 'Roxo',
    bg: 'bg-violet-100',
    text: 'text-violet-800',
    border: 'border-violet-300',
    dot: 'bg-violet-500',
  },
  orange: {
    label: 'Laranja',
    bg: 'bg-orange-100',
    text: 'text-orange-800',
    border: 'border-orange-300',
    dot: 'bg-orange-500',
  },
  teal: {
    label: 'Turquesa',
    bg: 'bg-teal-100',
    text: 'text-teal-800',
    border: 'border-teal-300',
    dot: 'bg-teal-500',
  },
  slate: {
    label: 'Cinza',
    bg: 'bg-slate-200',
    text: 'text-slate-800',
    border: 'border-slate-400',
    dot: 'bg-slate-600',
  },
};

export const GROUP_COLOR_KEYS: GroupColor[] = [
  'sky',
  'emerald',
  'rose',
  'amber',
  'violet',
  'orange',
  'teal',
  'slate',
];

export const DEFAULT_INSURANCE_TIERS: InsuranceTier[] = [
  { id: 'tier-64', label: 'Até 64 anos', maxAge: 64, price: 52 },
  { id: 'tier-85', label: '65 a 85 anos', maxAge: 85, price: 57 },
];

// --- DATE & AGE HELPERS ---

/**
 * Converte string de data de nascimento em Date (aceita DDMMYYYY, DD/MM/YYYY ou YYYY-MM-DD).
 */
export function parseBirthDate(birthDate?: string): Date | null {
  if (!birthDate) return null;
  const trimmed = birthDate.trim();
  if (!trimmed) return null;

  if (/^\d{8}$/.test(trimmed)) {
    const formatted = `${trimmed.slice(0, 2)}/${trimmed.slice(2, 4)}/${trimmed.slice(4, 8)}`;
    const parsed = parse(formatted, 'dd/MM/yyyy', new Date());
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 1900 && parsed.getFullYear() <= 2100) {
      return parsed;
    }
  }

  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) {
    const parsed = parse(trimmed, 'dd/MM/yyyy', new Date());
    if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 1900 && parsed.getFullYear() <= 2100) {
      return parsed;
    }
  }

  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const parsed = parseISO(trimmed);
    if (!isNaN(parsed.getTime())) return parsed;
  }

  return null;
}

/**
 * Calcula a idade atual (ou na data de referência) a partir da data de nascimento.
 */
export function calculateAge(birthDate?: string, referenceDate: Date = new Date()): number | null {
  const parsed = parseBirthDate(birthDate);
  if (!parsed) return null;
  const age = differenceInYears(referenceDate, parsed);
  return age >= 0 && age < 130 ? age : null;
}

/**
 * Converte com segurança strings ISO/Date para Date, retornando null se inválida.
 */
export function safeParseDate(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Retorna dias faltantes até o início da viagem (negativo se já passou).
 */
export function getDaysUntilTrip(startDate?: string): number | null {
  const start = safeParseDate(startDate);
  if (!start) return null;
  return differenceInCalendarDays(start, startOfToday());
}

// --- STATUS HELPERS ---

export function isActiveOccupancyStatus(status?: ReservationStatus): boolean {
  return !status || status === 'Confirmado' || status === 'Reservado';
}

export function isConfirmedStatus(status?: ReservationStatus): boolean {
  return !status || status === 'Confirmado';
}

/**
 * Indica se o passageiro deve ocupar assento no ônibus (Confirmados e Cortesias não canceladas).
 */
export function isBusSeatedStatus(
  client: Pick<TripClient, 'reservationStatus' | 'isCourtesy'>
): boolean {
  if (client.reservationStatus === 'Cancelado') return false;
  return Boolean(client.isCourtesy) || isConfirmedStatus(client.reservationStatus);
}

/**
 * Código curto estilo planilha Excel do pai:
 * G = Cortesia, C = Confirmado, R = Reservado, I = Interessado/Lista de espera, X = Cancelado
 */
export function getExcelStatusCode(client: TripClient): 'G' | 'C' | 'R' | 'I' | 'X' {
  if (client.reservationStatus === 'Cancelado') return 'X';
  if (client.isCourtesy) return 'G';
  if (client.reservationStatus === 'Reservado') return 'R';
  if (client.reservationStatus === 'Lista de espera') return 'I';
  return 'C';
}

// --- CLIENT PRICING & FINANCIAL HELPERS ---

/**
 * Verifica se o passageiro se enquadra em tarifa criança/meia.
 * Se `isHalfPrice` estiver explicitamente marcado, respeita.
 * Caso contrário, se a viagem definir `childAgeLimit` e o cliente tiver idade <= limite, considera criança.
 */
export function isChildByAge(birthDate: string | undefined, trip: Pick<Trip, 'childAgeLimit'>): boolean {
  if (trip.childAgeLimit === undefined || trip.childAgeLimit <= 0) return false;
  const age = calculateAge(birthDate);
  return age !== null && age <= trip.childAgeLimit;
}

/**
 * Calcula o valor final da passagem para um cliente na viagem.
 * Ordem de prioridade:
 * 1. Cortesia -> 0
 * 2. Valor personalizado (`customValue`) -> customValue (menos desconto, se houver)
 * 3. Meia/Criança (`isHalfPrice`) -> halfPriceValue (ou metade do estimatedValue) menos desconto
 * 4. Inteira -> estimatedValue menos desconto
 */
export function getClientTotalValue(client: TripClient, trip: Trip): number {
  if (client.isCourtesy) return 0;
  if (client.reservationStatus === 'Cancelado') return 0;

  let baseValue: number;
  if (client.customValue !== undefined && !isNaN(Number(client.customValue))) {
    baseValue = Number(client.customValue);
  } else if (client.isHalfPrice) {
    baseValue =
      trip.halfPriceValue !== undefined && trip.halfPriceValue > 0
        ? Number(trip.halfPriceValue)
        : Number(trip.estimatedValue || 0) / 2;
  } else {
    baseValue = Number(trip.estimatedValue || 0);
  }

  const discountValue = Number(client.discount || 0);
  return Math.max(0, baseValue - discountValue);
}

/**
 * Calcula o custo do hotel atribuído a um passageiro.
 * Cortesia, Cancelado ou Lista de espera não geram custo de hotel.
 */
export function getClientHotelValue(client: TripClient, trip: Trip): number {
  if (client.isCourtesy || !isActiveOccupancyStatus(client.reservationStatus)) {
    return 0;
  }
  if (client.hotelValue !== undefined && !isNaN(Number(client.hotelValue))) {
    return Math.max(0, Number(client.hotelValue));
  }
  const defaultHotel = Number(trip.hotelValue || 0);
  if (client.isHalfPrice) {
    return trip.childHotelValue !== undefined ? Number(trip.childHotelValue) : defaultHotel / 2;
  }
  return defaultHotel;
}

/**
 * Retorna o total já pago pelo passageiro referente à viagem (excluindo pagamentos marcados como seguro).
 */
export function getClientAmountPaid(client: TripClient): number {
  return (client.payments || [])
    .filter((p) => p.type !== 'insurance')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);
}

/**
 * Saldo devedor do passageiro na viagem (Valor Total - Valor Pago).
 */
export function getClientBalance(client: TripClient, trip: Trip): number {
  if (client.isCourtesy || client.reservationStatus === 'Cancelado') return 0;
  return getClientTotalValue(client, trip) - getClientAmountPaid(client);
}

/**
 * Sugere o valor do seguro com base nas faixas etárias configuradas na viagem (ou insuranceValue padrão).
 */
export function getSuggestedInsurancePrice(birthDate: string | undefined, trip: Trip): number {
  const tiers = trip.insuranceTiers && trip.insuranceTiers.length > 0 ? trip.insuranceTiers : null;
  const age = calculateAge(birthDate);

  if (tiers && age !== null) {
    const sorted = [...tiers].sort((a, b) => a.maxAge - b.maxAge);
    const matched = sorted.find((t) => age <= t.maxAge) || sorted[sorted.length - 1];
    if (matched) return Number(matched.price || 0);
  }

  return Number(trip.insuranceValue || 0);
}

/**
 * Valor de seguro cobrado do passageiro.
 */
export function getClientInsuranceCharged(client: TripClient, trip: Trip): number {
  if (!client.hasInsurance) return 0;
  if (client.insuranceValue !== undefined && !isNaN(Number(client.insuranceValue))) {
    return Number(client.insuranceValue);
  }
  return getSuggestedInsurancePrice(client.birthDate, trip);
}

/**
 * Custo real pago à seguradora (Affinity / Porto) para este passageiro.
 */
export function getClientInsuranceCost(client: TripClient): number {
  if (client.insuranceCost !== undefined && !isNaN(Number(client.insuranceCost))) {
    return Number(client.insuranceCost);
  }
  return 0;
}

/**
 * Recalcula o status de pagamento de um passageiro com base no total pago vs valor da passagem.
 */
export function derivePaymentStatus(client: TripClient, trip: Trip): PaymentStatus {
  if (client.isCourtesy) return 'Pago';
  const total = getClientTotalValue(client, trip);
  const paid = getClientAmountPaid(client);
  if (total <= 0 || paid >= total - 0.009) return 'Pago';
  if (client.paymentStatus === 'Atrasado') return 'Atrasado';
  return 'Pendente';
}

// --- COST HELPERS ---

export function getCostPaidAmount(item: { payments?: { amount: number }[] }): number {
  return (item.payments || []).reduce((acc, p) => acc + Number(p.amount || 0), 0);
}

export function getOtherCostTotal(cost: OtherCost, payingConfirmedAndReservedCount: number): number {
  if (cost.isVariable) {
    return Number(cost.unitValue || 0) * payingConfirmedAndReservedCount;
  }
  return Number(cost.cost || 0);
}

// --- CONSOLIDATED TRIP SUMMARY (FONTE ÚNICA DE VERDADE) ---

export interface TripSummary {
  // Vagas
  busCapacity: number;
  confirmedPayingCount: number;
  courtesyCount: number;
  confirmedTotalCount: number; // Confirmados pagantes + Cortesias
  reservedCount: number;
  waitlistCount: number;
  canceledCount: number;
  occupiedSeats: number; // Confirmados + Cortesias + Reservados (ocupam poltrona!)
  availableSeats: number;
  occupancyPercent: number;
  payingForVariableCostsCount: number; // Não cortesia e Confirmado/Reservado

  // Receitas
  expectedRevenue: number; // Apenas confirmados (regra FGC)
  expectedRevenueWithReserved: number; // Confirmados + Reservados
  totalReceivedFromClients: number; // Total pago pelos clientes (viagem)
  totalPendingFromClients: number; // A receber dos confirmados

  // Custos
  totalHotelCost: number;
  totalHotelPaid: number;
  totalPartnerCost: number;
  totalPartnerPaid: number;
  totalOtherCost: number;
  totalOtherCostPaid: number;
  totalOperationalCost: number; // Hotel + Parceiros + Outros Custos
  totalPaidToSuppliers: number;
  pendingToSuppliers: number;

  // Seguro (exatamente como na planilha FGC: Seguro Cobrado vs Custo Seguradora = Dif. Seguro)
  insuredCount: number;
  totalInsuranceCharged: number;
  totalInsuranceReceived: number;
  totalInsuranceProviderCost: number;
  insuranceDifference: number; // Cobrado - Custo Seguradora

  // Resultado Final
  estimatedProfit: number; // Receita Esperada - Custo Operacional + Dif. Seguro
  currentCashBalance: number; // Recebido Viagem - Pago a Fornecedores
  daysUntilTrip: number | null;
}

export function computeTripSummary(trip: Trip): TripSummary {
  const clients = trip.clients || [];

  const confirmedPaying = clients.filter(
    (c) => !c.isCourtesy && isConfirmedStatus(c.reservationStatus)
  );
  const courtesyClients = clients.filter(
    (c) => c.isCourtesy && c.reservationStatus !== 'Cancelado'
  );
  const reservedClients = clients.filter(
    (c) => !c.isCourtesy && c.reservationStatus === 'Reservado'
  );
  const waitlistClients = clients.filter((c) => c.reservationStatus === 'Lista de espera');
  const canceledClients = clients.filter((c) => c.reservationStatus === 'Cancelado');

  const confirmedTotalCount = confirmedPaying.length + courtesyClients.length;
  const occupiedSeats = confirmedTotalCount + reservedClients.length;

  const busCapacity =
    trip.buses && trip.buses.length > 0
      ? trip.buses.reduce((sum, b) => sum + Number(b.capacity || 0), 0)
      : Number(trip.maxReservations || 46);

  const availableSeats = Math.max(0, busCapacity - occupiedSeats);
  const occupancyPercent =
    busCapacity > 0 ? Math.min(100, Math.round((occupiedSeats / busCapacity) * 100)) : 0;

  // Passageiros que geram custo variável / hotel (não cortesia, confirmados ou reservados)
  const payingForVariableCostsCount = confirmedPaying.length + reservedClients.length;

  // Receita Esperada (apenas Confirmados — mantém regra do commit 7ec7dc2)
  const expectedRevenue = confirmedPaying.reduce(
    (sum, c) => sum + getClientTotalValue(c, trip),
    0
  );
  const expectedRevenueWithReserved = [...confirmedPaying, ...reservedClients].reduce(
    (sum, c) => sum + getClientTotalValue(c, trip),
    0
  );

  const totalReceivedFromClients = clients.reduce(
    (sum, c) => sum + getClientAmountPaid(c),
    0
  );

  const totalPendingFromClients = confirmedPaying.reduce(
    (sum, c) => sum + Math.max(0, getClientBalance(c, trip)),
    0
  );

  // Hotel
  const totalHotelCost = clients.reduce((sum, c) => sum + getClientHotelValue(c, trip), 0);
  const totalHotelPaid = getCostPaidAmount({ payments: trip.hotelPayments });

  // Parceiros
  const partners: TripPartner[] = trip.partners || [];
  const totalPartnerCost = partners.reduce((sum, p) => sum + Number(p.cost || 0), 0);
  const totalPartnerPaid = partners.reduce((sum, p) => sum + getCostPaidAmount(p), 0);

  // Outros Custos (Fixos + Variáveis)
  const otherCosts: OtherCost[] = trip.otherCosts || [];
  const totalOtherCost = otherCosts.reduce(
    (sum, c) => sum + getOtherCostTotal(c, payingForVariableCostsCount),
    0
  );
  const totalOtherCostPaid = otherCosts.reduce((sum, c) => sum + getCostPaidAmount(c), 0);

  const totalOperationalCost = totalHotelCost + totalPartnerCost + totalOtherCost;
  const totalPaidToSuppliers = totalHotelPaid + totalPartnerPaid + totalOtherCostPaid;
  const pendingToSuppliers = Math.max(0, totalOperationalCost - totalPaidToSuppliers);

  // Seguro (controlado separadamente + diferença computada no saldo final como na planilha FGC)
  const activeClients = clients.filter((c) => c.reservationStatus !== 'Cancelado');
  const insuredClients = activeClients.filter((c) => c.hasInsurance);
  const totalInsuranceCharged = insuredClients.reduce(
    (sum, c) => sum + getClientInsuranceCharged(c, trip),
    0
  );
  const totalInsuranceReceived = insuredClients
    .filter((c) => c.insurancePaid)
    .reduce((sum, c) => sum + getClientInsuranceCharged(c, trip), 0);
  const totalInsuranceProviderCost = activeClients.reduce(
    (sum, c) => sum + getClientInsuranceCost(c),
    0
  );
  const insuranceDifference =
    totalInsuranceCharged > 0 || totalInsuranceProviderCost > 0
      ? totalInsuranceCharged - totalInsuranceProviderCost
      : 0;

  const estimatedProfit = expectedRevenue - totalOperationalCost + insuranceDifference;
  const currentCashBalance = totalReceivedFromClients - totalPaidToSuppliers;

  return {
    busCapacity,
    confirmedPayingCount: confirmedPaying.length,
    courtesyCount: courtesyClients.length,
    confirmedTotalCount,
    reservedCount: reservedClients.length,
    waitlistCount: waitlistClients.length,
    canceledCount: canceledClients.length,
    occupiedSeats,
    availableSeats,
    occupancyPercent,
    payingForVariableCostsCount,
    expectedRevenue,
    expectedRevenueWithReserved,
    totalReceivedFromClients,
    totalPendingFromClients,
    totalHotelCost,
    totalHotelPaid,
    totalPartnerCost,
    totalPartnerPaid,
    totalOtherCost,
    totalOtherCostPaid,
    totalOperationalCost,
    totalPaidToSuppliers,
    pendingToSuppliers,
    insuredCount: insuredClients.length,
    totalInsuranceCharged,
    totalInsuranceReceived,
    totalInsuranceProviderCost,
    insuranceDifference,
    estimatedProfit,
    currentCashBalance,
    daysUntilTrip: getDaysUntilTrip(trip.startDate),
  };
}

// --- CLIENT HYDRATION (SINCRONIZA DADOS PESSOAIS ATUALIZADOS DO BANCO COM A VIAGEM) ---

export function hydrateTripClients(tripClients: TripClient[], allClients: Client[]): TripClient[] {
  if (!allClients || allClients.length === 0) return tripClients;
  const clientById = new Map(allClients.map((c) => [c.id, c]));

  return tripClients.map((tc) => {
    const fresh = clientById.get(tc.id);
    if (!fresh) return tc;
    return {
      ...tc,
      name: fresh.name || tc.name,
      cpf: fresh.cpf || tc.cpf,
      rg: fresh.rg || tc.rg,
      birthDate: fresh.birthDate || tc.birthDate,
      whatsapp: fresh.whatsapp || tc.whatsapp,
      email: fresh.email || tc.email,
      address: fresh.address || tc.address,
      hasDisability: fresh.hasDisability,
      disabilityDetails: fresh.disabilityDetails || tc.disabilityDetails,
      emergencyContacts: fresh.emergencyContacts || tc.emergencyContacts || [],
      linkedClients: fresh.linkedClients || tc.linkedClients || [],
    };
  });
}

// --- CONNECTED GROUPS (BFS UNINDO VÍNCULOS BIDIRECIONAIS + MESMA TAG DE GRUPO) ---

export function computeConnectedGroups(clients: TripClient[]): TripClient[][] {
  if (!clients || clients.length === 0) return [];

  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const adjacency = new Map<string, Set<string>>();

  for (const c of clients) {
    adjacency.set(c.id, new Set());
  }

  // 1. Vínculos bidirecionais (linkedClients)
  for (const c of clients) {
    for (const link of c.linkedClients || []) {
      if (clientMap.has(link.clientId) && link.clientId !== c.id) {
        adjacency.get(c.id)!.add(link.clientId);
        adjacency.get(link.clientId)!.add(c.id);
      }
    }
  }

  // 2. Mesma tag de grupo/família/embarque (groupTag + groupColor)
  const byTag = new Map<string, string[]>();
  for (const c of clients) {
    const tag = (c.groupTag || '').trim().toLowerCase();
    if (!tag) continue;
    const key = `${c.groupColor || 'default'}::${tag}`;
    const list = byTag.get(key) || [];
    list.push(c.id);
    byTag.set(key, list);
  }
  for (const ids of byTag.values()) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        adjacency.get(ids[i])!.add(ids[j]);
        adjacency.get(ids[j])!.add(ids[i]);
      }
    }
  }

  const visited = new Set<string>();
  const groups: TripClient[][] = [];
  const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  for (const client of sorted) {
    if (visited.has(client.id)) continue;
    const group: TripClient[] = [];
    const queue: string[] = [client.id];
    visited.add(client.id);

    while (queue.length > 0) {
      const currentId = queue.shift()!;
      const current = clientMap.get(currentId);
      if (current) group.push(current);

      for (const neighborId of adjacency.get(currentId) || []) {
        if (!visited.has(neighborId)) {
          visited.add(neighborId);
          queue.push(neighborId);
        }
      }
    }

    group.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    groups.push(group);
  }

  return groups;
}

// --- SMART BUS SEAT ALLOCATION ---

/**
 * Calcula a numeração de uma fileira de 4 poltronas (2 esquerda | corredor | 2 direita).
 * - 'standard' (padrão rodoviário brasileiro): Janela Esq (1), Corredor Esq (2) | Corredor Dir (4), Janela Dir (3)
 * - 'sequential': 1, 2 | 3, 4
 */
export function getRowSeatNumbers(rowIndex: number, layout: 'standard' | 'sequential' = 'standard'): [number, number, number, number] {
  const base = rowIndex * 4;
  if (layout === 'standard') {
    return [base + 1, base + 2, base + 4, base + 3];
  }
  return [base + 1, base + 2, base + 3, base + 4];
}

/**
 * Monta o mapa completo de poltronas de um ônibus (índice 0 = poltrona 1).
 * 1. Mantém assentos manuais fixados (`seatNumber`).
 * 2. Aloca membros do mesmo grupo/família lado a lado (mesmo par -> frente/trás -> outro lado).
 * 3. Prioriza PCD e idosos (75+) nas primeiras fileiras.
 */
export function buildBusSeatMap(
  bus: Bus,
  allTripClients: TripClient[],
  options: { includeReserved?: boolean } = {}
): {
  seatMap: (TripClient | undefined)[];
  unseated: TripClient[];
  busClients: TripClient[];
} {
  const totalSeats = Math.max(1, Number(bus.capacity || 46));
  const seatMap: (TripClient | undefined)[] = new Array(totalSeats).fill(undefined);
  const placedIds = new Set<string>();

  const busClients = allTripClients.filter((c) => {
    if (c.busId !== bus.id) return false;
    if (c.reservationStatus === 'Cancelado') return false;
    if (options.includeReserved) {
      return Boolean(c.isCourtesy) || isActiveOccupancyStatus(c.reservationStatus);
    }
    return isBusSeatedStatus(c);
  });

  const findBestSeatNear = (placedInGroup: TripClient[]): number => {
    const occupiedIndices = placedInGroup
      .map((c) => seatMap.findIndex((m) => m?.id === c.id))
      .filter((idx) => idx !== -1);

    if (occupiedIndices.length === 0) return -1;

    // 1. Assento ao lado (mesmo par janela/corredor)
    for (const idx of occupiedIndices) {
      const partnerIndex = idx + (idx % 2 === 0 ? 1 : -1);
      if (partnerIndex >= 0 && partnerIndex < totalSeats && seatMap[partnerIndex] === undefined) {
        return partnerIndex;
      }
    }
    // 2. Fileira imediatamente à frente ou atrás (mesma coluna)
    for (const idx of occupiedIndices) {
      for (const nIdx of [idx - 4, idx + 4]) {
        if (nIdx >= 0 && nIdx < totalSeats && seatMap[nIdx] === undefined) return nIdx;
      }
    }
    // 3. Mesmo corredor do outro lado
    for (const idx of occupiedIndices) {
      const rowStart = Math.floor(idx / 4) * 4;
      const sideStart = idx % 4 < 2 ? 2 : 0;
      for (const osIdx of [rowStart + sideStart, rowStart + sideStart + 1]) {
        if (osIdx >= 0 && osIdx < totalSeats && seatMap[osIdx] === undefined) return osIdx;
      }
    }
    return seatMap.findIndex((m) => m === undefined);
  };

  // Passo 1: Assentos fixos manuais
  for (const client of busClients) {
    if (client.seatNumber && client.seatNumber >= 1 && client.seatNumber <= totalSeats) {
      const idx = client.seatNumber - 1;
      if (seatMap[idx] === undefined) {
        seatMap[idx] = client;
        placedIds.add(client.id);
      }
    }
  }

  // Passo 2: Completar grupos que já têm alguém com assento fixo
  const groups = computeConnectedGroups(busClients);
  for (const group of groups) {
    const placedInGroup = group.filter((c) => placedIds.has(c.id));
    if (placedInGroup.length > 0 && placedInGroup.length < group.length) {
      for (const client of group.filter((c) => !placedIds.has(c.id))) {
        const targetIdx = findBestSeatNear(placedInGroup);
        if (targetIdx !== -1) {
          seatMap[targetIdx] = client;
          placedIds.add(client.id);
          placedInGroup.push(client);
        }
      }
    }
  }

  // Passo 3: Grupos restantes (prioridade: PCD -> Idosos 75+ -> Grupos maiores -> Ordem alfabética)
  const floatingGroups = groups
    .map((g) => g.filter((c) => !placedIds.has(c.id)))
    .filter((g) => g.length > 0)
    .sort((a, b) => {
      const aPcd = a.some((c) => c.hasDisability) ? 1 : 0;
      const bPcd = b.some((c) => c.hasDisability) ? 1 : 0;
      if (aPcd !== bPcd) return bPcd - aPcd;

      const aMaxAge = Math.max(...a.map((c) => calculateAge(c.birthDate) ?? 0));
      const bMaxAge = Math.max(...b.map((c) => calculateAge(c.birthDate) ?? 0));
      const aSenior = aMaxAge >= 75 ? 1 : 0;
      const bSenior = bMaxAge >= 75 ? 1 : 0;
      if (aSenior !== bSenior) return bSenior - aSenior;

      return a[0].name.localeCompare(b[0].name, 'pt-BR');
    });

  for (const group of floatingGroups) {
    for (const client of group) {
      const alreadyPlaced = group.filter((c) => placedIds.has(c.id));
      let targetIdx = -1;

      if (alreadyPlaced.length > 0) {
        targetIdx = findBestSeatNear(alreadyPlaced);
      } else {
        if (group.length > 1) {
          // Procura um par de assentos vazios lado a lado
          for (let i = 0; i < totalSeats; i += 2) {
            if (seatMap[i] === undefined && i + 1 < totalSeats && seatMap[i + 1] === undefined) {
              targetIdx = i;
              break;
            }
          }
        }
        if (targetIdx === -1) {
          targetIdx = seatMap.findIndex((m) => m === undefined);
        }
      }

      if (targetIdx !== -1) {
        seatMap[targetIdx] = client;
        placedIds.add(client.id);
      }
    }
  }

  const unseated = busClients.filter((c) => !placedIds.has(c.id));

  return { seatMap, unseated, busClients };
}
