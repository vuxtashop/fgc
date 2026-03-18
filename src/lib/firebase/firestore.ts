
"use server"

import { db } from './config';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, DocumentData, QueryDocumentSnapshot, writeBatch, getDoc, query, where, limit, orderBy } from 'firebase/firestore';
import type { Partner, PartnerCategory, Client, Trip, ManualEvent, TripClient, LinkedClient, PlanningIdea, PlanningStatus } from '@/lib/types';
import { revalidatePath } from 'next/cache';

// --- HELPER FOR BI-DIRECTIONAL LINKS ---

const RELATIONSHIP_INVERSES: Record<string, string> = {
    'Pai/Mãe': 'Filho(a)',
    'Filho(a)': 'Pai/Mãe',
    'Irmão(ã)': 'Irmão(ã)',
    'Cônjuge': 'Cônjuge',
    'Amigo(a)': 'Amigo(a)',
    'Outro': 'Outro'
};

function getInverseRelationship(rel: string): string {
    return RELATIONSHIP_INVERSES[rel] || rel;
}

async function syncInverseLinks(sourceId: string, newLinks: LinkedClient[] = [], oldLinks: LinkedClient[] = []) {
    const newIds = new Set(newLinks.map(l => l.clientId));
    const oldIds = new Set(oldLinks.map(l => l.clientId));

    // Links to add to other clients
    const toAdd = newLinks.filter(l => !oldIds.has(l.clientId));
    // Links to remove from other clients
    const toRemove = oldLinks.filter(l => !newIds.has(l.clientId));

    // Also check for updated relationships in existing links
    const toUpdate = newLinks.filter(l => oldIds.has(l.clientId));

    const batch = writeBatch(db);

    // Add or Update inverse links
    for (const link of [...toAdd, ...toUpdate]) {
        const targetRef = doc(db, 'clients', link.clientId);
        const targetSnap = await getDoc(targetRef);
        if (targetSnap.exists()) {
            const targetData = targetSnap.data();
            const targetLinks: LinkedClient[] = targetData.linkedClients || [];
            
            const inverseRel = getInverseRelationship(link.relationship);
            const existingLinkIndex = targetLinks.findIndex(l => l.clientId === sourceId);

            if (existingLinkIndex > -1) {
                // Update existing inverse link if relationship changed
                if (targetLinks[existingLinkIndex].relationship !== inverseRel) {
                    targetLinks[existingLinkIndex].relationship = inverseRel;
                    batch.update(targetRef, { linkedClients: targetLinks });
                }
            } else {
                // Add new inverse link
                targetLinks.push({ clientId: sourceId, relationship: inverseRel });
                batch.update(targetRef, { linkedClients: targetLinks });
            }
        }
    }

    // Remove inverse links
    for (const link of toRemove) {
        const targetRef = doc(db, 'clients', link.clientId);
        const targetSnap = await getDoc(targetRef);
        if (targetSnap.exists()) {
            const targetData = targetSnap.data();
            const targetLinks: LinkedClient[] = targetData.linkedClients || [];
            const filteredLinks = targetLinks.filter(l => l.clientId !== sourceId);
            if (filteredLinks.length !== targetLinks.length) {
                batch.update(targetRef, { linkedClients: filteredLinks });
            }
        }
    }

    await batch.commit();
}

// --- PARTNER FUNCTIONS ---

function isPartnerCategory(category: string): category is PartnerCategory {
  const categories: PartnerCategory[] = ['Transporte', 'Hospedagem', 'Alimentação', 'Passeio', 'Guias', 'Seguros', 'Outro'];
  return categories.includes(category as PartnerCategory);
}

const docToPartner = (doc: QueryDocumentSnapshot<DocumentData> | DocumentData): Partner => {
  const data = doc.data();
  const category = isPartnerCategory(data.category) ? data.category : 'Outro';
  return {
    id: doc.id,
    name: data.name || '',
    category: category,
    phone: data.phone || '',
    email: data.email || '',
    cnpj: data.cnpj || '',
    pixKey: data.pixKey || '',
  };
};

export async function getPartners(): Promise<Partner[]> {
  const partnersCol = collection(db, 'partners');
  const partnerSnapshot = await getDocs(partnersCol);
  return partnerSnapshot.docs.map(docToPartner);
}

export async function addPartner(partnerData: Omit<Partner, 'id'>) {
    try {
        const docRef = await addDoc(collection(db, 'partners'), partnerData);
        revalidatePath('/parceiros');
        return docRef.id;
    } catch (error) {
        console.error("Error adding partner: ", error);
        throw new Error("Failed to add partner.");
    }
}

export async function updatePartner(partnerId: string, partnerData: Partial<Omit<Partner, 'id'>>) {
    try {
        const partnerRef = doc(db, 'partners', partnerId);
        await updateDoc(partnerRef, partnerData);
        revalidatePath('/parceiros');
    } catch (error) {
        console.error("Error updating partner: ", error);
        throw new Error("Failed to update partner.");
    }
}

export async function deletePartner(partnerId: string) {
    try {
        const partnerRef = doc(db, 'partners', partnerId);
        await deleteDoc(partnerRef);
        revalidatePath('/parceiros');
    } catch (error) {
        console.error("Error deleting partner: ", error);
        throw new Error("Failed to delete partner.");
    }
}

// --- CLIENT FUNCTIONS ---

const docToClient = (doc: QueryDocumentSnapshot<DocumentData> | DocumentData): Client => {
    const data = doc.data();
    return {
        id: doc.id,
        name: data.name || '',
        birthDate: data.birthDate || '',
        rg: data.rg || '',
        cpf: data.cpf || '',
        address: data.address || '',
        whatsapp: data.whatsapp || '',
        email: data.email || '',
        emergencyContacts: data.emergencyContacts || [],
        hasDisability: data.hasDisability || false,
        disabilityDetails: data.disabilityDetails || '',
        paymentStatus: data.paymentStatus || 'Pendente',
        linkedClients: data.linkedClients || [],
        isHalfPrice: data.isHalfPrice || false,
    };
}

export async function getClients(): Promise<Client[]> {
    const clientsCol = collection(db, 'clients');
    const clientSnapshot = await getDocs(clientsCol);
    return clientSnapshot.docs.map(docToClient);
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
        const cpfDigits = clientData.cpf?.replace(/\D/g, '');
        const dataToSave = {
            ...clientData,
            cpf: cpfDigits || '',
        };
        const docRef = await addDoc(collection(db, 'clients'), dataToSave);
        
        // Handle bi-directional linking
        if (dataToSave.linkedClients && dataToSave.linkedClients.length > 0) {
            await syncInverseLinks(docRef.id, dataToSave.linkedClients);
        }

        revalidatePath('/clientes');
        return docRef.id;
    } catch (error) {
        console.error("Error adding client: ", error);
        throw new Error("Failed to add client.");
    }
}

export async function updateClient(clientId: string, clientData: Partial<Omit<Client, 'id'>>) {
    try {
        // Get existing client to handle link synchronization
        const clientRef = doc(db, 'clients', clientId);
        const oldSnap = await getDoc(clientRef);
        const oldLinks = oldSnap.exists() ? (oldSnap.data().linkedClients || []) : [];

        const cpfDigits = clientData.cpf?.replace(/\D/g, '');
        const dataToSave = {
            ...clientData,
            cpf: cpfDigits || '',
        };
        
        await updateDoc(clientRef, dataToSave);

        // Sync bi-directional links
        if (clientData.linkedClients !== undefined) {
            await syncInverseLinks(clientId, clientData.linkedClients, oldLinks);
        }

        revalidatePath('/clientes');
        revalidatePath(`/clientes/${clientId}/editar`);
    } catch (error) {
        console.error("Error updating client: ", error);
        throw new Error("Failed to update client.");
    }
}

export async function deleteClient(clientId: string) {
    const tripHistory = await getClientTripHistory(clientId);
    if (tripHistory.length > 0) {
        throw new Error("Cannot delete a client with trip history.");
    }
    try {
        const clientRef = doc(db, 'clients', clientId);
        const clientSnap = await getDoc(clientRef);
        const linksToRemove = clientSnap.exists() ? (clientSnap.data().linkedClients || []) : [];

        await deleteDoc(clientRef);

        // Remove inverse links from other clients when a client is deleted
        if (linksToRemove.length > 0) {
            await syncInverseLinks(clientId, [], linksToRemove);
        }

        revalidatePath('/clientes');
    } catch (error) {
        console.error("Error deleting client: ", error);
        throw new Error("Failed to delete client.");
    }
}


export async function getClientTripHistory(clientId: string): Promise<Trip[]> {
    const allTrips = await getTrips();
    const clientTrips = allTrips.filter(trip => 
        trip.clients.some((client: TripClient) => client.id === clientId)
    );
    return clientTrips;
}


// --- TRIP FUNCTIONS ---

const docToTrip = (doc: QueryDocumentSnapshot<DocumentData> | DocumentData): Trip => {
    const data = doc.data();
    // Ensure clients have a payments array if it's missing
    const clients = (data.clients || []).map((client: TripClient) => ({
        ...client,
        payments: client.payments || [],
    }));
    return {
        id: doc.id,
        title: data.title || '',
        destination: data.destination || '',
        estimatedValue: data.estimatedValue || 0,
        halfPriceValue: data.halfPriceValue,
        hotelValue: data.hotelValue,
        insuranceValue: data.insuranceValue || 0,
        maxReservations: data.maxReservations || 0,
        startDate: data.startDate || '',
        endDate: data.endDate || '',
        clients,
        partners: data.partners || [],
        otherCosts: data.otherCosts || [],
        hotelPayments: data.hotelPayments || [],
        hotelScheduledPayments: data.hotelScheduledPayments || [],
        hotelPaymentDueDate: data.hotelPaymentDueDate,
        paperworkComplete: data.paperworkComplete || false,
        paymentsComplete: data.paymentsComplete || false,
        schedulingConflicts: data.schedulingConflicts || false,
        status: data.status || 'Em andamento',
        buses: data.buses || [], // Incluído para garantir que a lista de ônibus seja lida
        aiAdvice: data.aiAdvice || '', // Novo campo para consultoria persistente
    }
}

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
        const docRef = await addDoc(collection(db, 'trips'), tripData);
        revalidatePath('/viagens');
        return docRef.id;
    } catch (error) {
        console.error("Error adding trip: ", error);
        throw new Error("Failed to add trip.");
    }
}

export async function updateTrip(tripId: string, tripData: Partial<Omit<Trip, 'id'>>) {
    try {
        const tripRef = doc(db, 'trips', tripId);
        await updateDoc(tripRef, tripData);
        revalidatePath('/viagens');
        revalidatePath(`/viagens/${tripId}`);
    } catch (error) {
        console.error("Error updating trip: ", error);
        throw new Error("Failed to update trip.");
    }
}

// --- MANUAL EVENT FUNCTIONS ---

const docToManualEvent = (doc: QueryDocumentSnapshot<DocumentData>): ManualEvent => {
    const data = doc.data();
    return {
        id: doc.id,
        title: data.title || '',
        date: data.date || '',
    };
}

export async function getManualEvents(): Promise<ManualEvent[]> {
    const eventsCol = collection(db, 'manualEvents');
    const eventSnapshot = await getDocs(eventsCol);
    return eventSnapshot.docs.map(docToManualEvent);
}

export async function addManualEvent(eventData: Omit<ManualEvent, 'id'>): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, 'manualEvents'), eventData);
        revalidatePath('/agenda');
        return docRef.id;
    } catch (error) {
        console.error("Error adding manual event: ", error);
        throw new Error("Failed to add manual event.");
    }
}

// --- PLANNING FUNCTIONS ---

const docToPlanningIdea = (doc: QueryDocumentSnapshot<DocumentData> | DocumentData): PlanningIdea => {
  const data = doc.data();
  return {
    id: doc.id,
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
    // Removido orderBy do query para evitar necessidade de índices manuais no Firestore
    const q = query(col, where('status', '==', 'active'));
    const snapshot = await getDocs(q);
    const ideas = snapshot.docs.map(docToPlanningIdea);
    
    // Ordenar na memória para garantir compatibilidade total sem índices manuais
    return ideas.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    console.error("Error fetching planning ideas:", error);
    return [];
  }
}

export async function addPlanningIdea(idea: Omit<PlanningIdea, 'id'>) {
  const docRef = await addDoc(collection(db, 'planning'), idea);
  revalidatePath('/planejamento');
  return docRef.id;
}

export async function updatePlanningStatus(id: string, status: PlanningStatus) {
  const ref = doc(db, 'planning', id);
  await updateDoc(ref, { status });
  revalidatePath('/planejamento');
}
