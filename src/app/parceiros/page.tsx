
"use client";

import { useState } from "react";
import { PlusCircle, MoreHorizontal, Edit, Trash2 } from "lucide-react";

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
  DialogTrigger,
} from "@/components/ui/dialog";

import { mockPartners } from "@/lib/data";
import type { Partner } from "@/lib/types";
import { PartnerForm } from "./components/partner-form";

export default function ParceirosPage() {
  const [partners, setPartners] = useState<Partner[]>(mockPartners);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);

  const handleSave = (partnerData: Partner) => {
    if (selectedPartner) {
      // Edit
      setPartners(
        partners.map((p) => (p.id === partnerData.id ? partnerData : p))
      );
    } else {
      // Create
      setPartners([...partners, { ...partnerData, id: `partner-${Date.now()}` }]);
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

  const handleDelete = (id: string) => {
    setPartners(partners.filter((p) => p.id !== id));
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
                {partners.length > 0 ? (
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
                            <DropdownMenuItem
                              onClick={() => handleDelete(partner.id)}
                              className="text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Excluir
                            </DropdownMenuItem>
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
