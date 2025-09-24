

"use client"

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { ClientForm } from "./components/client-form";
import { Card, CardContent } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import type { Client } from "@/lib/types";
import { addClient, getClients, checkCpfExists } from "@/lib/firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export default function NovoClientePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [allClients, setAllClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchClients() {
      try {
        const clientsData = await getClients();
        setAllClients(clientsData);
      } catch (error) {
        console.error("Failed to fetch clients for linking:", error);
        toast({
          title: "Erro ao carregar clientes",
          description: "Não foi possível carregar a lista de clientes para vinculação.",
          variant: "destructive"
        });
      } finally {
        setIsLoading(false);
      }
    }
    fetchClients();
  }, [toast]);


  const handleClientSave = async (newClientData: Omit<Client, 'id'>) => {
    try {
      const cpf = newClientData.cpf?.replace(/\D/g, '');
      if (cpf) {
        const cpfExists = await checkCpfExists(cpf);
        if (cpfExists) {
            toast({
                title: "CPF já cadastrado",
                description: "Este CPF já está associado a outro cliente.",
                variant: "destructive",
            });
            throw new Error("CPF already exists");
        }
      }
      const newClientId = await addClient(newClientData);
      // Re-fetch clients to include the new one in the list for linking
      const clientsData = await getClients();
      setAllClients(clientsData);
      // A notificação de sucesso já é mostrada dentro do ClientForm
    } catch (error) {
      console.error("Failed to save client:", error);
      // O erro já é tratado no ClientForm, exceto a duplicidade de CPF tratada acima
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
          {isLoading ? (
            <div className="flex items-center justify-center p-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <ClientForm onSave={handleClientSave} otherClients={allClients} />
          )}
        </CardContent>
      </Card>
    </>
  );
}
