'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bus,
  Cake,
  Calendar,
  FileSpreadsheet,
  Loader2,
  MessageCircle,
  PlusCircle,
  Users,
  Wallet,
} from 'lucide-react';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { format, isFuture, parseISO, startOfToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { PageHeader } from '@/components/page-header';
import { ExcelImportDialog } from '@/components/excel-import-dialog';
import type { Trip, Client, ManualEvent } from '@/lib/types';
import { getTrips, getClients, getManualEvents } from '@/lib/firebase/firestore';
import {
  computeTripSummary,
  getClientBalance,
  isConfirmedStatus,
  parseBirthDate,
  safeParseDate,
} from '@/lib/trip-calculations';
import { createWhatsAppLink, formatCurrency } from '@/lib/utils';

interface UpcomingEvent {
  id: string;
  date: Date;
  description: string;
  type: 'trip' | 'birthday' | 'manual' | 'payment';
  whatsapp?: string;
  href?: string;
}

export default function DashboardPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [manualEvs, setManualEvs] = useState<ManualEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [tripsData, clientsData, manualEventsData] = await Promise.all([
        getTrips(),
        getClients(),
        getManualEvents(),
      ]);
      setTrips(tripsData);
      setClients(clientsData);
      setManualEvs(manualEventsData);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const activeTrips = useMemo(() => {
    return trips
      .filter((t) => t.status === 'Em andamento')
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  }, [trips]);

  const upcomingTrip = useMemo(() => {
    const today = startOfToday();
    return (
      activeTrips.find((t) => {
        const d = safeParseDate(t.startDate);
        return d !== null && d >= today;
      }) || activeTrips[0]
    );
  }, [activeTrips]);

  const upcomingEvents = useMemo((): UpcomingEvent[] => {
    const today = startOfToday();
    const todayIso = format(today, 'yyyy-MM-dd');

    const tripEvents: UpcomingEvent[] = trips
      .filter((trip) => {
        const d = safeParseDate(trip.startDate);
        return trip.status !== 'Cancelada' && d !== null && d >= today;
      })
      .map((trip) => ({
        id: `trip-${trip.id}`,
        date: new Date(trip.startDate),
        description: `Embarque: ${trip.title}`,
        type: 'trip',
        href: `/viagens/${trip.id}`,
      }));

    // Inclui TODOS os vencimentos agendados (parceiros, hotel, outros custos e legado)
    const paymentEvents: UpcomingEvent[] = trips.flatMap((trip) => {
      const items: UpcomingEvent[] = [];

      for (const partner of trip.partners || []) {
        for (const s of partner.scheduledPayments || []) {
          const d = safeParseDate(s.date);
          if (d && d >= today) {
            items.push({
              id: `pay-p-${s.id}`,
              date: d,
              description: `Pagar ${partner.name} (${formatCurrency(s.amount)}) — ${trip.title}`,
              type: 'payment',
              href: `/viagens/${trip.id}`,
            });
          }
        }
        if (partner.paymentDueDate) {
          const d = safeParseDate(partner.paymentDueDate);
          if (d && d >= today) {
            items.push({
              id: `pay-leg-${partner.id}`,
              date: d,
              description: `Vencimento ${partner.name} — ${trip.title}`,
              type: 'payment',
              href: `/viagens/${trip.id}`,
            });
          }
        }
      }

      for (const s of trip.hotelScheduledPayments || []) {
        const d = safeParseDate(s.date);
        if (d && d >= today) {
          items.push({
            id: `pay-h-${s.id}`,
            date: d,
            description: `Pagar Hotel (${formatCurrency(s.amount)}) — ${trip.title}`,
            type: 'payment',
            href: `/viagens/${trip.id}`,
          });
        }
      }

      for (const cost of trip.otherCosts || []) {
        for (const s of cost.scheduledPayments || []) {
          const d = safeParseDate(s.date);
          if (d && d >= today) {
            items.push({
              id: `pay-c-${s.id}`,
              date: d,
              description: `Pagar ${cost.description} (${formatCurrency(s.amount)}) — ${trip.title}`,
              type: 'payment',
              href: `/viagens/${trip.id}`,
            });
          }
        }
      }

      return items;
    });

    const birthdayEvents: UpcomingEvent[] = [];
    for (const client of clients) {
      const bd = parseBirthDate(client.birthDate);
      if (!bd) continue;
      const currentYear = today.getFullYear();
      const nextBirthday = new Date(currentYear, bd.getMonth(), bd.getDate());
      nextBirthday.setHours(0, 0, 0, 0);
      if (nextBirthday < today) {
        nextBirthday.setFullYear(currentYear + 1);
      }
      birthdayEvents.push({
        id: `bday-${client.id}`,
        date: nextBirthday,
        description: `Aniversário de ${client.name}`,
        type: 'birthday',
        whatsapp: client.whatsapp,
      });
    }

    const manualEvents: UpcomingEvent[] = manualEvs
      .map((e) => {
        try {
          const d = parseISO(e.date);
          if (isNaN(d.getTime())) return null;
          return {
            id: `man-${e.id}`,
            date: d,
            description: e.title,
            type: 'manual' as const,
            href: '/agenda',
          };
        } catch {
          return null;
        }
      })
      .filter((ev): ev is NonNullable<typeof ev> => ev !== null);

    return [...tripEvents, ...birthdayEvents, ...manualEvents, ...paymentEvents]
      .filter((event) => isFuture(event.date) || format(event.date, 'yyyy-MM-dd') === todayIso)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, 7);
  }, [trips, clients, manualEvs]);

  // Pendências reais: passageiros confirmados em viagens em andamento com saldo a pagar
  const pendingReceivables = useMemo(() => {
    const items: Array<{
      id: string;
      tripId: string;
      tripTitle: string;
      clientName: string;
      balance: number;
    }> = [];

    for (const trip of activeTrips) {
      for (const client of trip.clients || []) {
        if (client.isCourtesy || !isConfirmedStatus(client.reservationStatus)) continue;
        const balance = getClientBalance(client, trip);
        if (balance > 0.01) {
          items.push({
            id: `${trip.id}-${client.id}`,
            tripId: trip.id,
            tripTitle: trip.title,
            clientName: client.name,
            balance,
          });
        }
      }
    }

    return items.sort((a, b) => b.balance - a.balance);
  }, [activeTrips]);

  const totalPendingAmount = useMemo(
    () => pendingReceivables.reduce((sum, item) => sum + item.balance, 0),
    [pendingReceivables]
  );

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const nextSummary = upcomingTrip ? computeTripSummary(upcomingTrip) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Painel FGC Viagens"
        description="Acompanhe suas próximas viagens, vagas, recebimentos e compromissos em um só lugar."
      >
        <Button
          variant="outline"
          className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
          onClick={() => setIsImportOpen(true)}
        >
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Importar Planilha Excel
        </Button>
        <Button asChild>
          <Link href="/viagens/nova">
            <PlusCircle className="mr-2 h-4 w-4" />
            Nova Viagem
          </Link>
        </Button>
      </PageHeader>

      {/* LINHA SUPERIOR: PRÓXIMA VIAGEM + ATALHOS DAS VIAGENS ATIVAS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 border-primary/20 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Bus className="h-5 w-5 text-primary" />
                Próxima Viagem
              </CardTitle>
              {nextSummary?.daysUntilTrip !== null && nextSummary?.daysUntilTrip !== undefined && (
                <Badge className="bg-amber-500 text-white font-bold">
                  {nextSummary.daysUntilTrip > 0
                    ? `Faltam ${nextSummary.daysUntilTrip} dias`
                    : nextSummary.daysUntilTrip === 0
                      ? 'Embarque HOJE!'
                      : 'Em andamento'}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {upcomingTrip && nextSummary ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">{upcomingTrip.title}</h2>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {upcomingTrip.destination}
                    {upcomingTrip.hotelName ? ` • ${upcomingTrip.hotelName}` : ''} • Partida em{' '}
                    <strong>
                      {format(new Date(upcomingTrip.startDate), "dd 'de' MMMM 'de' yyyy", {
                        locale: ptBR,
                      })}
                    </strong>
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 rounded-xl border bg-slate-50 p-3.5 text-center tabular-nums">
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-muted-foreground">
                      Vagas Ocupadas
                    </span>
                    <span className="text-lg font-extrabold text-slate-900">
                      {nextSummary.occupiedSeats} / {nextSummary.busCapacity}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-muted-foreground">
                      Já Recebido
                    </span>
                    <span className="text-lg font-extrabold text-emerald-700">
                      {formatCurrency(nextSummary.totalReceivedFromClients)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-muted-foreground">
                      Saldo Estimado
                    </span>
                    <span
                      className={`text-lg font-extrabold ${
                        nextSummary.estimatedProfit >= 0 ? 'text-primary' : 'text-rose-700'
                      }`}
                    >
                      {formatCurrency(nextSummary.estimatedProfit)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                    <span>Ocupação do ônibus</span>
                    <span>
                      {nextSummary.occupancyPercent}% ({nextSummary.availableSeats} vagas livres)
                    </span>
                  </div>
                  <Progress value={nextSummary.occupancyPercent} className="h-2.5" />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button asChild className="font-bold">
                    <Link href={`/viagens/${upcomingTrip.id}`}>
                      Abrir Planilha da Viagem
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/viagens">Ver Todas as Viagens ({trips.length})</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center space-y-3">
                <p className="text-muted-foreground">Nenhuma viagem em andamento no momento.</p>
                <div className="flex justify-center gap-2">
                  <Button variant="outline" onClick={() => setIsImportOpen(true)}>
                    <FileSpreadsheet className="mr-2 h-4 w-4" /> Importar Excel
                  </Button>
                  <Button asChild>
                    <Link href="/viagens/nova">Criar Nova Viagem</Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ATALHO DIRETO: VIAGENS ATIVAS + MÉTRICAS DA BASE */}
        <Card className="lg:col-span-5 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between text-lg">
              <span>Viagens em Andamento</span>
              <Badge variant="secondary">{activeTrips.length}</Badge>
            </CardTitle>
            <CardDescription>Clique em qualquer viagem para abrir a planilha.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {activeTrips.length > 0 ? (
              activeTrips.slice(0, 4).map((t) => {
                const s = computeTripSummary(t);
                return (
                  <Link
                    key={t.id}
                    href={`/viagens/${t.id}`}
                    className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:border-primary hover:bg-primary/5"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate font-bold text-slate-900">{t.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(t.startDate), 'dd/MM/yyyy')} • {s.occupiedSeats}/
                        {s.busCapacity} vagas
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block text-xs font-extrabold tabular-nums text-emerald-700">
                        {formatCurrency(s.estimatedProfit)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">Saldo est.</span>
                    </div>
                  </Link>
                );
              })
            ) : (
              <p className="py-4 text-sm text-muted-foreground">
                Nenhuma viagem ativa cadastrada.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2 border-t text-xs">
              <Link
                href="/clientes"
                className="flex items-center gap-2 rounded-lg bg-slate-50 p-2.5 hover:bg-slate-100"
              >
                <Users className="h-4 w-4 text-primary" />
                <div>
                  <span className="block font-extrabold text-slate-900">{clients.length}</span>
                  <span className="text-muted-foreground">Clientes na base</span>
                </div>
              </Link>
              <Link
                href="/relatorios"
                className="flex items-center gap-2 rounded-lg bg-slate-50 p-2.5 hover:bg-slate-100"
              >
                <Wallet className="h-4 w-4 text-emerald-600" />
                <div>
                  <span className="block font-extrabold text-slate-900 tabular-nums">
                    {formatCurrency(totalPendingAmount)}
                  </span>
                  <span className="text-muted-foreground">A receber (ativas)</span>
                </div>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* LINHA INFERIOR: COMPROMISSOS & ANIVERSÁRIOS + SALDOS A RECEBER */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Próximos Compromissos */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="h-5 w-5 text-primary" />
                Próximos Compromissos
              </CardTitle>
              <CardDescription>Embarques, vencimentos de fornecedores e aniversários.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/agenda">Ver Agenda →</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {upcomingEvents.length > 0 ? (
              <ul className="space-y-3">
                {upcomingEvents.map((event) => {
                  const badgeStyle =
                    event.type === 'trip'
                      ? 'bg-primary text-white'
                      : event.type === 'birthday'
                        ? 'bg-pink-100 text-pink-800 border-pink-200'
                        : event.type === 'payment'
                          ? 'bg-rose-100 text-rose-800 border-rose-200'
                          : 'bg-teal-100 text-teal-800 border-teal-200';

                  const content = (
                    <div className="flex items-start justify-between gap-3 rounded-lg p-2 transition-colors hover:bg-slate-50">
                      <div className="flex items-start gap-3">
                        <Badge variant="outline" className={`w-14 justify-center font-bold tabular-nums ${badgeStyle}`}>
                          {format(event.date, 'dd/MM')}
                        </Badge>
                        <div>
                          <p className="text-sm font-semibold leading-snug text-slate-900">
                            {event.description}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {event.type === 'trip'
                              ? 'Viagem'
                              : event.type === 'birthday'
                                ? 'Aniversário'
                                : event.type === 'payment'
                                  ? 'Vencimento Fornecedor'
                                  : 'Lembrete'}
                          </p>
                        </div>
                      </div>
                      {event.type === 'birthday' && event.whatsapp && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 shrink-0">
                          <Cake className="h-3 w-3" />
                          <MessageCircle className="h-3 w-3" />
                          Parabéns
                        </span>
                      )}
                    </div>
                  );

                  if (event.type === 'birthday' && event.whatsapp) {
                    return (
                      <li key={event.id}>
                        <a
                          href={createWhatsAppLink(
                            event.whatsapp,
                            'Feliz aniversário! Um grande abraço da equipe FGC Viagens!'
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {content}
                        </a>
                      </li>
                    );
                  }

                  if (event.href) {
                    return (
                      <li key={event.id}>
                        <Link href={event.href}>{content}</Link>
                      </li>
                    );
                  }

                  return <li key={event.id}>{content}</li>;
                })}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Nenhum compromisso futuro encontrado.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Passageiros com Saldo em Aberto (substitui o antigo card "Pendências" sempre vazio!) */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              Saldos em Aberto ({pendingReceivables.length})
            </CardTitle>
            <CardDescription>
              Passageiros confirmados em viagens ativas que ainda têm parcelas a quitar.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {pendingReceivables.length > 0 ? (
              <ul className="space-y-2">
                {pendingReceivables.slice(0, 7).map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/viagens/${item.tripId}`}
                      className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors hover:border-primary hover:bg-slate-50"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="truncate font-semibold text-slate-900">{item.clientName}</p>
                        <p className="truncate text-xs text-muted-foreground">{item.tripTitle}</p>
                      </div>
                      <span className="shrink-0 font-extrabold tabular-nums text-rose-700">
                        {formatCurrency(item.balance)}
                      </span>
                    </Link>
                  </li>
                ))}
                {pendingReceivables.length > 7 && (
                  <p className="pt-1 text-center text-xs text-muted-foreground">
                    + {pendingReceivables.length - 7} passageiro(s) com saldo em aberto nas viagens ativas
                  </p>
                )}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Todos os passageiros confirmados das viagens ativas estão quitados!
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <ExcelImportDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onImported={fetchData}
      />
    </div>
  );
}
