import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getClientById, getClients, getClientTripHistory } from '@/lib/firebase/firestore';
import type { Client, Trip } from '@/lib/types';
import { UnifiedClientForm } from '../../components/unified-client-form';

export const dynamic = 'force-dynamic';

async function getClientData(
  id: string
): Promise<{ client: Client | null; otherClients: Client[]; tripHistory: Trip[] }> {
  try {
    const client = await getClientById(id);
    if (!client) return { client: null, otherClients: [], tripHistory: [] };
    const [allClients, tripHistory] = await Promise.all([
      getClients(),
      getClientTripHistory(id),
    ]);
    return {
      client,
      otherClients: allClients.filter((c) => c.id !== id),
      tripHistory,
    };
  } catch (error) {
    console.error('Failed to fetch client data:', error);
    return { client: null, otherClients: [], tripHistory: [] };
  }
}

export default async function EditarClientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { client, otherClients, tripHistory } = await getClientData(id);

  if (!client) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={`Editar Cliente: ${client.name}`}
        description="Atualize dados pessoais, necessidades especiais e vínculos familiares."
      >
        <Button asChild variant="outline">
          <Link href="/clientes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar
          </Link>
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="pt-6">
          <UnifiedClientForm
            mode="edit"
            client={client}
            otherClients={otherClients}
            tripHistory={tripHistory}
          />
        </CardContent>
      </Card>
    </>
  );
}
