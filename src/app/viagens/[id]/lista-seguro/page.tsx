
"use client"

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import type { Trip, TripClient } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Printer, FileDown } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getTripById } from "@/lib/firebase/firestore";
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export default function ListaSeguroPage({ params }: { params: { id: string } }) {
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
  
  const clientsWithInsurance = trip.clients
    .filter((client: TripClient) => client.hasInsurance)
    .sort((a, b) => a.name.localeCompare(b.name));

  const handleDownloadPDF = () => {
    if (!trip) return;
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text(`Lista para Seguro Viagem: ${trip.title}`, 14, 20);
    doc.setFontSize(10);
    doc.text(`Destino: ${trip.destination}`, 14, 28);
    doc.text(`Data: ${format(new Date(trip.startDate), "dd/MM/yyyy")} a ${format(new Date(trip.endDate), "dd/MM/yyyy")}`, 14, 34);

    const tableData = clientsWithInsurance.map((c, index) => [
        index + 1,
        c.name,
        c.cpf || '',
        c.birthDate || ''
    ]);

    (doc as any).autoTable({
        startY: 40,
        head: [['Nº', 'Nome Completo', 'CPF', 'Data de Nascimento']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [39, 174, 96] },
        styles: { fontSize: 10 }
    });

    doc.save(`lista-seguro-${trip.title.replace(/\s+/g, '_')}.pdf`);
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
        <h2 className="text-2xl font-semibold mb-4">Lista para Seguro Viagem</h2>
        <div className="rounded-md border">
            <Table className="printable-table">
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-[50px]">Nº</TableHead>
                        <TableHead>Nome Completo</TableHead>
                        <TableHead className="w-[180px]">CPF</TableHead>
                        <TableHead className="w-[200px]">Data de Nascimento</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {clientsWithInsurance.length > 0 ? (
                        clientsWithInsurance.map((client, index) => (
                                <TableRow key={client.id}>
                                    <TableCell className="font-medium">{index + 1}</TableCell>
                                    <TableCell>{client.name}</TableCell>
                                    <TableCell>{client.cpf}</TableCell>
                                    <TableCell>{client.birthDate}</TableCell>
                                </TableRow>
                        ))
                    ) : (
                         <TableRow>
                            <TableCell colSpan={4} className="h-24 text-center">
                                Nenhum cliente com seguro para esta viagem.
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
