'use client';

import { useEffect, useState } from 'react';
import { notFound, useParams } from 'next/navigation';
import type { Bus, Trip, TripClient } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Loader2, Printer, Bus as BusIcon, Accessibility, Lock } from 'lucide-react';
import { format } from 'date-fns';
import { getClients, getTripById } from '@/lib/firebase/firestore';
import {
  buildBusSeatMap,
  getRowSeatNumbers,
  GROUP_COLOR_STYLES,
  hydrateTripClients,
  isConfirmedStatus,
} from '@/lib/trip-calculations';

export default function ListaOnibusPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    async function fetchTrip() {
      setIsLoading(true);
      try {
        const [foundTrip, allClients] = await Promise.all([getTripById(id), getClients()]);
        if (foundTrip) {
          setTrip({
            ...foundTrip,
            clients: hydrateTripClients(foundTrip.clients, allClients),
          });
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchTrip();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }
  if (!trip) notFound();

  // Corrige bug antigo: quando trip.buses era [], caía em array vazio em vez do fallback!
  const buses: Bus[] =
    trip.buses && trip.buses.length > 0
      ? trip.buses
      : [
          {
            id: 'default',
            name: 'Ônibus Principal',
            capacity: trip.maxReservations || 46,
            seatLayout: trip.busSeatLayout || 'standard',
          },
        ];

  const isFallbackSingleBus = !trip.buses || trip.buses.length === 0;
  const effectiveClients: TripClient[] = isFallbackSingleBus
    ? trip.clients.map((c) => ({ ...c, busId: 'default' }))
    : trip.clients;

  const unassignedCount = trip.clients.filter(
    (c) => !isFallbackSingleBus && !c.busId && isConfirmedStatus(c.reservationStatus)
  ).length;

  return (
    <div className="min-h-screen bg-white p-6 text-slate-900 sm:p-8 print:p-0">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-extrabold">Mapa de Ônibus — {trip.title}</h1>
          <p className="text-sm text-muted-foreground">
            {trip.destination}
            {trip.hotelName ? ` • ${trip.hotelName}` : ''}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 text-xs font-semibold text-slate-700">
            <span>
              Confirmados: {trip.clients.filter((c) => isConfirmedStatus(c.reservationStatus)).length}
            </span>
            {unassignedCount > 0 && (
              <span className="text-destructive">
                {unassignedCount} passageiro(s) sem ônibus atribuído!
              </span>
            )}
          </div>
        </div>
        <Button onClick={() => window.print()} className="no-print" size="sm">
          <Printer className="mr-1.5 h-4 w-4" />
          Imprimir Mapas
        </Button>
      </header>

      <div className="space-y-12">
        {buses.map((bus) => {
          const { seatMap, busClients } = buildBusSeatMap(bus, effectiveClients);
          const layout = bus.seatLayout || trip.busSeatLayout || 'standard';
          const rowsCount = Math.ceil(bus.capacity / 4);

          return (
            <section key={bus.id} className="break-after-page">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-lg bg-slate-900 p-2.5 text-white">
                  <BusIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold">{bus.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {busClients.length} de {bus.capacity} poltronas ocupadas
                  </p>
                </div>
              </div>

              <div className="mx-auto max-w-3xl rounded-t-[3rem] rounded-b-xl border-2 border-slate-400 p-6">
                <div className="mb-5 border-b border-dashed pb-3 text-center text-xs font-extrabold uppercase tracking-widest text-slate-500">
                  Frente / Motorista
                </div>

                <div className="space-y-2">
                  {Array.from({ length: rowsCount }).map((_, rowIdx) => {
                    const [lWin, lAisle, rAisle, rWin] = getRowSeatNumbers(rowIdx, layout);

                    const renderCell = (seatNum: number) => {
                      if (seatNum > bus.capacity) {
                        return <div key={seatNum} className="flex-1" />;
                      }
                      const client = seatMap[seatNum - 1];
                      const style = client?.groupColor
                        ? GROUP_COLOR_STYLES[client.groupColor]
                        : null;
                      const isFixed = Boolean(client?.seatNumber === seatNum);

                      return (
                        <div
                          key={seatNum}
                          className={`flex-1 min-h-[58px] rounded-lg border p-1.5 flex flex-col justify-between ${
                            client
                              ? style
                                ? `${style.bg} ${style.border}`
                                : 'border-slate-400 bg-slate-50'
                              : 'border-dashed border-slate-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[9px] font-extrabold text-slate-600">
                            <span>Polt. {String(seatNum).padStart(2, '0')}</span>
                            <div className="flex items-center gap-1">
                              {client?.groupTag && <span>G{client.groupTag}</span>}
                              {client?.hasDisability && (
                                <Accessibility className="h-3 w-3 text-blue-700" />
                              )}
                              {isFixed && <Lock className="h-2.5 w-2.5" />}
                            </div>
                          </div>
                          {client ? (
                            <p className="line-clamp-2 text-[10px] font-bold uppercase leading-tight text-slate-900">
                              {client.name}
                            </p>
                          ) : (
                            <span className="text-center text-[9px] italic text-slate-400">
                              Livre
                            </span>
                          )}
                        </div>
                      );
                    };

                    return (
                      <div key={rowIdx} className="flex items-stretch gap-4">
                        <div className="flex flex-1 gap-1.5">
                          {renderCell(lWin)}
                          {renderCell(lAisle)}
                        </div>
                        <div className="flex w-6 items-center justify-center text-[9px] font-bold text-slate-400">
                          {rowIdx + 1}
                        </div>
                        <div className="flex flex-1 gap-1.5">
                          {renderCell(rAisle)}
                          {renderCell(rWin)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <footer className="mt-8 hidden text-center text-xs text-muted-foreground print:block">
        FGC Viagens — Mapa gerado em {format(new Date(), 'dd/MM/yyyy HH:mm')}
      </footer>
    </div>
  );
}
