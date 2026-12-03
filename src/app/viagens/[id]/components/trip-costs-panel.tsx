'use client';

import React, { useState, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Building2,
  Bus,
  CalendarIcon,
  Check,
  Clock,
  CreditCard,
  Edit,
  Handshake,
  Info,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import type {
  OtherCost,
  Partner,
  Payment,
  PaymentStatus,
  Trip,
  TripPartner,
} from '@/lib/types';
import {
  computeTripSummary,
  getCostPaidAmount,
  getOtherCostTotal,
} from '@/lib/trip-calculations';
import { cn, formatCurrency } from '@/lib/utils';
import { getPartners } from '@/lib/firebase/firestore';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';

interface TripCostsPanelProps {
  trip: Trip;
  onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
}

type SelectedCostTarget = {
  itemType: 'hotel' | 'partner' | 'otherCost';
  id?: string;
  label: string;
  targetCost: number;
  payments?: Payment[];
  scheduledPayments?: Payment[];
  busId?: string;
  isVariable?: boolean;
  unitValue?: number;
};

export function TripCostsPanel({ trip, onTripUpdate }: TripCostsPanelProps) {
  const { toast } = useToast();
  const summary = computeTripSummary(trip);

  // Reaproveitamento da base de Parceiros (/parceiros)!
  const [savedPartners, setSavedPartners] = useState<Partner[]>([]);
  useEffect(() => {
    getPartners()
      .then(setSavedPartners)
      .catch(() => {});
  }, []);

  const [newPartner, setNewPartner] = useState({
    partnerId: 'manual',
    name: '',
    type: 'Transporte' as TripPartner['type'],
    cost: '',
    busId: 'none',
  });

  const [newCost, setNewCost] = useState({
    description: '',
    cost: '',
    type: 'Fixo' as 'Fixo' | 'Variável',
  });

  const [activeTarget, setActiveTarget] = useState<SelectedCostTarget | null>(null);
  const [dialogMode, setDialogMode] = useState<'pay' | 'schedule' | 'edit' | null>(null);

  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState<Date | undefined>(new Date());
  const [editValue, setEditValue] = useState('');
  const [editIsVar, setEditIsVar] = useState(false);
  const [editBusId, setEditBusId] = useState('none');

  const getStatusBadge = (status: PaymentStatus) => {
    if (status === 'Pago') return <Badge className="bg-emerald-600">Pago</Badge>;
    if (status === 'Atrasado') return <Badge variant="destructive">Atrasado</Badge>;
    return <Badge variant="secondary">Pendente</Badge>;
  };

  const handleSelectSavedPartner = (partnerId: string) => {
    if (partnerId === 'manual') {
      setNewPartner((prev) => ({ ...prev, partnerId: 'manual' }));
      return;
    }
    const found = savedPartners.find((p) => p.id === partnerId);
    if (!found) return;
    const mappedType: TripPartner['type'] =
      found.category === 'Transporte' ||
      found.category === 'Hospedagem' ||
      found.category === 'Alimentação' ||
      found.category === 'Passeio'
        ? found.category
        : 'Outro';

    setNewPartner((prev) => ({
      ...prev,
      partnerId: found.id,
      name: found.name,
      type: mappedType,
    }));
  };

  const handleAddPartner = async () => {
    const cost = parseFloat(newPartner.cost);
    if (!newPartner.name.trim() || isNaN(cost) || cost < 0) {
      toast({
        title: 'Dados incompletos',
        description: 'Informe o nome do parceiro e o custo total.',
        variant: 'destructive',
      });
      return;
    }

    const partnerToAdd: TripPartner = {
      id: `p-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      partnerId: newPartner.partnerId !== 'manual' ? newPartner.partnerId : undefined,
      name: newPartner.name.trim(),
      type: newPartner.type,
      cost,
      busId: newPartner.busId !== 'none' ? newPartner.busId : undefined,
      payments: [],
      scheduledPayments: [],
      paymentStatus: cost === 0 ? 'Pago' : 'Pendente',
    };

    await onTripUpdate({ partners: [...(trip.partners || []), partnerToAdd] });
    setNewPartner({ partnerId: 'manual', name: '', type: 'Transporte', cost: '', busId: 'none' });
    toast({ title: 'Parceiro adicionado à viagem' });
  };

  const handleAddCost = async () => {
    const val = parseFloat(newCost.cost);
    if (!newCost.description.trim() || isNaN(val) || val < 0) {
      toast({
        title: 'Dados incompletos',
        description: 'Preencha descrição e valor do gasto.',
        variant: 'destructive',
      });
      return;
    }

    const isVar = newCost.type === 'Variável';
    const costToAdd: OtherCost = {
      id: `c-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      description: newCost.description.trim(),
      isVariable: isVar,
      unitValue: isVar ? val : undefined,
      cost: isVar ? val * summary.payingForVariableCostsCount : val,
      payments: [],
      scheduledPayments: [],
      paymentStatus: 'Pendente',
    };

    await onTripUpdate({ otherCosts: [...(trip.otherCosts || []), costToAdd] });
    setNewCost({ description: '', cost: '', type: 'Fixo' });
    toast({ title: 'Gasto adicional salvo' });
  };

  const openModal = (target: SelectedCostTarget, mode: 'pay' | 'schedule' | 'edit') => {
    setActiveTarget(target);
    setDialogMode(mode);
    setPayAmount('');
    setPayDate(new Date());
    if (mode === 'edit') {
      setEditIsVar(Boolean(target.isVariable));
      setEditValue(String(target.isVariable ? target.unitValue || 0 : target.targetCost));
      setEditBusId(target.busId || 'none');
    }
  };

  const handleConfirmPaymentOrSchedule = async (isSchedule: boolean) => {
    if (!activeTarget || !payDate) return;
    const amount = parseFloat(payAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: 'Informe um valor válido', variant: 'destructive' });
      return;
    }

    const entry: Payment = {
      id: `${isSchedule ? 'sch' : 'pay'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      amount,
      date: payDate.toISOString(),
    };

    if (activeTarget.itemType === 'hotel') {
      if (isSchedule) {
        await onTripUpdate({
          hotelScheduledPayments: [...(trip.hotelScheduledPayments || []), entry],
        });
      } else {
        await onTripUpdate({ hotelPayments: [...(trip.hotelPayments || []), entry] });
      }
    } else if (activeTarget.itemType === 'partner' && activeTarget.id) {
      const updated = (trip.partners || []).map((p) => {
        if (p.id !== activeTarget.id) return p;
        if (isSchedule) {
          return { ...p, scheduledPayments: [...(p.scheduledPayments || []), entry] };
        }
        const nextPays = [...(p.payments || []), entry];
        const paid = getCostPaidAmount({ payments: nextPays });
        return {
          ...p,
          payments: nextPays,
          paymentStatus: (paid >= p.cost ? 'Pago' : 'Pendente') as PaymentStatus,
        };
      });
      await onTripUpdate({ partners: updated });
    } else if (activeTarget.itemType === 'otherCost' && activeTarget.id) {
      const updated = (trip.otherCosts || []).map((c) => {
        if (c.id !== activeTarget.id) return c;
        if (isSchedule) {
          return { ...c, scheduledPayments: [...(c.scheduledPayments || []), entry] };
        }
        const nextPays = [...(c.payments || []), entry];
        const paid = getCostPaidAmount({ payments: nextPays });
        const targetVal = getOtherCostTotal(c, summary.payingForVariableCostsCount);
        return {
          ...c,
          payments: nextPays,
          paymentStatus: (paid >= targetVal ? 'Pago' : 'Pendente') as PaymentStatus,
        };
      });
      await onTripUpdate({ otherCosts: updated });
    }

    toast({ title: isSchedule ? 'Vencimento agendado!' : 'Pagamento registrado!' });
    setDialogMode(null);
  };

  const handleSaveEditCost = async () => {
    if (!activeTarget || !activeTarget.id) return;
    const val = parseFloat(editValue);
    if (isNaN(val) || val < 0) {
      toast({ title: 'Valor inválido', variant: 'destructive' });
      return;
    }

    if (activeTarget.itemType === 'partner') {
      const updated = (trip.partners || []).map((p) =>
        p.id === activeTarget.id
          ? { ...p, cost: val, busId: editBusId === 'none' ? undefined : editBusId }
          : p
      );
      await onTripUpdate({ partners: updated });
    } else if (activeTarget.itemType === 'otherCost') {
      const updated = (trip.otherCosts || []).map((c) =>
        c.id === activeTarget.id
          ? {
              ...c,
              isVariable: editIsVar,
              unitValue: editIsVar ? val : undefined,
              cost: editIsVar ? val * summary.payingForVariableCostsCount : val,
            }
          : c
      );
      await onTripUpdate({ otherCosts: updated });
    }

    toast({ title: 'Custo atualizado' });
    setDialogMode(null);
  };

  const handleRemovePayment = async (
    itemType: 'hotel' | 'partner' | 'otherCost',
    itemId: string | undefined,
    paymentId: string
  ) => {
    if (itemType === 'hotel') {
      await onTripUpdate({
        hotelPayments: (trip.hotelPayments || []).filter((p) => p.id !== paymentId),
      });
    } else if (itemType === 'partner' && itemId) {
      await onTripUpdate({
        partners: (trip.partners || []).map((p) => {
          if (p.id !== itemId) return p;
          const next = (p.payments || []).filter((pay) => pay.id !== paymentId);
          return {
            ...p,
            payments: next,
            paymentStatus: (getCostPaidAmount({ payments: next }) >= p.cost
              ? 'Pago'
              : 'Pendente') as PaymentStatus,
          };
        }),
      });
    } else if (itemType === 'otherCost' && itemId) {
      await onTripUpdate({
        otherCosts: (trip.otherCosts || []).map((c) => {
          if (c.id !== itemId) return c;
          const next = (c.payments || []).filter((pay) => pay.id !== paymentId);
          const targetVal = getOtherCostTotal(c, summary.payingForVariableCostsCount);
          return {
            ...c,
            payments: next,
            paymentStatus: (getCostPaidAmount({ payments: next }) >= targetVal
              ? 'Pago'
              : 'Pendente') as PaymentStatus,
          };
        }),
      });
    }
    toast({ title: 'Pagamento removido' });
  };

  const handleRemoveSchedule = async (
    itemType: 'hotel' | 'partner' | 'otherCost',
    itemId: string | undefined,
    scheduleId: string
  ) => {
    if (itemType === 'hotel') {
      await onTripUpdate({
        hotelScheduledPayments: (trip.hotelScheduledPayments || []).filter(
          (s) => s.id !== scheduleId
        ),
      });
    } else if (itemType === 'partner' && itemId) {
      await onTripUpdate({
        partners: (trip.partners || []).map((p) =>
          p.id === itemId
            ? {
                ...p,
                scheduledPayments: (p.scheduledPayments || []).filter((s) => s.id !== scheduleId),
              }
            : p
        ),
      });
    } else if (itemType === 'otherCost' && itemId) {
      await onTripUpdate({
        otherCosts: (trip.otherCosts || []).map((c) =>
          c.id === itemId
            ? {
                ...c,
                scheduledPayments: (c.scheduledPayments || []).filter((s) => s.id !== scheduleId),
              }
            : c
        ),
      });
    }
    toast({ title: 'Agendamento removido' });
  };

  const handleFinalizeSchedule = async (
    itemType: 'hotel' | 'partner' | 'otherCost',
    itemId: string | undefined,
    schedule: Payment
  ) => {
    const confirmedPay: Payment = {
      ...schedule,
      id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: new Date().toISOString(),
    };

    if (itemType === 'hotel') {
      await onTripUpdate({
        hotelScheduledPayments: (trip.hotelScheduledPayments || []).filter(
          (s) => s.id !== schedule.id
        ),
        hotelPayments: [...(trip.hotelPayments || []), confirmedPay],
      });
    } else if (itemType === 'partner' && itemId) {
      await onTripUpdate({
        partners: (trip.partners || []).map((p) => {
          if (p.id !== itemId) return p;
          const nextPays = [...(p.payments || []), confirmedPay];
          return {
            ...p,
            scheduledPayments: (p.scheduledPayments || []).filter((s) => s.id !== schedule.id),
            payments: nextPays,
            paymentStatus: (getCostPaidAmount({ payments: nextPays }) >= p.cost
              ? 'Pago'
              : 'Pendente') as PaymentStatus,
          };
        }),
      });
    } else if (itemType === 'otherCost' && itemId) {
      await onTripUpdate({
        otherCosts: (trip.otherCosts || []).map((c) => {
          if (c.id !== itemId) return c;
          const nextPays = [...(c.payments || []), confirmedPay];
          const targetVal = getOtherCostTotal(c, summary.payingForVariableCostsCount);
          return {
            ...c,
            scheduledPayments: (c.scheduledPayments || []).filter((s) => s.id !== schedule.id),
            payments: nextPays,
            paymentStatus: (getCostPaidAmount({ payments: nextPays }) >= targetVal
              ? 'Pago'
              : 'Pendente') as PaymentStatus,
          };
        }),
      });
    }
    toast({ title: 'Vencimento confirmado como pago!' });
  };

  const hotelStatus: PaymentStatus =
    summary.totalHotelPaid >= summary.totalHotelCost && summary.totalHotelCost > 0
      ? 'Pago'
      : 'Pendente';

  const renderPaymentBadges = (
    itemType: 'hotel' | 'partner' | 'otherCost',
    itemId: string | undefined,
    payments?: Payment[],
    scheduled?: Payment[]
  ) => {
    if (!payments?.length && !scheduled?.length) return null;
    return (
      <div className="mt-2.5 ml-2 space-y-2">
        {payments && payments.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {payments.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 tabular-nums"
              >
                Pago {formatCurrency(p.amount)} ({format(parseISO(p.date), 'dd/MM/yy')})
                <button
                  type="button"
                  onClick={() => handleRemovePayment(itemType, itemId, p.id)}
                  className="text-emerald-700/60 hover:text-destructive"
                  title="Remover pagamento"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        {scheduled && scheduled.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {scheduled.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 tabular-nums"
              >
                <Clock className="h-3 w-3" />
                Vence {format(parseISO(s.date), 'dd/MM/yy')}: {formatCurrency(s.amount)}
                <button
                  type="button"
                  onClick={() => handleFinalizeSchedule(itemType, itemId, s)}
                  className="rounded bg-emerald-600 p-0.5 text-white hover:bg-emerald-700"
                  title="Confirmar como pago"
                >
                  <Check className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveSchedule(itemType, itemId, s.id)}
                  className="text-amber-700/60 hover:text-destructive"
                  title="Remover vencimento"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Handshake className="h-5 w-5 text-primary" />
            Custos, Fornecedores e Pagamentos
          </CardTitle>
          <CardDescription>
            Aproveite parceiros já cadastrados, registre parcelas pagas ao hotel/ônibus e agende vencimentos (eles aparecem automaticamente na Agenda e no Início).
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-8">
          {/* 1. HOTEL */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              <h3 className="font-bold text-base">
                Hotel {trip.hotelName ? `— ${trip.hotelName}` : '(Consolidado)'}
              </h3>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="max-w-xs">
                      Soma automática da coluna Hotel de todos os passageiros confirmados ou reservados (excluindo cortesias).
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-slate-50 p-4">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Total Hotel:{' '}
                  <span className="tabular-nums">{formatCurrency(summary.totalHotelCost)}</span>
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                  Pago:{' '}
                  <strong className="text-emerald-700">
                    {formatCurrency(summary.totalHotelPaid)}
                  </strong>{' '}
                  • Falta:{' '}
                  <strong className="text-rose-700">
                    {formatCurrency(Math.max(0, summary.totalHotelCost - summary.totalHotelPaid))}
                  </strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {getStatusBadge(hotelStatus)}
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-white"
                  onClick={() =>
                    openModal(
                      {
                        itemType: 'hotel',
                        label: trip.hotelName || 'Hotel',
                        targetCost: summary.totalHotelCost,
                        payments: trip.hotelPayments,
                        scheduledPayments: trip.hotelScheduledPayments,
                      },
                      'schedule'
                    )
                  }
                >
                  <Clock className="mr-1.5 h-3.5 w-3.5" /> Agendar
                </Button>
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={() =>
                    openModal(
                      {
                        itemType: 'hotel',
                        label: trip.hotelName || 'Hotel',
                        targetCost: summary.totalHotelCost,
                        payments: trip.hotelPayments,
                        scheduledPayments: trip.hotelScheduledPayments,
                      },
                      'pay'
                    )
                  }
                >
                  <CreditCard className="mr-1.5 h-3.5 w-3.5" /> Registrar Pago
                </Button>
              </div>
            </div>
            {renderPaymentBadges(
              'hotel',
              undefined,
              trip.hotelPayments,
              trip.hotelScheduledPayments
            )}
          </div>

          <Separator />

          {/* 2. PARCEIROS (ÔNIBUS, GUIAS, RESTAURANTES...) */}
          <div className="space-y-4">
            <h3 className="font-bold text-base">Ônibus e Parceiros</h3>

            {(trip.partners || []).length > 0 && (
              <div className="space-y-3">
                {(trip.partners || []).map((partner) => {
                  const paid = getCostPaidAmount(partner);
                  const status: PaymentStatus =
                    paid >= partner.cost && partner.cost > 0 ? 'Pago' : 'Pendente';
                  const linkedBus = trip.buses?.find((b) => b.id === partner.busId);

                  return (
                    <div key={partner.id}>
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-slate-900">{partner.name}</p>
                            <Badge variant="outline" className="text-[11px]">
                              {partner.type}
                            </Badge>
                            {linkedBus && (
                              <Badge
                                variant="outline"
                                className="bg-primary/5 text-primary border-primary/20 text-[11px]"
                              >
                                <Bus className="mr-1 h-3 w-3" />
                                {linkedBus.name}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                            Custo: <strong className="text-slate-900">{formatCurrency(partner.cost)}</strong> • Pago:{' '}
                            <strong className="text-emerald-700">{formatCurrency(paid)}</strong> • Falta:{' '}
                            <strong className="text-rose-700">
                              {formatCurrency(Math.max(0, partner.cost - paid))}
                            </strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {getStatusBadge(status)}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() =>
                              openModal(
                                {
                                  itemType: 'partner',
                                  id: partner.id,
                                  label: partner.name,
                                  targetCost: partner.cost,
                                  busId: partner.busId,
                                },
                                'edit'
                              )
                            }
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              openModal(
                                {
                                  itemType: 'partner',
                                  id: partner.id,
                                  label: partner.name,
                                  targetCost: partner.cost,
                                },
                                'schedule'
                              )
                            }
                          >
                            <Clock className="mr-1 h-3.5 w-3.5" /> Agendar
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              openModal(
                                {
                                  itemType: 'partner',
                                  id: partner.id,
                                  label: partner.name,
                                  targetCost: partner.cost,
                                },
                                'pay'
                              )
                            }
                          >
                            <CreditCard className="mr-1 h-3.5 w-3.5" /> Pagar
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Remover {partner.name}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  O custo e os pagamentos registrados para este parceiro nesta viagem serão removidos.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-destructive text-destructive-foreground"
                                  onClick={() =>
                                    onTripUpdate({
                                      partners: (trip.partners || []).filter(
                                        (p) => p.id !== partner.id
                                      ),
                                    })
                                  }
                                >
                                  Remover
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                      {renderPaymentBadges(
                        'partner',
                        partner.id,
                        partner.payments,
                        partner.scheduledPayments
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Formulário de adição com reaproveitamento de /parceiros */}
            <div className="rounded-xl border border-dashed bg-slate-50/70 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Adicionar Parceiro / Ônibus
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {savedPartners.length > 0 && (
                  <Select value={newPartner.partnerId} onValueChange={handleSelectSavedPartner}>
                    <SelectTrigger className="bg-white">
                      <SelectValue placeholder="Reaproveitar cadastro..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manual">Digitar manualmente</SelectItem>
                      {savedPartners.map((sp) => (
                        <SelectItem key={sp.id} value={sp.id}>
                          {sp.name} ({sp.category})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Input
                  className="bg-white"
                  placeholder="Nome do parceiro / empresa"
                  value={newPartner.name}
                  onChange={(e) => setNewPartner({ ...newPartner, name: e.target.value })}
                />
                <Select
                  value={newPartner.type}
                  onValueChange={(v: TripPartner['type']) => setNewPartner({ ...newPartner, type: v })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Transporte">Transporte / Ônibus</SelectItem>
                    <SelectItem value="Hospedagem">Hospedagem</SelectItem>
                    <SelectItem value="Alimentação">Alimentação</SelectItem>
                    <SelectItem value="Passeio">Passeio</SelectItem>
                    <SelectItem value="Outro">Outro</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={newPartner.busId}
                  onValueChange={(v) => setNewPartner({ ...newPartner, busId: v })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Vincular Ônibus" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem ônibus vinculado</SelectItem>
                    {(trip.buses || []).map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="flex gap-2">
                  <Input
                    className="bg-white"
                    type="number"
                    step="0.01"
                    placeholder="Custo R$"
                    value={newPartner.cost}
                    onChange={(e) => setNewPartner({ ...newPartner, cost: e.target.value })}
                  />
                  <Button
                    onClick={handleAddPartner}
                    className="shrink-0"
                    aria-label="Adicionar parceiro"
                    title="Adicionar parceiro"
                  >
                    <PlusCircle className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* 3. GASTOS ADICIONAIS */}
          <div className="space-y-4">
            <h3 className="font-bold text-base">Gastos Adicionais (Brindes, Lanches, Guia...)</h3>

            {(trip.otherCosts || []).length > 0 && (
              <div className="space-y-3">
                {(trip.otherCosts || []).map((cost) => {
                  const total = getOtherCostTotal(cost, summary.payingForVariableCostsCount);
                  const paid = getCostPaidAmount(cost);
                  const status: PaymentStatus = paid >= total && total > 0 ? 'Pago' : 'Pendente';

                  return (
                    <div key={cost.id}>
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-slate-900">{cost.description}</p>
                            {cost.isVariable && (
                              <Badge
                                variant="outline"
                                className="bg-amber-50 text-amber-800 border-amber-200 text-[10px]"
                              >
                                Variável ({formatCurrency(cost.unitValue || 0)} x{' '}
                                {summary.payingForVariableCostsCount} pax)
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                            Custo: <strong className="text-slate-900">{formatCurrency(total)}</strong> • Pago:{' '}
                            <strong className="text-emerald-700">{formatCurrency(paid)}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {getStatusBadge(status)}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Editar ${cost.description}`}
                            title={`Editar ${cost.description}`}
                            onClick={() =>
                              openModal(
                                {
                                  itemType: 'otherCost',
                                  id: cost.id,
                                  label: cost.description,
                                  targetCost: cost.cost,
                                  isVariable: cost.isVariable,
                                  unitValue: cost.unitValue,
                                },
                                'edit'
                              )
                            }
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              openModal(
                                {
                                  itemType: 'otherCost',
                                  id: cost.id,
                                  label: cost.description,
                                  targetCost: total,
                                },
                                'schedule'
                              )
                            }
                          >
                            <Clock className="mr-1 h-3.5 w-3.5" /> Agendar
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              openModal(
                                {
                                  itemType: 'otherCost',
                                  id: cost.id,
                                  label: cost.description,
                                  targetCost: total,
                                },
                                'pay'
                              )
                            }
                          >
                            <CreditCard className="mr-1 h-3.5 w-3.5" /> Pagar
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            aria-label={`Remover ${cost.description}`}
                            title={`Remover ${cost.description}`}
                            onClick={() =>
                              onTripUpdate({
                                otherCosts: (trip.otherCosts || []).filter((c) => c.id !== cost.id),
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      {renderPaymentBadges(
                        'otherCost',
                        cost.id,
                        cost.payments,
                        cost.scheduledPayments
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="rounded-xl border border-dashed bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {['Brindes', 'Doces', 'Refri / Cerveja', 'Salgado', 'Guia Turístico', 'Embalagens', 'Autorização PM'].map(
                  (preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setNewCost((prev) => ({ ...prev, description: preset }))}
                      className="rounded-full border bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:border-primary hover:text-primary"
                    >
                      + {preset}
                    </button>
                  )
                )}
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <Input
                  className="bg-white sm:col-span-2"
                  placeholder="Descrição do gasto"
                  value={newCost.description}
                  onChange={(e) => setNewCost({ ...newCost, description: e.target.value })}
                />
                <Select
                  value={newCost.type}
                  onValueChange={(v: 'Fixo' | 'Variável') => setNewCost({ ...newCost, type: v })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Fixo">Valor Fixo Total</SelectItem>
                    <SelectItem value="Variável">Variável (por Cliente)</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex gap-2">
                  <Input
                    className="bg-white"
                    type="number"
                    step="0.01"
                    placeholder={newCost.type === 'Variável' ? 'R$ / cliente' : 'R$ total'}
                    value={newCost.cost}
                    onChange={(e) => setNewCost({ ...newCost, cost: e.target.value })}
                  />
                  <Button
                    onClick={handleAddCost}
                    className="shrink-0"
                    aria-label="Adicionar gasto adicional"
                    title="Adicionar gasto adicional"
                  >
                    <PlusCircle className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* MODAL UNIFICADO DE PAGAMENTO / AGENDAMENTO / EDIÇÃO DE CUSTO (CORRIGE BUG DE .name/.description!) */}
      <Dialog open={dialogMode !== null} onOpenChange={(open) => !open && setDialogMode(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>
              {dialogMode === 'pay'
                ? 'Registrar Pagamento Efetuado'
                : dialogMode === 'schedule'
                  ? 'Agendar Vencimento Futuro'
                  : 'Editar Valor do Custo'}
            </DialogTitle>
            <DialogDescription>
              Item: <strong>{activeTarget?.label}</strong>
            </DialogDescription>
          </DialogHeader>

          {dialogMode === 'edit' ? (
            <div className="space-y-4 py-2">
              {activeTarget?.itemType === 'otherCost' && (
                <div className="space-y-1.5">
                  <Label>Tipo</Label>
                  <Select
                    value={editIsVar ? 'Variável' : 'Fixo'}
                    onValueChange={(v) => setEditIsVar(v === 'Variável')}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Fixo">Valor Fixo Total</SelectItem>
                      <SelectItem value="Variável">Variável (por Cliente)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label>{editIsVar ? 'Valor por Cliente (R$)' : 'Valor Total (R$)'}</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                />
              </div>
              {activeTarget?.itemType === 'partner' && (
                <div className="space-y-1.5">
                  <Label>Ônibus Vinculado</Label>
                  <Select value={editBusId} onValueChange={setEditBusId}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem vínculo</SelectItem>
                      {(trip.buses || []).map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button className="w-full" onClick={handleSaveEditCost}>
                Salvar Alteração
              </Button>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label>Valor (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0,00"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{dialogMode === 'schedule' ? 'Data de Vencimento' : 'Data do Pagamento'}</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        'w-full justify-start text-left font-normal',
                        !payDate && 'text-muted-foreground'
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {payDate ? format(payDate, 'PPP', { locale: ptBR }) : 'Escolha uma data'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={payDate}
                      onSelect={setPayDate}
                      locale={ptBR}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <Button
                className="w-full"
                onClick={() => handleConfirmPaymentOrSchedule(dialogMode === 'schedule')}
              >
                {dialogMode === 'schedule' ? 'Salvar Agendamento' : 'Confirmar Pagamento'}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
