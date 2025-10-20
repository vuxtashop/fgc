
"use client"

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import type { Trip, TripClient } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Printer } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getTripById } from "@/lib/firebase/firestore";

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

  return (
    <div className="bg-background text-foreground min-h-screen p-8 print:p-0">
      <style jsx global>{`
        @media print {
          body {
            -webkit-print-color-adjust: exact;
          }
          .no-print {
            display: none;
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
            <Button onClick={handlePrint} className="no-print">
                <Printer className="mr-2 h-4 w-4" />
                Imprimir
            </Button>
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
