
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import type { Trip, Client } from "@/lib/types";
import { getTripById, getClients } from "@/lib/firebase/firestore";
import { TripPageContent } from "./components/trip-page-content";


// This page is now a server component
export const revalidate = 60; // Revalidate data every 60 seconds

async function getTripData(id: string): Promise<{ trip: Trip | null; allClients: Client[] }> {
    try {
        const trip = await getTripById(id);
        const allClients = await getClients();
        return { trip, allClients };
    } catch (error) {
        console.error("Failed to fetch trip data:", error);
        return { trip: null, allClients: [] };
    }
}


export default async function TripDetailsPage({ params }: { params: { id: string } }) {
  const { trip, allClients } = await getTripData(params.id);

  if (!trip) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={trip.title}
        description={`Gerencie todos os detalhes da viagem para ${trip.destination}.`}
      />
      <TripPageContent initialTrip={trip} allClients={allClients} />
    </>
  );
}
