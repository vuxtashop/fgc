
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
import { getClientTotalValue } from "@/lib/utils";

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
  const estimatedRevenue = trip.clients.reduce((sum, client) => {
    const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
    const discountValue = client.discount || 0;
    const hotelValue = client.hotelValue || 0;
    return sum + (baseValue - discountValue + hotelValue);
  }, 0);

  const totalReceived = trip.clients.reduce((sum, client) => sum + getAmountPaid(client), 0);

  const totalInsuranceCost = trip.clients
    .filter(c => c.hasInsurance)
    .reduce((sum) => sum + (trip.insuranceValue || 0), 0);

  const totalReceivedFromInsurance = trip.clients.reduce((sum, client) => {
      const amountPaid = getAmountPaid(client);
      const baseValue = client.isHalfPrice ? (trip.halfPriceValue || trip.estimatedValue) : trip.estimatedValue;
      const discountValue = client.discount || 0;
      const hotelValue = client.hotelValue || 0;
      const tripBaseValueWithDiscount = baseValue - discountValue + hotelValue;
      const paidForInsurance = Math.max(0, amountPaid - tripBaseValueWithDiscount);
      return sum + paidForInsurance;
  }, 0);
  
  const totalReceivedFromTrip = totalReceived - totalReceivedFromInsurance;
  
  const totalPartnerCost = (trip.partners || []).reduce((sum, p) => sum + p.cost, 0);
  const totalOtherCost = (trip.otherCosts || []).reduce((sum, c) => sum + c.cost, 0);
  const totalCost = totalPartnerCost + totalOtherCost;
  
  const totalPaidToSuppliers = [...(trip.partners || []), ...(trip.otherCosts || [])].reduce((sum, item) => sum + getCostAmountPaid(item), 0);
  const pendingToPay = totalCost - totalPaidToSuppliers;
  
  const estimatedProfit = estimatedRevenue - totalCost;
  
  // --- Client Data for Table ---
  const clientFinancials = trip.clients.map(client => {
      const totalValue = getClientTotalValue(client, trip);
      const amountPaid = getAmountPaid(client);
      const remainingBalance = totalValue - amountPaid;
      return {
          id: client.id,
          name: client.name,
          totalValue,
          amountPaid,
          remainingBalance,
          hasInsurance: client.hasInsurance,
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
                            <TableHead className="text-center">Seguro</TableHead>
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
                                        {client.hasInsurance ? (
                                            <div className="flex items-center justify-center gap-1 text-green-600">
                                                <ShieldCheck className="h-4 w-4" />
                                                <span>Sim</span>
                                            </div>
                                        ) : (
                                            <span>Não</span>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-right">{client.totalValue.toFixed(2)}</TableCell>
                                    <TableCell className="text-right text-green-600">{client.amountPaid.toFixed(2)}</TableCell>
                                    <TableCell className={`text-right font-medium ${client.remainingBalance > 0 ? 'text-red-600' : ''}`}>
                                        {client.remainingBalance.toFixed(2)}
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
                            <TableHead className="text-right">R$ {totalClientsValue.toFixed(2)}</TableHead>
                            <TableHead className="text-right">R$ {totalClientsPaid.toFixed(2)}</TableHead>
                            <TableHead className="text-right">R$ {totalClientsRemaining.toFixed(2)}</TableHead>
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
                    <span className="text-muted-foreground">Receita Estimada (sem seguro)</span>
                    <span className="font-medium">R$ {estimatedRevenue.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Valor Recebido (Clientes)</span>
                    <span className="font-medium text-blue-600">R$ {totalReceivedFromTrip.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Custo Estimado Seguro</span>
                    <span className="font-medium text-red-600">- R$ {totalInsuranceCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Valor Recebido (Seguro)</span>
                    <span className="font-medium text-blue-600">R$ {totalReceivedFromInsurance.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Custo Total (Parceiros/Outros)</span>
                    <span className="font-medium text-red-600">- R$ {totalCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Saldo a Pagar (Fornecedores)</span>
                    <span className="font-medium text-red-600">- R$ {pendingToPay.toFixed(2)}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center text-base">
                    <span className="font-semibold">Lucro Estimado</span>
                    <span className={`font-bold ${estimatedProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        R$ {estimatedProfit.toFixed(2)}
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
