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
import { TripDetails } from "./components/trip-details";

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
          <TabsTrigger value="details">Detalhes e Custos</TabsTrigger>
          <TabsTrigger value="clients">Clientes</TabsTrigger>
          <TabsTrigger value="advisor">Consultor AI</TabsTrigger>
        </TabsList>
        <TabsContent value="details">
          <TripDetails trip={trip} />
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
