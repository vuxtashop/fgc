import { notFound } from "next/navigation";
import { mockTrips } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ClientList } from "./components/client-list";
import { TripAdvisor } from "./components/trip-advisor";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function TripDetailsPage({ params }: { params: { id: string } }) {
  const trip = mockTrips.find((t) => t.id === params.id);

  if (!trip) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={trip.title}
        description={`Gerencie todos os detalhes da viagem para ${trip.destination}.`}
      />
      <Tabs defaultValue="clients" className="w-full">
        <TabsList className="grid w-full grid-cols-3 md:w-[400px]">
          <TabsTrigger value="details">Detalhes</TabsTrigger>
          <TabsTrigger value="clients">Clientes</TabsTrigger>
          <TabsTrigger value="advisor">Consultor AI</TabsTrigger>
        </TabsList>
        <TabsContent value="details">
          <Card>
            <CardHeader>
              <CardTitle>Informações da Viagem</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p><strong>Destino:</strong> {trip.destination}</p>
              <p><strong>Data de Início:</strong> {format(trip.startDate, "PPP", { locale: ptBR })}</p>
              <p><strong>Valor Estimado:</strong> R$ {trip.estimatedValue.toFixed(2)}</p>
              <p><strong>Reservas:</strong> {trip.reservations} / {trip.maxReservations}</p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="clients">
          <ClientList trip={trip} />
        </TabsContent>
        <TabsContent value="advisor">
            <TripAdvisor trip={trip} />
        </TabsContent>
      </Tabs>
    </>
  );
}
