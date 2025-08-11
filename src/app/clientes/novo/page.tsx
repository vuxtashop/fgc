import { PageHeader } from "@/components/page-header";
import { ClientForm } from "./components/client-form";
import { Card, CardContent } from "@/components/ui/card";

export default function NovoClientePage() {
  return (
    <>
      <PageHeader
        title="Novo Cliente"
        description="Preencha o formulário para cadastrar um novo cliente."
      />
      <Card>
        <CardContent className="pt-6">
          <ClientForm />
        </CardContent>
      </Card>
    </>
  );
}
