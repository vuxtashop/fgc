'use client';

import { useEffect, useState } from 'react';
import { notFound, useParams } from 'next/navigation';
import type { Trip } from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, Printer, FileDown } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getClients, getTripById } from '@/lib/firebase/firestore';
import {
  calculateAge,
  getClientInsuranceCharged,
  getClientInsuranceCost,
  hydrateTripClients,
} from '@/lib/trip-calculations';
import { formatBirthDate, formatCpf, formatCurrency } from '@/lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function ListaSeguroPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    async function fetchTrip() {
      setIsLoading(true);
      try {
        const [foundTrip, allClients] = await Promise.all([getTripById(id), getClients()]);
        if (foundTrip) {
          setTrip({
            ...foundTrip,
            clients: hydrateTripClients(foundTrip.clients, allClients),
          });
        }
      } catch (error) {
        console.error('Failed to fetch trip', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchTrip();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!trip) {
    notFound();
  }

  const insuredClients = trip.clients
    .filter(
      (c) =>
        c.reservationStatus !== 'Cancelado' &&
        (c.hasInsurance || getClientInsuranceCost(c) > 0)
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  const totalCharged = insuredClients.reduce(
    (sum, c) => sum + getClientInsuranceCharged(c, trip),
    0
  );
  const totalProvider = insuredClients.reduce(
    (sum, c) => sum + getClientInsuranceCost(c),
    0
  );

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`Lista para Seguro Viagem — ${trip.title}`, 14, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      `Destino: ${trip.destination} • Período: ${format(new Date(trip.startDate), 'dd/MM/yyyy')} a ${format(new Date(trip.endDate), 'dd/MM/yyyy')}`,
      14,
      25
    );
    doc.text(
      `Seguradora: ${trip.insuranceProviderName || 'Padrão'} • Total: ${insuredClients.length} segurados`,
      14,
      31
    );

    autoTable(doc, {
      startY: 36,
      head: [['Nº', 'Nome Completo', 'CPF', 'Nascimento', 'Idade', 'Cobrado', 'Seguradora']],
      body: insuredClients.map((c, idx) => [
        idx + 1,
        c.name,
        formatCpf(c.cpf),
        formatBirthDate(c.birthDate) || '-',
        calculateAge(c.birthDate) ?? '-',
        formatCurrency(getClientInsuranceCharged(c, trip)),
        formatCurrency(getClientInsuranceCost(c)),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [21, 128, 61], fontSize: 9 },
      styles: { fontSize: 9 },
    });

    doc.save(`lista-seguro-${trip.title.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="min-h-screen bg-white p-6 text-slate-900 sm:p-8 print:p-0">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-extrabold">Lista para Seguro Viagem — {trip.title}</h1>
          <p className="text-sm text-muted-foreground">
            {trip.destination} • {format(new Date(trip.startDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })} a{' '}
            {format(new Date(trip.endDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Seguradora: <strong>{trip.insuranceProviderName || 'Não informada'}</strong> •{' '}
            <strong>{insuredClients.length} passageiros segurados</strong>
          </p>
        </div>
        <div className="no-print flex gap-2">
          <Button onClick={handleDownloadPDF} variant="outline" size="sm">
            <FileDown className="mr-1.5 h-4 w-4" />
            Salvar PDF
          </Button>
          <Button onClick={() => window.print()} size="sm">
            <Printer className="mr-1.5 h-4 w-4" />
            Imprimir
          </Button>
        </div>
      </header>

      <main>
        <div className="rounded-lg border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead className="w-12">Nº</TableHead>
                <TableHead>Nome Completo</TableHead>
                <TableHead className="w-40">CPF</TableHead>
                <TableHead className="w-32">Nascimento</TableHead>
                <TableHead className="w-20 text-center">Idade</TableHead>
                <TableHead className="w-28 text-right">Cobrado</TableHead>
                <TableHead className="w-28 text-right">
                  {trip.insuranceProviderName || 'Seguradora'}
                </TableHead>
                <TableHead className="w-24 text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {insuredClients.length > 0 ? (
                insuredClients.map((client, index) => (
                  <TableRow key={client.id} className="break-inside-avoid">
                    <TableCell className="font-bold tabular-nums">{index + 1}</TableCell>
                    <TableCell className="font-semibold">{client.name}</TableCell>
                    <TableCell className="font-code text-xs">{formatCpf(client.cpf)}</TableCell>
                    <TableCell className="text-xs tabular-nums">
                      {formatBirthDate(client.birthDate) || '-'}
                    </TableCell>
                    <TableCell className="text-center text-xs tabular-nums">
                      {calculateAge(client.birthDate) ?? '-'}
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold tabular-nums">
                      {formatCurrency(getClientInsuranceCharged(client, trip))}
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums">
                      {formatCurrency(getClientInsuranceCost(client))}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="outline"
                        className={
                          client.insurancePaid
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                            : 'bg-amber-50 text-amber-800 border-amber-200 text-[10px]'
                        }
                      >
                        {client.insurancePaid ? 'Pago' : 'Pendente'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    Nenhum passageiro com seguro nesta viagem.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
            {insuredClients.length > 0 && (
              <TableFooter>
                <TableRow>
                  <TableHead colSpan={5}>Totais (Diferença: {formatCurrency(totalCharged - totalProvider)})</TableHead>
                  <TableHead className="text-right tabular-nums">{formatCurrency(totalCharged)}</TableHead>
                  <TableHead className="text-right tabular-nums">{formatCurrency(totalProvider)}</TableHead>
                  <TableHead />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
      </main>
    </div>
  );
}
