
"use client"

import { useMemo, useState, useEffect, useCallback } from 'react';
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { addDays, format, parse, isWithinInterval, startOfDay, parseISO } from 'date-fns';
import { Loader2 } from 'lucide-react';
import type { Trip, Client } from '@/lib/types';
import { Separator } from '@/components/ui/separator';
import { getTrips, getClients } from '@/lib/firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { ptBR } from 'date-fns/locale';
import Link from 'next/link';

interface TripInterval {
    start: Date;
    end: Date;
    title: string;
}

interface Birthday {
    month: number;
    day: number;
    title: string;
    whatsapp?: string;
}

interface PaymentReminder {
    date: Date;
    title: string;
}

export default function AgendaPage() {
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [tripIntervals, setTripIntervals] = useState<TripInterval[]>([]);
    const [birthdays, setBirthdays] = useState<Birthday[]>([]);
    const [paymentReminders, setPaymentReminders] = useState<PaymentReminder[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const { toast } = useToast();

    const fetchEvents = useCallback(async () => {
        setIsLoading(true);
        try {
            const [tripsData, clientsData] = await Promise.all([
                getTrips(),
                getClients(),
            ]);

            const intervals: TripInterval[] = tripsData.map((trip: Trip) => ({
                start: startOfDay(new Date(trip.startDate)),
                end: startOfDay(new Date(trip.endDate)),
                title: trip.title,
            }));
            setTripIntervals(intervals);

            // Fetch scheduled payments from partners, other costs, and hotel
            const reminders: PaymentReminder[] = tripsData.flatMap(trip => {
                const partnerReminders = (trip.partners || []).flatMap(p => 
                    (p.scheduledPayments || []).map(s => ({
                        date: startOfDay(parseISO(s.date)),
                        title: `Pagar ${p.name} (${trip.title})`
                    }))
                );

                const costReminders = (trip.otherCosts || []).flatMap(c => 
                    (c.scheduledPayments || []).map(s => ({
                        date: startOfDay(parseISO(s.date)),
                        title: `Pagar ${c.description} (${trip.title})`
                    }))
                );

                const hotelReminders = (trip.hotelScheduledPayments || []).map(s => ({
                    date: startOfDay(parseISO(s.date)),
                    title: `Pagar Hotel (${trip.title})`
                }));

                // Support legacy dueDate for backward compatibility during migration
                const legacyPartnerReminders = (trip.partners || [])
                    .filter(p => p.paymentDueDate)
                    .map(p => ({
                        date: startOfDay(parseISO(p.paymentDueDate!)),
                        title: `Pagamento para ${p.name} (${trip.title})`
                    }));

                return [...partnerReminders, ...costReminders, ...hotelReminders, ...legacyPartnerReminders];
            });
            setPaymentReminders(reminders);
            
            const birthdayEvents: Birthday[] = clientsData.map((client: Client) => {
                const birthDate = parse(client.birthDate, 'dd/MM/yyyy', new Date());
                return {
                    month: birthDate.getMonth(),
                    day: birthDate.getDate(),
                    title: `Aniversário de ${client.name}`,
                    whatsapp: client.whatsapp,
                };
            }).filter(b => !isNaN(b.month)); // Filter out invalid dates
            setBirthdays(birthdayEvents);

        } catch (error) {
            console.error(error);
            toast({ title: "Erro", description: "Não foi possível carregar os eventos.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        fetchEvents();
    }, [fetchEvents]);

    const selectedDayEvents = useMemo(() => {
        if (!date) return [];
        const selected = startOfDay(date);
        
        const tripEvents = tripIntervals
            .filter(interval => isWithinInterval(selected, { start: interval.start, end: interval.end }))
            .map(trip => ({ title: trip.title, type: 'trip' as const, whatsapp: undefined }));

        const birthdayEvents = birthdays
            .filter(b => b.month === selected.getMonth() && b.day === selected.getDate())
            .map(b => ({ title: b.title, type: 'birthday' as const, whatsapp: b.whatsapp }));

        const reminderEvents = paymentReminders
            .filter(r => r.date.getTime() === selected.getTime())
            .map(r => ({ title: r.title, type: 'payment' as const, whatsapp: undefined }));

        return [...tripEvents, ...birthdayEvents, ...reminderEvents].sort((a,b) => a.title.localeCompare(b.title));
    }, [date, tripIntervals, birthdays, paymentReminders]);
    
    const DayWithDot = useCallback(({ date, ...props }: { date: Date } & any) => {
        const dayStart = startOfDay(date);
        
        const hasTrip = tripIntervals.some(interval => 
            isWithinInterval(dayStart, { start: interval.start, end: interval.end })
        );
        const hasBirthday = birthdays.some(b => 
            b.month === dayStart.getMonth() && b.day === dayStart.getDate()
        );
        const hasPayment = paymentReminders.some(r => r.date.getTime() === dayStart.getTime());

        return (
            <div className="relative">
                {props.children}
                {(hasTrip || hasBirthday || hasPayment) && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-1 pointer-events-none">
                        {hasTrip && <div className="h-1.5 w-1.5 rounded-full bg-event-trip" />}
                        {hasBirthday && <div className="h-1.5 w-1.5 rounded-full bg-event-birthday" />}
                        {hasPayment && <div className="h-1.5 w-1.5 rounded-full bg-destructive" />}
                    </div>
                )}
            </div>
        );
    }, [tripIntervals, birthdays, paymentReminders]);
    
    const createWhatsAppLink = (phone: string | undefined) => {
        if (!phone) return '#';
        const phoneNumber = phone.replace(/\D/g, '');
        const message = encodeURIComponent('Feliz aniversário!');
        return `https://wa.me/55${phoneNumber}?text=${message}`;
    };

    return (
        <>
            <PageHeader 
                title="Agenda"
                description="Visualize as datas das suas viagens e os aniversários dos clientes."
            />
            <Card className="p-0">
                <div className="flex flex-col md:flex-row">
                    <div className="p-4 border-b md:border-r md:border-b-0">
                        {isLoading ? (
                            <div className='flex items-center justify-center w-[280px] h-[330px]'><Loader2 className='h-8 w-8 animate-spin' /></div>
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
                    <div className="flex-1 p-6">
                        <h2 className="text-xl font-semibold mb-4">
                            Eventos para {date ? format(date, "dd 'de' MMMM", { locale: ptBR }) : 'Nenhum dia selecionado'}
                        </h2>
                         {selectedDayEvents.length > 0 ? (
                            <ul className="space-y-4">
                                {selectedDayEvents.map((event, index) => {
                                    const isBirthdayWithWhatsapp = event.type === 'birthday' && event.whatsapp;
                                    const EventWrapper = isBirthdayWithWhatsapp ? Link : 'div';
                                    const wrapperProps = isBirthdayWithWhatsapp ? {
                                        href: createWhatsAppLink(event.whatsapp),
                                        target: '_blank',
                                        rel: 'noopener noreferrer'
                                    } : {};

                                    return (
                                        <li key={index}>
                                            <EventWrapper {...wrapperProps} className="flex items-start gap-3 group">
                                                <div className={`mt-1.5 h-3 w-3 rounded-full shrink-0 ${
                                                    event.type === 'trip' ? 'bg-event-trip' : event.type === 'birthday' ? 'bg-event-birthday' : 'bg-destructive'
                                                }`} />
                                                <div>
                                                    <p className={`font-medium leading-tight ${isBirthdayWithWhatsapp ? 'group-hover:underline' : ''}`}>{event.title}</p>
                                                    <p className="text-sm capitalize text-muted-foreground">
                                                        {event.type === 'trip' ? 'Viagem' : event.type === 'birthday' ? 'Aniversário' : 'Pagamento'}
                                                    </p>
                                                </div>
                                            </EventWrapper>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="text-muted-foreground h-full flex items-center justify-center">Nenhum evento para este dia.</p>
                        )}
                    </div>
                </div>
                <Separator />
                <CardContent className="p-4">
                    <div className="flex items-center gap-6 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2"><div className="h-3 w-3 rounded-full bg-event-trip" /> Viagens</div>
                        <div className="flex items-center gap-2"><div className="h-3 w-3 rounded-full bg-event-birthday" /> Aniversários</div>
                        <div className="flex items-center gap-2"><div className="h-3 w-3 rounded-full bg-destructive" /> Pagamentos</div>
                    </div>
                </CardContent>
            </Card>
        </>
    )
}
