import { PageHeader } from "@/components/page-header";
import { mockTrips } from "@/lib/data";
import { TripCard } from "./components/trip-card";

export default function ViagensPage() {
    const trips = mockTrips;

    return (
        <>
            <PageHeader
                title="Viagens"
                description="Gerencie suas viagens e expedições."
            />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {trips.map((trip) => (
                    <TripCard key={trip.id} trip={trip} />
                ))}
            </div>
        </>
    )
}
