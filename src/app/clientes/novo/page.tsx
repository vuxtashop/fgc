'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { UnifiedClientForm } from '../components/unified-client-form';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { Client } from '@/lib/types';
import { getClients } from '@/lib/firebase/firestore';

export default function NovoClientePage() {
  const [allClients, setAllClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadClients = useCallback(async () => {
    try {
      const data = await getClients();
      setAllClients(data);
    } catch (error) {
      console.error('Failed to fetch clients:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  return (
    <>
      <PageHeader
        title="Novo Cliente"
        description="Preencha os dados para cadastrar um novo passageiro na base FGC."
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
          {isLoading ? (
            <div className="flex items-center justify-center p-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <UnifiedClientForm
              mode="create"
              otherClients={allClients}
              onCreated={loadClients}
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}
