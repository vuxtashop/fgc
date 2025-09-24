

import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getClientById, getClients, getClientTripHistory } from "@/lib/firebase/firestore";
import type { Client, Trip } from "@/lib/types";
import { EditClientForm } from "./components/edit-client-form";
import { notFound } from "next/navigation";

export const revalidate = 60; // Revalidate data every 60 seconds

async function getClientData(id: string): Promise<{ client: Client | null; otherClients: Client[]; tripHistory: Trip[] }> {
    try {
        const client = await getClientById(id);
        if (!client) {
            return { client: null, otherClients: [], tripHistory: [] };
        }
        const allClients = await getClients();
        const otherClients = allClients.filter(c => c.id !== id);
        const tripHistory = await getClientTripHistory(id);
        return { client, otherClients, tripHistory };
    } catch (error) {
        console.error("Failed to fetch client data:", error);
        return { client: null, otherClients: [], tripHistory: [] };
    }
}

export default async function EditarClientePage({ params }: { params: { id: string } }) {
  const { client, otherClients, tripHistory } = await getClientData(params.id);
  
  if (!client) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={`Editar Cliente: ${client.name}`}
        description="Atualize as informações do cliente abaixo."
      />
      <Card>
        <CardContent className="pt-6">
          <EditClientForm client={client} otherClients={otherClients} tripHistory={tripHistory} />
        </CardContent>
      </Card>
    </>
  );
}
