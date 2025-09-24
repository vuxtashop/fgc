
"use client"

import type { Trip, TripPartner, OtherCost } from "@/lib/types"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { useToast } from "@/hooks/use-toast"
import { Edit, PlusCircle, Trash2 } from "lucide-react"
import { useState } from "react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { EditTripForm } from "./edit-trip-form"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { getClientTotalValue } from "@/lib/utils"

interface TripDetailsProps {
  trip: Trip
  onTripUpdate: (updatedTrip: Partial<Omit<Trip, 'id'>>) => Promise<void>;
}

export function TripDetails({ trip, onTripUpdate }: TripDetailsProps) {
  const { toast } = useToast()
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  // States for adding new items
  const [newPartner, setNewPartner] = useState({ name: '', type: 'Outro' as TripPartner['type'], cost: '' });
  const [newCost, setNewCost] = useState({ description: '', cost: '' });

  const handleAddPartner = () => {
    if (!newPartner.name || !newPartner.cost) {
        toast({ title: "Erro", description: "Preencha o nome e o custo do parceiro.", variant: "destructive" });
        return;
    }
    const partnerToAdd: TripPartner = {
        id: `p-${Date.now()}`,
        name: newPartner.name,
        type: newPartner.type,
        cost: parseFloat(newPartner.cost),
    };
    const updatedPartners = [...trip.partners, partnerToAdd];
    onTripUpdate({ partners: updatedPartners });
    setNewPartner({ name: '', type: 'Outro', cost: '' });
    toast({ title: "Sucesso", description: "Parceiro adicionado." });
  }
  
  const handleRemovePartner = (id: string) => {
    const updatedPartners = trip.partners.filter(p => p.id !== id);
    onTripUpdate({ partners: updatedPartners });
  }

  const handleAddCost = () => {
    if (!newCost.description || !newCost.cost) {
        toast({ title: "Erro", description: "Preencha a descrição e o custo.", variant: "destructive" });
        return;
    }
    const costToAdd: OtherCost = {
        id: `c-${Date.now()}`,
        description: newCost.description,
        cost: parseFloat(newCost.cost),
    };
    const updatedOtherCosts = [...trip.otherCosts, costToAdd];
    onTripUpdate({ otherCosts: updatedOtherCosts });
    setNewCost({ description: '', cost: '' });
    toast({ title: "Sucesso", description: "Custo adicional adicionado." });
  }

  const handleRemoveCost = (id: string) => {
    const updatedOtherCosts = trip.otherCosts.filter(c => c.id !== id);
    onTripUpdate({ otherCosts: updatedOtherCosts });
  }
  
  const handleSaveTripChanges = async (updatedTripData: Partial<Omit<Trip, 'id'>>) => {
    await onTripUpdate(updatedTripData);
    setIsEditDialogOpen(false);
  }

  const totalPartnerCost = trip.partners.reduce((sum, p) => sum + p.cost, 0);
  const totalOtherCost = trip.otherCosts.reduce((sum, c) => sum + c.cost, 0);
  const totalCost = totalPartnerCost + totalOtherCost;

  const estimatedRevenue = trip.clients.reduce((sum, client) => {
    return sum + getClientTotalValue(client, trip);
  }, 0);

  const totalReceived = trip.clients.reduce((sum, client) => {
    const clientTotalPaid = client.payments?.reduce((acc, p) => acc + p.amount, 0) || 0;
    return sum + clientTotalPaid;
  }, 0);
  
  const estimatedProfit = estimatedRevenue - totalCost;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Custos da Viagem</CardTitle>
                    <CardDescription>Gerencie os parceiros e custos associados a esta viagem.</CardDescription>
                </CardHeader>
                <CardContent>
                    {/* Partners */}
                    <div className="space-y-4">
                        <h3 className="font-semibold">Parceiros</h3>
                        {trip.partners.map(partner => (
                            <div key={partner.id} className="flex items-center gap-4 p-2 rounded-md border">
                                <div className="flex-1">
                                    <p className="font-medium">{partner.name} <span className="text-sm text-muted-foreground">({partner.type})</span></p>
                                    <p className="text-sm text-green-600">R$ {partner.cost.toFixed(2)}</p>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => handleRemovePartner(partner.id)}>
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                            </div>
                        ))}
                        <div className="flex flex-col md:flex-row items-end gap-2 p-2 rounded-md border border-dashed">
                             <div className="grid grid-cols-1 md:grid-cols-3 gap-2 flex-1 w-full">
                                <Input placeholder="Nome do Parceiro" value={newPartner.name} onChange={e => setNewPartner({...newPartner, name: e.target.value})} />
                                <Select value={newPartner.type} onValueChange={(v: TripPartner['type']) => setNewPartner({...newPartner, type: v})}>
                                    <SelectTrigger><SelectValue placeholder="Tipo" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Transporte">Transporte</SelectItem>
                                        <SelectItem value="Hospedagem">Hospedagem</SelectItem>
                                        <SelectItem value="Alimentação">Alimentação</SelectItem>
                                        <SelectItem value="Passeio">Passeio</SelectItem>
                                        <SelectItem value="Outro">Outro</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Input type="number" placeholder="Custo (R$)" value={newPartner.cost} onChange={e => setNewPartner({...newPartner, cost: e.target.value})} />
                             </div>
                            <Button size="sm" onClick={handleAddPartner}><PlusCircle className="mr-2 h-4 w-4" /> Adicionar</Button>
                        </div>
                    </div>
                    <Separator className="my-6" />
                     {/* Other Costs */}
                     <div className="space-y-4">
                        <h3 className="font-semibold">Outros Custos</h3>
                         {trip.otherCosts.map(cost => (
                            <div key={cost.id} className="flex items-center gap-4 p-2 rounded-md border">
                                <div className="flex-1">
                                    <p className="font-medium">{cost.description}</p>
                                    <p className="text-sm text-green-600">R$ {cost.cost.toFixed(2)}</p>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => handleRemoveCost(cost.id)}>
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                            </div>
                        ))}
                        <div className="flex flex-col md:flex-row items-end gap-2 p-2 rounded-md border border-dashed">
                            <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-2 flex-1 w-full">
                                <Input placeholder="Descrição do Custo" value={newCost.description} onChange={e => setNewCost({...newCost, description: e.target.value})} />
                                <Input type="number" placeholder="Custo (R$)" value={newCost.cost} onChange={e => setNewCost({...newCost, cost: e.target.value})} />
                            </div>
                            <Button size="sm" onClick={handleAddCost}><PlusCircle className="mr-2 h-4 w-4" /> Adicionar</Button>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
        <div className="space-y-6">
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <Card>
                    <CardHeader className="flex-row items-start justify-between">
                        <div>
                            <CardTitle>Informações Gerais</CardTitle>
                        </div>
                        <DialogTrigger asChild>
                             <Button variant="outline" size="icon" className="h-8 w-8">
                                <Edit className="h-4 w-4" />
                                <span className="sr-only">Editar Viagem</span>
                            </Button>
                        </DialogTrigger>
                    </CardHeader>
                    <CardContent className="space-y-4 text-sm">
                        <p><strong>Destino:</strong> {trip.destination}</p>
                        <p><strong>Período:</strong> {format(new Date(trip.startDate), "PPP", { locale: ptBR })} a {format(new Date(trip.endDate), "PPP", { locale: ptBR })}</p>
                        <p><strong>Valor por pessoa (Inteira):</strong> R$ {trip.estimatedValue.toFixed(2)}</p>
                        <p><strong>Valor por pessoa (Meia):</strong> R$ {trip.halfPriceValue?.toFixed(2) || 'N/A'}</p>
                        <p><strong>Reservas:</strong> {trip.clients.length} / {trip.maxReservations}</p>
                    </CardContent>
                </Card>
                 <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Editar Viagem</DialogTitle>
                    </DialogHeader>
                    <EditTripForm trip={trip} onSave={handleSaveTripChanges} />
                </DialogContent>
            </Dialog>
            <Card>
                <CardHeader>
                    <CardTitle>Resumo Financeiro</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                     <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Valor Recebido</span>
                        <span className="font-medium text-blue-600">R$ {totalReceived.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Receita Estimada</span>
                        <span className="font-medium">R$ {estimatedRevenue.toFixed(2)}</span>
                    </div>
                     <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Custo Total</span>
                        <span className="font-medium text-red-600">- R$ {totalCost.toFixed(2)}</span>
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
        </div>
    </div>
  )
}
