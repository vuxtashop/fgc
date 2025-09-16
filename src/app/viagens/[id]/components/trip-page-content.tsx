
"use client"

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useState } from "react";
import type { Trip, Client, TripClient } from "@/lib/types";
import { getTripById, updateTrip } from "@/lib/firebase/firestore";
import dynamic from "next/dynamic";

const TripDetails = dynamic(() => import('./trip-details').then(mod => mod.TripDetails));
const ClientList = dynamic(() => import('./client-list').then(mod => mod.ClientList));
const TripAdvisor = dynamic(() => import('./trip-advisor').then(mod => mod.TripAdvisor));

interface TripPageContentProps {
    initialTrip: Trip;
    allClients: Client[];
}

export function TripPageContent({ initialTrip, allClients }: TripPageContentProps) {
  const [trip, setTrip] = useState<Trip>(initialTrip);
  const { id } = initialTrip;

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
  );
}
