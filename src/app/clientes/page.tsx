
"use client"

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Edit, PlusCircle, Search } from "lucide-react";
import Link from "next/link";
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
import { Input } from "@/components/ui/input";
import { mockClients } from "@/lib/data";

export default function ClientesPage() {
    return (
        <>
            <PageHeader 
                title="Clientes"
                description="Gerencie sua base de clientes."
            >
                <Button asChild>
                    <Link href="/clientes/novo">
                        <PlusCircle />
                        Novo Cliente
                    </Link>
                </Button>
            </PageHeader>
            <Card>
                <CardHeader>
                    <CardTitle>Lista de Clientes</CardTitle>
                    <CardDescription>
                       Visualize e gerencie todos os seus clientes cadastrados.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="mb-6">
                         <div className="relative flex-grow">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Buscar cliente por nome ou CPF..." className="pl-10" />
                        </div>
                    </div>
                     <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Nome</TableHead>
                                    <TableHead className="hidden md:table-cell">CPF</TableHead>
                                    <TableHead className="hidden lg:table-cell">WhatsApp</TableHead>
                                    <TableHead className="text-right">Ações</TableHead>
                                </TableRow>
                            </TableHeader>
                             <TableBody>
                                {mockClients.map(client => (
                                    <TableRow key={client.id}>
                                        <TableCell className="font-medium">{client.name}</TableCell>
                                        <TableCell className="hidden md:table-cell">{client.cpf}</TableCell>
                                        <TableCell className="hidden lg:table-cell">{client.whatsapp}</TableCell>
                                        <TableCell className="text-right">
                                             <Button asChild variant="outline" size="sm">
                                                <Link href={`/clientes/${client.id}/editar`}>
                                                    <Edit className="mr-2 h-4 w-4" />
                                                    Editar
                                                </Link>
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </>
    )
}
