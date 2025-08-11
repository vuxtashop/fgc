"use client"

import type { Trip } from "@/lib/types"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileText, Search } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Input } from "@/components/ui/input"

interface ClientListProps {
  trip: Trip
}

export function ClientList({ trip }: ClientListProps) {
  const { toast } = useToast()

  const handleGenerateReceipt = (clientName: string) => {
    toast({
      title: "Recibo Gerado",
      description: `O recibo para ${clientName} foi gerado com sucesso.`,
    })
    console.log(`Gerar recibo em PDF para ${clientName}`)
  }

  const getStatusVariant = (status: string | undefined) => {
    switch (status) {
      case 'Pago':
        return 'default'
      case 'Pendente':
        return 'secondary'
      case 'Atrasado':
        return 'destructive'
      default:
        return 'outline'
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Clientes na Viagem</CardTitle>
        <CardDescription>Adicione e gerencie os clientes para esta viagem.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-6 flex flex-col gap-4 md:flex-row">
            <div className="relative flex-grow">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Buscar cliente por nome ou CPF..." className="pl-10" />
            </div>
            <Button>Adicionar Cliente</Button>
        </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead className="hidden md:table-cell">CPF</TableHead>
                <TableHead>Pagamento</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trip.clients.length > 0 ? (
                trip.clients.map((client) => (
                  <TableRow key={client.id}>
                    <TableCell className="font-medium">{client.name}</TableCell>
                    <TableCell className="hidden md:table-cell">{client.cpf}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(client.paymentStatus)}>
                        {client.paymentStatus || 'N/A'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleGenerateReceipt(client.name)}
                        disabled={client.paymentStatus !== 'Pago'}
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        Gerar Recibo
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    Nenhum cliente adicionado a esta viagem ainda.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
