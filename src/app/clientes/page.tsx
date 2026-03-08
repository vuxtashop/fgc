
"use client"

import { useMemo, useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { Edit, PlusCircle, Search, FileDown, Loader2 } from "lucide-react";
import * as XLSX from 'xlsx';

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
import { Label } from "@/components/ui/label";
import { getClients, getTrips } from "@/lib/firebase/firestore";
import type { Client, Trip } from "@/lib/types";

function ClientListComponent() {
    const [clients, setClients] = useState<Client[]>([]);
    const [trips, setTrips] = useState<Trip[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [nameSearchTerm, setNameSearchTerm] = useState('');
    const [cpfSearchTerm, setCpfSearchTerm] = useState('');
    
    useEffect(() => {
        async function fetchData() {
            setIsLoading(true);
            try {
                // Fetch both clients and trips to cross-reference trip history in the export
                const [clientList, tripList] = await Promise.all([
                    getClients(),
                    getTrips()
                ]);
                setClients(clientList);
                setTrips(tripList);
            } catch (error) {
                console.error("Failed to fetch data", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchData();
    }, []);

    const filteredClients = useMemo(() => {
        return clients.filter(client => {
            const normalizedSearchTerm = nameSearchTerm
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "");

            const nameMatch = nameSearchTerm 
                ? client.name
                    .toLowerCase()
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .includes(normalizedSearchTerm)
                : true;
            
            const cpfMatch = cpfSearchTerm
                ? (client.cpf || '').replace(/[^\d]/g, '').includes(cpfSearchTerm.replace(/[^\d]/g, ''))
                : true;

            return nameMatch && cpfMatch;
        });
    }, [clients, nameSearchTerm, cpfSearchTerm]);

    const handleExport = () => {
        const worksheet = XLSX.utils.json_to_sheet(filteredClients.map(c => {
            // Find all trips where this client is registered
            const clientTrips = trips.filter(t => t.clients.some(tc => tc.id === c.id));
            const tripHistory = clientTrips.map(t => t.title).join(', ');

            return {
                Nome: c.name,
                CPF: c.cpf,
                Email: c.email,
                WhatsApp: c.whatsapp,
                'Data de Nascimento': c.birthDate,
                Endereço: c.address,
                'Possui PCD?': c.hasDisability ? 'Sim' : 'Não',
                'Detalhes PCD': c.disabilityDetails || '',
                'Contatos de Emergência': c.emergencyContacts?.map(ec => `${ec.name} (${ec.phone} - ${ec.relationship})`).join('; ') || '',
                'Histórico de Viagens': tripHistory
            };
        }));
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Clientes");
        XLSX.writeFile(workbook, "Lista_Clientes_Completa.xlsx");
    };

    return (
        <>
            <PageHeader 
                title="Clientes"
                description="Gerencie sua base de clientes."
            >
                <Button onClick={handleExport} variant="outline">
                    <FileDown className="mr-2 h-4 w-4" />
                    Exportar XLS Completo
                </Button>
                <Button asChild>
                    <Link href="/clientes/novo">
                        <PlusCircle className="mr-2 h-4 w-4" />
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
                         <div>
                            <Label htmlFor="name-search">Busca por Nome</Label>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input 
                                    id="name-search"
                                    placeholder="Buscar cliente por nome..." 
                                    className="pl-10"
                                    value={nameSearchTerm}
                                    onChange={(e) => setNameSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                        <div>
                            <Label htmlFor="cpf-search">Busca por CPF</Label>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input 
                                    id="cpf-search"
                                    placeholder="Buscar cliente por CPF..." 
                                    className="pl-10"
                                    value={cpfSearchTerm}
                                    onChange={(e) => setCpfSearchTerm(e.target.value)}
                                />
                            </div>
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
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            <Loader2 className="animate-spin h-6 w-6 mx-auto" />
                                        </TableCell>
                                    </TableRow>
                                ) : filteredClients.length > 0 ? (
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

export default function ClientesPage() {
    return (
        <Suspense fallback={<div className="flex h-full w-full items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>}>
            <ClientListComponent />
        </Suspense>
    )
}
