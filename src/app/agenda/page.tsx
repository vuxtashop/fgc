
"use client"

import { useMemo, useState, useEffect, useCallback } from 'react';
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { addDays, format, parse, parseISO } from 'date-fns';
import { Loader2 } from 'lucide-react';
import type { Trip, Client } from '@/lib/types';
import { Separator } from '@/components/ui/separator';
import { getTrips, getClients } from '@/lib/firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { ptBR } from 'date-fns/locale';

interface Event {
    date: Date;
    title: string;
    type: 'trip' | 'birthday';
}

export default function AgendaPage() {
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [events, setEvents] = useState<Event[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const { toast } = useToast();

    const fetchEvents = useCallback(async () => {
        setIsLoading(true);
        try {
            const [tripsData, clientsData] = await Promise.all([
                getTrips(),
                getClients(),
            ]);

            const tripEvents: Event[] = [];
            tripsData.forEach((trip: Trip) => {
                let currentDate = parseISO(trip.startDate);
                const endDate = parseISO(trip.endDate);
                 // Adiciona um dia para incluir a data final no loop
                const inclusiveEndDate = addDays(endDate, 1);
                
                while(currentDate < inclusiveEndDate) {
                    tripEvents.push({ date: new Date(currentDate), title: trip.title, type: 'trip' });
                    currentDate = addDays(currentDate, 1);
                }
            });
            
            const birthdayEvents: Event[] = clientsData.map((client: Client) => {
                const birthDate = parse(client.birthDate, 'dd/MM/yyyy', new Date());
                const currentYear = new Date().getFullYear();
                let nextBirthday = new Date(currentYear, birthDate.getMonth(), birthDate.getDate());
                if (nextBirthday < new Date()) {
                    nextBirthday.setFullYear(currentYear + 1);
                }
                return {
                    date: nextBirthday,
                    title: `Aniversário de ${client.name}`,
                    type: 'birthday'
                };
            });

            setEvents([...tripEvents, ...birthdayEvents]);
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
        const selectedDateStr = format(date, 'yyyy-MM-dd');

        return events
            .filter(event => {
                // For birthdays, we need to check if the event date falls on the selected date, regardless of year.
                if (event.type === 'birthday') {
                    return format(event.date, 'MM-dd') === format(date, 'MM-dd');
                }
                // For trips, we match the exact date.
                return format(event.date, 'yyyy-MM-dd') === selectedDateStr;
            })
            .sort((a,b) => a.title.localeCompare(b.title));
    }, [date, events]);
    
    // Custom Day component to show dots for events
    const DayWithDot: React.FC<{ date: Date }> = ({ date }) => {
        const dayEvents = events.filter(event => format(event.date, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd'));
        const eventTypes = Array.from(new Set(dayEvents.map(e => e.type)));

        // Use DayPicker's internal Day component to keep all its functionality
        const Day = require('react-day-picker').Day;

        return (
            <div className="relative">
                <Day date={date} />
                {eventTypes.length > 0 && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-1 pointer-events-none">
                        {eventTypes.map(type => (
                            <div 
                                key={type} 
                                className={`h-1.5 w-1.5 rounded-full ${
                                    type === 'trip' ? 'bg-event-trip' : 'bg-event-birthday'
                                }`}
                            />
                        ))}
                    </div>
                )}
            </div>
        );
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
                                    Day: ({ date }) => <DayWithDot date={date} />,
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
                                {selectedDayEvents.map((event, index) => (
                                <li key={index} className="flex items-start gap-3">
                                    <div className={`mt-1.5 h-3 w-3 rounded-full shrink-0 ${
                                        event.type === 'trip' ? 'bg-event-trip' : 'bg-event-birthday'
                                    }`} />
                                    <div>
                                        <p className="font-medium leading-tight">{event.title}</p>
                                        <p className="text-sm capitalize text-muted-foreground">
                                            {event.type === 'trip' ? 'Viagem' : 'Aniversário'}
                                        </p>
                                    </div>
                                </li>
                                ))}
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
                    </div>
                </CardContent>
            </Card>
        </>
    )
}
