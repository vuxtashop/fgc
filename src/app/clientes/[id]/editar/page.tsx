import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { mockClients } from "@/lib/data";
import { EditClientForm } from "./components/edit-client-form";

export default function EditarClientePage({ params }: { params: { id: string } }) {
  const client = mockClients.find((c) => c.id === params.id);
  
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
          <EditClientForm client={client} />
        </CardContent>
      </Card>
    </>
  );
}
