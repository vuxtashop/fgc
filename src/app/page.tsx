
"use client"

import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  Plane,
  PlusCircle,
  User,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { format, isFuture, startOfToday, parse, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import type { Trip, Client, ManualEvent } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { getTrips, getClients, getManualEvents } from '@/lib/firebase/firestore';

interface UpcomingEvent {
  date: Date;
  description: string;
  type: 'trip' | 'birthday' | 'manual' | 'payment';
  whatsapp?: string;
}

function DashboardComponent() {
    const [trips, setTrips] = useState<Trip[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [manualEvs, setManualEvs] = useState<ManualEvent[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function fetchData() {
            setIsLoading(true);
            try {
                const [tripsData, clientsData, manualEventsData] = await Promise.all([
                    getTrips(),
                    getClients(),
                    getManualEvents()
                ]);
                setTrips(tripsData);
                setClients(clientsData);
                setManualEvs(manualEventsData);
            } catch (error) {
                console.error("Failed to fetch dashboard data:", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchData();
    }, []);

  const upcomingTrip = useMemo(() => {
    const today = startOfToday();
    return trips
      .filter(trip => trip.status === 'Em andamento' && new Date(trip.startDate) >= today)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())[0];
  }, [trips]);

  const upcomingEvents = useMemo((): UpcomingEvent[] => {
    const today = startOfToday();
    
    const tripEvents: UpcomingEvent[] = trips
      .filter(trip => new Date(trip.startDate) >= today)
      .map(trip => ({
        date: new Date(trip.startDate),
        description: `Início da viagem: ${trip.title}`,
        type: 'trip',
      }));

    const paymentEvents: UpcomingEvent[] = trips.flatMap(trip =>
        (trip.partners || [])
        .filter(partner => partner.paymentDueDate && new Date(partner.paymentDueDate) >= today)
        .map(partner => ({
            date: new Date(partner.paymentDueDate!),
            description: `Pagamento para ${partner.name} (${trip.title})`,
            type: 'payment' as const,
        }))
    );

    const birthdayEvents: UpcomingEvent[] = clients
        .map(client => {
            // Correctly parse the DD/MM/YYYY format
            const birthDate = parse(client.birthDate, 'dd/MM/yyyy', new Date());
            
            // Check if parsing was successful
            if (isNaN(birthDate.getTime())) {
                return null;
            }

            const currentYear = today.getFullYear();
            let nextBirthday = new Date(currentYear, birthDate.getMonth(), birthDate.getDate());
            
            nextBirthday.setHours(0,0,0,0);
            const todayDateOnly = new Date(today);
            todayDateOnly.setHours(0,0,0,0);

            if (nextBirthday < todayDateOnly) {
                nextBirthday.setFullYear(currentYear + 1);
            }

            return {
                date: nextBirthday,
                description: `Aniversário de ${client.name}`,
                type: 'birthday' as 'birthday',
                whatsapp: client.whatsapp,
            };
        }).filter((event): event is UpcomingEvent => event !== null); // Filter out nulls from failed parsing
        
    const manualEvts = manualEvs.map(e => ({...e, date: parseISO(e.date), description: e.title, type: 'manual' as 'manual'}));

    return [...tripEvents, ...birthdayEvents, ...manualEvts, ...paymentEvents]
      .filter(event => isFuture(event.date) || format(event.date, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd'))
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, 5);

  }, [trips, clients, manualEvs]);

  const pendingItems = useMemo(() => {
    return trips.flatMap(trip => 
        trip.clients
            .filter(client => client.paymentStatus === 'Atrasado')
            .map(client => ({
                id: `${trip.id}-${client.id}`,
                description: `Pagamento de ${client.name} para ${trip.title} atrasado.`
            }))
    );
  }, [trips]);
  
  const createWhatsAppLink = (phone: string | undefined) => {
    if (!phone) return '#';
    const phoneNumber = phone.replace(/\D/g, '');
    const message = encodeURIComponent('Feliz aniversário!');
    return `https://wa.me/55${phoneNumber}?text=${message}`;
  };

  if (isLoading) {
    return (
        <div className="flex items-center justify-center h-full">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Bem-vindo ao FGC Viagens. Aqui está um resumo das suas atividades."
      >
        <Button asChild>
          <Link href="/viagens/nova">
            <PlusCircle />
            Nova Viagem
          </Link>
        </Button>
      </PageHeader>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {upcomingTrip ? (
            <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                <Plane className="size-5" />
                Próxima Viagem
                </CardTitle>
                <CardDescription>
                Detalhes da sua próxima viagem agendada.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                <h3 className="text-xl font-bold">{upcomingTrip.title}</h3>
                <p className="text-muted-foreground">
                    Partida em {format(new Date(upcomingTrip.startDate), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                </p>
                <div className="flex items-center justify-between">
                    <div className="flex items-center">
                    <User className="mr-2 size-4 text-muted-foreground" />
                    <span className="text-sm">{upcomingTrip.clients.length} / {upcomingTrip.maxReservations} Reservas</span>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                    <Link href={`/viagens/${upcomingTrip.id}`}>
                        Ver Detalhes
                        <ArrowRight className="ml-2 size-4" />
                    </Link>
                    </Button>
                </div>
                </div>
            </CardContent>
            </Card>
        ) : (
            <Card>
                 <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Plane className="size-5" />
                        Próxima Viagem
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground">Nenhuma viagem futura agendada.</p>
                </CardContent>
            </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="size-5" />
              Próximos Compromissos
            </CardTitle>
            <CardDescription>
              Seus eventos para os próximos dias.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {upcomingEvents.length > 0 ? (
                <ul className="space-y-3">
                {upcomingEvents.map((event, index) => {
                    let badgeColor: 'default' | 'secondary' | 'outline' | 'destructive' = 'outline';
                    if (event.type === 'trip') badgeColor = 'default';
                    if (event.type === 'birthday') badgeColor = 'secondary';
                    if (event.type === 'payment') badgeColor = 'destructive';
                    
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
                                <div className="flex flex-col items-center">
                                   <Badge variant={badgeColor} className="text-xs w-16 justify-center">
                                       {format(event.date, "dd/MM")}
                                    </Badge>
                                </div>
                                <div>
                                    <p className={`font-medium leading-tight ${isBirthdayWithWhatsapp ? 'group-hover:underline' : ''}`}>
                                        {event.description}
                                    </p>
                                    <p className="text-sm capitalize text-muted-foreground">
                                        {event.type === 'trip' ? 'Viagem' : event.type === 'birthday' ? 'Aniversário' : event.type === 'payment' ? 'Pagamento' : 'Manual'}
                                    </p>
                                </div>
                            </EventWrapper>
                        </li>
                    )
                })}
                </ul>
            ) : (
                <p className="text-sm text-muted-foreground">Nenhum compromisso futuro encontrado.</p>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-destructive" />
              Pendências
            </CardTitle>
            <CardDescription>
              Ações importantes que precisam da sua atenção.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-grow">
            {pendingItems.length > 0 ? (
                 <ul className="space-y-3">
                    {pendingItems.map((item) => (
                        <li key={item.id} className="flex items-center gap-3">
                            <div className="size-2 rounded-full bg-destructive" />
                            <p>{item.description}</p>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-sm text-muted-foreground">Nenhuma pendência encontrada. Bom trabalho!</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}


export default function Dashboard() {
  return <DashboardComponent />;
}
