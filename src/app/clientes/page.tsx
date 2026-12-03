'use client';

import { useMemo, useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import {
  Accessibility,
  Edit,
  FileDown,
  FileSpreadsheet,
  Link2,
  Loader2,
  PlusCircle,
  Search,
} from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { ExcelImportDialog } from '@/components/excel-import-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { getClients, getTrips } from '@/lib/firebase/firestore';
import { exportClientsToExcel } from '@/lib/excel-fgc';
import { calculateAge } from '@/lib/trip-calculations';
import { formatBirthDate, formatCpf, formatPhone, normalizeText } from '@/lib/utils';
import type { Client } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';

function ClientListComponent() {
  const { toast } = useToast();
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isImportOpen, setIsImportOpen] = useState(false);

  const fetchClients = useCallback(async () => {
    setIsLoading(true);
    try {
      const clientList = await getClients();
      setClients(clientList);
    } catch (error) {
      console.error('Failed to fetch clients', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const filteredClients = useMemo(() => {
    if (!searchQuery.trim()) return clients;
    const norm = normalizeText(searchQuery);
    const digits = searchQuery.replace(/\D/g, '');
    return clients.filter((client) => {
      const nameHit = normalizeText(client.name).includes(norm);
      const cpfHit =
        digits.length >= 2 && (client.cpf || '').replace(/\D/g, '').includes(digits);
      const phoneHit =
        digits.length >= 3 && (client.whatsapp || '').replace(/\D/g, '').includes(digits);
      return nameHit || cpfHit || phoneHit;
    });
  }, [clients, searchQuery]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      // Busca viagens sob demanda apenas ao exportar (economiza leituras no Firestore ao abrir a página)
      const trips = await getTrips();
      exportClientsToExcel(filteredClients, trips);
      toast({ title: 'Excel de Clientes exportado!' });
    } catch {
      toast({ title: 'Erro ao exportar clientes', variant: 'destructive' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Clientes"
        description={`Base unificada de passageiros (${clients.length} cadastrados).`}
      >
        <Button
          onClick={() => setIsImportOpen(true)}
          variant="outline"
          className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
        >
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Importar do Excel
        </Button>
        <Button onClick={handleExport} variant="outline" disabled={isExporting || clients.length === 0}>
          {isExporting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <FileDown className="mr-2 h-4 w-4" />
          )}
          Exportar Excel
        </Button>
        <Button asChild>
          <Link href="/clientes/novo">
            <PlusCircle className="mr-2 h-4 w-4" />
            Novo Cliente
          </Link>
        </Button>
      </PageHeader>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg">Base de Passageiros</CardTitle>
              <CardDescription>
                Busque rapidamente por nome, CPF ou WhatsApp.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, CPF ou telefone..."
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Nome</TableHead>
                  <TableHead className="hidden sm:table-cell">CPF</TableHead>
                  <TableHead className="hidden md:table-cell">Nascimento / Idade</TableHead>
                  <TableHead className="hidden lg:table-cell">WhatsApp</TableHead>
                  <TableHead className="hidden lg:table-cell text-center">Vínculos</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                    </TableCell>
                  </TableRow>
                ) : filteredClients.length > 0 ? (
                  filteredClients.map((client) => {
                    const age = calculateAge(client.birthDate);
                    const linksCount = client.linkedClients?.length || 0;
                    return (
                      <TableRow key={client.id} className="hover:bg-slate-50/70">
                        <TableCell className="font-semibold text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{client.name}</span>
                            {client.hasDisability && (
                              <Badge
                                variant="outline"
                                className="border-blue-200 bg-blue-50 text-blue-700 text-[10px] px-1.5"
                              >
                                <Accessibility className="mr-0.5 h-3 w-3" /> PCD
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell font-code text-xs">
                          {formatCpf(client.cpf) || '-'}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs tabular-nums">
                          {client.birthDate ? (
                            <span>
                              {formatBirthDate(client.birthDate)}{' '}
                              {age !== null && (
                                <strong className="text-slate-600">({age}a)</strong>
                              )}
                            </span>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-xs tabular-nums">
                          {formatPhone(client.whatsapp) || '-'}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-center">
                          {linksCount > 0 ? (
                            <Badge variant="secondary" className="text-[11px] gap-1">
                              <Link2 className="h-3 w-3" />
                              {linksCount}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/clientes/${client.id}/editar`}>
                              <Edit className="mr-1.5 h-3.5 w-3.5" />
                              Editar
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      Nenhum cliente encontrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <ExcelImportDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        defaultMode="clients"
        onImported={fetchClients}
      />
    </>
  );
}

export default function ClientesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full w-full items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <ClientListComponent />
    </Suspense>
  );
}
