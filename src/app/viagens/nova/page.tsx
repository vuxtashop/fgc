import { PageHeader } from "@/components/page-header";
import { TripForm } from "./components/trip-form";
import { Card, CardContent } from "@/components/ui/card";

export default function NovaViagemPage() {
  return (
    <>
      <PageHeader
        title="Nova Viagem"
        description="Preencha o formulário para cadastrar uma nova viagem."
      />
      <Card>
        <CardContent className="pt-6">
          <TripForm />
        </CardContent>
      </Card>
    </>
  );
}
