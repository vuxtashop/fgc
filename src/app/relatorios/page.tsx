
"use client"

import { useMemo, useState, useEffect } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer, Pie, PieChart, Cell } from "recharts";
import { getTrips, getClients } from "@/lib/firebase/firestore";
import type { Trip, Client } from "@/lib/types";
import { Loader2 } from "lucide-react";
import { differenceInYears, parse } from 'date-fns';
import { formatCurrency } from "@/lib/utils";

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))'];

export default function RelatoriosPage() {
    const [trips, setTrips] = useState<Trip[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [isLoading, setIsLoading] = useState(true);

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

    const salesByTripData = useMemo(() => {
        if (!trips) return [];
        return trips.map(trip => ({
            name: trip.title,
            sales: trip.clients.reduce((acc, client) => {
                const clientTotalPaid = client.payments?.reduce((pAcc, p) => pAcc + p.amount, 0) || 0;
                return acc + clientTotalPaid;
            }, 0)
        })).filter(trip => trip.sales > 0);
    }, [trips]);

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
                const birthDate = parse(client.birthDate, 'dd/MM/yyyy', new Date());
                 if (isNaN(birthDate.getTime())) {
                    throw new Error('Invalid date');
                }
                const age = differenceInYears(new Date(), birthDate);
                if (age >= 18 && age <= 25) ageGroups['18-25 anos']++;
                else if (age >= 26 && age <= 35) ageGroups['26-35 anos']++;
                else if (age >= 36 && age <= 45) ageGroups['36-45 anos']++;
                else if (age > 45) ageGroups['45+ anos']++;
            } catch (e) {
                console.warn(`Could not parse date for client ${client.id}: ${client.birthDate}`);
            }
        });

        return Object.entries(ageGroups).map(([name, value]) => ({ name, value }));
    }, [clients]);
    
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
                title="Relatórios"
                description="Visualize relatórios de performance, vendas e financeiros."
            />
            <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Receita por Viagem</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ChartContainer config={{}} className="h-[300px] w-full">
                            {salesByTripData.length > 0 ? (
                                <ResponsiveContainer>
                                     <BarChart data={salesByTripData} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} angle={-30} textAnchor="end" height={80} />
                                        <YAxis tickFormatter={(value) => `R$${Number(value) / 1000}k`} />
                                        <ChartTooltip 
                                            cursor={false} 
                                            content={<ChartTooltipContent 
                                                formatter={(value) => formatCurrency(Number(value))}
                                                labelClassName="font-bold"
                                                className="text-sm" 
                                            />} 
                                        />
                                        <Bar dataKey="sales" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                 </ResponsiveContainer>
                            ) : (
                                <div className="flex h-full items-center justify-center text-muted-foreground">
                                    <p>Nenhum dado de venda para exibir.</p>
                                </div>
                            )}
                        </ChartContainer>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Perfil Demográfico dos Clientes</CardTitle>
                    </CardHeader>
                    <CardContent>
                         <ChartContainer config={{}} className="h-[300px] w-full">
                           {clientDemographicsData.some(d => d.value > 0) ? (
                            <ResponsiveContainer>
                                <PieChart>
                                <ChartTooltip 
                                        cursor={false} 
                                        content={<ChartTooltipContent 
                                            hideLabel
                                            className="text-sm" 
                                        />} 
                                    />
                                    <Pie
                                        data={clientDemographicsData}
                                        cx="50%"
                                        cy="50%"
                                        labelLine={false}
                                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                                        outerRadius={100}
                                        fill="#8884d8"
                                        dataKey="value"
                                        stroke="hsl(var(--background))"
                                    >
                                        {clientDemographicsData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                </PieChart>
                            </ResponsiveContainer>
                            ) : (
                                <div className="flex h-full items-center justify-center text-muted-foreground">
                                    <p>Nenhum dado demográfico para exibir.</p>
                                </div>
                            )}
                        </ChartContainer>
                    </CardContent>
                </Card>
            </div>
        </>
    )
}
