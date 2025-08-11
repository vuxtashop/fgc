import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
                        A funcionalidade de listagem de clientes será implementada aqui.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground">Em construção...</p>
                </CardContent>
            </Card>
        </>
    )
}
