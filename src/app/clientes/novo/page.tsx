
"use client"

import { PageHeader } from "@/components/page-header";
import { ClientForm } from "./components/client-form";
import { Card, CardContent } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import type { Client } from "@/lib/types";
import { addClient } from "@/lib/firebase/firestore";

export default function NovoClientePage() {
  const router = useRouter();

  const handleClientSave = async (newClientData: Omit<Client, 'id'>) => {
    try {
      const newClientId = await addClient(newClientData);
      // Optional: Redirect to the edit page of the new client or back to the list
      router.push(`/clientes/${newClientId}/editar`);
    } catch (error) {
      console.error("Failed to save client:", error);
      // Handle error, maybe show a toast message
    }
  };

  return (
    <>
      <PageHeader
        title="Novo Cliente"
        description="Preencha o formulário para cadastrar um novo cliente."
      />
      <Card>
        <CardContent className="pt-6">
          <ClientForm onSave={handleClientSave} />
        </CardContent>
      </Card>
    </>
  );
}
