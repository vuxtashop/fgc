
"use client"

import { notFound } from "next/navigation";
import { mockTrips } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ClientList } from "./components/client-list";
import { TripAdvisor } from "./components/trip-advisor";
import { TripDetails } from "./components/trip-details";
import { useState, useEffect } from "react";
import type { Trip, Client } from "@/lib/types";

export default function TripDetailsPage({ params }: { params: { id: string } }) {
  const [trip, setTrip] = useState<Trip | undefined>(undefined);
  const { id } = params;

  useEffect(() => {
    const foundTrip = mockTrips.find((t) => t.id === id);
    setTrip(foundTrip);
  }, [id]);


  if (!trip) {
    // Pode mostrar um loader aqui enquanto `trip` é indefinido
    const tripData = mockTrips.find((t) => t.id === id);
     if (!tripData) {
        notFound();
     }
     // For server-side rendering, to avoid flash of notFound
     if (!trip) {
        // This is a bit of a hack to avoid a flash of 404 on initial load.
        // In a real app, this would be handled by a loading state.
        return null;
     }
  }
  
  if (!trip) {
    return notFound();
  }

  const handleClientListUpdate = (updatedClients: Client[]) => {
    if (trip) {
      const updatedTrip = { ...trip, clients: updatedClients, reservations: updatedClients.length };
      setTrip(updatedTrip);
      // Aqui você também atualizaria os dados no seu "banco de dados" (mockTrips) se necessário
      const tripIndex = mockTrips.findIndex(t => t.id === trip.id);
      if(tripIndex !== -1) {
          mockTrips[tripIndex] = updatedTrip;
      }
    }
  };
  
  const handleTripUpdate = (updatedTrip: Trip) => {
    setTrip(updatedTrip);
    const tripIndex = mockTrips.findIndex(t => t.id === updatedTrip.id);
      if(tripIndex !== -1) {
          mockTrips[tripIndex] = updatedTrip;
      }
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
          <ClientList trip={trip} onClientListUpdate={handleClientListUpdate} />
        </TabsContent>
        <TabsContent value="advisor">
            <TripAdvisor trip={trip} />
        </TabsContent>
      </Tabs>
    </>
  );
}
