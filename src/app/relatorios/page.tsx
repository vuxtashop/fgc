
"use client"

import { useMemo, useState, useEffect } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer, Pie, PieChart, Cell, Line, LineChart, Tooltip } from "recharts";
import { getTrips, getClients } from "@/lib/firebase/firestore";
import type { Trip, Client } from "@/lib/types";
import { Loader2, TrendingUp, Users, DollarSign, Target } from "lucide-react";
import { differenceInYears, parse, getYear } from 'date-fns';
import { formatCurrency, getClientTotalValue } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

export default function RelatoriosPage() {
    const [trips, setTrips] = useState<Trip[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedYear, setSelectedYear] = useState<string>(() => {
        const cur = new Date().getFullYear();
        return cur >= 2026 ? cur.toString() : "2026";
    });

    useEffect(() => {
        async function fetchData() {
            setIsLoading(true);
            try {
                const [tripsData, clientsData] = await Promise.all([getTrips(), getClients()]);
                setTrips(tripsData);
                setClients(clientsData);
            } catch (error) {
                console.error("Failed to fetch report data:", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchData();
    }, []);

    const availableYears = useMemo(() => {
        const years = new Set<number>();
        trips.forEach(t => {
            const y = getYear(new Date(t.startDate));
            if (y >= 2026) years.add(y);
        });
        // Always include 2026 as a starting point for the new data era
        years.add(2026);
        const cur = new Date().getFullYear();
        if (cur > 2026) years.add(cur);
        
        return Array.from(years).sort((a, b) => b - a);
    }, [trips]);

    const filteredTrips = useMemo(() => {
        return trips.filter(t => {
            const y = getYear(new Date(t.startDate));
            return y >= 2026 && y.toString() === selectedYear;
        });
    }, [trips, selectedYear]);

    // Cálculo de Lucro por Viagem
    const profitData = useMemo(() => {
        return filteredTrips.map(t => {
            const revenue = t.clients
                .filter(c => c.reservationStatus === 'Confirmado' || !c.reservationStatus)
                .reduce((acc, c) => acc + getClientTotalValue(c, t), 0);
            
            const confirmedCount = t.clients.filter(c => 
                !c.isCourtesy && 
                (c.reservationStatus === 'Confirmado' || c.reservationStatus === 'Reservado' || !c.reservationStatus)
            ).length;

            const totalHotelCost = t.clients
                .filter(c => !c.isCourtesy && (c.reservationStatus === 'Confirmado' || c.reservationStatus === 'Reservado' || !c.reservationStatus))
                .reduce((acc, c) => acc + (c.hotelValue !== undefined ? Number(c.hotelValue) : Number(t.hotelValue || 0)), 0);
                
            const partnerCosts = (t.partners || []).reduce((acc, p) => acc + p.cost, 0);
            
            const otherCosts = (t.otherCosts || []).reduce((acc, c) => {
                const val = c.isVariable ? (c.unitValue || 0) * confirmedCount : c.cost;
                return acc + val;
            }, 0);

            const totalCost = totalHotelCost + partnerCosts + otherCosts;
            const profit = revenue - totalCost;

            return {
                name: t.title,
                lucro: profit,
                receita: revenue,
                custo: totalCost
            };
        }).sort((a, b) => b.lucro - a.lucro);
    }, [filteredTrips]);

    // Cálculo de Aderência (Ocupação)
    const adherenceData = useMemo(() => {
        return filteredTrips.map(t => {
            const confirmed = t.clients.filter(c => !c.reservationStatus || c.reservationStatus === 'Confirmado' || c.reservationStatus === 'Reservado').length;
            
            // Priority: Sum of bus capacities > maxReservations > 44
            let capacity = 0;
            if (t.buses && t.buses.length > 0) {
                capacity = t.buses.reduce((sum, b) => sum + b.capacity, 0);
            } else {
                capacity = t.maxReservations || 44;
            }
            
            const percentage = capacity > 0 ? Math.min(100, Math.round((confirmed / capacity) * 100)) : 0;

            return {
                name: t.title,
                porcentagem: percentage,
                passageiros: confirmed,
                capacidade: capacity
            };
        }).sort((a, b) => b.porcentagem - a.porcentagem);
    }, [filteredTrips]);

    const clientDemographicsData = useMemo(() => {
        if (!clients || clients.length === 0) return [];
        const ageGroups = {
            '18-25 anos': 0,
            '26-35 anos': 0,
            '36-45 anos': 0,
            '45+ anos': 0,
        };

        clients.forEach(client => {
            try {
                if (!client.birthDate) return;
                const birthDate = parse(client.birthDate, 'dd/MM/yyyy', new Date());
                 if (isNaN(birthDate.getTime())) return;
                const age = differenceInYears(new Date(), birthDate);
                if (age >= 18 && age <= 25) ageGroups['18-25 anos']++;
                else if (age >= 26 && age <= 35) ageGroups['26-35 anos']++;
                else if (age >= 36 && age <= 45) ageGroups['36-45 anos']++;
                else if (age > 45) ageGroups['45+ anos']++;
            } catch (e) {
                // Ignore parse errors
            }
        });

        return Object.entries(ageGroups).map(([name, value]) => ({ name, value })).filter(d => d.value > 0);
    }, [clients]);

    const totalProfitYear = useMemo(() => profitData.reduce((acc, curr) => acc + curr.lucro, 0), [profitData]);
    const averageAdherence = useMemo(() => {
        if (adherenceData.length === 0) return 0;
        return Math.round(adherenceData.reduce((acc, curr) => acc + curr.porcentagem, 0) / adherenceData.length);
    }, [adherenceData]);
    
    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-full w-full">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        );
    }

    return (
        <>
            <PageHeader 
                title="Relatórios Estratégicos"
                description="Performance financeira e engajamento (Dados a partir de 2026)."
            >
                <div className="flex items-center gap-2 bg-background border rounded-md px-3 py-1 shadow-sm">
                    <span className="text-xs font-bold uppercase text-muted-foreground">Ano de Referência:</span>
                    <Select value={selectedYear} onValueChange={setSelectedYear}>
                        <SelectTrigger className="w-[100px] border-none shadow-none focus:ring-0 h-8 font-bold">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {availableYears.map(year => (
                                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </PageHeader>

            {/* Top Metrics */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
                <Card className="bg-primary/5 border-primary/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Lucro Total ({selectedYear})</CardTitle>
                        <DollarSign className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-primary">{formatCurrency(totalProfitYear)}</div>
                        <p className="text-xs text-muted-foreground mt-1">Soma de todas as margens líquidas</p>
                    </CardContent>
                </Card>
                <Card className="bg-accent/5 border-accent/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Média de Aderência</CardTitle>
                        <Target className="h-4 w-4 text-accent" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-accent">{averageAdherence}%</div>
                        <p className="text-xs text-muted-foreground mt-1">Ocupação real dos veículos</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Viagens no Ano</CardTitle>
                        <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{filteredTrips.length}</div>
                        <p className="text-xs text-muted-foreground mt-1">Expedições filtradas</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Clientes Ativos</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{clients.length}</div>
                        <p className="text-xs text-muted-foreground mt-1">Base total de passageiros</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2">
                {/* GRÁFICO DE LUCRO */}
                <Card className="shadow-md">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <DollarSign className="h-5 w-5 text-green-600" />
                            Lucratividade por Viagem
                        </CardTitle>
                        <CardDescription>Margem líquida real após dedução de todos os custos operacionais.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="h-[350px] w-full mt-4">
                            {profitData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                     <BarChart data={profitData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                                        <XAxis type="number" tickFormatter={(value) => `R$${value / 1000}k`} />
                                        <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 10 }} />
                                        <Tooltip 
                                            formatter={(value: any) => formatCurrency(Number(value))}
                                            contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
                                        />
                                        <Bar dataKey="lucro" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                                    </BarChart>
                                 </ResponsiveContainer>
                            ) : (
                                <div className="flex h-full items-center justify-center text-muted-foreground italic border-2 border-dashed rounded-lg">
                                    <p>Nenhum dado financeiro disponível para {selectedYear}.</p>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* GRÁFICO DE ADERÊNCIA */}
                <Card className="shadow-md">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Target className="h-5 w-5 text-blue-600" />
                            Aderência das Viagens
                        </CardTitle>
                        <CardDescription>% de ocupação baseada na capacidade dos ônibus configurados.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="h-[350px] w-full mt-4">
                            {adherenceData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={adherenceData} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="name" angle={-45} textAnchor="end" interval={0} height={80} tick={{ fontSize: 10 }} />
                                        <YAxis tickFormatter={(v) => `${v}%`} />
                                        <Tooltip 
                                            formatter={(value: any, name: any, props: any) => {
                                                const { passageiros, capacidade } = props.payload;
                                                return [`${value}% (${passageiros}/${capacidade} ocupados)`, 'Aderência'];
                                            }}
                                            contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
                                        />
                                        <Bar dataKey="porcentagem" radius={[4, 4, 0, 0]}>
                                            {adherenceData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.porcentagem >= 90 ? 'hsl(var(--accent))' : entry.porcentagem >= 70 ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="flex h-full items-center justify-center text-muted-foreground italic border-2 border-dashed rounded-lg">
                                    <p>Nenhum dado de ocupação disponível para {selectedYear}.</p>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* PERFIL DEMOGRÁFICO */}
                <Card className="shadow-md lg:col-span-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Users className="h-5 w-5 text-purple-600" />
                            Perfil Demográfico dos Passageiros
                        </CardTitle>
                        <CardDescription>Distribuição de idade de toda a base de clientes cadastrada.</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col md:flex-row items-center justify-around">
                         <div className="h-[300px] w-full md:w-1/2">
                           {clientDemographicsData.length > 0 ? (
                            <ResponsiveContainer>
                                <PieChart>
                                    <Pie
                                        data={clientDemographicsData}
                                        cx="50%"
                                        cy="50%"
                                        labelLine={true}
                                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                                        outerRadius={100}
                                        dataKey="value"
                                        stroke="hsl(var(--background))"
                                        strokeWidth={2}
                                    >
                                        {clientDemographicsData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                            ) : (
                                <div className="flex h-full items-center justify-center text-muted-foreground italic">
                                    <p>Cadastre datas de nascimento nos clientes para ver o perfil.</p>
                                </div>
                            )}
                        </div>
                        <div className="space-y-4 md:w-1/3 w-full p-4 bg-muted/20 rounded-lg">
                            <h4 className="font-bold text-sm uppercase text-muted-foreground">Legenda e Insights</h4>
                            {clientDemographicsData.map((d, i) => (
                                <div key={i} className="flex items-center justify-between text-sm">
                                    <div className="flex items-center gap-2">
                                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                                        <span>{d.name}</span>
                                    </div>
                                    <span className="font-bold">{d.value} passageiros</span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </>
    )
}
