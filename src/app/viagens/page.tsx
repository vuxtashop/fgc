"use client";

import React, { useState, useMemo } from 'react';
import { PageHeader } from "@/components/page-header";
import { mockTrips } from "@/lib/data";
import { TripCard } from "./components/trip-card";
import { Input } from '@/components/ui/input';
import { Calendar as CalendarIcon, Search, PlusCircle, FileDown } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Trip, TripStatus } from '@/lib/types';
import Link from 'next/link';
import * as XLSX from 'xlsx';

export default function ViagensPage() {
    const [trips, setTrips] = useState<Trip[]>(mockTrips);
    const [searchTerm, setSearchTerm] = useState('');
    const [dateRange, setDateRange] = useState<DateRange | undefined>();
    const [statusFilter, setStatusFilter] = useState<TripStatus | 'all'>('Em andamento');

    const handleUpdateTripStatus = (tripId: string, status: TripStatus) => {
        setTrips(prevTrips => prevTrips.map(trip => 
            trip.id === tripId ? { ...trip, status } : trip
        ));
    };

    const filteredTrips = useMemo(() => {
        return trips.filter(trip => {
            const searchTermMatch = trip.title.toLowerCase().includes(searchTerm.toLowerCase());
            
            const dateMatch = !dateRange || (
                !dateRange.from || !dateRange.to || (
                    (trip.startDate >= dateRange.from) && (trip.startDate <= dateRange.to)
                )
            );

            const statusMatch = statusFilter === 'all' || trip.status === statusFilter;

            return searchTermMatch && dateMatch && statusMatch;
        });
    }, [trips, searchTerm, dateRange, statusFilter]);
    
    const handleExport = () => {
        const worksheet = XLSX.utils.json_to_sheet(filteredTrips.map(t => ({
            Título: t.title,
            Destino: t.destination,
            Status: t.status,
            'Data de Início': t.startDate,
            'Data de Fim': t.endDate,
            Reservas: t.reservations,
            'Máximo de Reservas': t.maxReservations,
            'Valor (Inteira)': t.estimatedValue,
            'Valor (Meia)': t.halfPriceValue,
        })));
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Viagens");
        XLSX.utils.writeFile(workbook, "Viagens.xlsx");
    };

    return (
        <>
            <PageHeader
                title="Viagens"
                description="Gerencie suas viagens e expedições."
            >
                <Button onClick={handleExport} variant="outline">
                    <FileDown />
                    Exportar XLS
                </Button>
                <Button asChild>
                    <Link href="/viagens/nova">
                        <PlusCircle />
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

                <Select onValueChange={(value: TripStatus | 'all') => setStatusFilter(value)} defaultValue="Em andamento">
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
            
            {filteredTrips.length > 0 ? (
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
