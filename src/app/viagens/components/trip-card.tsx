'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle,
  MoreVertical,
  Users,
  XCircle,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Trip, TripStatus } from '@/lib/types';
import { computeTripSummary, safeParseDate } from '@/lib/trip-calculations';
import { formatCurrency } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface TripCardProps {
  trip: Trip;
  onUpdateStatus: (tripId: string, status: TripStatus) => void;
}

export function TripCard({ trip, onUpdateStatus }: TripCardProps) {
  const summary = computeTripSummary(trip);
  const start = safeParseDate(trip.startDate);
  const end = safeParseDate(trip.endDate);

  const getStatusVariant = (status: TripStatus) => {
    switch (status) {
      case 'Em andamento':
        return 'default';
      case 'Finalizada':
        return 'secondary';
      case 'Cancelada':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  return (
    <Card className="flex flex-col overflow-hidden border bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <CardHeader className="relative pb-3">
        <div className="absolute right-2.5 top-2.5 z-10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full"
                aria-label={`Opções da viagem ${trip.title}`}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => onUpdateStatus(trip.id, 'Em andamento')}
                disabled={trip.status === 'Em andamento'}
              >
                Reabrir como Em andamento
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onUpdateStatus(trip.id, 'Finalizada')}
                disabled={trip.status === 'Finalizada'}
              >
                <CheckCircle className="mr-2 h-4 w-4" />
                Finalizar Viagem
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onUpdateStatus(trip.id, 'Cancelada')}
                disabled={trip.status === 'Cancelada'}
                className="text-destructive focus:text-destructive"
              >
                <XCircle className="mr-2 h-4 w-4" />
                Cancelar Viagem
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pr-8 mb-1">
          <Badge variant={getStatusVariant(trip.status)} className="text-[11px]">
            {trip.status}
          </Badge>
          {summary.daysUntilTrip !== null &&
            summary.daysUntilTrip >= 0 &&
            trip.status === 'Em andamento' && (
              <Badge
                variant="outline"
                className="border-amber-300 bg-amber-50 text-amber-800 text-[11px] font-bold"
              >
                {summary.daysUntilTrip === 0 ? 'Hoje!' : `Em ${summary.daysUntilTrip}d`}
              </Badge>
            )}
        </div>

        <CardTitle className="pr-6 font-headline text-lg font-extrabold leading-snug text-slate-900">
          {trip.title}
        </CardTitle>
        <CardDescription className="space-y-0.5 text-xs">
          <span className="block">{trip.destination}</span>
          {trip.hotelName && (
            <span className="flex items-center gap-1 font-medium text-primary">
              <Building2 className="h-3 w-3" /> {trip.hotelName}
            </span>
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-grow space-y-3.5 text-sm">
        <div className="flex items-center text-xs font-medium text-muted-foreground">
          <Calendar className="mr-1.5 h-3.5 w-3.5" />
          <span>
            {start ? format(start, 'dd/MM/yyyy', { locale: ptBR }) : '--'} a{' '}
            {end ? format(end, 'dd/MM/yyyy', { locale: ptBR }) : '--'}
          </span>
        </div>

        {/* Barra de ocupação real */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center font-medium text-slate-600">
              <Users className="mr-1.5 h-3.5 w-3.5 text-primary" />
              Ocupação
            </span>
            <span className="font-extrabold tabular-nums text-slate-900">
              {summary.occupiedSeats} / {summary.busCapacity}{' '}
              <span className="font-normal text-muted-foreground">
                ({summary.availableSeats} livres)
              </span>
            </span>
          </div>
          <Progress value={summary.occupancyPercent} className="h-2" />
        </div>

        {/* Mini resumo financeiro */}
        <div className="grid grid-cols-2 gap-2 rounded-lg border bg-slate-50 p-2.5 text-xs tabular-nums">
          <div>
            <span className="block text-[10px] font-bold uppercase text-muted-foreground">
              Recebido
            </span>
            <span className="font-bold text-emerald-700">
              {formatCurrency(summary.totalReceivedFromClients)}
            </span>
          </div>
          <div className="text-right">
            <span className="block text-[10px] font-bold uppercase text-muted-foreground">
              Saldo Est.
            </span>
            <span
              className={`font-extrabold ${
                summary.estimatedProfit >= 0 ? 'text-slate-900' : 'text-rose-700'
              }`}
            >
              {formatCurrency(summary.estimatedProfit)}
            </span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="pt-0">
        <Button asChild className="w-full font-bold">
          <Link href={`/viagens/${trip.id}`}>
            Abrir Planilha da Viagem
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
