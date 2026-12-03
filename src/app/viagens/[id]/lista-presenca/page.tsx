'use client';

import { useEffect, useState } from 'react';
import { notFound, useParams } from 'next/navigation';
import type { Trip } from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Loader2, Printer, ShieldCheck, Accessibility, FileDown } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getClients, getTripById } from '@/lib/firebase/firestore';
import {
  calculateAge,
  computeConnectedGroups,
  hydrateTripClients,
  isBusSeatedStatus,
} from '@/lib/trip-calculations';
import { formatBirthDate, formatCpf } from '@/lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function ListaPresencaPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [includeReserved, setIncludeReserved] = useState(true);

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

  const eligibleClients = trip.clients.filter((c) => {
    if (c.reservationStatus === 'Cancelado') return false;
    if (c.isCourtesy) return true;
    if (c.reservationStatus === 'Lista de espera') return false;
    if (!includeReserved && !isBusSeatedStatus(c)) return false;
    return true;
  });

  const sortedClients = computeConnectedGroups(eligibleClients).flat();

  const getBusName = (busId?: string) =>
    trip.buses?.find((b) => b.id === busId)?.name || '-';

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`Lista de Presença — ${trip.title}`, 14, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      `Destino: ${trip.destination}${trip.hotelName ? ` • ${trip.hotelName}` : ''}`,
      14,
      25
    );
    doc.text(
      `Período: ${format(new Date(trip.startDate), 'dd/MM/yyyy')} a ${format(new Date(trip.endDate), 'dd/MM/yyyy')} • ${sortedClients.length} passageiros`,
      14,
      31
    );

    autoTable(doc, {
      startY: 36,
      head: [['Nº', 'Grp', 'Nome do Passageiro', 'CPF', 'DN', 'Polt.', 'Seguro', 'Embarque']],
      body: sortedClients.map((c, index) => [
        index + 1,
        c.groupTag || '-',
        c.name + (c.hasDisability ? ' [PCD]' : ''),
        formatCpf(c.cpf),
        formatBirthDate(c.birthDate) || '-',
        c.seatNumber ? String(c.seatNumber) : '-',
        c.hasInsurance ? 'Sim' : 'Não',
        '____________',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [15, 42, 74], fontSize: 8.5 },
      styles: { fontSize: 8.5, cellPadding: 2 },
    });

    doc.save(`lista-presenca-${trip.title.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="min-h-screen bg-white p-6 text-slate-900 sm:p-8 print:p-0">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-extrabold">{trip.title}</h1>
          <p className="text-sm text-muted-foreground">
            {trip.destination}
            {trip.hotelName ? ` • ${trip.hotelName}` : ''}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {format(new Date(trip.startDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })} a{' '}
            {format(new Date(trip.endDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })} •{' '}
            <strong>{sortedClients.length} passageiros</strong>
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIncludeReserved((v) => !v)}
          >
            {includeReserved ? 'Incluindo Reservados' : 'Apenas Confirmados'}
          </Button>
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
        <h2 className="mb-3 text-lg font-bold">Lista de Presença e Embarque (Agrupada por Família)</h2>
        <div className="rounded-lg border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead className="w-12">Nº</TableHead>
                <TableHead className="w-14">Grp</TableHead>
                <TableHead>Nome do Passageiro</TableHead>
                <TableHead className="w-36">CPF</TableHead>
                <TableHead className="w-28">Nascimento</TableHead>
                <TableHead className="w-28">Ônibus / Polt.</TableHead>
                <TableHead className="w-20 text-center">Seguro</TableHead>
                <TableHead className="w-32 text-center">Assinatura</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedClients.length > 0 ? (
                sortedClients.map((client, index) => {
                  const age = calculateAge(client.birthDate);
                  return (
                    <TableRow key={client.id} className="break-inside-avoid">
                      <TableCell className="font-bold tabular-nums">{index + 1}</TableCell>
                      <TableCell className="font-semibold text-xs">
                        {client.groupTag || '-'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold">{client.name}</span>
                          {age !== null && (
                            <span className="text-xs text-muted-foreground">({age}a)</span>
                          )}
                          {client.hasDisability && (
                            <Accessibility className="h-4 w-4 text-blue-600" />
                          )}
                        </div>
                        {client.boardingPoint && (
                          <span className="text-[11px] text-muted-foreground">
                            Embarque: {client.boardingPoint}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="font-code text-xs">{formatCpf(client.cpf)}</TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {formatBirthDate(client.birthDate) || '-'}
                      </TableCell>
                      <TableCell className="text-xs">
                        {getBusName(client.busId)}
                        {client.seatNumber ? ` • #${client.seatNumber}` : ''}
                      </TableCell>
                      <TableCell className="text-center text-xs">
                        {client.hasInsurance ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" /> Sim
                          </span>
                        ) : (
                          'Não'
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="mx-auto h-5 w-24 border-b border-slate-400" />
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    Nenhum passageiro nesta viagem.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </main>

      <footer className="mt-8 hidden text-center text-xs text-muted-foreground print:block">
        FGC Viagens — Gerado em {format(new Date(), 'dd/MM/yyyy HH:mm')}
      </footer>
    </div>
  );
}
