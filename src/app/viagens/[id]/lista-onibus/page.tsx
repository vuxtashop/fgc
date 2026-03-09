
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

    // Sort all clients by name initially to have a predictable order
    const sortedClients = [...clients].sort((a, b) => a.name.localeCompare(b.name));

    for (const client of sortedClients) {
        if (visited.has(client.id)) continue;

        const group: TripClient[] = [];
        const queue: TripClient[] = [client];
        visited.add(client.id);

        while (queue.length > 0) {
            const current = queue.shift()!;
            group.push(current);

            // Get linked IDs from the current client
            const linkedIds = new Set((current.linkedClients || []).map(l => l.clientId));
            
            // Bidirectional check: find others who link TO the current client
            clients.forEach(other => {
                if (other.linkedClients?.some(l => l.clientId === current.id)) {
                    linkedIds.add(other.id);
                }
            });

            for (const id of linkedIds) {
                if (clientMap.has(id) && !visited.has(id)) {
                    visited.add(id);
                    queue.push(clientMap.get(id)!);
                }
            }
        }
        // Sort group internally by name
        groups.push(group.sort((a, b) => a.name.localeCompare(b.name)));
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

    // Get all clients that are confirmed (or have no status, which defaults to confirmed)
    const confirmedClients = trip.clients.filter(c => 
        !c.reservationStatus || c.reservationStatus === 'Confirmado'
    );

    // Grouping linked clients to seat them together
    const rawGroups = groupClients(confirmedClients);

    // Sort groups: Prioritize groups that have at least one PCD member
    const sortedGroups = rawGroups.sort((a, b) => {
        const aHasPcd = a.some(c => c.hasDisability);
        const bHasPcd = b.some(c => c.hasDisability);

        if (aHasPcd && !bHasPcd) return -1;
        if (!aHasPcd && bHasPcd) return 1;
        
        // If both have PCD or neither has PCD, maintain alphabetical order by the first member
        return a[0].name.localeCompare(b[0].name);
    });

    const seatedParticipants = sortedGroups.flat();

    // Map into rows based on the trip's max capacity or current participants
    const totalSeats = Math.max(trip.maxReservations || 44, seatedParticipants.length);
    const numRows = Math.ceil(totalSeats / 4);
    
    const rows = [];
    for (let i = 0; i < numRows; i++) {
        const rowParticipants = [];
        for (let j = 0; j < 4; j++) {
            // Get the participant for this specific seat index
            rowParticipants.push(seatedParticipants[i * 4 + j]);
        }
        rows.push(rowParticipants);
    }

    return (
        <div className="bg-background text-foreground min-h-screen p-8 print:p-0">
             <style jsx global>{`
                @media print {
                    .no-print { display: none; }
                    @page { margin: 1cm; size: portrait; }
                    .seat-box { border-color: #000 !important; }
                    .bus-container { border-width: 2px !important; box-shadow: none !important; }
                }
                .vertical-text {
                    writing-mode: vertical-rl;
                    text-orientation: mixed;
                }
            `}</style>
            <header className="mb-8 flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Mapa de Assentos - {trip.title}</h1>
                    <p className="text-muted-foreground">{trip.destination}</p>
                    <p className="text-sm">Configuração: 2 + Corredor + 2 | Total: {confirmedClients.length} Passageiros</p>
                    <div className="flex items-center gap-2 mt-1 text-xs text-blue-600 font-medium no-print">
                        <Accessibility className="h-3 w-3" />
                        <span>Grupos com PCD priorizados na frente.</span>
                    </div>
                </div>
                <Button onClick={handlePrint} className="no-print">
                    <Printer className="mr-2 h-4 w-4" /> Imprimir Mapa
                </Button>
            </header>

            <div className="max-w-3xl mx-auto border-4 border-muted rounded-t-[4rem] p-8 pb-20 relative bg-card shadow-sm bus-container">
                <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <Bus className="h-10 w-10 text-muted-foreground mb-1" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground border-b-2 border-muted pb-1">Frente / Motorista</span>
                </div>
                
                <div className="mt-20 space-y-3">
                    {rows.map((row, rowIndex) => (
                        <div key={rowIndex} className="flex justify-between items-stretch gap-4 md:gap-6">
                            <div className="flex gap-2 flex-1">
                                <Seat client={row[0]} number={rowIndex * 4 + 1} />
                                <Seat client={row[1]} number={rowIndex * 4 + 2} />
                            </div>
                            <div className="w-8 md:w-12 flex flex-col items-center justify-center">
                                {rowIndex === 0 && <span className="text-[8px] font-black text-muted-foreground/40 uppercase mb-1">C</span>}
                                <div className="flex-1 w-px bg-muted/20 border-dashed border-l" />
                            </div>
                            <div className="flex gap-2 flex-1">
                                <Seat client={row[2]} number={rowIndex * 4 + 3} />
                                <Seat client={row[3]} number={rowIndex * 4 + 4} />
                            </div>
                        </div>
                    ))}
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
        <div className={`flex-1 min-h-[60px] border-2 rounded-lg flex flex-col p-1.5 seat-box transition-all ${client ? 'border-primary bg-primary/5' : 'border-muted/30 border-dashed'}`}>
            <span className="text-[8px] font-black text-muted-foreground/50 uppercase">Nº {number}</span>
            {client ? (
                <div className="flex-1 flex flex-col justify-center">
                    <p className="text-[9px] font-bold leading-tight uppercase line-clamp-2">{client.name}</p>
                    {client.hasDisability && (
                        <div className="flex items-center gap-1 mt-0.5">
                            <Accessibility className="h-2.5 w-2.5 text-blue-600" />
                            <span className="text-[7px] text-blue-600 font-bold uppercase">PCD</span>
                        </div>
                    )}
                </div>
            ) : (
                <div className="flex-1 flex items-center justify-center">
                    <span className="text-[8px] text-muted-foreground/20 italic font-medium">Livre</span>
                </div>
            )}
        </div>
    );
}
