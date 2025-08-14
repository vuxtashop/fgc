
"use client";

import { useState, useEffect } from "react";
import { PlusCircle, MoreHorizontal, Edit, Trash2, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

import type { Partner } from "@/lib/types";
import { PartnerForm } from "./components/partner-form";
import { addPartner, deletePartner, getPartners, updatePartner } from "@/lib/firebase/firestore";
import { useToast } from "@/hooks/use-toast";

export default function ParceirosPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    async function fetchPartners() {
      setIsLoading(true);
      try {
        const partnersData = await getPartners();
        setPartners(partnersData);
      } catch (error) {
        toast({
          title: "Erro ao buscar parceiros",
          description: "Não foi possível carregar a lista de parceiros.",
          variant: "destructive"
        })
      } finally {
        setIsLoading(false);
      }
    }
    fetchPartners();
  }, [toast]);
  

  const handleSave = async (partnerData: Omit<Partner, 'id'> & { id?: string }) => {
    try {
      if (selectedPartner && partnerData.id) {
        // Edit
        await updatePartner(partnerData.id, partnerData);
        setPartners(
          partners.map((p) => (p.id === partnerData.id ? {...p, ...partnerData} : p))
        );
        toast({ title: "Sucesso", description: "Parceiro atualizado." });
      } else {
        // Create
        await addPartner(partnerData);
        // We re-fetch to get the new ID from firestore
        const partnersData = await getPartners();
        setPartners(partnersData);
        toast({ title: "Sucesso", description: "Parceiro adicionado." });
      }
    } catch(error) {
       toast({ title: "Erro", description: "Não foi possível salvar o parceiro.", variant: "destructive" });
    }
    setIsFormOpen(false);
    setSelectedPartner(null);
  };

  const handleEdit = (partner: Partner) => {
    setSelectedPartner(partner);
    setIsFormOpen(true);
  };

  const handleAddNew = () => {
    setSelectedPartner(null);
    setIsFormOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePartner(id);
      setPartners(partners.filter((p) => p.id !== id));
      toast({ title: "Sucesso", description: "Parceiro excluído." });
    } catch(error) {
      toast({ title: "Erro", description: "Não foi possível excluir o parceiro.", variant: "destructive" });
    }
  };

  return (
    <>
      <PageHeader
        title="Parceiros"
        description="Gerencie seus fornecedores, hotéis e outros parceiros."
      >
        <Button onClick={handleAddNew}>
          <PlusCircle />
          Novo Parceiro
        </Button>
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>Lista de Parceiros</CardTitle>
          <CardDescription>
            Visualize e gerencie todos os seus parceiros comerciais.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Telefone
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">E-mail</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin" />
                    </TableCell>
                  </TableRow>
                ) : partners.length > 0 ? (
                  partners.map((partner) => (
                    <TableRow key={partner.id}>
                      <TableCell className="font-medium">
                        {partner.name}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{partner.category}</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {partner.phone}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {partner.email}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Abrir menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(partner)}>
                              <Edit className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                             <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <button className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 w-full text-destructive">
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Excluir
                                    </button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                    <AlertDialogTitle>Você tem certeza?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        Essa ação não pode ser desfeita. Isso excluirá permanentemente o parceiro
                                        do banco de dados.
                                    </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDelete(partner.id)}>Continuar</AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      Nenhum parceiro cadastrado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedPartner ? "Editar Parceiro" : "Adicionar Novo Parceiro"}
            </DialogTitle>
          </DialogHeader>
          <PartnerForm
            partner={selectedPartner}
            onSave={handleSave}
            onCancel={() => setIsFormOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
