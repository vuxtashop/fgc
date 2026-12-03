'use client';

import { useEffect, useState } from 'react';
import { notFound, useParams } from 'next/navigation';
import type { Trip } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Loader2, Printer, ShieldCheck } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getClients, getTripById } from '@/lib/firebase/firestore';
import {
  computeTripSummary,
  getClientAmountPaid,
  getClientBalance,
  getClientTotalValue,
  getExcelStatusCode,
  hydrateTripClients,
} from '@/lib/trip-calculations';
import { formatCurrency } from '@/lib/utils';

export default function RelatorioFinanceiroPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    async function fetchTrip() {
      setIsLoading(true);
      try {
        const [foundTrip, allClients] = await Promise.all([getTripById(id), getClients()]);
        if (foundTrip) {
          setTrip({
            ...foundTrip,
            clients: hydrateTripClients(foundTrip.clients, allClients),
          });
        }
      } catch (error) {
        console.error('Failed to fetch trip', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchTrip();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!trip) {
    notFound();
  }

  const summary = computeTripSummary(trip);

  // Lista apenas passageiros ativos (não cancelados) para transparência no fechamento
  const clientFinancials = trip.clients
    .filter((c) => c.reservationStatus !== 'Cancelado')
    .map((client) => {
      const totalValue = getClientTotalValue(client, trip);
      const amountPaid = getClientAmountPaid(client);
      const remainingBalance = Math.max(0, getClientBalance(client, trip));
      return {
        id: client.id,
        name: client.name,
        code: getExcelStatusCode(client),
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
    <div className="min-h-screen bg-white p-6 text-slate-900 sm:p-8 print:p-0">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-extrabold">Relatório Financeiro — {trip.title}</h1>
          <p className="text-sm text-muted-foreground">
            {trip.destination}
            {trip.hotelName ? ` • ${trip.hotelName}` : ''}
          </p>
          <p className="text-xs text-muted-foreground">
            {format(new Date(trip.startDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })} a{' '}
            {format(new Date(trip.endDate), "dd 'de' LLLL 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
        <Button onClick={() => window.print()} className="no-print" size="sm">
          <Printer className="mr-1.5 h-4 w-4" />
          Imprimir Relatório
        </Button>
      </header>

      <main className="space-y-6">
        <div className="rounded-lg border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead>Passageiro</TableHead>
                <TableHead className="w-24 text-center">Status</TableHead>
                <TableHead className="text-right">Valor Total</TableHead>
                <TableHead className="text-right">Pago</TableHead>
                <TableHead className="text-right">Saldo a Pagar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clientFinancials.length > 0 ? (
                clientFinancials.map((client) => (
                  <TableRow key={client.id} className="break-inside-avoid">
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span>{client.name}</span>
                        {client.hasInsurance && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-700">
                            <ShieldCheck className="h-3 w-3" /> Seguro
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {client.isCourtesy ? (
                        <Badge
                          variant="outline"
                          className="border-violet-200 bg-violet-50 text-violet-700 text-[10px]"
                        >
                          Cortesia
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          {client.code === 'C'
                            ? 'Confirmado'
                            : client.code === 'R'
                              ? 'Reservado'
                              : 'Espera'}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {client.isCourtesy ? 'GRÁTIS' : formatCurrency(client.totalValue)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-emerald-700">
                      {formatCurrency(client.amountPaid)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-bold tabular-nums ${
                        client.remainingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {client.remainingBalance > 0
                        ? formatCurrency(client.remainingBalance)
                        : 'QUITADO'}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    Nenhum passageiro nesta viagem.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableHead colSpan={2}>Totais</TableHead>
                <TableHead className="text-right tabular-nums">
                  {formatCurrency(totalClientsValue)}
                </TableHead>
                <TableHead className="text-right tabular-nums">
                  {formatCurrency(totalClientsPaid)}
                </TableHead>
                <TableHead className="text-right tabular-nums">
                  {formatCurrency(totalClientsRemaining)}
                </TableHead>
              </TableRow>
            </TableFooter>
          </Table>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Fechamento Financeiro Consolidado</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Receita Esperada (Confirmados)</span>
              <span className="font-bold">{formatCurrency(summary.expectedRevenue)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Recebido dos Passageiros</span>
              <span className="font-bold text-emerald-700">
                {formatCurrency(summary.totalReceivedFromClients)}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground">Hotel (Consolidado)</span>
              <span className="text-rose-700">- {formatCurrency(summary.totalHotelCost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ônibus e Parceiros</span>
              <span className="text-rose-700">- {formatCurrency(summary.totalPartnerCost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Gastos Adicionais (Fixos e Variáveis)</span>
              <span className="text-rose-700">- {formatCurrency(summary.totalOtherCost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                Diferença de Seguro (Cobrado {formatCurrency(summary.totalInsuranceCharged)} - Custo{' '}
                {formatCurrency(summary.totalInsuranceProviderCost)})
              </span>
              <span
                className={
                  summary.insuranceDifference >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'
                }
              >
                {summary.insuranceDifference >= 0 ? '+' : ''}
                {formatCurrency(summary.insuranceDifference)}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Total já Pago a Fornecedores / Hotel</span>
              <span className="font-semibold">{formatCurrency(summary.totalPaidToSuppliers)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Saldo a Pagar a Fornecedores / Hotel</span>
              <span className="font-semibold text-rose-700">
                {formatCurrency(summary.pendingToSuppliers)}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between pt-1 text-base">
              <span className="font-extrabold">Lucro Líquido Estimado (Saldo)</span>
              <span
                className={`text-lg font-extrabold ${
                  summary.estimatedProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatCurrency(summary.estimatedProfit)}
              </span>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
