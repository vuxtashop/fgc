'use client';

import { useMemo, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { format, isWithinInterval, parseISO, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Loader2, MessageCircle, Plus, Trash2 } from 'lucide-react';
import type { DayContentProps } from 'react-day-picker';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Trip, Client, ManualEvent } from '@/lib/types';
import {
  addManualEvent,
  deleteManualEvent,
  getClients,
  getManualEvents,
  getTrips,
} from '@/lib/firebase/firestore';
import { parseBirthDate, safeParseDate } from '@/lib/trip-calculations';
import { createWhatsAppLink, formatCurrency } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

interface TripInterval {
  id: string;
  start: Date;
  end: Date;
  title: string;
}

interface Birthday {
  id: string;
  month: number;
  day: number;
  title: string;
  whatsapp?: string;
}

interface PaymentReminder {
  id: string;
  tripId: string;
  date: Date;
  title: string;
}

export default function AgendaPage() {
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [tripIntervals, setTripIntervals] = useState<TripInterval[]>([]);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [paymentReminders, setPaymentReminders] = useState<PaymentReminder[]>([]);
  const [manualEvents, setManualEvents] = useState<ManualEvent[]>([]);
  const [newReminderTitle, setNewReminderTitle] = useState('');
  const [isSavingReminder, setIsSavingReminder] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const [tripsData, clientsData, manualData] = await Promise.all([
        getTrips(),
        getClients(),
        getManualEvents(),
      ]);

      const intervals: TripInterval[] = [];
      for (const trip of tripsData as Trip[]) {
        const s = safeParseDate(trip.startDate);
        const e = safeParseDate(trip.endDate);
        if (!s) continue;
        const start = startOfDay(s);
        const end = e && startOfDay(e) >= start ? startOfDay(e) : start;
        intervals.push({ id: trip.id, start, end, title: trip.title });
      }
      setTripIntervals(intervals);

      const reminders: PaymentReminder[] = tripsData.flatMap((trip) => {
        const list: PaymentReminder[] = [];
        for (const p of trip.partners || []) {
          for (const s of p.scheduledPayments || []) {
            const d = safeParseDate(s.date);
            if (d) {
              list.push({
                id: s.id,
                tripId: trip.id,
                date: startOfDay(d),
                title: `Pagar ${p.name} (${formatCurrency(s.amount)}) — ${trip.title}`,
              });
            }
          }
          if (p.paymentDueDate) {
            const d = safeParseDate(p.paymentDueDate);
            if (d) {
              list.push({
                id: `leg-${p.id}`,
                tripId: trip.id,
                date: startOfDay(d),
                title: `Pagamento para ${p.name} — ${trip.title}`,
              });
            }
          }
        }
        for (const c of trip.otherCosts || []) {
          for (const s of c.scheduledPayments || []) {
            const d = safeParseDate(s.date);
            if (d) {
              list.push({
                id: s.id,
                tripId: trip.id,
                date: startOfDay(d),
                title: `Pagar ${c.description} (${formatCurrency(s.amount)}) — ${trip.title}`,
              });
            }
          }
        }
        for (const s of trip.hotelScheduledPayments || []) {
          const d = safeParseDate(s.date);
          if (d) {
            list.push({
              id: s.id,
              tripId: trip.id,
              date: startOfDay(d),
              title: `Pagar Hotel (${formatCurrency(s.amount)}) — ${trip.title}`,
            });
          }
        }
        return list;
      });
      setPaymentReminders(reminders);

      const birthdayEvents: Birthday[] = [];
      for (const client of clientsData as Client[]) {
        const bd = parseBirthDate(client.birthDate);
        if (!bd) continue;
        birthdayEvents.push({
          id: client.id,
          month: bd.getMonth(),
          day: bd.getDate(),
          title: `Aniversário de ${client.name}`,
          whatsapp: client.whatsapp,
        });
      }
      setBirthdays(birthdayEvents);
      setManualEvents(manualData);
    } catch (error) {
      console.error(error);
      toast({
        title: 'Erro',
        description: 'Não foi possível carregar os eventos da agenda.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleAddReminder = async () => {
    if (!date || !newReminderTitle.trim()) return;
    setIsSavingReminder(true);
    try {
      await addManualEvent({
        title: newReminderTitle.trim(),
        date: startOfDay(date).toISOString(),
      });
      setNewReminderTitle('');
      await fetchEvents();
      toast({ title: 'Lembrete adicionado na agenda!' });
    } catch {
      toast({ title: 'Erro ao salvar lembrete', variant: 'destructive' });
    } finally {
      setIsSavingReminder(false);
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      await deleteManualEvent(id);
      setManualEvents((prev) => prev.filter((e) => e.id !== id));
      toast({ title: 'Lembrete removido' });
    } catch {
      toast({ title: 'Erro ao remover lembrete', variant: 'destructive' });
    }
  };

  const selectedDayEvents = useMemo(() => {
    if (!date) return [];
    const selected = startOfDay(date);

    const tripEvs = tripIntervals
      .filter((interval) => isWithinInterval(selected, { start: interval.start, end: interval.end }))
      .map((t) => ({
        id: `t-${t.id}`,
        title: t.title,
        type: 'trip' as const,
        href: `/viagens/${t.id}`,
      }));

    const bdayEvs = birthdays
      .filter((b) => b.month === selected.getMonth() && b.day === selected.getDate())
      .map((b) => ({
        id: `b-${b.id}`,
        title: b.title,
        type: 'birthday' as const,
        whatsapp: b.whatsapp,
      }));

    const payEvs = paymentReminders
      .filter((r) => r.date.getTime() === selected.getTime())
      .map((r) => ({
        id: `p-${r.id}`,
        title: r.title,
        type: 'payment' as const,
        href: `/viagens/${r.tripId}`,
      }));

    const manEvs = manualEvents
      .filter((m) => {
        try {
          return startOfDay(parseISO(m.date)).getTime() === selected.getTime();
        } catch {
          return false;
        }
      })
      .map((m) => ({
        id: m.id,
        title: m.title,
        type: 'manual' as const,
      }));

    return [...tripEvs, ...payEvs, ...manEvs, ...bdayEvs];
  }, [date, tripIntervals, birthdays, paymentReminders, manualEvents]);

  const DayWithDot = useCallback(
    ({ date: dayDate }: DayContentProps) => {
      const dayStart = startOfDay(dayDate);

      const hasTrip = tripIntervals.some((interval) =>
        isWithinInterval(dayStart, { start: interval.start, end: interval.end })
      );
      const hasBirthday = birthdays.some(
        (b) => b.month === dayStart.getMonth() && b.day === dayStart.getDate()
      );
      const hasPayment = paymentReminders.some((r) => r.date.getTime() === dayStart.getTime());
      const hasManual = manualEvents.some((m) => {
        try {
          return startOfDay(parseISO(m.date)).getTime() === dayStart.getTime();
        } catch {
          return false;
        }
      });

      return (
        <div className="relative flex h-full w-full items-center justify-center">
          <span>{dayDate.getDate()}</span>
          {(hasTrip || hasBirthday || hasPayment || hasManual) && (
            <div className="pointer-events-none absolute bottom-0.5 left-1/2 flex -translate-x-1/2 gap-0.5">
              {hasTrip && <div className="h-1.5 w-1.5 rounded-full bg-event-trip" />}
              {hasBirthday && <div className="h-1.5 w-1.5 rounded-full bg-event-birthday" />}
              {hasPayment && <div className="h-1.5 w-1.5 rounded-full bg-destructive" />}
              {hasManual && <div className="h-1.5 w-1.5 rounded-full bg-event-manual" />}
            </div>
          )}
        </div>
      );
    },
    [tripIntervals, birthdays, paymentReminders, manualEvents]
  );

  return (
    <>
      <PageHeader
        title="Agenda"
        description="Acompanhe viagens, vencimentos agendados, aniversários e anote lembretes."
      />
      <Card className="overflow-hidden">
        <div className="flex flex-col md:flex-row">
          <div className="border-b p-4 md:border-b-0 md:border-r">
            {isLoading ? (
              <div className="flex h-[320px] w-[280px] items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
              </div>
            ) : (
              <Calendar
                mode="single"
                selected={date}
                onSelect={setDate}
                className="rounded-md"
                locale={ptBR}
                components={{
                  DayContent: DayWithDot,
                }}
              />
            )}
          </div>

          <div className="flex-1 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                {date
                  ? format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                  : 'Selecione uma data'}
              </h2>
              <p className="text-xs text-muted-foreground">
                Eventos e lembretes registrados para este dia.
              </p>
            </div>

            {/* Adicionar lembrete manual na data selecionada */}
            {date && (
              <div className="flex gap-2">
                <Input
                  placeholder="Adicionar lembrete para este dia (ex: Ligar Hotel Mantovani)..."
                  value={newReminderTitle}
                  onChange={(e) => setNewReminderTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddReminder()}
                />
                <Button
                  onClick={handleAddReminder}
                  disabled={isSavingReminder || !newReminderTitle.trim()}
                  className="shrink-0"
                >
                  <Plus className="mr-1 h-4 w-4" /> Lembrete
                </Button>
              </div>
            )}

            {selectedDayEvents.length > 0 ? (
              <ul className="space-y-2.5">
                {selectedDayEvents.map((event) => {
                  const dotClass =
                    event.type === 'trip'
                      ? 'bg-event-trip'
                      : event.type === 'birthday'
                        ? 'bg-event-birthday'
                        : event.type === 'payment'
                          ? 'bg-destructive'
                          : 'bg-event-manual';

                  const typeLabel =
                    event.type === 'trip'
                      ? 'Viagem'
                      : event.type === 'birthday'
                        ? 'Aniversário'
                        : event.type === 'payment'
                          ? 'Vencimento de Pagamento'
                          : 'Lembrete';

                  return (
                    <li
                      key={event.id}
                      className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${dotClass}`} />
                        <div>
                          {'href' in event && event.href ? (
                            <Link
                              href={event.href}
                              className="font-semibold text-slate-900 hover:text-primary hover:underline"
                            >
                              {event.title}
                            </Link>
                          ) : (
                            <p className="font-semibold text-slate-900">{event.title}</p>
                          )}
                          <p className="text-xs text-muted-foreground">{typeLabel}</p>
                        </div>
                      </div>

                      {event.type === 'birthday' && 'whatsapp' in event && event.whatsapp && (
                        <Button asChild size="sm" variant="outline" className="h-8 text-xs text-emerald-700 border-emerald-200">
                          <a
                            href={createWhatsAppLink(
                              event.whatsapp,
                              'Feliz aniversário! Um grande abraço da equipe FGC Viagens!'
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <MessageCircle className="mr-1.5 h-3.5 w-3.5" /> WhatsApp
                          </a>
                        </Button>
                      )}

                      {event.type === 'manual' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteReminder(event.id)}
                          title="Excluir lembrete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="rounded-lg border-2 border-dashed py-10 text-center text-sm text-muted-foreground">
                Nenhum evento para este dia.
              </div>
            )}
          </div>
        </div>

        <Separator />
        <CardContent className="p-4 bg-slate-50/70">
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-event-trip" /> Viagens
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-event-birthday" /> Aniversários
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-destructive" /> Pagamentos Agendados
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-event-manual" /> Lembretes Manuais
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
