
"use client"

import { PageHeader } from "@/components/page-header";
import { ClientForm } from "./components/client-form";
import { Card, CardContent } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import type { Client } from "@/lib/types";
import { addClient } from "@/lib/firebase/firestore";
import { useToast } from "@/hooks/use-toast";

export default function NovoClientePage() {
  const router = useRouter();
  const { toast } = useToast();

  const handleClientSave = async (newClientData: Omit<Client, 'id'>) => {
    try {
      const newClientId = await addClient(newClientData);
      // A notificação de sucesso já é mostrada dentro do ClientForm
      // Apenas a navegação é removida daqui
    } catch (error) {
      console.error("Failed to save client:", error);
      // O erro já é tratado no ClientForm, mas podemos adicionar um log aqui se necessário
      throw error; // Propaga o erro para que o formulário saiba que a submissão falhou
    }
  };

  return (
    <>
      <PageHeader
        title="Novo Cliente"
        description="Preencha o formulário para cadastrar um novo cliente."
      />
      <Card>
        <CardContent className="pt-6">
          <ClientForm onSave={handleClientSave} />
        </CardContent>
      </Card>
    </>
  );
}
