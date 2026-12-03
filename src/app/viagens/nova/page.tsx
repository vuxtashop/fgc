'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { TripForm, type NewTripFormValues } from './components/trip-form';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { Bus, Trip, TripPartner } from '@/lib/types';
import { addTrip, updatePlanningStatus } from '@/lib/firebase/firestore';
import { DEFAULT_INSURANCE_TIERS } from '@/lib/trip-calculations';

function NovaViagemContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialTitle = searchParams.get('title') || '';
  const initialDestination = searchParams.get('destination') || '';
  const initialValueRaw = searchParams.get('value');
  const initialValue = initialValueRaw ? parseFloat(initialValueRaw) || 0 : 0;
  const sourceIdeaId = searchParams.get('ideaId');

  const handleSaveTrip = async (values: NewTripFormValues) => {
    const cap = Math.max(1, values.busCapacity || 46);
    const buses: Bus[] = [];
    if (cap > 54) {
      const count = Math.ceil(cap / 46);
      const perBus = Math.round(cap / count);
      for (let i = 0; i < count; i++) {
        buses.push({
          id: `bus-${Date.now()}-${i + 1}`,
          name: `Ônibus 0${i + 1}`,
          capacity: i === count - 1 ? cap - perBus * (count - 1) : perBus,
          seatLayout: 'standard',
        });
      }
    } else {
      buses.push({
        id: `bus-${Date.now()}-1`,
        name: 'Ônibus 01',
        capacity: cap,
        seatLayout: 'standard',
      });
    }

    const partners: TripPartner[] = [];
    if (values.busCost && values.busCost > 0) {
      partners.push({
        id: `p-bus-${Date.now()}`,
        name: 'Fretamento de Ônibus',
        type: 'Transporte',
        cost: values.busCost,
        busId: buses[0]?.id,
        payments: [],
        scheduledPayments: [],
        paymentStatus: 'Pendente',
      });
    }

    const baseIns = values.insuranceValue ?? 52;
    const newTrip: Omit<Trip, 'id'> = {
      title: values.title.trim(),
      destination: values.destination.trim(),
      hotelName: values.hotelName?.trim() || '',
      description: values.description?.trim() || '',
      startDate: values.dateRange.from.toISOString(),
      endDate: values.dateRange.to.toISOString(),
      estimatedValue: values.estimatedValue,
      halfPriceValue: values.halfPriceValue ?? values.estimatedValue / 2,
      childAgeLimit: values.childAgeLimit ?? 10,
      hotelValue: values.hotelValue ?? 0,
      childHotelValue: (values.hotelValue ?? 0) / 2,
      insuranceValue: baseIns,
      insuranceProviderName: values.insuranceProviderName?.trim() || 'Affinity',
      insuranceTiers: [
        { ...DEFAULT_INSURANCE_TIERS[0], price: baseIns },
        { ...DEFAULT_INSURANCE_TIERS[1], price: baseIns > 0 ? baseIns + 5 : 57 },
      ],
      maxReservations: cap,
      clients: [],
      partners,
      otherCosts: [],
      hotelPayments: [],
      hotelScheduledPayments: [],
      paperworkComplete: false,
      paymentsComplete: false,
      schedulingConflicts: false,
      status: 'Em andamento',
      buses,
      busSeatLayout: 'standard',
    };

    const newTripId = await addTrip(newTrip);

    if (sourceIdeaId) {
      try {
        await updatePlanningStatus(sourceIdeaId, 'converted');
      } catch (e) {
        console.error('Could not mark planning idea as converted:', e);
      }
    }

    router.push(`/viagens/${newTripId}`);
  };

  return (
    <>
      <PageHeader
        title="Nova Viagem"
        description="Configure os dados básicos, ônibus e valores — em seguida a Planilha Viva já abre pronta para lançar passageiros."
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
          <TripForm
            initialValues={{
              title: initialTitle,
              destination: initialDestination,
              estimatedValue: initialValue,
            }}
            onSave={handleSaveTrip}
          />
        </CardContent>
      </Card>
    </>
  );
}

export default function NovaViagemPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <NovaViagemContent />
    </Suspense>
  );
}
