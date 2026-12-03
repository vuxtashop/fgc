'use client';

import { useMemo, useState, useEffect } from 'react';
import { getYear } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DollarSign, Loader2, Target, TrendingUp, Users } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getTrips, getClients } from '@/lib/firebase/firestore';
import type { Trip, Client } from '@/lib/types';
import { calculateAge, computeTripSummary, safeParseDate } from '@/lib/trip-calculations';
import { formatCurrency } from '@/lib/utils';

const COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
  '#64748b',
];

export default function RelatoriosPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<string>('all');

  useEffect(() => {
    async function fetchData() {
      setIsLoading(true);
      try {
        const [tripsData, clientsData] = await Promise.all([getTrips(), getClients()]);
        setTrips(tripsData);
        setClients(clientsData);

        const years = tripsData
          .map((t) => safeParseDate(t.startDate))
          .filter((d): d is Date => d !== null)
          .map((d) => getYear(d));
        if (years.length > 0) {
          const latest = Math.max(...years);
          setSelectedYear(String(latest));
        }
      } catch (error) {
        console.error('Failed to fetch report data:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    trips.forEach((t) => {
      const d = safeParseDate(t.startDate);
      if (d) years.add(getYear(d));
    });
    years.add(new Date().getFullYear());
    return Array.from(years).sort((a, b) => b - a);
  }, [trips]);

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      if (t.status === 'Cancelada') return false;
      if (selectedYear === 'all') return true;
      const d = safeParseDate(t.startDate);
      return d !== null && String(getYear(d)) === selectedYear;
    });
  }, [trips, selectedYear]);

  const profitData = useMemo(() => {
    return filteredTrips
      .map((t) => {
        const s = computeTripSummary(t);
        return {
          name: t.title,
          lucro: Math.round(s.estimatedProfit * 100) / 100,
          receita: s.expectedRevenue,
          custo: s.totalOperationalCost,
        };
      })
      .sort((a, b) => b.lucro - a.lucro);
  }, [filteredTrips]);

  const adherenceData = useMemo(() => {
    return filteredTrips
      .map((t) => {
        const s = computeTripSummary(t);
        return {
          name: t.title,
          porcentagem: s.occupancyPercent,
          passageiros: s.occupiedSeats,
          capacidade: s.busCapacity,
        };
      })
      .sort((a, b) => b.porcentagem - a.porcentagem);
  }, [filteredTrips]);

  // Faixas etárias reais do público FGC (inclui crianças/jovens e detalhamento da melhor idade)
  const clientDemographicsData = useMemo(() => {
    const buckets: Record<string, number> = {
      'Até 17 anos': 0,
      '18 a 39 anos': 0,
      '40 a 59 anos': 0,
      '60 a 69 anos': 0,
      '70 a 79 anos': 0,
      '80+ anos': 0,
    };

    for (const client of clients) {
      const age = calculateAge(client.birthDate);
      if (age === null) continue;
      if (age < 18) buckets['Até 17 anos']++;
      else if (age <= 39) buckets['18 a 39 anos']++;
      else if (age <= 59) buckets['40 a 59 anos']++;
      else if (age <= 69) buckets['60 a 69 anos']++;
      else if (age <= 79) buckets['70 a 79 anos']++;
      else buckets['80+ anos']++;
    }

    return Object.entries(buckets)
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0);
  }, [clients]);

  const totalProfitYear = useMemo(
    () => profitData.reduce((acc, curr) => acc + curr.lucro, 0),
    [profitData]
  );

  const averageAdherence = useMemo(() => {
    if (adherenceData.length === 0) return 0;
    return Math.round(
      adherenceData.reduce((acc, curr) => acc + curr.porcentagem, 0) / adherenceData.length
    );
  }, [adherenceData]);

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Relatórios Estratégicos"
        description="Lucro líquido, ocupação real dos veículos e perfil etário dos passageiros."
      >
        <div className="flex items-center gap-2 rounded-lg border bg-white px-3 py-1 shadow-sm">
          <span className="text-xs font-bold uppercase text-muted-foreground">Ano:</span>
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="h-8 w-[120px] border-none font-bold shadow-none focus:ring-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os anos</SelectItem>
              {availableYears.map((year) => (
                <SelectItem key={year} value={String(year)}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </PageHeader>

      <div className="mb-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">
              Lucro Total ({selectedYear === 'all' ? 'Geral' : selectedYear})
            </CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold tabular-nums text-primary">
              {formatCurrency(totalProfitYear)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Soma dos saldos líquidos</p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Ocupação Média</CardTitle>
            <Target className="h-4 w-4 text-emerald-700" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold tabular-nums text-emerald-700">
              {averageAdherence}%
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Aderência real dos ônibus</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Viagens no Período</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold tabular-nums">{filteredTrips.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">Excluindo canceladas</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Base de Clientes</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold tabular-nums">{clients.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">Passageiros cadastrados</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <DollarSign className="h-5 w-5 text-emerald-600" />
              Lucratividade por Viagem
            </CardTitle>
            <CardDescription>
              Saldo líquido após hotel, ônibus, gastos adicionais e diferença de seguro.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mt-2 h-[340px] w-full">
              {profitData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                    data={profitData}
                    layout="vertical"
                    margin={{ top: 5, right: 25, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} />
                    <XAxis type="number" tickFormatter={(value) => `R$${Math.round(value / 1000)}k`} />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={120}
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                    />
                    <Bar dataKey="lucro" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border-2 border-dashed text-sm text-muted-foreground">
                  Nenhum dado financeiro para este período.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Target className="h-5 w-5 text-primary" />
              Aderência / Ocupação
            </CardTitle>
            <CardDescription>
              Percentual de assentos ocupados frente à capacidade dos ônibus configurados.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mt-2 h-[340px] w-full">
              {adherenceData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={adherenceData}
                    margin={{ top: 15, right: 20, left: 20, bottom: 55 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      angle={-30}
                      textAnchor="end"
                      interval={0}
                      height={70}
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
                    />
                    <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                    <Tooltip
                      formatter={(value, _name, props) => {
                        const payload = props?.payload as { passageiros?: number; capacidade?: number };
                        return [
                          `${value}% (${payload?.passageiros ?? 0}/${payload?.capacidade ?? 0} vagas)`,
                          'Ocupação',
                        ];
                      }}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                    />
                    <Bar dataKey="porcentagem" radius={[6, 6, 0, 0]}>
                      {adherenceData.map((entry, idx) => (
                        <Cell
                          key={`cell-${idx}`}
                          fill={
                            entry.porcentagem >= 85
                              ? 'hsl(var(--accent))'
                              : entry.porcentagem >= 65
                                ? 'hsl(var(--primary))'
                                : '#94a3b8'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border-2 border-dashed text-sm text-muted-foreground">
                  Nenhum dado de ocupação para este período.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5 text-primary" />
              Perfil Etário dos Passageiros
            </CardTitle>
            <CardDescription>
              Distribuição completa de idades (incluindo crianças e detalhamento da melhor idade).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-around gap-6 md:flex-row">
            <div className="h-[300px] w-full md:w-1/2">
              {clientDemographicsData.length > 0 ? (
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={clientDemographicsData}
                      cx="50%"
                      cy="50%"
                      labelLine
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      outerRadius={100}
                      dataKey="value"
                      stroke="#ffffff"
                      strokeWidth={2}
                    >
                      {clientDemographicsData.map((_entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  Cadastre datas de nascimento nos clientes para visualizar o gráfico.
                </div>
              )}
            </div>
            <div className="w-full space-y-2.5 rounded-xl border bg-slate-50 p-4 md:w-1/3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                Distribuição por Faixa Etária
              </h4>
              {clientDemographicsData.map((d, i) => (
                <div key={d.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: COLORS[i % COLORS.length] }}
                    />
                    <span>{d.name}</span>
                  </div>
                  <span className="font-bold tabular-nums">{d.value} clientes</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
