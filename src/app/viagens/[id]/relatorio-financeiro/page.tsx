
"use client"

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import type { Trip, TripClient, TripPartner, OtherCost } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Loader2, Printer, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getTripById } from "@/lib/firebase/firestore";
import { getClientTotalValue, formatCurrency } from "@/lib/utils";

export default function RelatorioFinanceiroPage({ params }: { params: { id: string } }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { id } = params;

  useEffect(() => {
    async function fetchTrip() {
        setIsLoading(true);
        try {
            const foundTrip = await getTripById(id);
            if (foundTrip) {
                setTrip(foundTrip);
            }
        } catch (error) {
            console.error("Failed to fetch trip", error);
        } finally {
            setIsLoading(false);
        }
    }
    fetchTrip();
  }, [id]);

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>; 
  }

  if (!trip) {
    notFound();
  }

  const handlePrint = () => {
    window.print();
  };

  const getAmountPaid = (client: TripClient) => {
    return client.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
  };
  
  const getCostAmountPaid = (item: TripPartner | OtherCost) => {
    return item.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
  };

  // --- Financial Summary Calculations ---
  const estimatedRevenue = trip.clients
    .filter(c => c.reservationStatus === 'Confirmado' || !c.reservationStatus)
    .reduce((sum, client) => {
      return sum + getClientTotalValue(client, trip!);
    }, 0);

  const totalReceived = trip.clients.reduce((sum, client) => sum + getAmountPaid(client), 0);

  const totalReceivedFromInsurance = trip.clients.reduce((sum, client) => {
      const paidForInsurance = client.payments?.filter(p => p.type === 'insurance').reduce((acc, p) => acc + p.amount, 0) || 0;
      return sum + paidForInsurance;
  }, 0);
  
  const totalReceivedFromTrip = totalReceived - totalReceivedFromInsurance;
  
  const totalHotelCost = (trip.clients || [])
    .filter(c => !c.isCourtesy && (c.reservationStatus === 'Confirmado' || c.reservationStatus === 'Reservado' || !c.reservationStatus))
    .reduce((sum, c) => {
        const val = c.hotelValue !== undefined ? Number(c.hotelValue) : Number(trip.hotelValue || 0);
        return sum + val;
    }, 0);
    
  const totalHotelPaid = trip.hotelPayments?.reduce((sum, p) => sum + p.amount, 0) || 0;

  const totalPartnerCost = (trip.partners || []).reduce((sum, p) => sum + p.cost, 0);
  const totalOtherCost = (trip.otherCosts || []).reduce((sum, c) => sum + c.cost, 0);
  const totalCost = totalHotelCost + totalPartnerCost + totalOtherCost;
  
  const totalPaidToSuppliers = [...(trip.partners || []), ...(trip.otherCosts || [])].reduce((sum, item) => sum + getCostAmountPaid(item), 0) + totalHotelPaid;
  const pendingToPay = totalCost - totalPaidToSuppliers;
  
  const estimatedProfit = estimatedRevenue - totalCost;
  
  // --- Client Data for Table ---
  const clientFinancials = trip.clients.map(client => {
      const totalValue = getClientTotalValue(client, trip!);
      const amountPaid = getAmountPaid(client);
      const remainingBalance = totalValue - amountPaid;
      return {
          id: client.id,
          name: client.name,
          totalValue,
          amountPaid,
          remainingBalance,
          hasInsurance: client.hasInsurance,
          isCourtesy: client.isCourtesy,
      };
  });
  
  const totalClientsValue = clientFinancials.reduce((sum, c) => sum + c.totalValue, 0);
  const totalClientsPaid = clientFinancials.reduce((sum, c) => sum + c.amountPaid, 0);
  const totalClientsRemaining = clientFinancials.reduce((sum, c) => sum + c.remainingBalance, 0);


  return (
    <div className="bg-background text-foreground min-h-screen p-8 print:p-0">
      <style jsx global>{`
        @media print {
          body {
            -webkit-print-color-adjust: exact;
          }
          .no-print {
            display: none;
          }
           @page {
            margin: 1.5cm;
            size: A4 portrait;
          }
        }
      `}</style>
      <header className="mb-8">
        <div className="flex justify-between items-center">
            <div>
                 <h1 className="text-3xl font-bold">Relatório Financeiro: {trip.title}</h1>
                 <p className="text-muted-foreground">{trip.destination}</p>
                 <p className="text-sm text-muted-foreground">
                    {format(new Date(trip.startDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })} a {format(new Date(trip.endDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })}
                </p>
            </div>
            <Button onClick={handlePrint} className="no-print">
                <Printer className="mr-2 h-4 w-4" />
                Imprimir Relatório
            </Button>
        </div>
      </header>

      <main className="space-y-8">
        <div>
            <h2 className="text-2xl font-semibold mb-4">Financeiro por Cliente</h2>
            <div className="rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nome do Cliente</TableHead>
                            <TableHead className="text-center">Tipo</TableHead>
                            <TableHead className="text-right">Valor Total (R$)</TableHead>
                            <TableHead className="text-right">Valor Pago (R$)</TableHead>
                            <TableHead className="text-right">Saldo Devedor (R$)</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {clientFinancials.length > 0 ? (
                            clientFinancials.map(client => (
                                <TableRow key={client.id}>
                                    <TableCell>{client.name}</TableCell>
                                    <TableCell className="text-center">
                                        <div className="flex flex-col gap-1 items-center">
                                            {client.isCourtesy && <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-[10px]">Cortesia</Badge>}
                                            {client.hasInsurance && (
                                                <div className="flex items-center justify-center gap-1 text-green-600 text-[10px]">
                                                    <ShieldCheck className="h-3 w-3" />
                                                    <span>Seguro</span>
                                                </div>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right">{formatCurrency(client.totalValue)}</TableCell>
                                    <TableCell className="text-right text-green-600">{formatCurrency(client.amountPaid)}</TableCell>
                                    <TableCell className={`text-right font-medium ${client.remainingBalance > 0 ? 'text-red-600' : ''}`}>
                                        {formatCurrency(client.remainingBalance)}
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center">
                                    Nenhum cliente nesta viagem.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                    <TableFooter>
                        <TableRow>
                            <TableHead colSpan={2}>Total</TableHead>
                            <TableHead className="text-right">{formatCurrency(totalClientsValue)}</TableHead>
                            <TableHead className="text-right">{formatCurrency(totalClientsPaid)}</TableHead>
                            <TableHead className="text-right">{formatCurrency(totalClientsRemaining)}</TableHead>
                        </TableRow>
                    </TableFooter>
                </Table>
            </div>
        </div>
        
        <Card>
            <CardHeader>
                <CardTitle>Resumo Financeiro da Viagem</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Receita Estimada (Viagem)</span>
                    <span className="font-medium">{formatCurrency(estimatedRevenue)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Valor Recebido (Clientes)</span>
                    <span className="font-medium text-blue-600">{formatCurrency(totalReceivedFromTrip)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Custo Total Operacional (Soma das Reservas Confirmadas/Reservadas + Parceiros)</span>
                    <span className="font-medium text-red-600">- {formatCurrency(totalCost)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Saldo a Pagar ao Hotel e Parceiros</span>
                    <span className="font-medium text-red-600">- {formatCurrency(pendingToPay)}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center text-base">
                    <span className="font-semibold">Lucro Estimado</span>
                    <span className={`font-bold ${estimatedProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(estimatedProfit)}
                    </span>
                </div>
            </CardContent>
        </Card>
      </main>

      <footer className="mt-8 text-center text-xs text-muted-foreground print:block hidden">
            <p>FGC Viagens - {new Date().getFullYear()}</p>
      </footer>
    </div>
  );
}
