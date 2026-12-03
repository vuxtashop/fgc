import { notFound } from 'next/navigation';
import type { Trip, Client } from '@/lib/types';
import { getTripById, getClients } from '@/lib/firebase/firestore';
import { TripPageContent } from './components/trip-page-content';

// Sempre busca dados frescos do Firestore no Firebase App Hosting (evita saldo/vagas desatualizados)
export const dynamic = 'force-dynamic';

async function getTripData(id: string): Promise<{ trip: Trip | null; allClients: Client[] }> {
  try {
    const [trip, allClients] = await Promise.all([getTripById(id), getClients()]);
    return { trip, allClients };
  } catch (error) {
    console.error('Failed to fetch trip data:', error);
    return { trip: null, allClients: [] };
  }
}

export default async function TripDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { trip, allClients } = await getTripData(id);

  if (!trip) {
    notFound();
  }

  return <TripPageContent initialTrip={trip} initialClients={allClients} />;
}
