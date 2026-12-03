'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Accessibility,
  ArrowLeftRight,
  Bus as BusIcon,
  Lock,
  PlusCircle,
  Printer,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  Edit2,
  X,
} from 'lucide-react';
import type { Bus, BusSeatLayout, Trip, TripClient } from '@/lib/types';
import {
  buildBusSeatMap,
  calculateAge,
  getRowSeatNumbers,
  GROUP_COLOR_STYLES,
  isConfirmedStatus,
} from '@/lib/trip-calculations';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface BusSeatPlannerProps {
  trip: Trip;
  onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
}

export function BusSeatPlanner({ trip, onTripUpdate }: BusSeatPlannerProps) {
  const { toast } = useToast();
  const buses = useMemo(() => trip.buses || [], [trip.buses]);

  const [activeBusId, setActiveBusId] = useState<string>(buses[0]?.id || '');
  const [isBusDialogOpen, setIsBusDialogOpen] = useState(false);
  const [editingBus, setEditingBus] = useState<Bus | null>(null);
  const [busForm, setBusForm] = useState<{
    name: string;
    capacity: string;
    seatLayout: BusSeatLayout;
    notes: string;
  }>({
    name: '',
    capacity: '46',
    seatLayout: 'standard',
    notes: '',
  });

  // Modo de clique rápido: selecionar passageiro da fila ou clicar assento para trocar
  const [selectedForPlacementId, setSelectedForPlacementId] = useState<string | null>(null);
  const [swapSourceSeat, setSwapSourceSeat] = useState<{ seatNum: number; client: TripClient } | null>(
    null
  );
  const [seatPickerSeatNum, setSeatPickerSeatNum] = useState<number | null>(null);

  const selectedBus = useMemo(() => {
    if (!buses.length) return null;
    return buses.find((b) => b.id === activeBusId) || buses[0];
  }, [buses, activeBusId]);

  const busData = useMemo(() => {
    if (!selectedBus) return null;
    return buildBusSeatMap(selectedBus, trip.clients || [], { includeReserved: false });
  }, [selectedBus, trip.clients]);

  // Passageiros confirmados sem ônibus atribuído
  const unassignedPassengers = useMemo(() => {
    return (trip.clients || []).filter(
      (c) => !c.busId && isConfirmedStatus(c.reservationStatus)
    );
  }, [trip.clients]);

  const openAddBusDialog = () => {
    setEditingBus(null);
    setBusForm({
      name: `Ônibus 0${buses.length + 1}`,
      capacity: '46',
      seatLayout: 'standard',
      notes: '',
    });
    setIsBusDialogOpen(true);
  };

  const openEditBusDialog = (bus: Bus) => {
    setEditingBus(bus);
    setBusForm({
      name: bus.name,
      capacity: String(bus.capacity),
      seatLayout: bus.seatLayout || 'standard',
      notes: bus.notes || '',
    });
    setIsBusDialogOpen(true);
  };

  const handleSaveBus = async () => {
    const cap = parseInt(busForm.capacity, 10);
    if (!busForm.name.trim() || isNaN(cap) || cap < 1) {
      toast({ title: 'Preencha nome e capacidade válidos', variant: 'destructive' });
      return;
    }

    if (editingBus) {
      const updated = buses.map((b) =>
        b.id === editingBus.id
          ? {
              ...b,
              name: busForm.name.trim(),
              capacity: cap,
              seatLayout: busForm.seatLayout,
              notes: busForm.notes.trim() || undefined,
            }
          : b
      );
      await onTripUpdate({ buses: updated });
      toast({ title: 'Veículo atualizado' });
    } else {
      const newBus: Bus = {
        id: `bus-${Date.now()}`,
        name: busForm.name.trim(),
        capacity: cap,
        seatLayout: busForm.seatLayout,
        notes: busForm.notes.trim() || undefined,
      };
      await onTripUpdate({ buses: [...buses, newBus] });
      setActiveBusId(newBus.id);
      toast({ title: 'Veículo adicionado', description: `${newBus.name} (${cap} lugares)` });
    }
    setIsBusDialogOpen(false);
  };

  const handleRemoveBus = async (busId: string) => {
    const hasClients = (trip.clients || []).some((c) => c.busId === busId);
    if (hasClients) {
      toast({
        title: 'Veículo com passageiros',
        description: 'Transfira ou remova os passageiros deste ônibus antes de excluí-lo.',
        variant: 'destructive',
      });
      return;
    }
    const updated = buses.filter((b) => b.id !== busId);
    await onTripUpdate({ buses: updated });
    if (activeBusId === busId) setActiveBusId(updated[0]?.id || '');
    toast({ title: 'Veículo removido' });
  };

  // Coloca um passageiro em um assento específico (e no ônibus selecionado)
  const assignPassengerToSeat = async (clientId: string, busId: string, seatNumber: number) => {
    const occupant = (trip.clients || []).find(
      (c) => c.busId === busId && c.seatNumber === seatNumber && c.id !== clientId
    );
    const movingClient = (trip.clients || []).find((c) => c.id === clientId);
    if (!movingClient) return;

    const updatedClients = (trip.clients || []).map((c) => {
      if (c.id === clientId) {
        return { ...c, busId, seatNumber };
      }
      // Se havia alguém nesse assento fixo, troca de lugar com o assento anterior de quem chegou
      if (occupant && c.id === occupant.id) {
        return {
          ...c,
          busId: movingClient.busId || busId,
          seatNumber: movingClient.seatNumber,
        };
      }
      return c;
    });

    await onTripUpdate({ clients: updatedClients });
    setSelectedForPlacementId(null);
    setSwapSourceSeat(null);
    setSeatPickerSeatNum(null);
    toast({
      title: occupant ? 'Assentos trocados!' : `Poltrona ${seatNumber} definida`,
      description: occupant
        ? `${movingClient.name} ↔ ${occupant.name}`
        : `${movingClient.name} fixado na poltrona ${seatNumber}.`,
    });
  };

  const clearFixedSeat = async (clientId: string) => {
    const updatedClients = (trip.clients || []).map((c) =>
      c.id === clientId ? { ...c, seatNumber: undefined } : c
    );
    await onTripUpdate({ clients: updatedClients });
    setSwapSourceSeat(null);
    toast({ title: 'Poltrona destravada', description: 'Voltou para alocação automática.' });
  };

  const movePassengerToBus = async (clientId: string, targetBusId: string) => {
    const updatedClients = (trip.clients || []).map((c) =>
      c.id === clientId
        ? { ...c, busId: targetBusId === 'unassigned' ? undefined : targetBusId, seatNumber: undefined }
        : c
    );
    await onTripUpdate({ clients: updatedClients });
    setSwapSourceSeat(null);
    toast({ title: 'Passageiro transferido de veículo' });
  };

  // Fixa todas as posições geradas pela alocação inteligente (famílias juntas + PCD na frente)
  const handleAutoLockSeats = async () => {
    if (!selectedBus || !busData) return;

    const seatByClientId = new Map<string, number>();
    busData.seatMap.forEach((client, idx) => {
      if (client) seatByClientId.set(client.id, idx + 1);
    });

    const updatedClients = (trip.clients || []).map((c) => {
      const assigned = seatByClientId.get(c.id);
      if (assigned !== undefined) {
        return { ...c, seatNumber: assigned };
      }
      return c;
    });

    await onTripUpdate({ clients: updatedClients });
    toast({
      title: 'Mapa fixado com sucesso!',
      description: `Poltronas do ${selectedBus.name} gravadas respeitando grupos, famílias e prioridades.`,
    });
  };

  const handleClearAllFixedSeats = async () => {
    if (!selectedBus) return;
    const updatedClients = (trip.clients || []).map((c) =>
      c.busId === selectedBus.id ? { ...c, seatNumber: undefined } : c
    );
    await onTripUpdate({ clients: updatedClients });
    toast({
      title: 'Assentos liberados',
      description: `Todas as poltronas do ${selectedBus.name} voltaram ao modo automático inteligente.`,
    });
  };

  const handleSeatClick = async (seatNum: number, occupant?: TripClient) => {
    if (!selectedBus) return;

    // 1. Se o usuário clicou antes num passageiro sem ônibus para posicioná-lo
    if (selectedForPlacementId) {
      await assignPassengerToSeat(selectedForPlacementId, selectedBus.id, seatNum);
      return;
    }

    // 2. Se estamos em modo de troca (swap)
    if (swapSourceSeat) {
      if (swapSourceSeat.seatNum === seatNum) {
        setSwapSourceSeat(null);
        return;
      }
      await assignPassengerToSeat(swapSourceSeat.client.id, selectedBus.id, seatNum);
      return;
    }

    // 3. Se o assento está ocupado -> seleciona para trocar ou gerenciar
    if (occupant) {
      setSwapSourceSeat({ seatNum, client: occupant });
      return;
    }

    // 4. Se o assento está vazio -> abre seletor rápido de passageiro para sentar ali
    setSeatPickerSeatNum(seatNum);
  };

  const layout: BusSeatLayout = selectedBus?.seatLayout || trip.busSeatLayout || 'standard';
  const rowsCount = selectedBus ? Math.ceil(selectedBus.capacity / 4) : 0;

  return (
    <div className="space-y-6">
      {/* CABEÇALHO DA FROTA */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BusIcon className="h-5 w-5 text-primary" />
              Frota e Mapa Interativo de Poltronas
            </CardTitle>
            <CardDescription>
              Clique em um passageiro e depois em outra poltrona para trocar de lugar na hora. Famílias e grupos ficam juntos automaticamente.
            </CardDescription>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
            <Button variant="outline" size="sm" asChild className="whitespace-nowrap">
              <Link href={`/viagens/${trip.id}/lista-onibus`} target="_blank">
                <Printer className="mr-1.5 h-4 w-4 shrink-0" />
                Imprimir Mapa
              </Link>
            </Button>
            <Button size="sm" onClick={openAddBusDialog} className="whitespace-nowrap">
              <PlusCircle className="mr-1.5 h-4 w-4 shrink-0" />
              Adicionar Ônibus
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {buses.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {buses.map((bus) => {
                const occupied = (trip.clients || []).filter(
                  (c) => c.busId === bus.id && isConfirmedStatus(c.reservationStatus)
                ).length;
                const pct = bus.capacity > 0 ? Math.min(100, Math.round((occupied / bus.capacity) * 100)) : 0;
                const isSelected = selectedBus?.id === bus.id;

                return (
                  <div
                    key={bus.id}
                    onClick={() => {
                      setActiveBusId(bus.id);
                      setSwapSourceSeat(null);
                    }}
                    className={cn(
                      'cursor-pointer rounded-xl border-2 p-4 transition-all',
                      isSelected
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">{bus.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {bus.capacity} lugares •{' '}
                          {bus.seatLayout === 'sequential' ? 'Numeração 1-2 | 3-4' : 'Padrão 1-2 | 4-3'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-primary"
                          onClick={() => openEditBusDialog(bus)}
                          aria-label={`Editar ${bus.name}`}
                          title={`Editar ${bus.name}`}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remover {bus.name}?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Só é possível excluir veículos sem passageiros vinculados.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleRemoveBus(bus.id)}
                                className="bg-destructive text-destructive-foreground"
                              >
                                Remover
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-muted-foreground">Confirmados</span>
                        <span className="tabular-nums">
                          {occupied} / {bus.capacity} ({pct}%)
                        </span>
                      </div>
                      <Progress value={pct} className="h-2" />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border-2 border-dashed py-10 text-center">
              <BusIcon className="mx-auto mb-3 h-10 w-10 text-muted-foreground/30" />
              <p className="font-semibold text-slate-700">Nenhum ônibus cadastrado nesta viagem</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Adicione o primeiro veículo (ex: 46 lugares) para organizar os assentos visualmente.
              </p>
              <Button className="mt-4" onClick={openAddBusDialog}>
                <PlusCircle className="mr-1.5 h-4 w-4" /> Criar Ônibus 01
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* MAPA VISUAL + PAINEL LATERAL DE AÇÃO */}
      {selectedBus && busData && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Coluna Esquerda: Controles & Passageiros sem ônibus */}
          <div className="space-y-4 lg:col-span-4">
            {/* Barra de contexto ativa (Troca ou Posicionamento) */}
            {swapSourceSeat && (
              <div className="rounded-xl border-2 border-primary bg-primary/5 p-4 space-y-3 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge className="mb-1 bg-primary">Poltrona {swapSourceSeat.seatNum}</Badge>
                    <p className="font-bold text-slate-900">{swapSourceSeat.client.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Clique em <strong>qualquer outra poltrona</strong> do mapa para mover ou trocar de lugar!
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setSwapSourceSeat(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {swapSourceSeat.client.seatNumber ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs bg-white"
                      onClick={() => clearFixedSeat(swapSourceSeat.client.id)}
                    >
                      <Unlock className="mr-1.5 h-3.5 w-3.5" />
                      Destravar (Auto)
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs bg-white"
                      onClick={() =>
                        assignPassengerToSeat(
                          swapSourceSeat.client.id,
                          selectedBus.id,
                          swapSourceSeat.seatNum
                        )
                      }
                    >
                      <Lock className="mr-1.5 h-3.5 w-3.5" />
                      Fixar nesta poltrona
                    </Button>
                  )}

                  {buses.length > 1 && (
                    <Select
                      value={swapSourceSeat.client.busId || 'unassigned'}
                      onValueChange={(val) => movePassengerToBus(swapSourceSeat.client.id, val)}
                    >
                      <SelectTrigger className="h-8 w-[160px] text-xs bg-white">
                        <SelectValue placeholder="Trocar ônibus" />
                      </SelectTrigger>
                      <SelectContent>
                        {buses.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            Mover p/ {b.name}
                          </SelectItem>
                        ))}
                        <SelectItem value="unassigned">Remover do ônibus</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            )}

            {selectedForPlacementId && (
              <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-4 flex items-center justify-between gap-2">
                <div className="text-sm">
                  <p className="font-bold text-emerald-900">
                    Clique em uma poltrona livre para sentar:
                  </p>
                  <p className="text-emerald-800">
                    {trip.clients.find((c) => c.id === selectedForPlacementId)?.name}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedForPlacementId(null)}
                >
                  Cancelar
                </Button>
              </div>
            )}

            {/* Ações inteligentes */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700">
                  Organização Rápida — {selectedBus.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                <Button
                  variant="default"
                  className="w-full justify-start"
                  onClick={handleAutoLockSeats}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  Fixar Mapa Inteligente (Famílias Juntas)
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start text-slate-700"
                  onClick={handleClearAllFixedSeats}
                >
                  <Unlock className="mr-2 h-4 w-4" />
                  Destravar Poltronas Fixas
                </Button>
                <div className="rounded-lg bg-slate-50 border p-3 text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-800">Como funciona a organização:</p>
                  <p>• PCD e idosos (75+) são priorizados nas primeiras fileiras.</p>
                  <p>• Passageiros com vínculo familiar ou mesma cor de grupo sentam lado a lado.</p>
                  <p>• Poltronas com cadeado <Lock className="inline h-3 w-3" /> ficam fixas.</p>
                </div>
              </CardContent>
            </Card>

            {/* Passageiros sem ônibus atribuído */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm font-bold">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-amber-600" />
                    Sem Ônibus ({unassignedPassengers.length})
                  </span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Clique no nome e depois na poltrona desejada.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {unassignedPassengers.length > 0 ? (
                  <ScrollArea className="max-h-72">
                    <div className="space-y-1.5 pr-2">
                      {unassignedPassengers.map((c) => {
                        const isPicked = selectedForPlacementId === c.id;
                        return (
                          <div
                            key={c.id}
                            onClick={() => {
                              setSwapSourceSeat(null);
                              setSelectedForPlacementId(isPicked ? null : c.id);
                            }}
                            className={cn(
                              'flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition-all',
                              isPicked
                                ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900'
                                : 'bg-white hover:border-primary hover:bg-slate-50'
                            )}
                          >
                            <span className="truncate pr-2">{c.name}</span>
                            <Badge variant={isPicked ? 'default' : 'outline'} className="shrink-0 text-[10px]">
                              {isPicked ? 'Escolha poltrona' : 'Alocar'}
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs font-medium text-emerald-800">
                    <UserCheck className="h-4 w-4 shrink-0" />
                    Todos os confirmados já têm ônibus atribuído!
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Coluna Direita: Desenho Visual do Ônibus */}
          <div className="lg:col-span-8">
            <div className="mx-auto max-w-2xl rounded-t-[3.5rem] rounded-b-2xl border-4 border-slate-300 bg-white p-5 sm:p-7 shadow-sm">
              {/* Frente / Motorista */}
              <div className="mb-6 flex items-center justify-between border-b-2 border-dashed border-slate-200 pb-4">
                <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5">
                  <BusIcon className="h-4 w-4 text-slate-600" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    Motorista / Frente
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-slate-900">{selectedBus.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {busData.busClients.length} / {selectedBus.capacity} ocupados
                  </p>
                </div>
              </div>

              {/* Fileiras de Poltronas */}
              <div className="space-y-2.5">
                {Array.from({ length: rowsCount }).map((_, rowIdx) => {
                  const [sLeftWin, sLeftAisle, sRightAisle, sRightWin] = getRowSeatNumbers(
                    rowIdx,
                    layout
                  );

                  const renderSeatTile = (seatNumber: number) => {
                    if (seatNumber > selectedBus.capacity) {
                      return <div key={seatNumber} className="flex-1" />;
                    }
                    const occupant = busData.seatMap[seatNumber - 1];
                    const isFixed = Boolean(occupant?.seatNumber && occupant.seatNumber === seatNumber);
                    const isSource = swapSourceSeat?.seatNum === seatNumber;
                    const groupStyle = occupant?.groupColor
                      ? GROUP_COLOR_STYLES[occupant.groupColor]
                      : null;
                    const age = occupant ? calculateAge(occupant.birthDate) : null;

                    return (
                      <button
                        type="button"
                        key={seatNumber}
                        onClick={() => handleSeatClick(seatNumber, occupant)}
                        className={cn(
                          'flex-1 min-h-[68px] rounded-xl border-2 p-2 text-left transition-all flex flex-col justify-between relative',
                          isSource
                            ? 'border-primary ring-2 ring-primary/30 bg-primary/10 scale-[1.02]'
                            : occupant
                              ? groupStyle
                                ? `${groupStyle.bg} ${groupStyle.border} hover:brightness-95`
                                : 'border-slate-300 bg-slate-50 hover:border-primary'
                              : selectedForPlacementId || swapSourceSeat
                                ? 'border-dashed border-emerald-400 bg-emerald-50/50 hover:bg-emerald-100/60'
                                : 'border-dashed border-slate-200 bg-white hover:border-slate-400'
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-extrabold tabular-nums text-slate-500">
                            {String(seatNumber).padStart(2, '0')}
                          </span>
                          <div className="flex items-center gap-1">
                            {occupant?.groupTag && (
                              <span
                                className={cn(
                                  'rounded px-1 text-[9px] font-extrabold',
                                  groupStyle ? `${groupStyle.text} bg-white/70` : 'bg-slate-200 text-slate-700'
                                )}
                              >
                                G{occupant.groupTag}
                              </span>
                            )}
                            {occupant?.hasDisability && (
                              <Accessibility className="h-3 w-3 text-blue-700" />
                            )}
                            {isFixed && <Lock className="h-2.5 w-2.5 text-primary" />}
                            {isSource && <ArrowLeftRight className="h-3 w-3 text-primary" />}
                          </div>
                        </div>

                        {occupant ? (
                          <div className="mt-1">
                            <p className="line-clamp-2 text-[11px] font-bold leading-tight text-slate-900">
                              {occupant.name}
                            </p>
                            {age !== null && (
                              <span className="text-[9px] font-medium text-slate-600">{age} anos</span>
                            )}
                          </div>
                        ) : (
                          <span className="my-auto text-center text-[10px] font-medium text-slate-400">
                            Livre
                          </span>
                        )}
                      </button>
                    );
                  };

                  return (
                    <div key={rowIdx} className="flex items-stretch gap-2 sm:gap-3">
                      <div className="flex flex-1 gap-1.5 sm:gap-2">
                        {renderSeatTile(sLeftWin)}
                        {renderSeatTile(sLeftAisle)}
                      </div>
                      <div className="flex w-6 sm:w-9 flex-col items-center justify-center">
                        <span className="text-[9px] font-bold text-slate-300">
                          {rowIdx + 1}
                        </span>
                      </div>
                      <div className="flex flex-1 gap-1.5 sm:gap-2">
                        {renderSeatTile(sRightAisle)}
                        {renderSeatTile(sRightWin)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CRIAR / EDITAR ÔNIBUS */}
      <Dialog open={isBusDialogOpen} onOpenChange={setIsBusDialogOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{editingBus ? 'Editar Veículo' : 'Adicionar Veículo'}</DialogTitle>
            <DialogDescription>
              Defina o nome, capacidade e padrão de numeração das poltronas.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Nome do Veículo</Label>
              <Input
                placeholder="Ex: Ônibus 01 - Leito"
                value={busForm.name}
                onChange={(e) => setBusForm({ ...busForm, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Capacidade (Lugares)</Label>
                <Input
                  type="number"
                  min={1}
                  max={80}
                  value={busForm.capacity}
                  onChange={(e) => setBusForm({ ...busForm, capacity: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Numeração</Label>
                <Select
                  value={busForm.seatLayout}
                  onValueChange={(v: BusSeatLayout) => setBusForm({ ...busForm, seatLayout: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">Padrão (1-2 | 4-3)</SelectItem>
                    <SelectItem value="sequential">Sequencial (1-2 | 3-4)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Observação (Opcional)</Label>
              <Input
                placeholder="Ex: Empresa, placa ou motorista"
                value={busForm.notes}
                onChange={(e) => setBusForm({ ...busForm, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsBusDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveBus}>Salvar Veículo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL ESCOLHER PASSAGEIRO PARA POLTRONA VAZIA */}
      <Dialog
        open={seatPickerSeatNum !== null}
        onOpenChange={(open) => !open && setSeatPickerSeatNum(null)}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Alocar na Poltrona {seatPickerSeatNum}</DialogTitle>
            <DialogDescription>
              Escolha qual passageiro confirmado deseja fixar nesta poltrona ({selectedBus?.name}).
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-72 pr-2">
            <div className="space-y-1.5">
              {(trip.clients || [])
                .filter((c) => isConfirmedStatus(c.reservationStatus))
                .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
                .map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() =>
                      selectedBus &&
                      seatPickerSeatNum !== null &&
                      assignPassengerToSeat(c.id, selectedBus.id, seatPickerSeatNum)
                    }
                    className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm hover:border-primary hover:bg-primary/5"
                  >
                    <span className="font-medium truncate pr-2">{c.name}</span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {c.seatNumber ? `Polt. ${c.seatNumber}` : c.busId ? 'Auto' : 'Sem ônibus'}
                    </span>
                  </button>
                ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}
