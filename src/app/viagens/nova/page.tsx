
"use client";

import { PageHeader } from "@/components/page-header";
import { TripForm } from "./components/trip-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Trip } from "@/lib/types";
import { addTrip } from "@/lib/firebase/firestore";
import { format } from "date-fns";

export default function NovaViagemPage() {
  const router = useRouter();

  const handleSaveTrip = async (tripData: Omit<Trip, 'id' | 'clients' | 'partners' | 'otherCosts' | 'paperworkComplete' | 'paymentsComplete' | 'schedulingConflicts' | 'status'>) => {
    
    const newTrip: Omit<Trip, 'id'> = {
      ...tripData,
      clients: [],
      partners: [],
      otherCosts: [],
      paperworkComplete: false,
      paymentsComplete: false,
      schedulingConflicts: false,
      status: 'Em andamento',
    };

    try {
      const newTripId = await addTrip(newTrip);
      router.push(`/viagens/${newTripId}`);
    } catch (error) {
      console.error("Failed to save trip", error);
      // Show error toast
    }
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
