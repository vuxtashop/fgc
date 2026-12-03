'use client';

import React, { useState, useMemo, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { DateRange } from 'react-day-picker';
import {
  Calendar as CalendarIcon,
  FileDown,
  FileSpreadsheet,
  Loader2,
  PlusCircle,
  Search,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { TripCard } from './components/trip-card';
import { ExcelImportDialog } from '@/components/excel-import-dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Trip, TripStatus } from '@/lib/types';
import { getTrips, updateTrip } from '@/lib/firebase/firestore';
import { exportAllTripsToExcel } from '@/lib/excel-fgc';
import { cn, normalizeText } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

function TripsComponent() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [statusFilter, setStatusFilter] = useState<TripStatus | 'all'>('all');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const { toast } = useToast();

  const fetchTrips = useCallback(async () => {
    setIsLoading(true);
    try {
      const tripsData = await getTrips();
      setTrips(tripsData);
    } catch {
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar as viagens.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchTrips();
  }, [fetchTrips]);

  const handleUpdateTripStatus = async (tripId: string, status: TripStatus) => {
    try {
      await updateTrip(tripId, { status });
      setTrips((prev) => prev.map((t) => (t.id === tripId ? { ...t, status } : t)));
      toast({ title: 'Status atualizado', description: `Viagem marcada como "${status}".` });
    } catch {
      toast({
        title: 'Erro',
        description: 'Não foi possível atualizar o status.',
        variant: 'destructive',
      });
    }
  };

  const filteredTrips = useMemo(() => {
    const normSearch = normalizeText(searchTerm);
    return trips
      .filter((trip) => {
        const searchMatch =
          !normSearch ||
          normalizeText(trip.title).includes(normSearch) ||
          normalizeText(trip.destination).includes(normSearch) ||
          normalizeText(trip.hotelName || '').includes(normSearch);

        const tripStartDate = new Date(trip.startDate);
        const dateMatch =
          !dateRange?.from ||
          (tripStartDate >= dateRange.from &&
            (!dateRange.to || tripStartDate <= dateRange.to));

        const statusMatch = statusFilter === 'all' || trip.status === statusFilter;

        return searchMatch && dateMatch && statusMatch;
      })
      .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
  }, [trips, searchTerm, dateRange, statusFilter]);

  const handleExport = () => {
    exportAllTripsToExcel(trips);
    toast({
      title: 'Exportação concluída',
      description: 'Relatório geral de viagens salvo em Excel (.xlsx).',
    });
  };

  return (
    <>
      <PageHeader
        title="Viagens"
        description="Clique em uma viagem para abrir a Planilha Viva, controlar pagamentos e assentos."
      >
        <Button
          onClick={() => setIsImportOpen(true)}
          variant="outline"
          className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
        >
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Importar Excel
        </Button>
        <Button onClick={handleExport} variant="outline" disabled={trips.length === 0}>
          <FileDown className="mr-2 h-4 w-4" />
          Exportar Geral
        </Button>
        <Button asChild>
          <Link href="/viagens/nova">
            <PlusCircle className="mr-2 h-4 w-4" />
            Nova Viagem
          </Link>
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-1 gap-3 rounded-xl border bg-white p-4 shadow-sm md:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por viagem, destino ou hotel..."
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex gap-1.5">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  'flex-1 justify-start text-left font-normal',
                  !dateRange?.from && 'text-muted-foreground'
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateRange?.from ? (
                  dateRange.to ? (
                    <>
                      {format(dateRange.from, 'dd/MM/yy', { locale: ptBR })} -{' '}
                      {format(dateRange.to, 'dd/MM/yy', { locale: ptBR })}
                    </>
                  ) : (
                    format(dateRange.from, 'dd/MM/yy', { locale: ptBR })
                  )
                ) : (
                  <span>Filtrar por período</span>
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
                locale={ptBR}
              />
            </PopoverContent>
          </Popover>
          {dateRange?.from && (
            <Button variant="ghost" size="icon" onClick={() => setDateRange(undefined)}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <Select
          value={statusFilter}
          onValueChange={(value: TripStatus | 'all') => setStatusFilter(value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Filtrar por status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Status</SelectItem>
            <SelectItem value="Em andamento">Em andamento</SelectItem>
            <SelectItem value="Finalizada">Finalizada</SelectItem>
            <SelectItem value="Cancelada">Cancelada</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filteredTrips.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredTrips.map((trip) => (
            <TripCard key={trip.id} trip={trip} onUpdateStatus={handleUpdateTripStatus} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border-2 border-dashed bg-white py-14 text-center">
          <p className="font-semibold text-slate-700">Nenhuma viagem encontrada.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Crie uma nova viagem ou importe direto da sua planilha Viagens_FGC.xlsx.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="outline" onClick={() => setIsImportOpen(true)}>
              <FileSpreadsheet className="mr-2 h-4 w-4" /> Importar Excel
            </Button>
            <Button asChild>
              <Link href="/viagens/nova">
                <PlusCircle className="mr-2 h-4 w-4" /> Nova Viagem
              </Link>
            </Button>
          </div>
        </div>
      )}

      <ExcelImportDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onImported={fetchTrips}
      />
    </>
  );
}

export default function ViagensPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full w-full items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <TripsComponent />
    </Suspense>
  );
}
