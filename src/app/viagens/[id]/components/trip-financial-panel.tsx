'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bus,
  Cake,
  CalendarIcon,
  DollarSign,
  FileDown,
  ListChecks,
  ListOrdered,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Trip } from '@/lib/types';
import { computeTripSummary } from '@/lib/trip-calculations';
import { cn, formatCurrency, normalizeText } from '@/lib/utils';
import { exportTripToFgcExcel } from '@/lib/excel-fgc';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';

interface TripFinancialPanelProps {
  trip: Trip;
}

type SortKey = 'date' | 'description' | 'type' | 'amount';

export function TripFinancialPanel({ trip }: TripFinancialPanelProps) {
  const { toast } = useToast();
  const summary = computeTripSummary(trip);

  const [filterName, setFilterName] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'Entrada' | 'Saída'>('all');
  const [filterDate, setFilterDate] = useState<Date | undefined>(undefined);
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({
    key: 'date',
    dir: 'desc',
  });

  const transactions = useMemo(() => {
    const entries = (trip.clients || []).flatMap((c) =>
      (c.payments || [])
        .filter((p) => p.type !== 'insurance')
        .map((p) => ({
          id: p.id,
          date: p.date,
          description: `Recebimento: ${c.name}`,
          type: 'Entrada' as const,
          amount: p.amount,
        }))
    );

    const partnerExps = (trip.partners || []).flatMap((p) =>
      (p.payments || []).map((pay) => ({
        id: pay.id,
        date: pay.date,
        description: `Pagamento: ${p.name} (${p.type})`,
        type: 'Saída' as const,
        amount: pay.amount,
      }))
    );

    const otherExps = (trip.otherCosts || []).flatMap((c) =>
      (c.payments || []).map((pay) => ({
        id: pay.id,
        date: pay.date,
        description: `Pagamento: ${c.description}`,
        type: 'Saída' as const,
        amount: pay.amount,
      }))
    );

    const hotelExps = (trip.hotelPayments || []).map((pay) => ({
      id: pay.id,
      date: pay.date,
      description: `Pagamento: ${trip.hotelName || 'Hotel'}`,
      type: 'Saída' as const,
      amount: pay.amount,
    }));

    let result = [...entries, ...partnerExps, ...otherExps, ...hotelExps];

    if (filterName.trim()) {
      const norm = normalizeText(filterName);
      result = result.filter((t) => normalizeText(t.description).includes(norm));
    }
    if (filterType !== 'all') {
      result = result.filter((t) => t.type === filterType);
    }
    if (filterDate) {
      const target = format(filterDate, 'yyyy-MM-dd');
      result = result.filter((t) => {
        try {
          return format(parseISO(t.date), 'yyyy-MM-dd') === target;
        } catch {
          return false;
        }
      });
    }

    result.sort((a, b) => {
      let va: number | string = a[sort.key];
      let vb: number | string = b[sort.key];
      if (sort.key === 'date') {
        va = new Date(a.date).getTime();
        vb = new Date(b.date).getTime();
      }
      if (va < vb) return sort.dir === 'asc' ? -1 : 1;
      if (va > vb) return sort.dir === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [trip, filterName, filterType, filterDate, sort]);

  const toggleSort = (key: SortKey) => {
    setSort((prev) => ({
      key,
      dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc',
    }));
  };

  const sortIcon = (key: SortKey) => {
    if (sort.key !== key) return <ArrowUpDown className="h-3 w-3 opacity-35" />;
    return sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;
  };

  const isFiltering = Boolean(filterName || filterType !== 'all' || filterDate);

  return (
    <div className="space-y-6">
      {/* CENTRAL DE LISTAS, IMPRESSÃO E EXPORTAÇÃO */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">Central de Listas, Relatórios e Impressão</CardTitle>
          <CardDescription>
            Abra qualquer lista pronta para imprimir ou salvar em PDF/Excel.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline" size="sm">
            <Link href={`/viagens/${trip.id}/lista-presenca`} target="_blank">
              <ListChecks className="mr-1.5 h-4 w-4 text-primary" />
              Lista de Presença / Embarque
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/viagens/${trip.id}/lista-onibus`} target="_blank">
              <Bus className="mr-1.5 h-4 w-4 text-primary" />
              Mapa de Ônibus (Impressão)
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/viagens/${trip.id}/lista-seguro`} target="_blank">
              <ShieldCheck className="mr-1.5 h-4 w-4 text-sky-600" />
              Lista Seguro Viagem
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/viagens/${trip.id}/lista-aniversariantes`} target="_blank">
              <Cake className="mr-1.5 h-4 w-4 text-rose-500" />
              Aniversariantes do Mês
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/viagens/${trip.id}/relatorio-financeiro`} target="_blank">
              <DollarSign className="mr-1.5 h-4 w-4 text-emerald-700" />
              Relatório Financeiro (Imprimir)
            </Link>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
            onClick={() => {
              exportTripToFgcExcel(trip);
              toast({ title: 'Excel FGC exportado com sucesso!' });
            }}
          >
            <FileDown className="mr-1.5 h-4 w-4" />
            Exportar Planilha FGC (.xlsx)
          </Button>
        </CardContent>
      </Card>

      {/* RESUMO CONSOLIDADO */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Resumo Financeiro Consolidado</CardTitle>
          <CardDescription>
            Visão completa de caixa atual, projeção de lucro e balanço do seguro viagem.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Realizado */}
          <div className="space-y-3 rounded-xl border bg-slate-50/70 p-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-primary">
              Caixa Realizado (Hoje)
            </h4>
            <div className="space-y-2 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Recebido dos Clientes</span>
                <span className="font-bold text-emerald-700">
                  {formatCurrency(summary.totalReceivedFromClients)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pago aos Fornecedores</span>
                <span className="font-bold text-rose-700">
                  - {formatCurrency(summary.totalPaidToSuppliers)}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between items-center pt-1">
                <span className="font-bold text-xs uppercase">Saldo em Caixa</span>
                <span
                  className={cn(
                    'text-lg font-extrabold',
                    summary.currentCashBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  )}
                >
                  {formatCurrency(summary.currentCashBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Projeção */}
          <div className="space-y-3 rounded-xl border bg-primary/5 border-primary/15 p-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-primary">
              Projeção Final (Saldo)
            </h4>
            <div className="space-y-2 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Receita Confirmados</span>
                <span className="font-bold">{formatCurrency(summary.expectedRevenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Custo Operacional Total</span>
                <span className="font-bold text-rose-700">
                  - {formatCurrency(summary.totalOperationalCost)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dif. Seguro</span>
                <span
                  className={cn(
                    'font-bold',
                    summary.insuranceDifference >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  )}
                >
                  {summary.insuranceDifference >= 0 ? '+' : ''}
                  {formatCurrency(summary.insuranceDifference)}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between items-center pt-1">
                <span className="font-bold text-xs uppercase">Lucro Líquido</span>
                <span
                  className={cn(
                    'text-lg font-extrabold',
                    summary.estimatedProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  )}
                >
                  {formatCurrency(summary.estimatedProfit)}
                </span>
              </div>
            </div>
          </div>

          {/* Seguro */}
          <div className="space-y-3 rounded-xl border bg-sky-50/50 border-sky-200 p-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
              Balanço do Seguro ({summary.insuredCount} pax)
            </h4>
            <div className="space-y-2 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cobrado Clientes</span>
                <span className="font-bold">{formatCurrency(summary.totalInsuranceCharged)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Já Recebido (Seguro)</span>
                <span className="font-bold text-emerald-700">
                  {formatCurrency(summary.totalInsuranceReceived)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Custo {trip.insuranceProviderName || 'Seguradora'}
                </span>
                <span className="font-bold text-rose-700">
                  - {formatCurrency(summary.totalInsuranceProviderCost)}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between items-center pt-1">
                <span className="font-bold text-xs uppercase">Diferença Seguro</span>
                <span
                  className={cn(
                    'text-lg font-extrabold',
                    summary.insuranceDifference >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  )}
                >
                  {summary.insuranceDifference >= 0 ? '+' : ''}
                  {formatCurrency(summary.insuranceDifference)}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* EXTRATO DE MOVIMENTAÇÕES */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ListOrdered className="h-5 w-5 text-primary" />
              Extrato de Movimentações
            </CardTitle>
            <CardDescription>
              Todas as entradas de passageiros e saídas para fornecedores em ordem cronológica.
            </CardDescription>
          </div>
          {isFiltering && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilterName('');
                setFilterType('all');
                setFilterDate(undefined);
              }}
            >
              <X className="mr-1 h-4 w-4" /> Limpar filtros
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="mb-5 grid grid-cols-1 gap-3 rounded-lg border bg-slate-50 p-3.5 sm:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-[11px] uppercase text-muted-foreground">Buscar</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-9 bg-white pl-8 text-sm"
                  placeholder="Nome ou fornecedor..."
                  value={filterName}
                  onChange={(e) => setFilterName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] uppercase text-muted-foreground">Tipo</Label>
              <Select
                value={filterType}
                onValueChange={(v: 'all' | 'Entrada' | 'Saída') => setFilterType(v)}
              >
                <SelectTrigger className="h-9 bg-white text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Entradas e Saídas</SelectItem>
                  <SelectItem value="Entrada">Apenas Entradas</SelectItem>
                  <SelectItem value="Saída">Apenas Saídas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] uppercase text-muted-foreground">Data específica</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'h-9 w-full justify-start bg-white text-left text-sm font-normal',
                      !filterDate && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {filterDate ? format(filterDate, 'dd/MM/yyyy') : 'Qualquer data'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={filterDate}
                    onSelect={setFilterDate}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {transactions.length > 0 ? (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead className="w-32">
                      <button
                        type="button"
                        onClick={() => toggleSort('date')}
                        className="flex items-center gap-1 text-[11px] font-bold uppercase"
                      >
                        Data {sortIcon('date')}
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleSort('description')}
                        className="flex items-center gap-1 text-[11px] font-bold uppercase"
                      >
                        Descrição {sortIcon('description')}
                      </button>
                    </TableHead>
                    <TableHead className="w-28 text-center">
                      <button
                        type="button"
                        onClick={() => toggleSort('type')}
                        className="mx-auto flex items-center gap-1 text-[11px] font-bold uppercase"
                      >
                        Tipo {sortIcon('type')}
                      </button>
                    </TableHead>
                    <TableHead className="w-36 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('amount')}
                        className="ml-auto flex items-center gap-1 text-[11px] font-bold uppercase"
                      >
                        Valor {sortIcon('amount')}
                      </button>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="text-xs tabular-nums">
                        {format(parseISO(t.date), 'dd/MM/yyyy')}
                      </TableCell>
                      <TableCell className="text-sm font-medium">{t.description}</TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={
                            t.type === 'Entrada'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }
                        >
                          {t.type}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className={cn(
                          'text-right text-sm font-bold tabular-nums',
                          t.type === 'Entrada' ? 'text-emerald-700' : 'text-rose-700'
                        )}
                      >
                        {t.type === 'Entrada' ? '+' : '-'} {formatCurrency(t.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="rounded-lg border-2 border-dashed py-10 text-center text-sm text-muted-foreground">
              Nenhuma movimentação registrada ainda.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
