
"use client";

import { PageHeader } from "@/components/page-header";
import { TripForm } from "./components/trip-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { mockTrips } from "@/lib/data";
import type { Trip } from "@/lib/types";

export default function NovaViagemPage() {
  const router = useRouter();

  const handleSaveTrip = (tripData: Omit<Trip, 'id' | 'clients' | 'partners' | 'otherCosts' | 'paperworkComplete' | 'paymentsComplete' | 'schedulingConflicts' | 'status'>) => {
    const newTrip: Trip = {
      ...tripData,
      id: `trip-${Date.now()}`,
      clients: [],
      partners: [],
      otherCosts: [],
      paperworkComplete: false,
      paymentsComplete: false,
      schedulingConflicts: false,
      status: 'Em andamento',
    };
    mockTrips.push(newTrip);
    router.push(`/viagens/${newTrip.id}`);
  };

  return (
    <>
      <PageHeader
        title="Nova Viagem"
        description="Preencha o formulário para cadastrar uma nova viagem."
      >
        <Button asChild variant="outline">
            <Link href="/viagens">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar
            </Link>
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="pt-6">
          <TripForm onSave={handleSaveTrip} />
        </CardContent>
      </Card>
    </>
  );
}
