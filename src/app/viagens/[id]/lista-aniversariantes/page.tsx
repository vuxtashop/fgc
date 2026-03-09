
"use client"

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import type { Trip, TripClient } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Printer, Cake, FileDown } from "lucide-react";
import { format, parse } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getTripById } from "@/lib/firebase/firestore";
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export default function ListaAniversariantesPage({ params }: { params: { id: string } }) {
    const [trip, setTrip] = useState<Trip | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const { id } = params;

    useEffect(() => {
        async function fetchTrip() {
            setIsLoading(true);
            try {
                const foundTrip = await getTripById(id);
                if (foundTrip) setTrip(foundTrip);
            } catch (error) {
                console.error(error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchTrip();
    }, [id]);

    if (isLoading) return <div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    if (!trip) notFound();

    const tripMonth = new Date(trip.startDate).getMonth();

    const birthdayClients = trip.clients.filter(client => {
        try {
            // birthDate is in DD/MM/YYYY format
            const birthDate = parse(client.birthDate, 'dd/MM/yyyy', new Date());
            return birthDate.getMonth() === tripMonth;
        } catch (e) {
            return false;
        }
    }).sort((a, b) => {
        const dayA = parseInt(a.birthDate.split('/')[0]);
        const dayB = parseInt(b.birthDate.split('/')[0]);
        return dayA - dayB;
    });

    const handlePrint = () => window.print();

    const handleDownloadPDF = () => {
        if (!trip) return;
        const doc = new jsPDF();
        
        doc.setFontSize(18);
        doc.text(`Aniversariantes do Mês: ${trip.title}`, 14, 20);
        doc.setFontSize(10);
        doc.text(`Mês: ${format(new Date(trip.startDate), "MMMM", { locale: ptBR })}`, 14, 28);

        const tableData = birthdayClients.map((c) => [
            c.birthDate.split('/')[0],
            c.name,
            c.whatsapp || '',
            'Parabenizar durante a viagem!'
        ]);

        (doc as any).autoTable({
            startY: 35,
            head: [['Dia', 'Nome Completo', 'WhatsApp', 'Sugestão']],
            body: tableData,
            theme: 'striped',
            headStyles: { fillColor: [231, 76, 60] },
            styles: { fontSize: 10 }
        });

        doc.save(`aniversariantes-${trip.title.replace(/\s+/g, '_')}.pdf`);
    };

    return (
        <div className="bg-background text-foreground min-h-screen p-8 print:p-0">
             <style jsx global>{`
                @media print {
                    .no-print { display: none !important; }
                    @page { margin: 1.5cm; }
                }
            `}</style>
            <header className="mb-8 flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Aniversariantes do Mês - {trip.title}</h1>
                    <p className="text-muted-foreground">Mês da Viagem: {format(new Date(trip.startDate), "MMMM", { locale: ptBR })}</p>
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
            </header>

            <main>
                <h2 className="text-xl font-semibold mb-4 no-print">Lista de aniversariantes durante o mês desta expedição</h2>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-[80px]">Dia</TableHead>
                                <TableHead>Nome Completo</TableHead>
                                <TableHead>WhatsApp</TableHead>
                                <TableHead className="text-right">Ação Sugerida</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {birthdayClients.length > 0 ? (
                                birthdayClients.map((client) => (
                                    <TableRow key={client.id}>
                                        <TableCell className="font-bold text-lg">{client.birthDate.split('/')[0]}</TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <Cake className="h-4 w-4 text-pink-500" />
                                                <span className="font-medium">{client.name}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>{client.whatsapp}</TableCell>
                                        <TableCell className="text-right italic text-muted-foreground">Parabenizar durante a viagem!</TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                        Nenhum aniversariante no mês desta viagem entre os passageiros confirmados.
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
