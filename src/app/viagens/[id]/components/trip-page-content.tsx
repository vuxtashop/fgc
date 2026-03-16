
"use client"

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useState } from "react";
import type { Trip, Client, TripClient } from "@/lib/types";
import { getTripById, updateTrip } from "@/lib/firebase/firestore";
import dynamic from "next/dynamic";
import { TripAdvisor } from "../trip-advisor";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { DollarSign, ListChecks, ShieldCheck, FileDown, Cake, Bus } from "lucide-react";
import * as XLSX from 'xlsx';
import { getClientTotalValue } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { BusManagement } from "./bus-management";

const TripDetails = dynamic(() => import('./trip-details').then(mod => mod.TripDetails));
const ClientList = dynamic(() => import('./client-list').then(mod => mod.ClientList));

interface TripPageContentProps {
    initialTrip: Trip;
    allClients: Client[];
}

export function TripPageContent({ initialTrip, allClients }: TripPageContentProps) {
  const [trip, setTrip] = useState<Trip>(initialTrip);
  const { id } = initialTrip;
  const { toast } = useToast();

  const handleTripUpdate = async (updatedTripData: Partial<Omit<Trip, 'id'>>) => {
    try {
        await updateTrip(id, updatedTripData);
        const refreshedTrip = await getTripById(id);
        if (refreshedTrip) setTrip(refreshedTrip);
    } catch (error) {
        console.error("Failed to update trip:", error);
    }
  };
  
  const handleClientListUpdate = (updatedClients: TripClient[]) => {
    handleTripUpdate({ clients: updatedClients });
  }

  const handleExportXLS = () => {
    const worksheet = XLSX.utils.json_to_sheet(trip.clients.map(c => {
        const totalValue = getClientTotalValue(c, trip);
        const amountPaid = c.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
        const remainingBalance = totalValue - amountPaid;
        return {
            Nome: c.name,
            CPF: c.cpf,
            RG: c.rg || '',
            'Data de Nascimento': c.birthDate || '',
            WhatsApp: c.whatsapp || '',
            'Status Pagamento': c.paymentStatus,
            'Valor Total': totalValue,
            'Valor Pago': amountPaid,
            'Saldo Devedor': remainingBalance,
            'Paga Meia?': c.isHalfPrice ? 'Sim' : 'Não',
            'Seguro?': c.hasInsurance ? 'Sim' : 'Não'
        }
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Lista_${trip.title}`);
    XLSX.writeFile(workbook, `Lista_Financeira_${trip.title.replace(/\s+/g, '_')}.xlsx`);
    toast({ title: "Exportação Concluída", description: "O arquivo XLS foi gerado." });
  };

  return (
      <Tabs defaultValue="details" className="w-full">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5 md:w-[850px] mb-8 bg-muted/60 p-1.5 h-auto border shadow-sm rounded-lg">
          <TabsTrigger 
            value="details" 
            className="py-2.5 px-4 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md font-semibold transition-all rounded-md"
          >
            Detalhes
          </TabsTrigger>
          <TabsTrigger 
            value="reservas" 
            className="py-2.5 px-4 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md font-semibold transition-all rounded-md"
          >
            Reservas
          </TabsTrigger>
          <TabsTrigger 
            value="onibus" 
            className="py-2.5 px-4 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md font-semibold transition-all rounded-md"
          >
            Ônibus
          </TabsTrigger>
          <TabsTrigger 
            value="custos" 
            className="py-2.5 px-4 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md font-semibold transition-all rounded-md"
          >
            Custos
          </TabsTrigger>
          <TabsTrigger 
            value="financeiro" 
            className="py-2.5 px-4 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md font-semibold transition-all rounded-md"
          >
            Financeiro
          </TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="space-y-6">
           <TripDetails trip={trip} onTripUpdate={handleTripUpdate} mode="info" />
           <TripAdvisor trip={trip} onTripUpdate={handleTripUpdate} />
        </TabsContent>

        <TabsContent value="reservas">
          <div className="mb-6 p-4 bg-primary/5 rounded-lg border border-primary/10 no-print">
            <span className="text-[10px] font-bold uppercase text-primary/60 mb-3 block ml-1">Relatórios e Listas de Embarque</span>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline" size="sm" className="bg-background">
                  <Link href={`/viagens/${trip.id}/lista-presenca`} target="_blank">
                      <ListChecks className="mr-2 h-4 w-4"/>
                      Lista Presença
                  </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="bg-background">
                  <Link href={`/viagens/${trip.id}/lista-seguro`} target="_blank">
                      <ShieldCheck className="mr-2 h-4 w-4"/>
                      Lista Seguro
                  </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="bg-background">
                  <Link href={`/viagens/${trip.id}/lista-aniversariantes`} target="_blank">
                      <Cake className="mr-2 h-4 w-4"/>
                      Aniversariantes
                  </Link>
              </Button>
            </div>
          </div>
          <ClientList trip={trip} allClients={allClients} onClientListUpdate={handleClientListUpdate} />
        </TabsContent>

        <TabsContent value="onibus">
            <div className="mb-6 p-4 bg-primary/5 rounded-lg border border-primary/10 no-print">
                <span className="text-[10px] font-bold uppercase text-primary/60 mb-3 block ml-1">Visualização Logística</span>
                <div className="flex flex-wrap gap-3">
                    <Button asChild variant="outline" size="sm" className="bg-background">
                        <Link href={`/viagens/${trip.id}/lista-onibus`} target="_blank">
                            <Bus className="mr-2 h-4 w-4"/>
                            Mapa Geral de Ônibus (Impressão)
                        </Link>
                    </Button>
                </div>
            </div>
            <BusManagement trip={trip} onTripUpdate={handleTripUpdate} />
        </TabsContent>

        <TabsContent value="custos">
          <TripDetails trip={trip} onTripUpdate={handleTripUpdate} mode="costs" />
        </TabsContent>

        <TabsContent value="financeiro" className="space-y-6">
            <div className="mb-6 p-4 bg-primary/5 rounded-lg border border-primary/10">
                <span className="text-[10px] font-bold uppercase text-primary/60 mb-3 block ml-1">Exportação de Dados Financeiros</span>
                <div className="flex flex-wrap gap-3">
                    <Button asChild variant="secondary" size="sm">
                        <Link href={`/viagens/${trip.id}/relatorio-financeiro`} target="_blank">
                            <DollarSign className="mr-2 h-4 w-4"/>
                            Relatório Financeiro (PDF)
                        </Link>
                    </Button>
                    <Button onClick={handleExportXLS} variant="outline" size="sm" className="bg-background">
                        <FileDown className="mr-2 h-4 w-4"/>
                        Exportar XLS Financeiro
                    </Button>
                </div>
            </div>
            <TripDetails trip={trip} onTripUpdate={handleTripUpdate} mode="financial" />
        </TabsContent>
      </Tabs>
  );
}
