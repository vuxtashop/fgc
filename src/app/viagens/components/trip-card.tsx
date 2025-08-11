import Link from "next/link";
import Image from "next/image";
import { ArrowRight, MapPin, Users, DollarSign, MoreVertical, CheckCircle, XCircle } from "lucide-react";
import type { Trip, TripStatus } from "@/lib/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

interface TripCardProps {
  trip: Trip;
  onUpdateStatus: (tripId: string, status: TripStatus) => void;
}

export function TripCard({ trip, onUpdateStatus }: TripCardProps) {
  const reservationPercentage = (trip.reservations / trip.maxReservations) * 100;

  const getStatusVariant = (status: TripStatus) => {
    switch (status) {
      case 'Em andamento':
        return 'default'
      case 'Finalizada':
        return 'secondary'
      case 'Cancelada':
        return 'destructive'
      default:
        return 'outline'
    }
  }

  return (
    <Card className="flex flex-col overflow-hidden shadow-lg transition-transform duration-300 hover:scale-105 hover:shadow-xl">
      <CardHeader className="relative">
        <div className="absolute top-2 right-2 z-10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full bg-background/50 hover:bg-background/80">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem 
                onClick={() => onUpdateStatus(trip.id, 'Finalizada')}
                disabled={trip.status === 'Finalizada' || trip.status === 'Cancelada'}
              >
                <CheckCircle className="mr-2 h-4 w-4" />
                Finalizar Viagem
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => onUpdateStatus(trip.id, 'Cancelada')}
                disabled={trip.status === 'Finalizada' || trip.status === 'Cancelada'}
                className="text-destructive focus:text-destructive"
              >
                <XCircle className="mr-2 h-4 w-4" />
                Cancelar Viagem
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="relative h-40 w-full">
            <Image
                src={`https://placehold.co/600x400.png`}
                alt={trip.title}
                layout="fill"
                objectFit="cover"
                className="rounded-t-lg"
                data-ai-hint="travel destination"
            />
        </div>
        <CardTitle className="pt-4 font-headline text-xl">{trip.title}</CardTitle>
        <CardDescription className="flex items-center justify-between pt-1 text-sm">
            <div className="flex items-center">
                <MapPin className="mr-2 size-4" />
                {trip.destination}
            </div>
            <Badge variant={getStatusVariant(trip.status)}>{trip.status}</Badge>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-grow space-y-4">
        <div className="flex items-center text-sm text-muted-foreground">
          <DollarSign className="mr-2 size-4" />
          <span>Valor estimado: R$ {trip.estimatedValue.toFixed(2)}</span>
        </div>
        <div className="space-y-2">
            <div className="flex justify-between text-sm text-muted-foreground">
                <div className="flex items-center">
                    <Users className="mr-2 size-4" />
                    <span>Reservas</span>
                </div>
                <span>{trip.reservations} / {trip.maxReservations}</span>
            </div>
          <Progress value={reservationPercentage} aria-label={`${reservationPercentage}% de reservas preenchidas`} />
        </div>
      </CardContent>
      <CardFooter>
        <Button asChild className="w-full" variant="outline">
          <Link href={`/viagens/${trip.id}`}>
            Gerenciar Viagem
            <ArrowRight className="ml-2 size-4" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
