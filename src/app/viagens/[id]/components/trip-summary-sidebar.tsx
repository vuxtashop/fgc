'use client';

import React, { useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Calendar,
  Edit3,
  Plus,
  Shield,
  TrendingUp,
  Users,
  Wallet,
  Building2,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import type { InsuranceTier, OtherCost, Trip } from '@/lib/types';
import {
  computeTripSummary,
  DEFAULT_INSURANCE_TIERS,
  safeParseDate,
} from '@/lib/trip-calculations';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';

interface TripSummarySidebarProps {
  trip: Trip;
  onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
  onOpenEditTrip: () => void;
  onJumpToTab: (tab: string) => void;
}

export function TripSummarySidebar({
  trip,
  onTripUpdate,
  onOpenEditTrip,
  onJumpToTab,
}: TripSummarySidebarProps) {
  const { toast } = useToast();
  const summary = computeTripSummary(trip);

  // Modal de edição rápida das Regras de Preço e Seguro (igual linhas 35-38 + 24 do Excel)
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [adultPrice, setAdultPrice] = useState(String(trip.estimatedValue || 0));
  const [childPrice, setChildPrice] = useState(
    String(trip.halfPriceValue ?? (trip.estimatedValue ? trip.estimatedValue / 2 : 0))
  );
  const [childAgeLimit, setChildAgeLimit] = useState(String(trip.childAgeLimit ?? 10));
  const [hotelPrice, setHotelPrice] = useState(String(trip.hotelValue ?? 0));
  const [childHotelPrice, setChildHotelPrice] = useState(
    String(trip.childHotelValue ?? (trip.hotelValue ? trip.hotelValue / 2 : 0))
  );
  const [providerName, setProviderName] = useState(trip.insuranceProviderName || 'Affinity / Porto');
  const [tier1MaxAge, setTier1MaxAge] = useState(
    String(trip.insuranceTiers?.[0]?.maxAge ?? DEFAULT_INSURANCE_TIERS[0].maxAge)
  );
  const [tier1Price, setTier1Price] = useState(
    String(trip.insuranceTiers?.[0]?.price ?? trip.insuranceValue ?? DEFAULT_INSURANCE_TIERS[0].price)
  );
  const [tier2MaxAge, setTier2MaxAge] = useState(
    String(trip.insuranceTiers?.[1]?.maxAge ?? DEFAULT_INSURANCE_TIERS[1].maxAge)
  );
  const [tier2Price, setTier2Price] = useState(
    String(trip.insuranceTiers?.[1]?.price ?? DEFAULT_INSURANCE_TIERS[1].price)
  );

  // Modal rápido de gasto adicional (igual linhas 28-33 do Excel: Brindes, Doces, Refri, Salgado...)
  const [isQuickCostOpen, setIsQuickCostOpen] = useState(false);
  const [quickCostDesc, setQuickCostDesc] = useState('');
  const [quickCostVal, setQuickCostVal] = useState('');

  const openPricingModal = () => {
    setAdultPrice(String(trip.estimatedValue || 0));
    setChildPrice(String(trip.halfPriceValue ?? (trip.estimatedValue || 0) / 2));
    setChildAgeLimit(String(trip.childAgeLimit ?? 10));
    setHotelPrice(String(trip.hotelValue ?? 0));
    setChildHotelPrice(String(trip.childHotelValue ?? (trip.hotelValue || 0) / 2));
    setProviderName(trip.insuranceProviderName || 'Affinity / Porto');
    const tiers =
      trip.insuranceTiers && trip.insuranceTiers.length >= 2
        ? trip.insuranceTiers
        : DEFAULT_INSURANCE_TIERS;
    setTier1MaxAge(String(tiers[0].maxAge));
    setTier1Price(String(tiers[0].price));
    setTier2MaxAge(String(tiers[1].maxAge));
    setTier2Price(String(tiers[1].price));
    setIsPricingOpen(true);
  };

  const handleSavePricing = async () => {
    const est = parseFloat(adultPrice) || 0;
    const half = parseFloat(childPrice) || 0;
    const ageLimit = parseInt(childAgeLimit, 10) || 10;
    const hotel = parseFloat(hotelPrice) || 0;
    const childHotel = parseFloat(childHotelPrice) || 0;

    const t1Age = parseInt(tier1MaxAge, 10) || 64;
    const t1Price = parseFloat(tier1Price) || 0;
    const t2Age = parseInt(tier2MaxAge, 10) || 85;
    const t2Price = parseFloat(tier2Price) || 0;

    const tiers: InsuranceTier[] = [
      { id: 'tier-1', label: `Até ${t1Age} anos`, maxAge: t1Age, price: t1Price },
      { id: 'tier-2', label: `${t1Age + 1} a ${t2Age} anos`, maxAge: t2Age, price: t2Price },
    ];

    await onTripUpdate({
      estimatedValue: est,
      halfPriceValue: half,
      childAgeLimit: ageLimit,
      hotelValue: hotel,
      childHotelValue: childHotel,
      insuranceValue: t1Price,
      insuranceProviderName: providerName.trim() || 'Seguradora',
      insuranceTiers: tiers,
    });

    toast({
      title: 'Tabela de preços atualizada',
      description: 'Os valores padrão da viagem e do seguro foram salvos.',
    });
    setIsPricingOpen(false);
  };

  const handleAddQuickCost = async () => {
    const amount = parseFloat(quickCostVal);
    if (!quickCostDesc.trim() || isNaN(amount) || amount <= 0) return;

    const newCost: OtherCost = {
      id: `c-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      description: quickCostDesc.trim(),
      cost: amount,
      isVariable: false,
      payments: [],
      scheduledPayments: [],
      paymentStatus: 'Pendente',
    };

    await onTripUpdate({ otherCosts: [...(trip.otherCosts || []), newCost] });
    toast({ title: 'Gasto adicionado', description: `${newCost.description} (${formatCurrency(amount)})` });
    setQuickCostDesc('');
    setQuickCostVal('');
    setIsQuickCostOpen(false);
  };

  const startDateObj = safeParseDate(trip.startDate);
  const endDateObj = safeParseDate(trip.endDate);
  const receivePercent =
    summary.expectedRevenue > 0
      ? Math.min(100, Math.round((summary.totalReceivedFromClients / summary.expectedRevenue) * 100))
      : 0;

  return (
    <aside className="space-y-4">
      {/* BLOCO 1: DATA & CONTAGEM REGRESSIVA (Linhas 3-8 do Excel) */}
      <div className="rounded-xl border bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              Período da Viagem
            </div>
            <p className="text-sm font-bold text-slate-900">
              {startDateObj ? format(startDateObj, 'dd/MM/yyyy', { locale: ptBR }) : '--'} a{' '}
              {endDateObj ? format(endDateObj, 'dd/MM/yyyy', { locale: ptBR }) : '--'}
            </p>
            {trip.hotelName && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Building2 className="h-3.5 w-3.5" />
                {trip.hotelName}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-primary"
            onClick={onOpenEditTrip}
            title="Editar dados da viagem"
          >
            <Edit3 className="h-4 w-4" />
          </Button>
        </div>

        {summary.daysUntilTrip !== null && (
          <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 border">
            <span className="text-xs font-semibold uppercase text-slate-600">
              {summary.daysUntilTrip > 0
                ? 'Dias faltantes'
                : summary.daysUntilTrip === 0
                  ? 'Embarque'
                  : 'Realizada há'}
            </span>
            <span
              className={`text-base font-extrabold tabular-nums ${
                summary.daysUntilTrip >= 0 && summary.daysUntilTrip <= 15
                  ? 'text-amber-600'
                  : summary.daysUntilTrip > 15
                    ? 'text-primary'
                    : 'text-slate-500'
              }`}
            >
              {summary.daysUntilTrip > 0
                ? `${summary.daysUntilTrip} dias`
                : summary.daysUntilTrip === 0
                  ? 'HOJE!'
                  : `${Math.abs(summary.daysUntilTrip)} dias`}
            </span>
          </div>
        )}
      </div>

      {/* BLOCO 2: QUADRO DE VAGAS (Linhas 9-14 do Excel) */}
      <div className="rounded-xl border bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            <Users className="h-3.5 w-3.5 text-primary" />
            Quadro de Vagas
          </span>
          <button
            type="button"
            onClick={() => onJumpToTab('onibus')}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Ver ônibus →
          </button>
        </div>

        <div className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Vagas Ônibus</span>
            <span className="font-bold tabular-nums text-slate-900">{summary.busCapacity}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-100 text-[10px] font-extrabold text-emerald-800">
                C
              </span>
              Confirmadas (c/ cortesia)
            </span>
            <span className="font-bold tabular-nums text-emerald-700">
              {summary.confirmedTotalCount}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-amber-100 text-[10px] font-extrabold text-amber-800">
                R
              </span>
              Reservadas
            </span>
            <span className="font-bold tabular-nums text-amber-700">{summary.reservedCount}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-slate-200 text-[10px] font-extrabold text-slate-700">
                I
              </span>
              Interessados / Espera
            </span>
            <span className="font-bold tabular-nums text-slate-600">{summary.waitlistCount}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-violet-100 text-[10px] font-extrabold text-violet-800">
                G
              </span>
              Cortesias
            </span>
            <span className="font-bold tabular-nums text-violet-700">{summary.courtesyCount}</span>
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between rounded-lg bg-primary/5 px-3 py-2 border border-primary/15">
            <span className="text-xs font-bold uppercase text-primary">Vagas Disponíveis</span>
            <span className="text-lg font-extrabold tabular-nums text-primary">
              {summary.availableSeats}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Progress value={summary.occupancyPercent} className="h-2 flex-1" />
            <span className="text-[11px] font-bold tabular-nums text-muted-foreground">
              {summary.occupancyPercent}%
            </span>
          </div>
        </div>
      </div>

      {/* BLOCO 3: RESUMO FINANCEIRO AO VIVO (Linhas 15-23 do Excel) */}
      <div className="rounded-xl border bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            <Wallet className="h-3.5 w-3.5 text-emerald-600" />
            Financeiro ao Vivo
          </span>
          <button
            type="button"
            onClick={() => onJumpToTab('financeiro')}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Extrato →
          </button>
        </div>

        <div className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-slate-600">Viagem (Previsto)</span>
            <span className="shrink-0 font-bold tabular-nums text-slate-900">
              {formatCurrency(summary.expectedRevenue)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-emerald-700 font-medium">R$ Pago (Recebido)</span>
            <span className="shrink-0 font-bold tabular-nums text-emerald-700">
              {formatCurrency(summary.totalReceivedFromClients)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground pb-1">
            <span className="truncate">A receber (conf.)</span>
            <span className="shrink-0 font-semibold tabular-nums text-amber-700">
              {formatCurrency(summary.totalPendingFromClients)}
            </span>
          </div>
          <Progress value={receivePercent} className="h-1.5" />

          <Separator className="my-2" />

          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-slate-600">Ônibus / Parceiros</span>
            <span className="shrink-0 font-semibold tabular-nums text-rose-700">
              - {formatCurrency(summary.totalPartnerCost)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-slate-600">Hotel (Soma)</span>
            <span className="shrink-0 font-semibold tabular-nums text-rose-700">
              - {formatCurrency(summary.totalHotelCost)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1 text-slate-600">
              <span className="truncate">Gastos Adicionais</span>
              <button
                type="button"
                onClick={() => setIsQuickCostOpen(true)}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-primary hover:bg-primary hover:text-white transition-colors"
                title="Adicionar gasto rápido (Brindes, Doces, Refri...)"
                aria-label="Adicionar gasto rápido"
              >
                <Plus className="h-3 w-3" />
              </button>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-rose-700">
              - {formatCurrency(summary.totalOtherCost)}
            </span>
          </div>

          {/* Lista compacta dos gastos adicionais igual B29:C33 do Excel */}
          {(trip.otherCosts || []).length > 0 && (
            <div className="rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] space-y-0.5 border">
              {(trip.otherCosts || []).map((c) => {
                const val = c.isVariable
                  ? (c.unitValue || 0) * summary.payingForVariableCostsCount
                  : c.cost;
                return (
                  <div key={c.id} className="flex justify-between gap-2 text-slate-600">
                    <span className="truncate">{c.description}</span>
                    <span className="shrink-0 tabular-nums font-medium">{formatCurrency(val)}</span>
                  </div>
                );
              })}
            </div>
          )}

          <Separator className="my-2" />

          {/* Bloco Seguro (Linhas 21-23 do Excel) */}
          <div className="space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span className="flex min-w-0 items-center gap-1">
                <Shield className="h-3 w-3 shrink-0 text-sky-600" />
                <span className="truncate">Seguro ({summary.insuredCount} pax)</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatCurrency(summary.totalInsuranceCharged)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-slate-500">
              <span className="truncate">Custo {trip.insuranceProviderName || 'Seguradora'}</span>
              <span className="shrink-0 tabular-nums">
                - {formatCurrency(summary.totalInsuranceProviderCost)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 font-semibold">
              <span className="truncate text-slate-700">Dif. Seguro</span>
              <span
                className={`shrink-0 tabular-nums ${
                  summary.insuranceDifference >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {summary.insuranceDifference >= 0 ? '+' : ''}
                {formatCurrency(summary.insuranceDifference)}
              </span>
            </div>
          </div>

          {/* SALDO FINAL (Linha 18 do Excel) */}
          <div
            className={`mt-2 rounded-lg p-3 border ${
              summary.estimatedProfit >= 0
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-rose-50 border-rose-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-700">
                <TrendingUp className="h-3.5 w-3.5" />
                Saldo / Lucro
              </span>
              <span
                className={`text-lg font-extrabold tabular-nums ${
                  summary.estimatedProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatCurrency(summary.estimatedProfit)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600">
              <span>Em caixa hoje (Recebido - Pago)</span>
              <span
                className={`font-bold tabular-nums ${
                  summary.currentCashBalance >= 0 ? 'text-slate-800' : 'text-rose-700'
                }`}
              >
                {formatCurrency(summary.currentCashBalance)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* BLOCO 4: REGRAS DE PREÇO E SEGURO (Linhas 35-38 do Excel) */}
      <div className="rounded-xl border bg-white p-4 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            Tabela da Viagem
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-primary"
            onClick={openPricingModal}
          >
            Ajustar
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md bg-slate-50 p-2 border">
            <span className="block text-[10px] uppercase font-bold text-muted-foreground">Adulto</span>
            <span className="font-bold tabular-nums text-slate-900">
              {formatCurrency(trip.estimatedValue)}
            </span>
          </div>
          <div className="rounded-md bg-slate-50 p-2 border">
            <span className="block text-[10px] uppercase font-bold text-muted-foreground">
              Criança (≤ {trip.childAgeLimit ?? 10}a)
            </span>
            <span className="font-bold tabular-nums text-slate-900">
              {formatCurrency(trip.halfPriceValue ?? trip.estimatedValue / 2)}
            </span>
          </div>
          <div className="rounded-md bg-slate-50 p-2 border">
            <span className="block text-[10px] uppercase font-bold text-muted-foreground">Hotel Padrão</span>
            <span className="font-bold tabular-nums text-slate-900">
              {formatCurrency(trip.hotelValue || 0)}
            </span>
          </div>
          <div className="rounded-md bg-slate-50 p-2 border">
            <span className="block text-[10px] uppercase font-bold text-muted-foreground">Seguro Faixas</span>
            <span className="font-bold tabular-nums text-slate-900">
              {trip.insuranceTiers && trip.insuranceTiers.length >= 2
                ? `${formatCurrency(trip.insuranceTiers[0].price)} / ${formatCurrency(trip.insuranceTiers[1].price)}`
                : formatCurrency(trip.insuranceValue || 52)}
            </span>
          </div>
        </div>
      </div>

      {/* MODAL DE AJUSTE DE TABELA DE PREÇOS */}
      <Dialog open={isPricingOpen} onOpenChange={setIsPricingOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Tabela de Valores da Viagem</DialogTitle>
            <DialogDescription>
              Defina os valores padrão de adulto, criança, idade limite, hotel e faixas de seguro por idade.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-3">
            <div className="space-y-1.5">
              <Label>Valor Adulto (R$)</Label>
              <Input type="number" step="0.01" value={adultPrice} onChange={(e) => setAdultPrice(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor Criança / Meia (R$)</Label>
              <Input type="number" step="0.01" value={childPrice} onChange={(e) => setChildPrice(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Idade Limite Criança (anos)</Label>
              <Input type="number" value={childAgeLimit} onChange={(e) => setChildAgeLimit(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Hotel Padrão Adulto (R$)</Label>
              <Input type="number" step="0.01" value={hotelPrice} onChange={(e) => setHotelPrice(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Hotel Criança (R$)</Label>
              <Input
                type="number"
                step="0.01"
                value={childHotelPrice}
                onChange={(e) => setChildHotelPrice(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Seguradora (ex: Affinity, Porto)</Label>
              <Input value={providerName} onChange={(e) => setProviderName(e.target.value)} />
            </div>

            <div className="col-span-2 pt-2 border-t">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                Faixas de Seguro Viagem por Idade
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border p-2.5 space-y-2 bg-slate-50">
                  <span className="text-xs font-semibold">Faixa 1 (mais novos)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[10px]">Até idade</Label>
                      <Input type="number" className="h-8" value={tier1MaxAge} onChange={(e) => setTier1MaxAge(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-[10px]">Valor (R$)</Label>
                      <Input type="number" step="0.01" className="h-8" value={tier1Price} onChange={(e) => setTier1Price(e.target.value)} />
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border p-2.5 space-y-2 bg-slate-50">
                  <span className="text-xs font-semibold">Faixa 2 (65+)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[10px]">Até idade</Label>
                      <Input type="number" className="h-8" value={tier2MaxAge} onChange={(e) => setTier2MaxAge(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-[10px]">Valor (R$)</Label>
                      <Input type="number" step="0.01" className="h-8" value={tier2Price} onChange={(e) => setTier2Price(e.target.value)} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsPricingOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSavePricing}>
              <Check className="mr-1.5 h-4 w-4" /> Salvar Tabela
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE GASTO RÁPIDO ADICIONAL */}
      <Dialog open={isQuickCostOpen} onOpenChange={setIsQuickCostOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Novo Gasto Adicional</DialogTitle>
            <DialogDescription>
              Anote despesas extras da viagem (Brindes, Doces, Refri, Salgado, Guia...).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex flex-wrap gap-1.5">
              {['Brindes', 'Doces', 'Refri / Água', 'Salgado', 'Guia Turístico', 'Autorização PM'].map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQuickCostDesc(preset)}
                    className="rounded-full border bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-primary hover:bg-primary/5 hover:text-primary"
                  >
                    {preset}
                  </button>
                )
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Input
                placeholder="Ex: Brindes"
                value={quickCostDesc}
                onChange={(e) => setQuickCostDesc(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Valor (R$)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="0,00"
                value={quickCostVal}
                onChange={(e) => setQuickCostVal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddQuickCost()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsQuickCostOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAddQuickCost}>Adicionar Gasto</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
