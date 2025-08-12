"use client"

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer, Pie, PieChart, Cell } from "recharts";

const salesByTripData = [
  { name: 'Serras Gaúchas', sales: 45000 },
  { name: 'Porto de Galinhas', sales: 58000 },
  { name: 'Amazônia', sales: 32000 },
  { name: 'Cidades Históricas', sales: 25000 },
  { name: 'Jalapão', sales: 49000 },
];

const clientDemographicsData = [
  { name: '18-25 anos', value: 400 },
  { name: '26-35 anos', value: 300 },
  { name: '36-45 anos', value: 300 },
  { name: '45+ anos', value: 200 },
];

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))'];


export default function RelatoriosPage() {
    return (
        <>
            <PageHeader 
                title="Relatórios"
                description="Visualize relatórios de performance, vendas e financeiros."
            />
            <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Vendas por Viagem</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ChartContainer config={{}} className="h-[300px] w-full">
                             <BarChart data={salesByTripData} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} angle={-30} textAnchor="end" height={80} />
                                <YAxis tickFormatter={(value) => `R$${Number(value) / 1000}k`} />
                                <ChartTooltip 
                                    cursor={false} 
                                    content={<ChartTooltipContent 
                                        formatter={(value) => `R$ ${Number(value).toLocaleString('pt-BR')}`}
                                        labelClassName="font-bold"
                                        className="text-sm" 
                                    />} 
                                />
                                <Bar dataKey="sales" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ChartContainer>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Perfil Demográfico dos Clientes</CardTitle>
                    </CardHeader>
                    <CardContent>
                         <ChartContainer config={{}} className="h-[300px] w-full">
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
                        </ChartContainer>
                    </CardContent>
                </Card>
            </div>
        </>
    )
}
