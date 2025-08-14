
"use client"

import { useMemo, useState, useEffect, useCallback } from 'react';
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { addDays, format, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Loader2, PlusCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EventForm } from './components/event-form';
import type { ManualEvent, Trip, Client } from '@/lib/types';
import { Separator } from '@/components/ui/separator';
import { getTrips, getClients, getManualEvents, addManualEvent } from '@/lib/firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { ptBR } from 'date-fns/locale';

interface Event {
    date: Date;
    title: string;
    type: 'trip' | 'birthday' | 'manual';
}

export default function AgendaPage() {
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [events, setEvents] = useState<Event[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const { toast } = useToast();

    const fetchEvents = useCallback(async () => {
        setIsLoading(true);
        try {
            const [tripsData, clientsData, manualEventsData] = await Promise.all([
                getTrips(),
                getClients(),
                getManualEvents()
            ]);

            const tripEvents: Event[] = [];
            tripsData.forEach((trip: Trip) => {
                let currentDate = parseISO(trip.startDate);
                const endDate = parseISO(trip.endDate);
                while(currentDate <= endDate) {
                    tripEvents.push({ date: new Date(currentDate), title: trip.title, type: 'trip' });
                    currentDate = addDays(currentDate, 1);
                }
            });
            
            const birthdayEvents: Event[] = clientsData.map((client: Client) => ({
                date: parseISO(client.birthDate),
                title: `Aniversário de ${client.name}`,
                type: 'birthday'
            }));

            const manualEvs: Event[] = manualEventsData.map((e: ManualEvent) => ({
                ...e,
                date: parseISO(e.date),
                type: 'manual' as 'manual'
            }));

            setEvents([...tripEvents, ...birthdayEvents, ...manualEvs]);
        } catch (error) {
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
        return events
            .filter(event => format(event.date, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd'))
            .sort((a,b) => a.title.localeCompare(b.title));
    }, [date, events]);

    const handleSaveEvent = async (event: Omit<ManualEvent, 'id'>) => {
        try {
            await addManualEvent(event);
            await fetchEvents();
            toast({ title: "Sucesso", description: "Evento adicionado com sucesso!"});
            setIsFormOpen(false);
        } catch (error) {
            toast({ title: "Erro", description: "Não foi possível salvar o evento.", variant: "destructive" });
        }
    };

    const DayContent = ({ date }: { date: Date }) => {
        const todayEvents = events.filter(
            event => format(event.date, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd')
        );

        return (
            <div className="relative h-full w-full">
                <span>{date.getDate()}</span>
                {todayEvents.length > 0 && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-1">
                        {Array.from(new Set(todayEvents.map(e => e.type))).slice(0, 3).map(type => (
                             <div 
                                key={type} 
                                className={`h-1.5 w-1.5 rounded-full ${
                                    type === 'trip' ? 'bg-event-trip' : 
                                    type === 'birthday' ? 'bg-event-birthday' : 'bg-event-manual'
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
                description="Gerencie seus compromissos, visualize viagens e aniversários."
            >
                <Button onClick={() => setIsFormOpen(true)}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Criar Evento
                </Button>
            </PageHeader>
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
                                    Day: ({ date, ...props }) => {
                                        // Find events for this day
                                        const dayEvents = events.filter(event => format(event.date, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd'));
                                        
                                        // Get unique event types for the dots
                                        const eventTypes = Array.from(new Set(dayEvents.map(e => e.type))).slice(0, 3);

                                        // Use DayPicker's internal Day component to keep all its functionality (like click handlers)
                                        const Day = require('react-day-picker').Day;
                                        
                                        return (
                                            <div className="relative">
                                                <Day date={date} {...props} />
                                                {eventTypes.length > 0 && (
                                                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-1 pointer-events-none">
                                                        {eventTypes.map(type => (
                                                            <div 
                                                                key={type} 
                                                                className={`h-1.5 w-1.5 rounded-full ${
                                                                    type === 'trip' ? 'bg-event-trip' : 
                                                                    type === 'birthday' ? 'bg-event-birthday' : 'bg-event-manual'
                                                                }`}
                                                            />
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    },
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
                                        event.type === 'trip' ? 'bg-event-trip' : 
                                        event.type === 'birthday' ? 'bg-event-birthday' : 'bg-event-manual'
                                    }`} />
                                    <div>
                                        <p className="font-medium leading-tight">{event.title}</p>
                                        <p className="text-sm capitalize text-muted-foreground">
                                            {event.type === 'manual' ? 'Compromisso' : event.type === 'trip' ? 'Viagem' : 'Aniversário'}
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
                        <div className="flex items-center gap-2"><div className="h-3 w-3 rounded-full bg-event-manual" /> Compromissos</div>
                    </div>
                </CardContent>
            </Card>

             <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
                <DialogContent>
                <DialogHeader>
                    <DialogTitle>Criar Novo Evento</DialogTitle>
                </DialogHeader>
                <EventForm onSave={handleSaveEvent} onCancel={() => setIsFormOpen(false)} />
                </DialogContent>
            </Dialog>
        </>
    )
}
