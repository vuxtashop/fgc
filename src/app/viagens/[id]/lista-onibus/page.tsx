
"use client"

import { useEffect, useState, useMemo } from "react";
import { notFound } from "next/navigation";
import type { Trip, TripClient } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Loader2, Printer, Bus, Accessibility, Edit2, Info } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getTripById, updateTrip } from "@/lib/firebase/firestore";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast";

// Helper to group clients by connections (linked clients)
const groupClients = (clients: TripClient[]): TripClient[][] => {
    const visited = new Set<string>();
    const groups: TripClient[][] = [];
    const clientMap = new Map(clients.map(c => [c.id, c]));

    const sortedClients = [...clients].sort((a, b) => a.name.localeCompare(b.name));

    for (const client of sortedClients) {
        if (visited.has(client.id)) continue;

        const group: TripClient[] = [];
        const queue: TripClient[] = [client];
        visited.add(client.id);

        while (queue.length > 0) {
            const current = queue.shift()!;
            group.push(current);

            const linkedIds = new Set((current.linkedClients || [])
                .map(l => l.clientId)
                .filter(id => clientMap.has(id))
            );
            
            clients.forEach(other => {
                if (other.linkedClients?.some(l => l.clientId === current.id)) {
                    linkedIds.add(other.id);
                }
            });

            for (const id of linkedIds) {
                if (!visited.has(id)) {
                    visited.add(id);
                    queue.push(clientMap.get(id)!);
                }
            }
        }
        groups.push(group.sort((a, b) => a.name.localeCompare(b.name)));
    }
    return groups;
}

export default function ListaOnibusPage({ params }: { params: { id: string } }) {
    const [trip, setTrip] = useState<Trip | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState(false);
    const [selectedClient, setSelectedClient] = useState<TripClient | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [newSeatNumber, setNewSeatNumber] = useState("");
    const { id } = params;
    const { toast } = useToast();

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

    const handlePrint = () => window.print();

    const handleOpenEdit = (client: TripClient) => {
        setSelectedClient(client);
        setNewSeatNumber(client.seatNumber?.toString() || "");
        setIsDialogOpen(true);
    };

    const handleSaveSeat = async () => {
        if (!selectedClient || !trip) return;
        setIsUpdating(true);

        const seatNum = newSeatNumber === "" ? undefined : parseInt(newSeatNumber);
        
        try {
            const updatedClients = trip.clients.map(c => 
                c.id === selectedClient.id ? { ...c, seatNumber: seatNum } : c
            );
            
            await updateTrip(trip.id, { clients: updatedClients });
            setTrip({ ...trip, clients: updatedClients });
            
            toast({
                title: "Assento atualizado",
                description: `O assento de ${selectedClient.name} foi definido para Nº ${newSeatNumber || "Automático"}.`,
            });
            setIsDialogOpen(false);
        } catch (error) {
            toast({
                title: "Erro ao salvar",
                description: "Não foi possível atualizar o assento.",
                variant: "destructive"
            });
        } finally {
            setIsUpdating(false);
        }
    };

    const seatedParticipantsMap = useMemo(() => {
        if (!trip) return [];
        const totalSeats = Math.max(trip.maxReservations || 44, 44);
        const map: (TripClient | undefined)[] = new Array(totalSeats).fill(undefined);

        const confirmedClients = trip.clients.filter(c => 
            !c.reservationStatus || c.reservationStatus === 'Confirmado'
        );

        const placedIds = new Set<string>();

        // Helper to find the best available seat near a set of placed clients
        const findBestSeatNear = (placedInGrp: TripClient[]) => {
            const occupiedIndices = placedInGrp
                .map(c => map.findIndex(m => m?.id === c.id))
                .filter(idx => idx !== -1);

            if (occupiedIndices.length === 0) return -1;

            const getRow = (idx: number) => Math.floor(idx / 4);
            
            // Level 1: Poltrona ao lado (mesmo par, não atravessa o corredor)
            for (const idx of occupiedIndices) {
                const partnerIndex = idx + (idx % 2 === 0 ? 1 : -1);
                if (partnerIndex >= 0 && partnerIndex < totalSeats && map[partnerIndex] === undefined) {
                    return partnerIndex;
                }
            }

            // Level 2: Poltrona imediatamente à frente ou atrás (mesmo lado do corredor)
            for (const idx of occupiedIndices) {
                const neighbors = [idx - 4, idx + 4];
                for (const nIdx of neighbors) {
                    if (nIdx >= 0 && nIdx < totalSeats && map[nIdx] === undefined) {
                        return nIdx;
                    }
                }
            }

            // Level 3: Outro lado do corredor na mesma fileira
            for (const idx of occupiedIndices) {
                const rowStart = getRow(idx) * 4;
                const sideStart = idx % 4 < 2 ? 2 : 0;
                const otherSideIndices = [rowStart + sideStart, rowStart + sideStart + 1];
                for (const osIdx of otherSideIndices) {
                    if (osIdx >= 0 && osIdx < totalSeats && map[osIdx] === undefined) {
                        return osIdx;
                    }
                }
            }

            // Level 4: Fileira mais próxima (fallback geral)
            let bestIdx = -1;
            let minDistance = Infinity;
            for (let i = 0; i < totalSeats; i++) {
                if (map[i] === undefined) {
                    for (const occ of occupiedIndices) {
                        const dist = Math.abs(getRow(i) - getRow(occ));
                        if (dist < minDistance) {
                            minDistance = dist;
                            bestIdx = i;
                        }
                    }
                }
            }
            return bestIdx;
        };

        // 1. Place all people with manual seat numbers first
        confirmedClients.forEach(client => {
            if (client.seatNumber && client.seatNumber > 0 && client.seatNumber <= totalSeats) {
                if (map[client.seatNumber - 1] === undefined) {
                    map[client.seatNumber - 1] = client;
                    placedIds.add(client.id);
                }
            }
        });

        const groups = groupClients(confirmedClients);

        // 2. For groups that have at least one person placed manually, 
        // try to place the rest of the group members near them using the proximity levels.
        groups.forEach(group => {
            const placedInGroup = group.filter(c => placedIds.has(c.id));
            if (placedInGroup.length > 0 && placedInGroup.length < group.length) {
                const unplacedInGroup = group.filter(c => !placedIds.has(c.id));
                unplacedInGroup.forEach(client => {
                    const targetIdx = findBestSeatNear(placedInGroup);
                    if (targetIdx !== -1) {
                        map[targetIdx] = client;
                        placedIds.add(client.id);
                        placedInGroup.push(client); 
                    }
                });
            }
        });

        // 3. Handle floating groups (no manual seats)
        const floatingGroups = groups
            .map(g => g.filter(c => !placedIds.has(c.id)))
            .filter(g => g.length > 0);

        const sortedFloatingGroups = floatingGroups.sort((a, b) => {
            const aHasPcd = a.some(c => c.hasDisability);
            const bHasPcd = b.some(c => c.hasDisability);
            if (aHasPcd && !bHasPcd) return -1;
            if (!aHasPcd && bHasPcd) return 1;
            return a[0].name.localeCompare(b[0].name);
        });

        // 4. Fill empty slots with remaining people group by group
        sortedFloatingGroups.forEach(group => {
            group.forEach((client) => {
                const alreadyPlaced = group.filter(c => placedIds.has(c.id));
                let targetIdx = -1;

                if (alreadyPlaced.length > 0) {
                    targetIdx = findBestSeatNear(alreadyPlaced);
                } else {
                    // Para o primeiro do grupo, tenta achar um assento que tenha o par livre
                    // Isso evita que um grupo comece em uma poltrona "sozinha" (ex: poltrona 14 ou 15)
                    if (group.length > 1) {
                        for (let i = 0; i < totalSeats; i++) {
                            if (map[i] === undefined) {
                                const partnerIdx = i + (i % 2 === 0 ? 1 : -1);
                                if (partnerIdx >= 0 && partnerIdx < totalSeats && map[partnerIdx] === undefined) {
                                    targetIdx = i;
                                    break;
                                }
                            }
                        }
                    }
                    
                    // Se não achou início ideal ou é passageiro solo, pega a primeira disponível
                    if (targetIdx === -1) {
                        targetIdx = map.findIndex(m => m === undefined);
                    }
                }

                if (targetIdx !== -1) {
                    map[targetIdx] = client;
                    placedIds.add(client.id);
                }
            });
        });

        return map;
    }, [trip]);

    if (isLoading) return <div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    if (!trip) notFound();

    const rows = [];
    const numRows = Math.ceil(seatedParticipantsMap.length / 4);
    for (let i = 0; i < numRows; i++) {
        rows.push(seatedParticipantsMap.slice(i * 4, i * 4 + 4));
    }

    return (
        <div className="bg-background text-foreground min-h-screen p-8 print:p-0">
             <style jsx global>{`
                @media print {
                    .no-print { display: none !important; }
                    @page { margin: 1cm; size: portrait; }
                    .seat-box { border-color: #000 !important; cursor: default !important; }
                    .bus-container { border-width: 2px !important; box-shadow: none !important; }
                }
            `}</style>
            
            <header className="mb-8 flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Mapa de Assentos - {trip.title}</h1>
                    <p className="text-muted-foreground">{trip.destination}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
                        <p>Total: {trip.clients.filter(c => !c.reservationStatus || c.reservationStatus === 'Confirmado').length} Passageiros</p>
                        <div className="flex items-center gap-1 text-blue-600 font-medium no-print">
                            <Info className="h-3 w-3" />
                            <span>Clique em um passageiro para fixar seu assento. Seus acompanhantes serão atraídos para perto.</span>
                        </div>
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
                                <Seat client={row[0]} number={rowIndex * 4 + 1} onClick={row[0] ? () => handleOpenEdit(row[0]) : undefined} />
                                <Seat client={row[1]} number={rowIndex * 4 + 2} onClick={row[1] ? () => handleOpenEdit(row[1]) : undefined} />
                            </div>
                            <div className="w-8 md:w-12 flex flex-col items-center justify-center">
                                {rowIndex === 0 && <span className="text-[8px] font-black text-muted-foreground/40 uppercase mb-1">C</span>}
                                <div className="flex-1 w-px bg-muted/20 border-dashed border-l" />
                            </div>
                            <div className="flex gap-2 flex-1">
                                <Seat client={row[2]} number={rowIndex * 4 + 3} onClick={row[2] ? () => handleOpenEdit(row[2]) : undefined} />
                                <Seat client={row[3]} number={rowIndex * 4 + 4} onClick={row[3] ? () => handleOpenEdit(row[3]) : undefined} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <footer className="mt-12 text-center text-xs text-muted-foreground print:block hidden">
                <p>FGC Viagens - Mapa de Ocupação Gerado em {format(new Date(), "dd/MM/yyyy HH:mm")}</p>
            </footer>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-[425px] no-print">
                    <DialogHeader>
                        <DialogTitle>Dados do Passageiro</DialogTitle>
                        <DialogDescription>
                            Visualize as informações e altere o número da poltrona para este cliente.
                        </DialogDescription>
                    </DialogHeader>
                    {selectedClient && (
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Nome</Label>
                                <div className="col-span-3 text-sm font-medium">{selectedClient.name}</div>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">CPF</Label>
                                <div className="col-span-3 text-sm">{selectedClient.cpf || "Não informado"}</div>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">RG</Label>
                                <div className="col-span-3 text-sm">{selectedClient.rg || "Não informado"}</div>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">WhatsApp</Label>
                                <div className="col-span-3 text-sm">{selectedClient.whatsapp || "Não informado"}</div>
                            </div>
                            {selectedClient.hasDisability && (
                                <div className="grid grid-cols-4 items-center gap-4 text-blue-600">
                                    <Label className="text-right">PCD</Label>
                                    <div className="col-span-3 text-sm font-bold uppercase flex items-center gap-1">
                                        <Accessibility className="h-4 w-4" /> Sim ({selectedClient.disabilityDetails || "Deficiência"})
                                    </div>
                                </div>
                            )}
                            <div className="grid grid-cols-4 items-center gap-4 mt-4 border-t pt-4">
                                <Label htmlFor="seat" className="text-right font-bold">Assento</Label>
                                <Input
                                    id="seat"
                                    type="number"
                                    value={newSeatNumber}
                                    onChange={(e) => setNewSeatNumber(e.target.value)}
                                    className="col-span-3"
                                    placeholder="Ex: 15 (Deixe vazio para automático)"
                                />
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsDialogOpen(false)} disabled={isUpdating}>Cancelar</Button>
                        <Button onClick={handleSaveSeat} disabled={isUpdating}>
                            {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Salvar Alterações
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function Seat({ client, number, onClick }: { client?: TripClient, number: number, onClick?: () => void }) {
    const isManual = client?.seatNumber && client.seatNumber > 0;

    return (
        <div 
            onClick={onClick}
            className={`flex-1 min-h-[65px] border-2 rounded-lg flex flex-col p-1.5 seat-box transition-all group relative ${
                client 
                    ? 'border-primary bg-primary/5 cursor-pointer hover:bg-primary/10 active:scale-95' 
                    : 'border-muted/30 border-dashed'
            }`}
        >
            <div className="flex justify-between items-center mb-1">
                <span className={`text-[8px] font-black uppercase ${client ? 'text-primary/60' : 'text-muted-foreground/50'}`}>Poltrona {number}</span>
                {client && (
                    <div className="no-print">
                        <Edit2 className="h-2.5 w-2.5 text-muted-foreground/0 group-hover:opacity-100 group-hover:text-primary transition-all" />
                    </div>
                )}
            </div>
            
            {client ? (
                <div className="flex-1 flex flex-col justify-center">
                    <p className={`text-[10px] font-bold leading-tight uppercase line-clamp-2 ${isManual ? 'text-primary' : ''}`}>
                        {client.name}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                        {client.hasDisability && (
                            <div className="flex items-center gap-0.5">
                                <Accessibility className="h-2.5 w-2.5 text-blue-600" />
                                <span className="text-[7px] text-blue-600 font-bold uppercase">PCD</span>
                            </div>
                        )}
                        {isManual && (
                            <span className="text-[6px] font-black text-primary uppercase bg-primary/10 px-1 rounded-full no-print">Fixo</span>
                        )}
                    </div>
                </div>
            ) : (
                <div className="flex-1 flex items-center justify-center">
                    <span className="text-[8px] text-muted-foreground/20 italic font-medium">Livre</span>
                </div>
            )}
        </div>
    );
}
