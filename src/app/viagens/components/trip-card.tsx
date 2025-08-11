import Link from "next/link";
import Image from "next/image";
import { ArrowRight, MapPin, Users, DollarSign } from "lucide-react";
import type { Trip } from "@/lib/types";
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

interface TripCardProps {
  trip: Trip;
}

export function TripCard({ trip }: TripCardProps) {
  const reservationPercentage = (trip.reservations / trip.maxReservations) * 100;

  return (
    <Card className="flex flex-col overflow-hidden shadow-lg transition-transform duration-300 hover:scale-105 hover:shadow-xl">
      <CardHeader>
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
        <CardDescription className="flex items-center pt-1 text-sm">
          <MapPin className="mr-2 size-4" />
          {trip.destination}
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
