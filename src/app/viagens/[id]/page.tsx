
"use client"

import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useState, useEffect } from "react";
import type { Trip, Client, TripClient } from "@/lib/types";
import { getTripById, updateTrip, getClients } from "@/lib/firebase/firestore";
import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";

const TripDetails = dynamic(() => import('./components/trip-details').then(mod => mod.TripDetails));
const ClientList = dynamic(() => import('./components/client-list').then(mod => mod.ClientList));
const TripAdvisor = dynamic(() => import('./components/trip-advisor').then(mod => mod.TripAdvisor));

export default function TripDetailsPage({ params }: { params: { id: string } }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [allClients, setAllClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { id } = params;

  useEffect(() => {
    async function fetchData() {
        setIsLoading(true);
        try {
            const [tripData, clientsData] = await Promise.all([
                getTripById(id),
                getClients()
            ]);
            
            if (tripData) {
                setTrip(tripData);
            }
            setAllClients(clientsData);
        } catch (error) {
            console.error("Failed to fetch trip data", error);
        } finally {
            setIsLoading(false);
        }
    }
    fetchData();
  }, [id]);

  if (isLoading) {
    return <div className="flex h-full w-full items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>
  }
  
  if (!trip) {
    notFound();
  }

  const handleTripUpdate = async (updatedTripData: Partial<Omit<Trip, 'id'>>) => {
    try {
        await updateTrip(id, updatedTripData);
        const refreshedTrip = await getTripById(id);
        if (refreshedTrip) setTrip(refreshedTrip);
    } catch (error) {
        console.error("Failed to update trip:", error);
    }
  };
  
  const handleClientListUpdate = (updatedClients: TripClient[]) => {
    handleTripUpdate({ clients: updatedClients });
  }

  return (
    <>
      <PageHeader
        title={trip.title}
        description={`Gerencie todos os detalhes da viagem para ${trip.destination}.`}
      />
      <Tabs defaultValue="details" className="w-full">
        <TabsList className="grid w-full grid-cols-3 md:w-[400px]">
          <TabsTrigger value="details">Detalhes e Custos</TabsTrigger>
          <TabsTrigger value="clients">Clientes</TabsTrigger>
          <TabsTrigger value="advisor">Consultor AI</TabsTrigger>
        </TabsList>
        <TabsContent value="details">
          <TripDetails trip={trip} onTripUpdate={handleTripUpdate} />
        </TabsContent>
        <TabsContent value="clients">
          <ClientList trip={trip} allClients={allClients} onClientListUpdate={handleClientListUpdate} />
        </TabsContent>
        <TabsContent value="advisor">
            <TripAdvisor trip={trip} />
        </TabsContent>
      </Tabs>
    </>
  );
}
