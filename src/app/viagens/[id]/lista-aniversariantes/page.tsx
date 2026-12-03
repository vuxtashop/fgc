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
import { Loader2, Printer, Cake, FileDown } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getClients, getTripById } from '@/lib/firebase/firestore';
import { hydrateTripClients, parseBirthDate } from '@/lib/trip-calculations';
import { formatPhone } from '@/lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function ListaAniversariantesPage() {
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
        console.error(error);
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
  if (!trip) notFound();

  const tripStart = new Date(trip.startDate);
  const tripMonth = tripStart.getMonth();
  const tripYear = tripStart.getFullYear();

  const birthdayClients = trip.clients
    .filter((client) => {
      if (client.reservationStatus === 'Cancelado') return false;
      const bd = parseBirthDate(client.birthDate);
      return bd !== null && bd.getMonth() === tripMonth;
    })
    .map((client) => {
      const bd = parseBirthDate(client.birthDate)!;
      return {
        client,
        day: bd.getDate(),
        turningAge: tripYear - bd.getFullYear(),
      };
    })
    .sort((a, b) => a.day - b.day);

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`Aniversariantes do Mês — ${trip.title}`, 14, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Mês: ${format(tripStart, 'MMMM / yyyy', { locale: ptBR })}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [['Dia', 'Nome Completo', 'Completa', 'WhatsApp']],
      body: birthdayClients.map((b) => [
        String(b.day).padStart(2, '0'),
        b.client.name,
        `${b.turningAge} anos`,
        formatPhone(b.client.whatsapp) || '-',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [219, 39, 119] },
      styles: { fontSize: 10 },
    });

    doc.save(`aniversariantes-${trip.title.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="min-h-screen bg-white p-6 text-slate-900 sm:p-8 print:p-0">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-extrabold">Aniversariantes do Mês — {trip.title}</h1>
          <p className="text-sm capitalize text-muted-foreground">
            Mês da viagem: {format(tripStart, "MMMM 'de' yyyy", { locale: ptBR })}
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
                <TableHead className="w-20">Dia</TableHead>
                <TableHead>Nome Completo</TableHead>
                <TableHead className="w-28">Completa</TableHead>
                <TableHead>WhatsApp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {birthdayClients.length > 0 ? (
                birthdayClients.map(({ client, day, turningAge }) => (
                  <TableRow key={client.id}>
                    <TableCell className="text-lg font-extrabold tabular-nums">
                      {String(day).padStart(2, '0')}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Cake className="h-4 w-4 text-pink-500" />
                        <span className="font-semibold">{client.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm font-semibold">{turningAge} anos</TableCell>
                    <TableCell className="text-sm">{formatPhone(client.whatsapp) || '-'}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    Nenhum aniversariante no mês desta viagem.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </main>
    </div>
  );
}
