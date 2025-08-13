
"use client"

import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  Plane,
  PlusCircle,
  User,
  AlertTriangle,
} from 'lucide-react';
import { useMemo } from 'react';
import { format, isFuture, startOfToday } from 'date-fns';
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
import { mockTrips, mockClients, manualEvents } from '@/lib/data';
import type { Trip, Client } from '@/lib/types';
import { Badge } from '@/components/ui/badge';


interface UpcomingEvent {
  date: Date;
  description: string;
  type: 'trip' | 'birthday' | 'manual';
}

export default function Dashboard() {

  const upcomingTrip = useMemo(() => {
    const today = startOfToday();
    return mockTrips
      .filter(trip => trip.status === 'Em andamento' && new Date(trip.startDate) >= today)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())[0];
  }, []);

  const upcomingEvents = useMemo((): UpcomingEvent[] => {
    const today = startOfToday();
    
    const tripEvents: UpcomingEvent[] = mockTrips
      .filter(trip => new Date(trip.startDate) >= today)
      .map(trip => ({
        date: new Date(trip.startDate),
        description: `Início da viagem: ${trip.title}`,
        type: 'trip',
      }));

    const birthdayEvents: UpcomingEvent[] = mockClients
        .map(client => {
            const birthDate = new Date(client.birthDate);
            const currentYear = today.getFullYear();
            const nextBirthday = new Date(currentYear, birthDate.getMonth(), birthDate.getDate());
            
            if (nextBirthday < today) {
                nextBirthday.setFullYear(currentYear + 1);
            }

            return {
                date: nextBirthday,
                description: `Aniversário de ${client.name}`,
                type: 'birthday' as 'birthday',
            };
        });
        
    const manualEvts = manualEvents.map(e => ({...e, type: 'manual' as 'manual'}));

    return [...tripEvents, ...birthdayEvents, ...manualEvts]
      .filter(event => isFuture(event.date) || format(event.date, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd'))
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, 4);

  }, []);

  const pendingItems = useMemo(() => {
    return mockClients
      .filter(client => client.paymentStatus === 'Atrasado')
      .map(client => ({
        id: client.id,
        description: `Pagamento do cliente ${client.name} atrasado.`
      }));
  }, []);
  

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Bem-vindo ao FGC Viagens. Aqui está um resumo das suas atividades."
      >
        <Button asChild>
          <Link href="/clientes/novo">
            <PlusCircle />
            Novo Cliente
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
                    Partida em {format(upcomingTrip.startDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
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
                    let badgeColor: 'default' | 'secondary' | 'outline' = 'outline';
                    if (event.type === 'trip') badgeColor = 'default';
                    if (event.type === 'birthday') badgeColor = 'secondary';
                    
                    return (
                        <li key={index} className="flex items-start gap-3">
                            <div className="flex flex-col items-center">
                               <Badge variant={badgeColor} className="text-xs w-16 justify-center">
                                   {format(event.date, "dd/MM")}
                                </Badge>
                            </div>
                            <div>
                                <p className="font-medium">
                                    {event.description}
                                </p>
                            </div>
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
