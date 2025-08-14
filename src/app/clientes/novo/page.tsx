
"use client"

import { PageHeader } from "@/components/page-header";
import { ClientForm } from "./components/client-form";
import { Card, CardContent } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { mockClients } from "@/lib/data";
import type { Client } from "@/lib/types";
import { parse } from "date-fns";

export default function NovoClientePage() {
  const router = useRouter();

  const handleClientSave = (newClientData: Omit<Client, 'id'>) => {
    const newClient: Client = {
      ...newClientData,
      id: `client-${Date.now()}`,
      // The form now passes a Date object directly, so no need to parse again
      // birthDate: parse(newClientData.birthDate, 'dd/MM/yyyy', new Date()), 
      paymentStatus: 'Pendente',
      amountPaid: 0,
      linkedClients: [],
    };
    mockClients.push(newClient);
    router.push('/clientes');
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
