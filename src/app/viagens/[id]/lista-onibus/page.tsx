
"use client"

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import type { Trip, TripClient } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Loader2, Printer, Bus, Accessibility } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getTripById } from "@/lib/firebase/firestore";

// Helper to group clients by connections (linked clients)
const groupClients = (clients: TripClient[]): TripClient[][] => {
    const visited = new Set<string>();
    const groups: TripClient[][] = [];
    const clientMap = new Map(clients.map(c => [c.id, c]));

    for (const client of clients) {
        if (visited.has(client.id)) continue;

        const group: TripClient[] = [];
        const queue: TripClient[] = [client];
        visited.add(client.id);

        while (queue.length > 0) {
            const current = queue.shift()!;
            group.push(current);

            const linkedIds = (current.linkedClients || []).map(l => l.clientId);
            // Bidirectional check
            clients.forEach(other => {
                if (other.linkedClients?.some(l => l.clientId === current.id)) {
                    linkedIds.push(other.id);
                }
            });

            for (const id of linkedIds) {
                if (clientMap.has(id) && !visited.has(id)) {
                    visited.add(id);
                    queue.push(clientMap.get(id)!);
                }
            }
        }
        groups.push(group);
    }
    return groups;
}

export default function ListaOnibusPage({ params }: { params: { id: string } }) {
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

    const handlePrint = () => window.print();

    // Grouping linked clients to seat them together
    const groups = groupClients(trip.clients.filter(c => c.reservationStatus === 'Confirmado'));
    const seatedClients = groups.flat();

    // Mapping into rows of 4 (2+aisle+2)
    const rows = [];
    for (let i = 0; i < seatedClients.length; i += 4) {
        rows.push(seatedClients.slice(i, i + 4));
    }

    return (
        <div className="bg-background text-foreground min-h-screen p-8 print:p-0">
             <style jsx global>{`
                @media print {
                    .no-print { display: none; }
                    @page { margin: 1.5cm; }
                    .seat-box { border-color: #000 !important; }
                }
            `}</style>
            <header className="mb-8 flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Mapa de Assentos - {trip.title}</h1>
                    <p className="text-muted-foreground">{trip.destination}</p>
                    <p className="text-sm">Configuração: 2 + Corredor + 2</p>
                </div>
                <Button onClick={handlePrint} className="no-print">
                    <Printer className="mr-2 h-4 w-4" /> Imprimir Mapa
                </Button>
            </header>

            <div className="max-w-3xl mx-auto border-4 border-muted rounded-t-[4rem] p-12 pb-20 relative bg-card shadow-sm">
                <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <Bus className="h-12 w-12 text-muted-foreground mb-2" />
                    <span className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground border-b-2 border-muted pb-1">Frente / Motorista</span>
                </div>
                
                <div className="mt-20 space-y-4">
                    {rows.map((row, rowIndex) => (
                        <div key={rowIndex} className="flex justify-between items-stretch gap-6">
                            <div className="flex gap-2 flex-1">
                                <Seat client={row[0]} number={rowIndex * 4 + 1} />
                                <Seat client={row[1]} number={rowIndex * 4 + 2} />
                            </div>
                            <div className="w-16 flex flex-col items-center justify-center">
                                {rowIndex === 0 && <span className="text-[9px] font-black text-muted-foreground uppercase vertical-text">Corredor</span>}
                                <div className="flex-1 w-px bg-muted/30 border-dashed border-l" />
                            </div>
                            <div className="flex gap-2 flex-1">
                                <Seat client={row[2]} number={rowIndex * 4 + 3} />
                                <Seat client={row[3]} number={rowIndex * 4 + 4} />
                            </div>
                        </div>
                    ))}
                    {rows.length === 0 && (
                        <div className="py-20 text-center text-muted-foreground border-2 border-dashed rounded-xl">
                            Nenhum passageiro confirmado para esta viagem.
                        </div>
                    )}
                </div>
            </div>

            <footer className="mt-12 text-center text-xs text-muted-foreground print:block hidden">
                <p>FGC Viagens - Mapa de Ocupação Gerado em {format(new Date(), "dd/MM/yyyy HH:mm")}</p>
            </footer>
        </div>
    );
}

function Seat({ client, number }: { client?: TripClient, number: number }) {
    return (
        <div className={`flex-1 min-h-[70px] border-2 rounded-xl flex flex-col p-2 seat-box transition-all ${client ? 'border-primary bg-primary/5' : 'border-muted/50 border-dashed'}`}>
            <span className="text-[9px] font-black text-muted-foreground/60 uppercase">Nº {number}</span>
            {client ? (
                <div className="flex-1 flex flex-col justify-center">
                    <p className="text-[10px] font-bold leading-tight uppercase line-clamp-2">{client.name}</p>
                    {client.hasDisability && (
                        <div className="flex items-center gap-1 mt-0.5">
                            <Accessibility className="h-3 w-3 text-blue-600" />
                            <span className="text-[8px] text-blue-600 font-bold uppercase">PCD</span>
                        </div>
                    )}
                </div>
            ) : (
                <div className="flex-1 flex items-center justify-center">
                    <span className="text-[9px] text-muted-foreground/40 italic font-medium">Livre</span>
                </div>
            )}
        </div>
    );
}
