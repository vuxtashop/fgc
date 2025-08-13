
"use client"

import { useMemo, useState, useEffect } from 'react';
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { mockClients, mockTrips, manualEvents } from '@/lib/data';
import { addDays, format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { PlusCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { EventForm } from './components/event-form';
import type { ManualEvent } from '@/lib/types';
import { Separator } from '@/components/ui/separator';

interface Event {
    date: Date;
    title: string;
    type: 'trip' | 'birthday' | 'manual';
}

export default function AgendaPage() {
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [events, setEvents] = useState<Event[]>([]);
    const [isFormOpen, setIsFormOpen] = useState(false);

    useEffect(() => {
        const tripEvents: Event[] = [];
        mockTrips.forEach(trip => {
            let currentDate = new Date(trip.startDate);
            const endDate = new Date(trip.endDate);
            while(currentDate <= endDate) {
                tripEvents.push({ date: new Date(currentDate), title: trip.title, type: 'trip' });
                currentDate = addDays(currentDate, 1);
            }
        });
        
        const birthdayEvents: Event[] = mockClients.map(client => ({
            date: client.birthDate,
            title: `Aniversário de ${client.name}`,
            type: 'birthday'
        }));

        const manualEvs: Event[] = manualEvents.map(e => ({...e, type: 'manual' as 'manual'}));

        setEvents([...tripEvents, ...birthdayEvents, ...manualEvs]);
    }, []);

    const selectedDayEvents = useMemo(() => {
        if (!date) return [];
        return events
            .filter(event => format(event.date, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd'))
            .sort((a,b) => a.title.localeCompare(b.title));
    }, [date, events]);

    const handleSaveEvent = (event: ManualEvent) => {
        const newEvents = [...events, { ...event, type: 'manual' as 'manual' }];
        setEvents(newEvents);
        manualEvents.push(event); // Mutating mock data for demo
        setIsFormOpen(false);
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
                        <Calendar
                            mode="single"
                            selected={date}
                            onSelect={setDate}
                            className="rounded-md"
                             components={{
                                Day: ({ date }) => <DayContent date={date} />,
                            }}
                        />
                    </div>
                    <div className="flex-1 p-6">
                        <h2 className="text-xl font-semibold mb-4">
                            Eventos para {date ? format(date, 'dd \'de\' MMMM') : 'Nenhum dia selecionado'}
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
