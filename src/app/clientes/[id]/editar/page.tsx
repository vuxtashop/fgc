
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getClientById, getClients } from "@/lib/firebase/firestore";
import type { Client } from "@/lib/types";
import { EditClientForm } from "./components/edit-client-form";
import { notFound } from "next/navigation";

// This page is now a server component by default
// export const dynamic = "force-dynamic"; // Use if data needs to be fresh on every request
export const revalidate = 60; // Revalidate data every 60 seconds

async function getClientData(id: string): Promise<{ client: Client | null; otherClients: Client[] }> {
    try {
        const client = await getClientById(id);
        const allClients = await getClients();
        const otherClients = allClients.filter(c => c.id !== id);
        return { client, otherClients };
    } catch (error) {
        console.error("Failed to fetch client data:", error);
        return { client: null, otherClients: [] };
    }
}

export default async function EditarClientePage({ params }: { params: { id: string } }) {
  const { client, otherClients } = await getClientData(params.id);
  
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
          <EditClientForm client={client} otherClients={otherClients} />
        </CardContent>
      </Card>
    </>
  );
}
