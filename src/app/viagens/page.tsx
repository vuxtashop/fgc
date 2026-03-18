
"use client";

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { PageHeader } from "@/components/page-header";
import { TripCard } from "./components/trip-card";
import { Input } from '@/components/ui/input';
import { Calendar as CalendarIcon, Search, PlusCircle, FileDown, Loader2 } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn, getClientTotalValue } from '@/lib/utils';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Trip, TripStatus } from '@/lib/types';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { getTrips, updateTrip } from '@/lib/firebase/firestore';
import { useToast } from '@/hooks/use-toast';

function TripsComponent() {
    const [trips, setTrips] = useState<Trip[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [dateRange, setDateRange] = useState<DateRange | undefined>();
    const [statusFilter, setStatusFilter] = useState<TripStatus | 'all'>('all');
    const { toast } = useToast();

    useEffect(() => {
        const fetchTrips = async () => {
            setIsLoading(true);
            try {
                const tripsData = await getTrips();
                setTrips(tripsData);
            } catch (error) {
                toast({ title: "Erro", description: "Não foi possível carregar as viagens.", variant: "destructive" });
            } finally {
                setIsLoading(false);
            }
        };
        fetchTrips();
    }, [toast]);

    const handleUpdateTripStatus = async (tripId: string, status: TripStatus) => {
        try {
            await updateTrip(tripId, { status });
            setTrips(prevTrips => prevTrips.map(trip => 
                trip.id === tripId ? { ...trip, status } : trip
            ));
            toast({ title: "Sucesso", description: "Status da viagem atualizado." });
        } catch (error) {
            toast({ title: "Erro", description: "Não foi possível atualizar o status.", variant: "destructive" });
        }
    };

    const filteredTrips = useMemo(() => {
        return trips.filter(trip => {
            const searchTermMatch = trip.title.toLowerCase().includes(searchTerm.toLowerCase());
            
            const tripStartDate = new Date(trip.startDate);
            const dateMatch = !dateRange || (
                !dateRange.from || !dateRange.to || (
                    (tripStartDate >= dateRange.from) && (tripStartDate <= dateRange.to)
                )
            );

            const statusMatch = statusFilter === 'all' || trip.status === statusFilter;

            return searchTermMatch && dateMatch && statusMatch;
        });
    }, [trips, searchTerm, dateRange, statusFilter]);
    
    const handleExport = () => {
        // Export ALL trips in the database with their internal financial and reservation data
        const worksheet = XLSX.utils.json_to_sheet(trips.map(t => {
            // Financial calculations for each trip
            const totalRevenue = t.clients
                .filter(c => c.reservationStatus === 'Confirmado' || !c.reservationStatus)
                .reduce((acc, c) => acc + getClientTotalValue(c, t), 0);
            
            const totalPaidByClients = t.clients.reduce((acc, c) => acc + (c.payments?.reduce((pAcc, p) => pAcc + p.amount, 0) || 0), 0);
            
            // Hotel cost only for confirmed/reserved and non-courtesy
            const totalHotelCost = t.clients
                .filter(c => !c.isCourtesy && (c.reservationStatus === 'Confirmado' || c.reservationStatus === 'Reservado' || !c.reservationStatus))
                .reduce((acc, c) => {
                    const val = c.hotelValue !== undefined ? Number(c.hotelValue) : Number(t.hotelValue || 0);
                    return acc + val;
                }, 0);
                
            const partnerCosts = t.partners.reduce((acc, p) => acc + p.cost, 0);
            const otherCosts = t.otherCosts.reduce((acc, c) => acc + c.cost, 0);
            const totalSuppliersCost = totalHotelCost + partnerCosts + otherCosts;
            const estimatedProfit = totalRevenue - totalSuppliersCost;

            return {
                Título: t.title,
                Destino: t.destination,
                Status: t.status,
                'Data de Início': format(new Date(t.startDate), 'dd/MM/yyyy'),
                'Data de Fim': format(new Date(t.endDate), 'dd/MM/yyyy'),
                Reservas: t.clients.length,
                'Valor (Inteira)': t.estimatedValue,
                'Valor (Meia)': t.halfPriceValue || 0,
                'Receita Estimada (Total Clientes)': totalRevenue,
                'Valor Recebido (Até o momento)': totalPaidByClients,
                'Saldo a Receber': totalRevenue - totalPaidByClients,
                'Custo Total Fornecedores': totalSuppliersCost,
                'Lucro Estimado': estimatedProfit
            }
        }));
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Lista_Geral_Viagens");
        XLSX.writeFile(workbook, "Relatorio_Geral_Viagens.xlsx");
        
        toast({
            title: "Exportação Concluída",
            description: "A lista completa de todas as viagens com dados financeiros foi exportada."
        });
    };

    return (
        <>
            <PageHeader
                title="Viagens"
                description="Gerencie suas viagens e expedições."
            >
                <Button onClick={handleExport} variant="outline">
                    <FileDown className="mr-2 h-4 w-4" />
                    Exportar XLS Geral
                </Button>
                <Button asChild>
                    <Link href="/viagens/nova">
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Nova Viagem
                    </Link>
                </Button>
            </PageHeader>

            <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Buscar por nome da viagem..." 
                        className="pl-10"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            id="date"
                            variant={"outline"}
                            className={cn(
                            "justify-start text-left font-normal",
                            !dateRange && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {dateRange?.from ? (
                            dateRange.to ? (
                                <>
                                {format(dateRange.from, "LLL dd, y")} -{" "}
                                {format(dateRange.to, "LLL dd, y")}
                                </>
                            ) : (
                                format(dateRange.from, "LLL dd, y")
                            )
                            ) : (
                            <span>Selecione um período</span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={dateRange?.from}
                            selected={dateRange}
                            onSelect={setDateRange}
                            numberOfMonths={2}
                        />
                    </PopoverContent>
                </Popover>

                <Select onValueChange={(value: TripStatus | 'all') => setStatusFilter(value)} defaultValue="all">
                    <SelectTrigger>
                        <SelectValue placeholder="Filtrar por status" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todos os Status</SelectItem>
                        <SelectItem value="Em andamento">Em Andamento</SelectItem>
                        <SelectItem value="Finalizada">Finalizada</SelectItem>
                        <SelectItem value="Cancelada">Cancelada</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            
            {isLoading ? (
                 <div className="flex justify-center items-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin" />
                </div>
            ) : filteredTrips.length > 0 ? (
                 <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredTrips.map((trip) => (
                        <TripCard 
                            key={trip.id} 
                            trip={trip} 
                            onUpdateStatus={handleUpdateTripStatus}
                        />
                    ))}
                </div>
            ) : (
                <div className="text-center py-12 text-muted-foreground">
                    <p>Nenhuma viagem encontrada com os filtros selecionados.</p>
                </div>
            )}
        </>
    )
}

export default function ViagensPage() {
    return (
        <Suspense fallback={<div className="flex h-full w-full items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>}>
            <TripsComponent />
        </Suspense>
    );
}
