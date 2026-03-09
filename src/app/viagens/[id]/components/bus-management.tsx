
"use client"

import { useState } from "react";
import type { Trip, Bus, TripClient } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlusCircle, Trash2, Bus as BusIcon, Users, Edit2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface BusManagementProps {
    trip: Trip;
    onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
}

export function BusManagement({ trip, onTripUpdate }: BusManagementProps) {
    const { toast } = useToast();
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [newBus, setNewBus] = useState({ name: '', capacity: '44' });

    const buses = trip.buses || [];

    const handleAddBus = async () => {
        if (!newBus.name || !newBus.capacity) return;
        
        const bus: Bus = {
            id: `bus-${Date.now()}`,
            name: newBus.name,
            capacity: parseInt(newBus.capacity)
        };

        await onTripUpdate({ buses: [...buses, bus] });
        setIsAddDialogOpen(false);
        setNewBus({ name: '', capacity: '44' });
        toast({ title: "Ônibus Adicionado", description: `${bus.name} incluído na viagem.` });
    };

    const handleRemoveBus = async (busId: string) => {
        // Check if any client is assigned to this bus
        const hasClients = trip.clients.some(c => c.busId === busId);
        if (hasClients) {
            toast({ 
                title: "Não é possível remover", 
                description: "Existem passageiros vinculados a este ônibus. Remova-os primeiro.",
                variant: "destructive"
            });
            return;
        }

        const updatedBuses = buses.filter(b => b.id !== busId);
        await onTripUpdate({ buses: updatedBuses });
        toast({ title: "Ônibus Removido" });
    };

    const getBusStats = (busId: string) => {
        const count = trip.clients.filter(c => c.busId === busId && (c.reservationStatus === 'Confirmado' || !c.reservationStatus)).length;
        return count;
    };

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Gestão de Frota</CardTitle>
                        <CardDescription>Configure os veículos desta expedição.</CardDescription>
                    </div>
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Adicionar Veículo
                    </Button>
                </CardHeader>
                <CardContent>
                    {buses.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {buses.map(bus => {
                                const occupied = getBusStats(bus.id);
                                const percentage = (occupied / bus.capacity) * 100;
                                return (
                                    <div key={bus.id} className="border rounded-lg p-4 bg-muted/10 space-y-4">
                                        <div className="flex justify-between items-start">
                                            <div className="flex items-center gap-2">
                                                <div className="p-2 bg-primary/10 rounded-md">
                                                    <BusIcon className="h-5 w-5 text-primary" />
                                                </div>
                                                <div>
                                                    <h4 className="font-bold">{bus.name}</h4>
                                                    <p className="text-xs text-muted-foreground">{bus.capacity} Lugares</p>
                                                </div>
                                            </div>
                                            
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="text-destructive h-8 w-8">
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>Excluir Veículo?</AlertDialogTitle>
                                                        <AlertDialogDescription>
                                                            Tem certeza que deseja remover o veículo <strong>{bus.name}</strong>? 
                                                            Esta ação não poderá ser desfeita.
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                        <AlertDialogAction 
                                                            onClick={() => handleRemoveBus(bus.id)}
                                                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                                        >
                                                            Excluir
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </div>
                                        
                                        <div className="space-y-1.5">
                                            <div className="flex justify-between text-xs">
                                                <span>Ocupação</span>
                                                <span className="font-bold">{occupied} / {bus.capacity}</span>
                                            </div>
                                            <Progress value={percentage} className="h-2" />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="text-center py-12 border-2 border-dashed rounded-lg">
                            <BusIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                            <p className="text-muted-foreground">Nenhum ônibus configurado. Adicione um veículo para organizar o mapa de assentos.</p>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Modal para adicionar ônibus */}
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Adicionar Novo Veículo</DialogTitle>
                        <DialogDescription>Defina o nome e a capacidade total de lugares.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Nome do Veículo</Label>
                            <Input placeholder="Ex: Ônibus 01 - Master" value={newBus.name} onChange={e => setNewBus({...newBus, name: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                            <Label>Capacidade (Lugares)</Label>
                            <Input type="number" value={newBus.capacity} onChange={e => setNewBus({...newBus, capacity: e.target.value})} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
                        <Button onClick={handleAddBus}>Salvar Veículo</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
