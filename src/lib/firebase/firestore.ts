'use server';

import { db } from './config';
import {
  collection,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
  type UpdateData,
  writeBatch,
  getDoc,
  query,
  where,
  limit,
} from 'firebase/firestore';
import type {
  Partner,
  PartnerCategory,
  Client,
  Trip,
  ManualEvent,
  TripClient,
  LinkedClient,
  PlanningIdea,
  PlanningStatus,
} from '@/lib/types';
import { revalidatePath } from 'next/cache';

// --- SANITIZATION HELPER ---

/**
 * Remove profundamente propriedades com valor `undefined` antes de enviar ao Firestore.
 * Evita falhas "Unsupported field value: undefined" em qualquer versão do SDK.
 */
function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = sanitizeForFirestore(v);
      }
    }
    return cleaned as T;
  }
  return value;
}

/**
 * Extrai apenas os dígitos numéricos de uma string para persistência padronizada no banco.
 */
function toDigitsOnly(value?: string): string {
  if (!value) return '';
  return value.replace(/\D/g, '');
}

/**
 * Normaliza data de nascimento para 8 dígitos puros (DDMMYYYY).
 * Converte YYYY-MM-DD para DDMMYYYY antes de extrair dígitos, preservando compatibilidade.
 */
function normalizeBirthDateDigits(value?: string): string {
  if (!value) return '';
  const trimmed = value.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}${isoMatch[2]}${isoMatch[1]}`;
  }
  return toDigitsOnly(trimmed);
}

function normalizeTripClientsForStorage(clients: TripClient[]): TripClient[] {
  return clients.map((c) => ({
    ...c,
    cpf: toDigitsOnly(c.cpf),
    birthDate: normalizeBirthDateDigits(c.birthDate),
    whatsapp: toDigitsOnly(c.whatsapp),
    emergencyContacts: (c.emergencyContacts || []).map((ec) => ({
      ...ec,
      phone: toDigitsOnly(ec.phone),
    })),
  }));
}

// --- HELPER FOR BI-DIRECTIONAL LINKS ---

const RELATIONSHIP_INVERSES: Record<string, string> = {
  'Pai/Mãe': 'Filho(a)',
  'Filho(a)': 'Pai/Mãe',
  'Irmão(ã)': 'Irmão(ã)',
  'Cônjuge': 'Cônjuge',
  'Amigo(a)': 'Amigo(a)',
  'Familiar': 'Familiar',
  'Mesmo Grupo': 'Mesmo Grupo',
  'Outro': 'Outro',
};

function getInverseRelationship(rel: string): string {
  return RELATIONSHIP_INVERSES[rel] || rel;
}

async function syncInverseLinks(
  sourceId: string,
  newLinks: LinkedClient[] = [],
  oldLinks: LinkedClient[] = []
) {
  const newIds = new Set(newLinks.map((l) => l.clientId));
  const oldIds = new Set(oldLinks.map((l) => l.clientId));

  const toAdd = newLinks.filter((l) => !oldIds.has(l.clientId) && l.clientId !== sourceId);
  const toRemove = oldLinks.filter((l) => !newIds.has(l.clientId) && l.clientId !== sourceId);
  const toUpdate = newLinks.filter((l) => oldIds.has(l.clientId) && l.clientId !== sourceId);

  if (toAdd.length === 0 && toRemove.length === 0 && toUpdate.length === 0) {
    return;
  }

  const batch = writeBatch(db);
  let hasWrites = false;

  for (const link of [...toAdd, ...toUpdate]) {
    const targetRef = doc(db, 'clients', link.clientId);
    const targetSnap = await getDoc(targetRef);
    if (targetSnap.exists()) {
      const targetData = targetSnap.data();
      const targetLinks: LinkedClient[] = [...(targetData.linkedClients || [])];
      const inverseRel = getInverseRelationship(link.relationship);
      const existingLinkIndex = targetLinks.findIndex((l) => l.clientId === sourceId);

      if (existingLinkIndex > -1) {
        if (targetLinks[existingLinkIndex].relationship !== inverseRel) {
          targetLinks[existingLinkIndex] = { clientId: sourceId, relationship: inverseRel };
          batch.update(targetRef, { linkedClients: targetLinks });
          hasWrites = true;
        }
      } else {
        targetLinks.push({ clientId: sourceId, relationship: inverseRel });
        batch.update(targetRef, { linkedClients: targetLinks });
        hasWrites = true;
      }
    }
  }

  for (const link of toRemove) {
    const targetRef = doc(db, 'clients', link.clientId);
    const targetSnap = await getDoc(targetRef);
    if (targetSnap.exists()) {
      const targetData = targetSnap.data();
      const targetLinks: LinkedClient[] = targetData.linkedClients || [];
      const filteredLinks = targetLinks.filter((l) => l.clientId !== sourceId);
      if (filteredLinks.length !== targetLinks.length) {
        batch.update(targetRef, { linkedClients: filteredLinks });
        hasWrites = true;
      }
    }
  }

  if (hasWrites) {
    await batch.commit();
  }
}

// --- PARTNER FUNCTIONS ---

function isPartnerCategory(category: string): category is PartnerCategory {
  const categories: PartnerCategory[] = [
    'Transporte',
    'Hospedagem',
    'Alimentação',
    'Passeio',
    'Guias',
    'Seguros',
    'Outro',
  ];
  return categories.includes(category as PartnerCategory);
}

const docToPartner = (docSnap: QueryDocumentSnapshot<DocumentData> | DocumentData): Partner => {
  const data = docSnap.data();
  const category = isPartnerCategory(data.category) ? data.category : 'Outro';
  return {
    id: docSnap.id,
    name: data.name || '',
    category,
    phone: data.phone || '',
    email: data.email || '',
    cnpj: data.cnpj || '',
    pixKey: data.pixKey || '',
  };
};

export async function getPartners(): Promise<Partner[]> {
  const partnersCol = collection(db, 'partners');
  const partnerSnapshot = await getDocs(partnersCol);
  return partnerSnapshot.docs
    .map(docToPartner)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function addPartner(partnerData: Omit<Partner, 'id'>) {
  try {
    const payload = {
      ...partnerData,
      phone: toDigitsOnly(partnerData.phone),
    };
    const docRef = await addDoc(collection(db, 'partners'), sanitizeForFirestore(payload));
    revalidatePath('/parceiros');
    return docRef.id;
  } catch (error) {
    console.error('Error adding partner: ', error);
    throw new Error('Failed to add partner.');
  }
}

export async function updatePartner(partnerId: string, partnerData: Partial<Omit<Partner, 'id'>>) {
  try {
    const partnerRef = doc(db, 'partners', partnerId);
    const payload: Record<string, unknown> = { ...partnerData };
    if ('phone' in partnerData) {
      payload.phone = toDigitsOnly(partnerData.phone);
    }
    await updateDoc(partnerRef, sanitizeForFirestore(payload) as UpdateData<DocumentData>);
    revalidatePath('/parceiros');
  } catch (error) {
    console.error('Error updating partner: ', error);
    throw new Error('Failed to update partner.');
  }
}

export async function deletePartner(partnerId: string) {
  try {
    const partnerRef = doc(db, 'partners', partnerId);
    await deleteDoc(partnerRef);
    revalidatePath('/parceiros');
  } catch (error) {
    console.error('Error deleting partner: ', error);
    throw new Error('Failed to delete partner.');
  }
}

// --- CLIENT FUNCTIONS ---

const docToClient = (docSnap: QueryDocumentSnapshot<DocumentData> | DocumentData): Client => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || '',
    birthDate: data.birthDate || '',
    rg: data.rg || '',
    cpf: data.cpf || '',
    address: data.address || '',
    whatsapp: data.whatsapp || '',
    email: data.email || '',
    emergencyContacts: data.emergencyContacts || [],
    hasDisability: Boolean(data.hasDisability),
    disabilityDetails: data.disabilityDetails || '',
    paymentStatus: data.paymentStatus || 'Pendente',
    linkedClients: data.linkedClients || [],
    isHalfPrice: Boolean(data.isHalfPrice),
  };
};

export async function getClients(): Promise<Client[]> {
  const clientsCol = collection(db, 'clients');
  const clientSnapshot = await getDocs(clientsCol);
  return clientSnapshot.docs
    .map(docToClient)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function getClientById(clientId: string): Promise<Client | null> {
  const clientRef = doc(db, 'clients', clientId);
  const clientSnap = await getDoc(clientRef);
  if (clientSnap.exists()) {
    return docToClient(clientSnap);
  }
  return null;
}

export async function checkCpfExists(cpf: string, excludeClientId?: string): Promise<boolean> {
  if (!cpf) return false;
  const cpfDigits = cpf.replace(/\D/g, '');
  if (!cpfDigits) return false;

  const clientsRef = collection(db, 'clients');
  const q = query(clientsRef, where('cpf', '==', cpfDigits), limit(1));
  const querySnapshot = await getDocs(q);

  if (querySnapshot.empty) {
    return false;
  }

  if (excludeClientId && querySnapshot.docs[0].id === excludeClientId) {
    return false;
  }

  return true;
}

export async function addClient(clientData: Omit<Client, 'id'>): Promise<string> {
  try {
    const dataToSave = sanitizeForFirestore({
      ...clientData,
      name: clientData.name.trim(),
      cpf: toDigitsOnly(clientData.cpf),
      birthDate: normalizeBirthDateDigits(clientData.birthDate),
      whatsapp: toDigitsOnly(clientData.whatsapp),
      emergencyContacts: (clientData.emergencyContacts || []).map((ec) => ({
        ...ec,
        phone: toDigitsOnly(ec.phone),
      })),
    });
    const docRef = await addDoc(collection(db, 'clients'), dataToSave);

    if (dataToSave.linkedClients && dataToSave.linkedClients.length > 0) {
      await syncInverseLinks(docRef.id, dataToSave.linkedClients);
    }

    revalidatePath('/clientes');
    revalidatePath('/');
    return docRef.id;
  } catch (error) {
    console.error('Error adding client: ', error);
    throw new Error('Failed to add client.');
  }
}

export async function updateClient(clientId: string, clientData: Partial<Omit<Client, 'id'>>) {
  try {
    const clientRef = doc(db, 'clients', clientId);
    const oldSnap = await getDoc(clientRef);
    const oldLinks: LinkedClient[] = oldSnap.exists() ? oldSnap.data().linkedClients || [] : [];

    const payload: Record<string, unknown> = { ...clientData };
    // Corrige bug antigo: só sobrescreve campos se eles foram explicitamente enviados no update parcial
    if ('cpf' in clientData) {
      payload.cpf = toDigitsOnly(clientData.cpf);
    }
    if ('birthDate' in clientData) {
      payload.birthDate = normalizeBirthDateDigits(clientData.birthDate);
    }
    if ('whatsapp' in clientData) {
      payload.whatsapp = toDigitsOnly(clientData.whatsapp);
    }
    if ('emergencyContacts' in clientData && Array.isArray(clientData.emergencyContacts)) {
      payload.emergencyContacts = clientData.emergencyContacts.map((ec) => ({
        ...ec,
        phone: toDigitsOnly(ec.phone),
      }));
    }
    if (typeof clientData.name === 'string') {
      payload.name = clientData.name.trim();
    }

    await updateDoc(clientRef, sanitizeForFirestore(payload) as UpdateData<DocumentData>);

    if (clientData.linkedClients !== undefined) {
      await syncInverseLinks(clientId, clientData.linkedClients, oldLinks);
    }

    revalidatePath('/clientes');
    revalidatePath(`/clientes/${clientId}/editar`);
    revalidatePath('/');
  } catch (error) {
    console.error('Error updating client: ', error);
    throw new Error('Failed to update client.');
  }
}

/**
 * Vincula dois clientes bidirecionalmente direto no banco (usado dentro da tela da viagem).
 */
export async function linkClientsBidirectional(
  sourceClientId: string,
  targetClientId: string,
  relationship: string
): Promise<void> {
  if (!sourceClientId || !targetClientId || sourceClientId === targetClientId) return;

  const sourceRef = doc(db, 'clients', sourceClientId);
  const sourceSnap = await getDoc(sourceRef);
  if (!sourceSnap.exists()) return;

  const oldLinks: LinkedClient[] = sourceSnap.data().linkedClients || [];
  const filtered = oldLinks.filter((l) => l.clientId !== targetClientId);
  const newLinks: LinkedClient[] = [...filtered, { clientId: targetClientId, relationship }];

  await updateDoc(sourceRef, { linkedClients: newLinks });
  await syncInverseLinks(sourceClientId, newLinks, oldLinks);

  revalidatePath('/clientes');
}

/**
 * Remove vínculo bidirecional entre dois clientes direto no banco.
 */
export async function unlinkClientsBidirectional(
  sourceClientId: string,
  targetClientId: string
): Promise<void> {
  if (!sourceClientId || !targetClientId) return;

  const sourceRef = doc(db, 'clients', sourceClientId);
  const sourceSnap = await getDoc(sourceRef);
  if (!sourceSnap.exists()) return;

  const oldLinks: LinkedClient[] = sourceSnap.data().linkedClients || [];
  const newLinks = oldLinks.filter((l) => l.clientId !== targetClientId);

  await updateDoc(sourceRef, { linkedClients: newLinks });
  await syncInverseLinks(sourceClientId, newLinks, oldLinks);

  revalidatePath('/clientes');
}

/**
 * Importa múltiplos clientes em lotes (writeBatch de até 400 operações) evitando duplicados por CPF ou nome.
 */
export async function importClientsBatch(
  incomingClients: Array<Pick<Client, 'name' | 'cpf' | 'birthDate'> & Partial<Omit<Client, 'id'>>>
): Promise<{ created: number; skipped: number; createdMap: Record<string, Client> }> {
  const existing = await getClients();
  const existingByCpf = new Map<string, Client>();
  const existingByName = new Map<string, Client>();

  const normName = (s: string) =>
    s
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  for (const c of existing) {
    const digits = (c.cpf || '').replace(/\D/g, '');
    if (digits.length >= 9) existingByCpf.set(digits, c);
    if (c.name) existingByName.set(normName(c.name), c);
  }

  const toInsert: Array<{ refId: string; data: Omit<Client, 'id'>; key: string }> = [];
  let skipped = 0;

  const seenInBatchCpf = new Set<string>();
  const seenInBatchName = new Set<string>();

  for (const item of incomingClients) {
    const cleanName = (item.name || '').trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2) {
      skipped++;
      continue;
    }

    const cpfDigits = (item.cpf || '').replace(/\D/g, '');
    const normalized = normName(cleanName);

    const alreadyExists =
      (cpfDigits.length >= 9 && (existingByCpf.has(cpfDigits) || seenInBatchCpf.has(cpfDigits))) ||
      existingByName.has(normalized) ||
      seenInBatchName.has(normalized);

    if (alreadyExists) {
      skipped++;
      continue;
    }

    if (cpfDigits.length >= 9) seenInBatchCpf.add(cpfDigits);
    seenInBatchName.add(normalized);

    const newDocRef = doc(collection(db, 'clients'));
    const data: Omit<Client, 'id'> = {
      name: cleanName,
      cpf: cpfDigits,
      birthDate: normalizeBirthDateDigits(item.birthDate),
      rg: item.rg || '',
      address: item.address || '',
      whatsapp: toDigitsOnly(item.whatsapp),
      email: item.email || '',
      emergencyContacts: (item.emergencyContacts || []).map((ec) => ({
        ...ec,
        phone: toDigitsOnly(ec.phone),
      })),
      hasDisability: Boolean(item.hasDisability),
      disabilityDetails: item.disabilityDetails || '',
      paymentStatus: 'Pendente',
      linkedClients: [],
      isHalfPrice: false,
    };

    toInsert.push({ refId: newDocRef.id, data, key: normalized });
  }

  const createdMap: Record<string, Client> = {};
  const CHUNK_SIZE = 400;

  for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
    const chunk = toInsert.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const entry of chunk) {
      const ref = doc(db, 'clients', entry.refId);
      batch.set(ref, sanitizeForFirestore(entry.data));
      createdMap[entry.key] = { id: entry.refId, ...entry.data };
    }
    await batch.commit();
  }

  revalidatePath('/clientes');
  revalidatePath('/');

  return {
    created: toInsert.length,
    skipped,
    createdMap,
  };
}

export async function deleteClient(clientId: string) {
  const tripHistory = await getClientTripHistory(clientId);
  if (tripHistory.length > 0) {
    throw new Error('Cannot delete a client with trip history.');
  }
  try {
    const clientRef = doc(db, 'clients', clientId);
    const clientSnap = await getDoc(clientRef);
    const linksToRemove: LinkedClient[] = clientSnap.exists()
      ? clientSnap.data().linkedClients || []
      : [];

    await deleteDoc(clientRef);

    if (linksToRemove.length > 0) {
      await syncInverseLinks(clientId, [], linksToRemove);
    }

    revalidatePath('/clientes');
    revalidatePath('/');
  } catch (error) {
    console.error('Error deleting client: ', error);
    throw new Error('Failed to delete client.');
  }
}

export async function getClientTripHistory(clientId: string): Promise<Trip[]> {
  const allTrips = await getTrips();
  return allTrips.filter((trip) =>
    trip.clients.some((client: TripClient) => client.id === clientId)
  );
}

// --- TRIP FUNCTIONS ---

const docToTrip = (docSnap: QueryDocumentSnapshot<DocumentData> | DocumentData): Trip => {
  const data = docSnap.data();
  const clients: TripClient[] = (data.clients || []).map((client: TripClient) => ({
    ...client,
    payments: client.payments || [],
    linkedClients: client.linkedClients || [],
    emergencyContacts: client.emergencyContacts || [],
  }));
  return {
    id: docSnap.id,
    title: data.title || '',
    destination: data.destination || '',
    hotelName: data.hotelName || '',
    description: data.description || '',
    estimatedValue: Number(data.estimatedValue || 0),
    halfPriceValue: data.halfPriceValue !== undefined ? Number(data.halfPriceValue) : undefined,
    childAgeLimit: data.childAgeLimit !== undefined ? Number(data.childAgeLimit) : undefined,
    hotelValue: data.hotelValue !== undefined ? Number(data.hotelValue) : undefined,
    childHotelValue: data.childHotelValue !== undefined ? Number(data.childHotelValue) : undefined,
    insuranceValue: Number(data.insuranceValue || 0),
    insuranceProviderName: data.insuranceProviderName || '',
    insuranceTiers: data.insuranceTiers || undefined,
    maxReservations: Number(data.maxReservations || 0),
    startDate: data.startDate || '',
    endDate: data.endDate || '',
    clients,
    partners: data.partners || [],
    otherCosts: data.otherCosts || [],
    hotelPayments: data.hotelPayments || [],
    hotelScheduledPayments: data.hotelScheduledPayments || [],
    hotelPaymentDueDate: data.hotelPaymentDueDate,
    paperworkComplete: Boolean(data.paperworkComplete),
    paymentsComplete: Boolean(data.paymentsComplete),
    schedulingConflicts: Boolean(data.schedulingConflicts),
    status: data.status || 'Em andamento',
    buses: data.buses || [],
    busSeatLayout: data.busSeatLayout || 'standard',
    aiAdvice: data.aiAdvice || '',
  };
};

export async function getTrips(): Promise<Trip[]> {
  const tripsCol = collection(db, 'trips');
  const tripSnapshot = await getDocs(tripsCol);
  return tripSnapshot.docs.map(docToTrip);
}

export async function getTripById(tripId: string): Promise<Trip | null> {
  const tripRef = doc(db, 'trips', tripId);
  const tripSnap = await getDoc(tripRef);
  if (tripSnap.exists()) {
    return docToTrip(tripSnap);
  }
  return null;
}

export async function addTrip(tripData: Omit<Trip, 'id'>): Promise<string> {
  try {
    const payload = {
      ...tripData,
      clients: normalizeTripClientsForStorage(tripData.clients || []),
    };
    const docRef = await addDoc(collection(db, 'trips'), sanitizeForFirestore(payload));
    revalidatePath('/viagens');
    revalidatePath('/');
    revalidatePath('/agenda');
    revalidatePath('/relatorios');
    return docRef.id;
  } catch (error) {
    console.error('Error adding trip: ', error);
    throw new Error('Failed to add trip.');
  }
}

export async function updateTrip(tripId: string, tripData: Partial<Omit<Trip, 'id'>>) {
  try {
    const tripRef = doc(db, 'trips', tripId);
    const payload = {
      ...tripData,
      ...(tripData.clients
        ? { clients: normalizeTripClientsForStorage(tripData.clients) }
        : {}),
    };
    await updateDoc(tripRef, sanitizeForFirestore(payload) as UpdateData<DocumentData>);
    revalidatePath('/viagens');
    revalidatePath(`/viagens/${tripId}`);
    revalidatePath('/');
    revalidatePath('/agenda');
    revalidatePath('/relatorios');
  } catch (error) {
    console.error('Error updating trip: ', error);
    throw new Error('Failed to update trip.');
  }
}

export async function deleteTrip(tripId: string) {
  try {
    const tripRef = doc(db, 'trips', tripId);
    await deleteDoc(tripRef);
    revalidatePath('/viagens');
    revalidatePath('/');
    revalidatePath('/agenda');
    revalidatePath('/relatorios');
  } catch (error) {
    console.error('Error deleting trip: ', error);
    throw new Error('Failed to delete trip.');
  }
}

// --- MANUAL EVENT FUNCTIONS ---

const docToManualEvent = (docSnap: QueryDocumentSnapshot<DocumentData>): ManualEvent => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    title: data.title || '',
    date: data.date || '',
  };
};

export async function getManualEvents(): Promise<ManualEvent[]> {
  const eventsCol = collection(db, 'manualEvents');
  const eventSnapshot = await getDocs(eventsCol);
  return eventSnapshot.docs.map(docToManualEvent);
}

export async function addManualEvent(eventData: Omit<ManualEvent, 'id'>): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, 'manualEvents'), sanitizeForFirestore(eventData));
    revalidatePath('/agenda');
    revalidatePath('/');
    return docRef.id;
  } catch (error) {
    console.error('Error adding manual event: ', error);
    throw new Error('Failed to add manual event.');
  }
}

export async function deleteManualEvent(eventId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'manualEvents', eventId));
    revalidatePath('/agenda');
    revalidatePath('/');
  } catch (error) {
    console.error('Error deleting manual event: ', error);
    throw new Error('Failed to delete manual event.');
  }
}

// --- PLANNING FUNCTIONS ---

const docToPlanningIdea = (
  docSnap: QueryDocumentSnapshot<DocumentData> | DocumentData
): PlanningIdea => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    destination: data.destination || '',
    title: data.title || '',
    ageGroup: data.ageGroup,
    season: data.season,
    estimatedCost: data.estimatedCost,
    userPrompt: data.userPrompt,
    itinerary: data.itinerary || '',
    gifts: data.gifts || '',
    tours: data.tours || '',
    restaurants: data.restaurants || '',
    climate: data.climate || '',
    history: data.history || '',
    status: data.status || 'active',
    createdAt: data.createdAt || new Date().toISOString(),
  };
};

export async function getPlanningIdeas(): Promise<PlanningIdea[]> {
  try {
    const col = collection(db, 'planning');
    const q = query(col, where('status', '==', 'active'));
    const snapshot = await getDocs(q);
    const ideas = snapshot.docs.map(docToPlanningIdea);
    return ideas.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    console.error('Error fetching planning ideas:', error);
    return [];
  }
}

export async function addPlanningIdea(idea: Omit<PlanningIdea, 'id'>) {
  const docRef = await addDoc(collection(db, 'planning'), sanitizeForFirestore(idea));
  revalidatePath('/planejamento');
  return docRef.id;
}

export async function updatePlanningStatus(id: string, status: PlanningStatus) {
  const ref = doc(db, 'planning', id);
  await updateDoc(ref, { status });
  revalidatePath('/planejamento');
}
