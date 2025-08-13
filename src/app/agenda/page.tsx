
"use client"

import { useMemo, useState, useEffect } from 'react';
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { mockClients, mockTrips } from '@/lib/data';
import { addDays } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';

interface Event {
    date: Date;
    title: string;
    type: 'trip' | 'birthday';
}

export default function AgendaPage() {
    const [month, setMonth] = useState<Date>(new Date());
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const events = useMemo((): Event[] => {
        const tripEvents: Event[] = [];
        mockTrips.forEach(trip => {
            let currentDate = new Date(trip.startDate);
            const endDate = new Date(trip.endDate);

            while(currentDate <= endDate) {
                tripEvents.push({
                    date: new Date(currentDate),
                    title: trip.title,
                    type: 'trip'
                });
                currentDate = addDays(currentDate, 1);
            }
        });
        
        const birthdayEvents: Event[] = mockClients.map(client => ({
            date: client.birthDate,
            title: `Aniversário de ${client.name}`,
            type: 'birthday'
        }));

        return [...tripEvents, ...birthdayEvents];
    }, []);

    const DayContent = ({ date }: { date: Date }) => {
        const todayEvents = events.filter(
            event => event.date.getDate() === date.getDate() &&
                     event.date.getMonth() === date.getMonth() &&
                     (event.type === 'birthday' ? true : event.date.getFullYear() === date.getFullYear())
        );

        return (
            <div className="relative h-full w-full">
                <span>{date.getDate()}</span>
                {todayEvents.length > 0 && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-1">
                        {todayEvents.slice(0, 2).map(event => (
                             <div 
                                key={`${event.title}-${event.date.toISOString()}`} 
                                className={`h-1.5 w-1.5 rounded-full ${event.type === 'trip' ? 'bg-event-trip' : 'bg-event-birthday'}`}
                                title={event.title}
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
            />
            <Card>
                <CardHeader>
                    <CardTitle>Calendário de Eventos</CardTitle>
                    <CardDescription>
                        <div className="flex items-center gap-4 mt-2">
                            <div className="flex items-center gap-2"><div className="h-3 w-3 rounded-full bg-event-trip" /> Viagens</div>
                            <div className="flex items-center gap-2"><div className="h-3 w-3 rounded-full bg-event-birthday" /> Aniversários</div>
                        </div>
                    </CardDescription>
                </CardHeader>
                 <CardContent>
                    {isClient ? (
                        <Calendar
                            month={month}
                            onMonthChange={setMonth}
                            className="rounded-md border p-0"
                            components={{
                                Day: ({ date }) => date ? <DayContent date={date} /> : null,
                            }}
                        />
                    ) : (
                        <div className="rounded-md border p-4">
                            <Skeleton className="h-[250px] w-full" />
                        </div>
                    )}
                </CardContent>
            </Card>
        </>
    )
}
