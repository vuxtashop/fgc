'use client';

import React, { useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bus,
  DollarSign,
  Edit3,
  FileSpreadsheet,
  Handshake,
  ListChecks,
  Printer,
  Trash2,
} from 'lucide-react';
import type { Client, Trip, TripClient } from '@/lib/types';
import { deleteTrip, getClients, getTripById, updateTrip } from '@/lib/firebase/firestore';
import { computeTripSummary, hydrateTripClients } from '@/lib/trip-calculations';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { TripSummarySidebar } from './trip-summary-sidebar';
import { TripSpreadsheet } from './trip-spreadsheet';
import { BusSeatPlanner } from './bus-seat-planner';
import { TripCostsPanel } from './trip-costs-panel';
import { TripFinancialPanel } from './trip-financial-panel';
import { EditTripForm } from './edit-trip-form';
import { TripAdvisor } from '../trip-advisor';

interface TripPageContentProps {
  initialTrip: Trip;
  initialClients: Client[];
}

export function TripPageContent({ initialTrip, initialClients }: TripPageContentProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [allClients, setAllClients] = useState<Client[]>(initialClients);
  const [trip, setTrip] = useState<Trip>(() => ({
    ...initialTrip,
    clients: hydrateTripClients(initialTrip.clients, initialClients),
  }));
  const [activeTab, setActiveTab] = useState<string>('planilha');
  const [isEditTripOpen, setIsEditTripOpen] = useState(false);

  const summary = useMemo(() => computeTripSummary(trip), [trip]);

  const handleTripUpdate = useCallback(
    async (updatedTripData: Partial<Omit<Trip, 'id'>>) => {
      // Atualização otimista para sensação instantânea estilo planilha
      const previous = trip;
      setTrip((prev) => ({ ...prev, ...updatedTripData }));

      try {
        await updateTrip(trip.id, updatedTripData);
        const refreshed = await getTripById(trip.id);
        if (refreshed) {
          setTrip({
            ...refreshed,
            clients: hydrateTripClients(refreshed.clients, allClients),
          });
        }
      } catch (error) {
        console.error('Failed to update trip:', error);
        setTrip(previous);
        toast({
          title: 'Erro ao salvar',
          description: 'Não foi possível gravar a alteração no Firestore. Tente novamente.',
          variant: 'destructive',
        });
      }
    },
    [trip, allClients, toast]
  );

  const handleClientsUpdated = useCallback(
    async (updatedClients: TripClient[]) => {
      await handleTripUpdate({ clients: updatedClients });
    },
    [handleTripUpdate]
  );

  const handleGlobalClientsRefresh = useCallback(async () => {
    try {
      const freshClients = await getClients();
      setAllClients(freshClients);
      setTrip((prev) => ({
        ...prev,
        clients: hydrateTripClients(prev.clients, freshClients),
      }));
    } catch (error) {
      console.error('Failed to refresh clients:', error);
    }
  }, []);

  const handleDeleteTrip = async () => {
    try {
      await deleteTrip(trip.id);
      toast({ title: 'Viagem excluída com sucesso.' });
      router.push('/viagens');
    } catch {
      toast({
        title: 'Erro ao excluir',
        description: 'Não foi possível remover a viagem.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-5 pb-16">
      {/* CABEÇALHO UNIFICADO DA VIAGEM */}
      <div className="flex flex-col gap-3 rounded-xl border bg-white p-4 sm:p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 px-2 text-muted-foreground">
              <Link href="/viagens">
                <ArrowLeft className="mr-1 h-4 w-4" />
                Viagens
              </Link>
            </Button>
            <Badge
              variant={
                trip.status === 'Finalizada'
                  ? 'secondary'
                  : trip.status === 'Cancelada'
                    ? 'destructive'
                    : 'default'
              }
            >
              {trip.status}
            </Badge>
            {summary.daysUntilTrip !== null && summary.daysUntilTrip >= 0 && (
              <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 font-bold">
                {summary.daysUntilTrip === 0
                  ? 'Embarque HOJE'
                  : `Faltam ${summary.daysUntilTrip} dias`}
              </Badge>
            )}
          </div>
          <h1 className="font-headline text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {trip.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {trip.destination}
            {trip.hotelName ? ` • ${trip.hotelName}` : ''}
            {trip.description ? ` — ${trip.description}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/viagens/${trip.id}/lista-presenca`} target="_blank">
              <ListChecks className="mr-1.5 h-4 w-4" />
              Presença
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/viagens/${trip.id}/lista-onibus`} target="_blank">
              <Printer className="mr-1.5 h-4 w-4" />
              Mapa Ônibus
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsEditTripOpen(true)}>
            <Edit3 className="mr-1.5 h-4 w-4" />
            Editar Viagem
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-muted-foreground hover:text-destructive"
                aria-label="Excluir viagem"
                title="Excluir viagem"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir viagem &quot;{trip.title}&quot;?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta ação exclui permanentemente esta viagem e todos os seus lançamentos. Os clientes cadastrados na base geral continuam salvos.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteTrip}
                  className="bg-destructive text-destructive-foreground"
                >
                  Sim, excluir viagem
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* NAVEGAÇÃO PRINCIPAL DE 4 MODOS CLAROS */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border bg-white p-1.5 shadow-sm sm:grid-cols-4">
          <TabsTrigger
            value="planilha"
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-bold sm:gap-2 sm:px-3 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-white"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span className="truncate">Planilha</span>
            <span className="hidden md:inline">da Viagem</span>
          </TabsTrigger>
          <TabsTrigger
            value="onibus"
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-bold sm:gap-2 sm:px-3 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-white"
          >
            <Bus className="h-4 w-4 shrink-0" />
            <span className="truncate">Ônibus &amp; Assentos</span>
          </TabsTrigger>
          <TabsTrigger
            value="custos"
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-bold sm:gap-2 sm:px-3 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-white"
          >
            <Handshake className="h-4 w-4 shrink-0" />
            <span className="truncate">Custos &amp; Hotel</span>
          </TabsTrigger>
          <TabsTrigger
            value="financeiro"
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-bold sm:gap-2 sm:px-3 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-white"
          >
            <DollarSign className="h-4 w-4 shrink-0" />
            <span className="sm:hidden truncate">Financeiro &amp; IA</span>
            <span className="hidden sm:inline truncate">Financeiro, Listas &amp; IA</span>
          </TabsTrigger>
        </TabsList>

        {/* ABA 1 (PADRÃO): PLANILHA VIVA FGC — RESUMO LATERAL FIXO + GRADE */}
        <TabsContent value="planilha" className="mt-5">
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[260px_minmax(0,1fr)] 2xl:grid-cols-[280px_minmax(0,1fr)]">
            <div className="xl:sticky xl:top-20">
              <TripSummarySidebar
                trip={trip}
                onTripUpdate={handleTripUpdate}
                onOpenEditTrip={() => setIsEditTripOpen(true)}
                onJumpToTab={setActiveTab}
              />
            </div>
            <div className="min-w-0">
              <TripSpreadsheet
                trip={trip}
                allClients={allClients}
                onClientsUpdated={handleClientsUpdated}
                onGlobalClientsRefresh={handleGlobalClientsRefresh}
              />
            </div>
          </div>
        </TabsContent>

        {/* ABA 2: ÔNIBUS & MAPA INTERATIVO DE ASSENTOS */}
        <TabsContent value="onibus" className="mt-5">
          <BusSeatPlanner trip={trip} onTripUpdate={handleTripUpdate} />
        </TabsContent>

        {/* ABA 3: CUSTOS, HOTEL E PARCEIROS */}
        <TabsContent value="custos" className="mt-5">
          <TripCostsPanel trip={trip} onTripUpdate={handleTripUpdate} />
        </TabsContent>

        {/* ABA 4: FINANCEIRO, EXTRATO, LISTAS E CONSULTOR IA */}
        <TabsContent value="financeiro" className="mt-5 space-y-6">
          <TripFinancialPanel trip={trip} />
          <TripAdvisor trip={trip} onTripUpdate={handleTripUpdate} />
        </TabsContent>
      </Tabs>

      {/* MODAL EDITAR DADOS GERAIS DA VIAGEM */}
      <Dialog open={isEditTripOpen} onOpenChange={setIsEditTripOpen}>
        <DialogContent className="sm:max-w-[620px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Dados da Viagem</DialogTitle>
            <DialogDescription>
              Atualize destino, hotel, datas, status ou valores base desta expedição.
            </DialogDescription>
          </DialogHeader>
          <EditTripForm
            trip={trip}
            onSave={async (updated) => {
              await handleTripUpdate(updated);
              setIsEditTripOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
