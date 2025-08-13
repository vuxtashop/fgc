import { PageHeader } from "@/components/page-header";
import { TripForm } from "./components/trip-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NovaViagemPage() {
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
          <TripForm />
        </CardContent>
      </Card>
    </>
  );
}
