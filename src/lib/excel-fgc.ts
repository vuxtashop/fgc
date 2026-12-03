import * as XLSX from 'xlsx';
import { format, parseISO } from 'date-fns';
import type {
  Bus,
  Client,
  GroupColor,
  OtherCost,
  Payment,
  ReservationStatus,
  Trip,
  TripClient,
  TripPartner,
} from './types';
import {
  calculateAge,
  computeTripSummary,
  derivePaymentStatus,
  getClientAmountPaid,
  getClientBalance,
  getClientHotelValue,
  getClientInsuranceCharged,
  getClientInsuranceCost,
  getClientTotalValue,
  getExcelStatusCode,
  GROUP_COLOR_KEYS,
  isChildByAge,
} from './trip-calculations';
import { formatBirthDate, formatCpf, formatPhone, normalizeText } from './utils';

// --- EXCEL DATE CONVERSION ---

/**
 * Converte data serial do Excel (ex: 46363 -> 07/12/2026) ou string para Date (UTC meio-dia para evitar fuso).
 */
export function excelSerialToDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date && !isNaN(value.getTime())) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0);
  }

  if (typeof value === 'number' && value > 1000 && value < 100000) {
    // Base do Excel: 1899-12-30 (compensa bug de 1900 do Lotus/Excel)
    const utcMs = Math.round((value - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    if (!isNaN(d.getTime())) {
      return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12, 0, 0);
    }
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    const brMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (brMatch) {
      const day = parseInt(brMatch[1], 10);
      const month = parseInt(brMatch[2], 10) - 1;
      let year = parseInt(brMatch[3], 10);
      if (year < 100) year += year >= 30 ? 1900 : 2000;
      const d = new Date(year, month, day, 12, 0, 0);
      if (!isNaN(d.getTime())) return d;
    }
    const iso = new Date(trimmed);
    if (!isNaN(iso.getTime())) return iso;
  }

  return null;
}

function formatBrDate(date: Date | null): string {
  if (!date) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function parseNum(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const cleaned = value
      .replace(/R\$/gi, '')
      .replace(/\s+/g, '')
      .replace(/\.(?=\d{3}(?:,|$))/g, '')
      .replace(',', '.');
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function getCellValue(ws: XLSX.WorkSheet, addr: string): unknown {
  const cell = ws[addr];
  if (!cell) return undefined;
  return cell.v;
}

// --- PARSED TYPES ---

export interface ParsedExcelClient {
  name: string;
  cpf: string;
  birthDate: string;
}

export interface ParsedExcelPassenger {
  name: string;
  cpf: string;
  birthDate: string;
  groupTag?: string;
  groupColor?: GroupColor;
  reservationStatus: ReservationStatus;
  isCourtesy: boolean;
  customValue?: number;
  hotelValue?: number;
  insuranceValue: number;
  insuranceCost: number;
  payments: Payment[];
}

export interface ParsedExcelTrip {
  sheetName: string;
  title: string;
  destination: string;
  hotelName: string;
  startDate: string;
  endDate: string;
  busCapacity: number;
  busCost: number;
  estimatedValue: number;
  halfPriceValue: number;
  hotelValue: number;
  childAgeLimit: number;
  insuranceProviderName: string;
  otherCosts: OtherCost[];
  hotelPayments: Payment[];
  passengers: ParsedExcelPassenger[];
}

export interface ParsedFgcWorkbook {
  clients: ParsedExcelClient[];
  trips: ParsedExcelTrip[];
  sheetNames: string[];
}

// --- PARSER FOR Viagens_FGC.xlsx ---

function parseClientesSheet(ws: XLSX.WorkSheet): ParsedExcelClient[] {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
  const results: ParsedExcelClient[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const rawName = String(row[0] ?? '').trim().replace(/\s+/g, ' ');
    if (!rawName || rawName.length < 2) continue;

    // Ignora linha de cabeçalho se existir
    const lower = normalizeText(rawName);
    if (lower === 'nome' || lower === 'cliente' || lower === 'passageiro') continue;

    const rawCpf = String(row[1] ?? '').trim();
    const cpfDigits = rawCpf.replace(/\D/g, '');
    const birthDate = formatBrDate(excelSerialToDate(row[2]));

    const dedupKey = cpfDigits.length >= 9 ? `cpf:${cpfDigits}` : `name:${lower}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    results.push({
      name: rawName,
      cpf: cpfDigits,
      birthDate,
    });
  }

  return results;
}

function parseTripSheet(
  sheetName: string,
  ws: XLSX.WorkSheet,
  clientesLookup: Map<string, ParsedExcelClient>
): ParsedExcelTrip | null {
  // Verifica se é uma aba no padrão FGC (verifica cabeçalho H9=NOME ou B9=VAGAS)
  const h9 = normalizeText(String(getCellValue(ws, 'H9') ?? ''));
  const c9 = normalizeText(String(getCellValue(ws, 'C9') ?? ''));
  if (!h9.includes('nome') && !c9.includes('vagas')) {
    return null;
  }

  const startDateObj = excelSerialToDate(getCellValue(ws, 'C3')) || excelSerialToDate(getCellValue(ws, 'H3'));
  const endDateObj = excelSerialToDate(getCellValue(ws, 'H5')) || startDateObj;

  const fallbackDate = new Date();
  const startDate = (startDateObj || fallbackDate).toISOString();
  const endDate = (endDateObj || startDateObj || fallbackDate).toISOString();

  const hotelName = String(getCellValue(ws, 'B8') ?? '').trim();
  const busCapacity = Math.max(1, Math.round(parseNum(getCellValue(ws, 'B9')) || 46));
  const busCost = parseNum(getCellValue(ws, 'C15'));
  const estimatedValue = parseNum(getCellValue(ws, 'C35'));
  const rawHalf = parseNum(getCellValue(ws, 'C36'));
  const halfPriceValue = rawHalf > 0 ? rawHalf : estimatedValue > 0 ? estimatedValue / 2 : 0;
  const hotelValue = parseNum(getCellValue(ws, 'C37'));
  const childAgeLimit = Math.round(parseNum(getCellValue(ws, 'C38')) || 10);
  const insuranceProviderName = String(getCellValue(ws, 'O9') ?? 'Seguradora').trim();

  // Custos adicionais (linhas 29 a 33, colunas B e C)
  const otherCosts: OtherCost[] = [];
  for (let r = 29; r <= 33; r++) {
    const desc = String(getCellValue(ws, `B${r}`) ?? '').trim();
    const cost = parseNum(getCellValue(ws, `C${r}`));
    if (desc && desc !== '.' && cost > 0) {
      otherCosts.push({
        id: `c-xls-${r}-${Date.now()}`,
        description: desc,
        cost,
        isVariable: false,
        payments: [],
        scheduledPayments: [],
        paymentStatus: 'Pendente',
      });
    }
  }

  // Pagamentos efetuados ao hotel (linhas 42 a 55, colunas B e C, ex: "R$ 5.000,00 EM 16/09/2026")
  const hotelPayments: Payment[] = [];
  for (let r = 42; r <= 55; r++) {
    const label = String(getCellValue(ws, `B${r}`) ?? '').trim();
    const rawDetail = String(getCellValue(ws, `C${r}`) ?? '').trim();
    if (!label || !rawDetail) continue;
    const valMatch = rawDetail.match(/R?\$?\s*([\d.,]+)/i);
    const dateMatch = rawDetail.match(/(\d{1,2}\/\d{1,2}\/\d{2,4})/);
    if (valMatch) {
      const amount = parseNum(valMatch[1]);
      const pDate = dateMatch ? excelSerialToDate(dateMatch[1]) : startDateObj || new Date();
      if (amount > 0) {
        hotelPayments.push({
          id: `hp-xls-${r}-${Date.now()}`,
          amount,
          date: (pDate || new Date()).toISOString(),
          note: label,
        });
      }
    }
  }

  // Colunas das 10 parcelas: P/Q, R/S, T/U, V/W, X/Y, Z/AA, AB/AC, AD/AE, AF/AG, AH/AI
  const installmentCols: Array<[string, string]> = [
    ['P', 'Q'],
    ['R', 'S'],
    ['T', 'U'],
    ['V', 'W'],
    ['X', 'Y'],
    ['Z', 'AA'],
    ['AB', 'AC'],
    ['AD', 'AE'],
    ['AF', 'AG'],
    ['AH', 'AI'],
  ];

  // Passageiros (linhas 10 a 130)
  const passengers: ParsedExcelPassenger[] = [];
  const tagColorMap = new Map<string, GroupColor>();

  for (let r = 10; r <= 130; r++) {
    const rawName = String(getCellValue(ws, `H${r}`) ?? '').trim().replace(/\s+/g, ' ');
    if (!rawName || rawName.length < 2) continue;

    const statusLetter = String(getCellValue(ws, `G${r}`) ?? 'C').trim().toUpperCase();
    let reservationStatus: ReservationStatus = 'Confirmado';
    let isCourtesy = false;

    if (statusLetter === 'G') {
      reservationStatus = 'Confirmado';
      isCourtesy = true;
    } else if (statusLetter === 'R') {
      reservationStatus = 'Reservado';
    } else if (statusLetter === 'I') {
      reservationStatus = 'Lista de espera';
    } else if (statusLetter === 'X') {
      reservationStatus = 'Cancelado';
    }

    const rawGroup = getCellValue(ws, `F${r}`);
    const groupTag =
      rawGroup !== undefined && rawGroup !== null && String(rawGroup).trim() !== ''
        ? String(rawGroup).replace(/\.0$/, '').trim()
        : undefined;

    let groupColor: GroupColor | undefined;
    if (groupTag) {
      if (!tagColorMap.has(groupTag)) {
        tagColorMap.set(groupTag, GROUP_COLOR_KEYS[tagColorMap.size % GROUP_COLOR_KEYS.length]);
      }
      groupColor = tagColorMap.get(groupTag);
    }

    const lookup = clientesLookup.get(normalizeText(rawName));
    const rawCpf = String(getCellValue(ws, `K${r}`) ?? lookup?.cpf ?? '').trim();
    const cpfDigits = rawCpf.replace(/\D/g, '');
    const dnCell = getCellValue(ws, `L${r}`);
    const birthDate = formatBrDate(excelSerialToDate(dnCell)) || lookup?.birthDate || '';

    const rawHotel = getCellValue(ws, `J${r}`);
    const individualHotel =
      typeof rawHotel === 'number'
        ? rawHotel
        : typeof rawHotel === 'string' && rawHotel.toUpperCase().includes('GRÁTIS')
          ? 0
          : parseNum(rawHotel);

    const insuranceValue = parseNum(getCellValue(ws, `N${r}`));
    const insuranceCost = parseNum(getCellValue(ws, `O${r}`));

    const payments: Payment[] = [];
    for (let idx = 0; idx < installmentCols.length; idx++) {
      const [valCol, dateCol] = installmentCols[idx];
      const amount = parseNum(getCellValue(ws, `${valCol}${r}`));
      if (amount > 0) {
        const payDate = excelSerialToDate(getCellValue(ws, `${dateCol}${r}`)) || startDateObj || new Date();
        payments.push({
          id: `pay-xls-${r}-${idx + 1}`,
          amount,
          date: payDate.toISOString(),
          type: 'trip',
        });
      }
    }

    // Detecta tarifa personalizada / desconto a partir do saldo avaliado na coluna I + soma das parcelas
    const totalPaid = payments.reduce((sum, pay) => sum + pay.amount, 0);
    const rawBalance = getCellValue(ws, `I${r}`);
    let customValue: number | undefined;
    if (!isCourtesy && (reservationStatus === 'Confirmado' || reservationStatus === 'Reservado')) {
      if (rawBalance === undefined || rawBalance === null || rawBalance === '') {
        // Ex: célula I limpa (como cônjuge do proprietário sem cobrança de viagem)
        customValue = Math.round(totalPaid * 100) / 100;
      } else if (typeof rawBalance === 'number') {
        const impliedTotal = Math.round((rawBalance + totalPaid) * 100) / 100;
        const matchesAdult = Math.abs(impliedTotal - estimatedValue) < 0.5;
        const matchesHalf = Math.abs(impliedTotal - halfPriceValue) < 0.5;
        if (!matchesAdult && !matchesHalf && impliedTotal >= 0) {
          customValue = impliedTotal;
        }
      }
    }

    passengers.push({
      name: rawName,
      cpf: cpfDigits,
      birthDate,
      groupTag,
      groupColor,
      reservationStatus,
      isCourtesy,
      customValue,
      hotelValue: isCourtesy ? 0 : individualHotel > 0 ? individualHotel : undefined,
      insuranceValue,
      insuranceCost,
      payments,
    });
  }

  // Ignora aba Modelo vazia sem passageiros e sem datas reais
  if (normalizeText(sheetName) === 'modelo' && passengers.length === 0) {
    return null;
  }

  // Extrai destino limpo a partir do nome da aba (ex: "Águas de Lindóia-2026" -> "Águas de Lindóia")
  const destination = sheetName.replace(/[-_\s]*20\d{2}$/i, '').trim() || sheetName;

  return {
    sheetName,
    title: sheetName,
    destination,
    hotelName,
    startDate,
    endDate,
    busCapacity,
    busCost,
    estimatedValue,
    halfPriceValue,
    hotelValue,
    childAgeLimit,
    insuranceProviderName,
    otherCosts,
    hotelPayments,
    passengers,
  };
}

/**
 * Lê um ArrayBuffer de um arquivo .xlsx (ex: Viagens_FGC.xlsx) e extrai Clientes + Abas de Viagens.
 */
export function parseFgcWorkbook(buffer: ArrayBuffer): ParsedFgcWorkbook {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const sheetNames = wb.SheetNames || [];

  let clients: ParsedExcelClient[] = [];
  const clientesSheetName = sheetNames.find((s) => normalizeText(s) === 'clientes');
  if (clientesSheetName) {
    clients = parseClientesSheet(wb.Sheets[clientesSheetName]);
  }

  const clientesLookup = new Map<string, ParsedExcelClient>();
  for (const c of clients) {
    clientesLookup.set(normalizeText(c.name), c);
  }

  const trips: ParsedExcelTrip[] = [];
  for (const name of sheetNames) {
    if (normalizeText(name) === 'clientes') continue;
    const parsed = parseTripSheet(name, wb.Sheets[name], clientesLookup);
    if (parsed) trips.push(parsed);
  }

  return { clients, trips, sheetNames };
}

/**
 * Converte uma viagem importada do Excel em objeto pronto para salvar no Firestore (`Omit<Trip, 'id'>`),
 * cruzando cada passageiro com o catálogo de clientes do Firestore.
 */
export function buildTripFromParsedExcel(
  parsed: ParsedExcelTrip,
  allClients: Client[]
): Omit<Trip, 'id'> {
  const byCpf = new Map<string, Client>();
  const byName = new Map<string, Client>();
  for (const c of allClients) {
    const digits = (c.cpf || '').replace(/\D/g, '');
    if (digits.length >= 9) byCpf.set(digits, c);
    byName.set(normalizeText(c.name), c);
  }

  // Divide em 1 ou mais ônibus de 46 lugares quando capacidade > 54 (ex: 92 -> 2 ônibus de 46)
  const buses: Bus[] = [];
  if (parsed.busCapacity > 54) {
    const count = Math.ceil(parsed.busCapacity / 46);
    const perBus = Math.round(parsed.busCapacity / count);
    for (let i = 0; i < count; i++) {
      buses.push({
        id: `bus-${Date.now()}-${i + 1}`,
        name: `Ônibus 0${i + 1}`,
        capacity: i === count - 1 ? parsed.busCapacity - perBus * (count - 1) : perBus,
        seatLayout: 'standard',
      });
    }
  } else {
    buses.push({
      id: `bus-${Date.now()}-1`,
      name: 'Ônibus 01',
      capacity: parsed.busCapacity,
      seatLayout: 'standard',
    });
  }

  const partners: TripPartner[] = [];
  if (parsed.busCost > 0) {
    partners.push({
      id: `p-bus-${Date.now()}`,
      name: 'Fretamento de Ônibus',
      type: 'Transporte',
      cost: parsed.busCost,
      busId: buses[0]?.id,
      payments: [],
      scheduledPayments: [],
      paymentStatus: 'Pendente',
    });
  }

  const draftTripBase: Trip = {
    id: 'draft',
    title: parsed.title,
    destination: parsed.destination,
    hotelName: parsed.hotelName,
    estimatedValue: parsed.estimatedValue,
    halfPriceValue: parsed.halfPriceValue,
    childAgeLimit: parsed.childAgeLimit,
    hotelValue: parsed.hotelValue,
    childHotelValue: parsed.hotelValue / 2,
    insuranceValue: 52,
    insuranceProviderName: parsed.insuranceProviderName || 'Seguradora',
    insuranceTiers: [
      { id: 'tier-64', label: 'Até 64 anos', maxAge: 64, price: 52 },
      { id: 'tier-85', label: '65 a 85 anos', maxAge: 85, price: 57 },
    ],
    maxReservations: parsed.busCapacity,
    startDate: parsed.startDate,
    endDate: parsed.endDate,
    clients: [],
    partners,
    otherCosts: parsed.otherCosts,
    hotelPayments: parsed.hotelPayments,
    hotelScheduledPayments: [],
    paperworkComplete: false,
    paymentsComplete: false,
    schedulingConflicts: false,
    status: 'Em andamento',
    buses,
    busSeatLayout: 'standard',
  };

  let assignedBusCursor = 0;
  const busCounts = buses.map(() => 0);

  const tripClients: TripClient[] = parsed.passengers.map((p, index) => {
    const matched =
      (p.cpf.length >= 9 ? byCpf.get(p.cpf) : undefined) || byName.get(normalizeText(p.name));

    // Atribui ônibus disponível para confirmados/reservados
    let busId: string | undefined;
    if (p.reservationStatus === 'Confirmado' || p.reservationStatus === 'Reservado') {
      while (
        assignedBusCursor < buses.length - 1 &&
        busCounts[assignedBusCursor] >= buses[assignedBusCursor].capacity
      ) {
        assignedBusCursor++;
      }
      busId = buses[assignedBusCursor]?.id;
      busCounts[assignedBusCursor]++;
    }

    const isChild = !p.isCourtesy && isChildByAge(p.birthDate || matched?.birthDate, draftTripBase);

    const tc: TripClient = {
      id: matched?.id || `xls-client-${Date.now()}-${index}`,
      name: matched?.name || p.name,
      cpf: matched?.cpf || p.cpf,
      rg: matched?.rg || '',
      birthDate: matched?.birthDate || p.birthDate,
      address: matched?.address || '',
      whatsapp: matched?.whatsapp || '',
      email: matched?.email || '',
      emergencyContacts: matched?.emergencyContacts || [],
      hasDisability: matched?.hasDisability || false,
      disabilityDetails: matched?.disabilityDetails || '',
      linkedClients: matched?.linkedClients || [],
      isHalfPrice: isChild,
      isCourtesy: p.isCourtesy,
      customValue: p.customValue,
      hasInsurance: p.insuranceValue > 0 || p.insuranceCost > 0,
      insurancePaid: p.insuranceValue > 0,
      insuranceValue: p.insuranceValue > 0 || p.insuranceCost > 0 ? p.insuranceValue : undefined,
      insuranceCost: p.insuranceCost > 0 ? p.insuranceCost : undefined,
      hotelValue: p.hotelValue,
      reservationStatus: p.reservationStatus,
      groupTag: p.groupTag,
      groupColor: p.groupColor,
      busId,
      payments: p.payments,
    };

    tc.paymentStatus = derivePaymentStatus(tc, draftTripBase);
    return tc;
  });

  const { id: _ignore, ...tripWithoutId } = draftTripBase;
  return {
    ...tripWithoutId,
    clients: tripClients,
  };
}

// --- EXPORTERS (PADRÃO FAMILIAR FGC) ---

/**
 * Exporta uma viagem completa em Excel no formato familiar da planilha Viagens_FGC.xlsx:
 * Aba 1: Passageiros (com parcelas lado a lado, saldo, hotel, idade, seguro, custo seguradora)
 * Aba 2: Resumo Financeiro e Vagas
 * Aba 3: Custos e Fornecedores
 */
export function exportTripToFgcExcel(trip: Trip): void {
  const summary = computeTripSummary(trip);
  const workbook = XLSX.utils.book_new();

  // Máximo de parcelas encontradas (mínimo 4, até 10)
  const maxInstallments = Math.min(
    10,
    Math.max(
      4,
      ...trip.clients.map((c) => (c.payments || []).filter((p) => p.type !== 'insurance').length)
    )
  );

  // Aba 1: Planilha de Passageiros (fiel ao layout do pai)
  const passengerRows = trip.clients.map((c, idx) => {
    const code = getExcelStatusCode(c);
    const totalVal = getClientTotalValue(c, trip);
    const paid = getClientAmountPaid(c);
    const balance = getClientBalance(c, trip);
    const hotel = getClientHotelValue(c, trip);
    const age = calculateAge(c.birthDate);
    const segCharged = getClientInsuranceCharged(c, trip);
    const segCost = getClientInsuranceCost(c);
    const busName = trip.buses?.find((b) => b.id === c.busId)?.name || '';
    const tripPayments = (c.payments || []).filter((p) => p.type !== 'insurance');

    const row: Record<string, string | number> = {
      'Nº': idx + 1,
      Grupo: c.groupTag || '',
      'Status (C/R/I/G)': code,
      Nome: c.name,
      'Saldo Viagem': c.isCourtesy ? 'GRÁTIS' : balance,
      'Total Viagem': c.isCourtesy ? 0 : totalVal,
      'Total Pago': paid,
      Hotel: c.isCourtesy ? 'GRÁTIS' : hotel,
      'RG / CPF': formatCpf(c.cpf) || c.rg || '',
      DN: formatBirthDate(c.birthDate) || '',
      Idade: age ?? '',
      Seguro: segCharged,
      [trip.insuranceProviderName || 'Custo Seguradora']: segCost,
      'Ônibus': busName,
      Poltrona: c.seatNumber || '',
      'Observação / Combinado': c.paymentNotes || '',
    };

    for (let i = 0; i < maxInstallments; i++) {
      const p = tripPayments[i];
      row[`Valor ${i + 1}`] = p ? p.amount : 0;
      row[`Data ${i + 1}`] = p ? format(parseISO(p.date), 'dd/MM/yyyy') : '';
    }

    return row;
  });

  const wsPassengers = XLSX.utils.json_to_sheet(passengerRows);
  XLSX.utils.book_append_sheet(workbook, wsPassengers, 'Passageiros');

  // Aba 2: Resumo (espelha a lateral esquerda da planilha do pai)
  const summaryRows = [
    { Indicador: 'Viagem', Valor: trip.title },
    { Indicador: 'Destino', Valor: trip.destination },
    { Indicador: 'Hotel', Valor: trip.hotelName || '-' },
    {
      Indicador: 'Período',
      Valor: `${format(new Date(trip.startDate), 'dd/MM/yyyy')} a ${format(new Date(trip.endDate), 'dd/MM/yyyy')}`,
    },
    { Indicador: '--- VAGAS ---', Valor: '' },
    { Indicador: 'Vagas Ônibus', Valor: summary.busCapacity },
    { Indicador: 'Confirmadas (C + G)', Valor: summary.confirmedTotalCount },
    { Indicador: 'Reservadas (R)', Valor: summary.reservedCount },
    { Indicador: 'Interessados / Espera (I)', Valor: summary.waitlistCount },
    { Indicador: 'Cortesias (G)', Valor: summary.courtesyCount },
    { Indicador: 'Vagas Disponíveis', Valor: summary.availableSeats },
    { Indicador: '--- FINANCEIRO ---', Valor: '' },
    { Indicador: 'Receita Viagem (Confirmados)', Valor: summary.expectedRevenue },
    { Indicador: 'R$ Pago pelos Clientes', Valor: summary.totalReceivedFromClients },
    { Indicador: 'Saldo a Receber', Valor: summary.totalPendingFromClients },
    { Indicador: 'Custo Ônibus / Parceiros', Valor: summary.totalPartnerCost },
    { Indicador: 'Custo Hotel (Soma)', Valor: summary.totalHotelCost },
    { Indicador: 'Gastos Adicionais', Valor: summary.totalOtherCost },
    { Indicador: 'Seguro Cobrado', Valor: summary.totalInsuranceCharged },
    { Indicador: 'Custo Seguradora', Valor: summary.totalInsuranceProviderCost },
    { Indicador: 'Dif. Seguro', Valor: summary.insuranceDifference },
    { Indicador: 'SALDO / LUCRO ESTIMADO', Valor: summary.estimatedProfit },
    { Indicador: 'Saldo Atual em Caixa', Valor: summary.currentCashBalance },
    { Indicador: '--- REGRAS DE PREÇO ---', Valor: '' },
    { Indicador: 'Adulto (Inteira)', Valor: trip.estimatedValue },
    { Indicador: 'Criança (Meia)', Valor: trip.halfPriceValue ?? trip.estimatedValue / 2 },
    { Indicador: 'Hotel Padrão', Valor: trip.hotelValue ?? 0 },
    { Indicador: 'Idade Limite Criança', Valor: trip.childAgeLimit ?? 10 },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(workbook, wsSummary, 'Resumo_FGC');

  // Aba 3: Custos e Fornecedores
  const costRows = [
    {
      Tipo: 'Hotel',
      Descrição: trip.hotelName || 'Hotel Consolidado',
      'Valor Total': summary.totalHotelCost,
      'Total Pago': summary.totalHotelPaid,
      'A Pagar': Math.max(0, summary.totalHotelCost - summary.totalHotelPaid),
    },
    ...(trip.partners || []).map((p) => {
      const paid = (p.payments || []).reduce((acc, pay) => acc + pay.amount, 0);
      return {
        Tipo: `Parceiro (${p.type})`,
        Descrição: p.name,
        'Valor Total': p.cost,
        'Total Pago': paid,
        'A Pagar': Math.max(0, p.cost - paid),
      };
    }),
    ...(trip.otherCosts || []).map((c) => {
      const total = c.isVariable ? (c.unitValue || 0) * summary.payingForVariableCostsCount : c.cost;
      const paid = (c.payments || []).reduce((acc, pay) => acc + pay.amount, 0);
      return {
        Tipo: c.isVariable ? 'Adicional (Variável)' : 'Adicional (Fixo)',
        Descrição: c.description,
        'Valor Total': total,
        'Total Pago': paid,
        'A Pagar': Math.max(0, total - paid),
      };
    }),
  ];
  const wsCosts = XLSX.utils.json_to_sheet(costRows);
  XLSX.utils.book_append_sheet(workbook, wsCosts, 'Custos_Fornecedores');

  const safeTitle = trip.title.replace(/[^a-zA-Z0-9À-ÿ\s_-]/g, '').replace(/\s+/g, '_');
  XLSX.writeFile(workbook, `FGC_${safeTitle}.xlsx`);
}

/**
 * Exporta o resumo financeiro consolidado de todas as viagens.
 */
export function exportAllTripsToExcel(trips: Trip[]): void {
  const rows = trips.map((t) => {
    const s = computeTripSummary(t);
    return {
      Título: t.title,
      Destino: t.destination,
      Hotel: t.hotelName || '',
      Status: t.status,
      'Data Início': format(new Date(t.startDate), 'dd/MM/yyyy'),
      'Data Fim': format(new Date(t.endDate), 'dd/MM/yyyy'),
      'Vagas Ônibus': s.busCapacity,
      Confirmados: s.confirmedTotalCount,
      Reservados: s.reservedCount,
      Disponíveis: s.availableSeats,
      'Ocupação (%)': s.occupancyPercent,
      'Valor Inteira': t.estimatedValue,
      'Valor Criança': t.halfPriceValue || 0,
      'Receita Esperada': s.expectedRevenue,
      'Recebido Clientes': s.totalReceivedFromClients,
      'A Receber': s.totalPendingFromClients,
      'Custo Operacional': s.totalOperationalCost,
      'Dif. Seguro': s.insuranceDifference,
      'Lucro Estimado': s.estimatedProfit,
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Resumo_Geral_Viagens');
  XLSX.writeFile(wb, 'FGC_Relatorio_Geral_Viagens.xlsx');
}

/**
 * Exporta a base de clientes com histórico de viagens e vínculos.
 */
export function exportClientsToExcel(clients: Client[], trips: Trip[]): void {
  const nameById = new Map(clients.map((c) => [c.id, c.name]));

  const rows = clients.map((c) => {
    const clientTrips = trips.filter((t) => t.clients.some((tc) => tc.id === c.id));
    const linksText = (c.linkedClients || [])
      .map((l) => `${nameById.get(l.clientId) || l.clientId} (${l.relationship})`)
      .join('; ');

    return {
      Nome: c.name,
      CPF: formatCpf(c.cpf),
      RG: c.rg || '',
      'Data de Nascimento': formatBirthDate(c.birthDate) || '',
      Idade: calculateAge(c.birthDate) ?? '',
      WhatsApp: formatPhone(c.whatsapp) || '',
      Email: c.email || '',
      Endereço: c.address || '',
      'Possui PCD?': c.hasDisability ? 'Sim' : 'Não',
      'Detalhes PCD': c.disabilityDetails || '',
      'Vínculos / Família': linksText,
      'Contatos de Emergência':
        c.emergencyContacts
          ?.map((ec) => `${ec.name} (${formatPhone(ec.phone)} - ${ec.relationship})`)
          .join('; ') || '',
      'Histórico de Viagens': clientTrips.map((t) => t.title).join(', '),
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Clientes');
  XLSX.writeFile(wb, 'FGC_Clientes_Completo.xlsx');
}
