
"use client"

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import type { Trip, TripClient } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Printer, ShieldCheck, Accessibility, FileDown } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getTripById } from "@/lib/firebase/firestore";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import jsPDF from 'jspdf';
import 'jspdf-autotable';

// Helper function to sort clients, grouping linked clients together
const sortClientsWithGrouping = (clients: TripClient[]): TripClient[] => {
    if (!clients || clients.length === 0) {
        return [];
    }

    const clientMap = new Map(clients.map(c => [c.id, c]));
    const visited = new Set<string>();
    const sortedList: TripClient[] = [];

    const allClientsSortedByName = [...clients].sort((a, b) => a.name.localeCompare(b.name));

    for (const client of allClientsSortedByName) {
        if (visited.has(client.id)) {
            continue;
        }

        const group: TripClient[] = [];
        const queue: TripClient[] = [client];
        visited.add(client.id);

        while (queue.length > 0) {
            const current = queue.shift()!;
            group.push(current);

            const linkedIds = new Set(current.linkedClients?.map(l => l.clientId) || []);

            // Check for bi-directional links
            for (const otherClient of clients) {
                if (otherClient.linkedClients?.some(l => l.clientId === current.id)) {
                    linkedIds.add(otherClient.id);
                }
            }

            for (const linkedId of linkedIds) {
                if (clientMap.has(linkedId) && !visited.has(linkedId)) {
                    visited.add(linkedId);
                    queue.push(clientMap.get(linkedId)!);
                }
            }
        }
        
        group.sort((a, b) => a.name.localeCompare(b.name));
        sortedList.push(...group);
    }

    return sortedList;
};


export default function ListaPresencaPage({ params }: { params: { id: string } }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { id } = params;

  useEffect(() => {
    async function fetchTrip() {
        setIsLoading(true);
        try {
            const foundTrip = await getTripById(id);
            if (foundTrip) {
                setTrip(foundTrip);
            }
        } catch (error) {
            console.error("Failed to fetch trip", error);
        } finally {
            setIsLoading(false);
        }
    }
    fetchTrip();
  }, [id]);

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>; 
  }

  if (!trip) {
    notFound();
  }

  const handlePrint = () => {
    window.print();
  };

  const sortedClients = sortClientsWithGrouping(trip.clients);

  const handleDownloadPDF = () => {
    if (!trip) return;
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text(`Lista de Presença: ${trip.title}`, 14, 20);
    doc.setFontSize(10);
    doc.text(`Destino: ${trip.destination}`, 14, 28);
    doc.text(`Data: ${format(new Date(trip.startDate), "dd/MM/yyyy")} a ${format(new Date(trip.endDate), "dd/MM/yyyy")}`, 14, 34);

    const tableData = sortedClients.map((c, index) => [
        index + 1,
        c.name,
        c.cpf || '',
        c.birthDate || '',
        c.hasInsurance ? 'Sim' : 'Não',
        '____________________'
    ]);

    (doc as any).autoTable({
        startY: 40,
        head: [['Nº', 'Nome do Cliente', 'CPF', 'Nascimento', 'Seguro', 'Assinatura']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [41, 128, 185] },
        styles: { fontSize: 9 }
    });

    doc.save(`lista-presenca-${trip.title.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="bg-background text-foreground min-h-screen p-8 print:p-0">
      <style jsx global>{`
        @media print {
          body {
            -webkit-print-color-adjust: exact;
          }
          .no-print {
            display: none !important;
          }
          @page {
            margin: 1.5cm;
          }
          tr {
            page-break-inside: avoid;
          }
          .disability-icon {
            color: #3b82f6 !important; /* Blue-500 */
          }
        }
        .printable-table td, .printable-table th {
            font-size: 16px;
        }
        .printable-table tr {
            border-bottom: 1px solid #e5e7eb; /* gray-200 */
        }
      `}</style>
      <header className="mb-8">
        <div className="flex justify-between items-center">
            <div>
                 <h1 className="text-3xl font-bold">{trip.title}</h1>
                 <p className="text-muted-foreground">{trip.destination}</p>
                 <p className="text-sm text-muted-foreground">
                    {format(new Date(trip.startDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })} a {format(new Date(trip.endDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })}
                </p>
            </div>
            <div className="flex gap-2 no-print">
                <Button onClick={handleDownloadPDF} variant="outline">
                    <FileDown className="mr-2 h-4 w-4" />
                    Salvar PDF
                </Button>
                <Button onClick={handlePrint}>
                    <Printer className="mr-2 h-4 w-4" />
                    Imprimir
                </Button>
            </div>
        </div>
      </header>

      <main>
        <h2 className="text-2xl font-semibold mb-4">Lista de Presença</h2>
        <div className="rounded-md border">
            <Table className="printable-table">
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-[50px]">Nº</TableHead>
                        <TableHead>Nome do Cliente</TableHead>
                        <TableHead className="w-[150px]">CPF</TableHead>
                        <TableHead className="w-[180px]">Data de Nascimento</TableHead>
                        <TableHead className="w-[150px] text-center">Seguro Viagem</TableHead>
                        <TableHead className="w-[150px] text-center">Presente</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sortedClients.length > 0 ? (
                        sortedClients.map((client, index) => (
                                <TableRow key={client.id}>
                                    <TableCell className="font-medium">{index + 1}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            <span>{client.name}</span>
                                            {client.hasDisability && (
                                                <TooltipProvider>
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Accessibility className="h-4 w-4 text-blue-500 disability-icon" />
                                                        </TooltipTrigger>
                                                        <TooltipContent className="no-print">
                                                             <p className="max-w-xs break-words">{client.disabilityDetails || 'Nenhuma observação.'}</p>
                                                        </TooltipContent>
                                                    </Tooltip>
                                                </TooltipProvider>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>{client.cpf}</TableCell>
                                    <TableCell>{client.birthDate}</TableCell>
                                    <TableCell className="text-center">
                                        {client.hasInsurance ? (
                                            <div className="flex items-center justify-center gap-1 text-green-600">
                                                <ShieldCheck className="h-4 w-4" />
                                                <span>Sim</span>
                                            </div>
                                        ) : (
                                            <span>Não</span>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <div className="mx-auto h-6 w-24 border-b border-gray-400"></div>
                                    </TableCell>
                                </TableRow>
                        ))
                    ) : (
                         <TableRow>
                            <TableCell colSpan={6} className="h-24 text-center">
                                Nenhum cliente nesta viagem.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
      </main>

      <footer className="mt-8 text-center text-xs text-muted-foreground print:block hidden">
            <p>FGC Viagens - {new Date().getFullYear()}</p>
      </footer>
    </div>
  );
}
