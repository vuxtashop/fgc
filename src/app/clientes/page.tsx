
"use client"

import { useMemo, useState } from "react";
import Link from "next/link";
import { Edit, PlusCircle, Search } from "lucide-react";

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
import { Input } from "@/components/ui/input";
import { mockClients } from "@/lib/data";

export default function ClientesPage() {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredClients = useMemo(() => {
        const lowercasedFilter = searchTerm.toLowerCase();
        if (!lowercasedFilter) {
            return mockClients;
        }
        return mockClients.filter(client => {
            const nameMatch = client.name.toLowerCase().includes(lowercasedFilter);
            // Only clean the search term for CPF matching
            const cpfSearchTerm = lowercasedFilter.replace(/[^\d]/g, '');
            const cpfMatch = client.cpf.replace(/[^\d]/g, '').includes(cpfSearchTerm);
            return nameMatch || cpfMatch;
        });
    }, [searchTerm]);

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
                            <Input 
                                placeholder="Buscar cliente por nome ou CPF..." 
                                className="pl-10"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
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
                                {filteredClients.length > 0 ? (
                                    filteredClients.map(client => (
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
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            Nenhum cliente encontrado.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </>
    )
}
