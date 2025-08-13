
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
    const [nameSearchTerm, setNameSearchTerm] = useState('');
    const [cpfSearchTerm, setCpfSearchTerm] = useState('');

    const filteredClients = useMemo(() => {
        const lowercasedName = nameSearchTerm.toLowerCase();
        const cleanedCpf = cpfSearchTerm.replace(/[^\d]/g, '');

        return mockClients.filter(client => {
            const nameMatch = lowercasedName 
                ? client.name.toLowerCase().includes(lowercasedName)
                : true;
            
            const cpfMatch = cleanedCpf
                ? client.cpf.replace(/[^\d]/g, '').includes(cleanedCpf)
                : true;

            return nameMatch && cpfMatch;
        });
    }, [nameSearchTerm, cpfSearchTerm]);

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
                    <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                         <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input 
                                placeholder="Buscar cliente por nome..." 
                                className="pl-10"
                                value={nameSearchTerm}
                                onChange={(e) => setNameSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input 
                                placeholder="Buscar cliente por CPF..." 
                                className="pl-10"
                                value={cpfSearchTerm}
                                onChange={(e) => setCpfSearchTerm(e.target.value)}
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
