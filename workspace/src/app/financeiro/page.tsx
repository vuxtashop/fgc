
"use client"

import { useMemo, useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/page-header";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowDownCircle, ArrowUpCircle, DollarSign, FileDown, PlusCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import * as XLSX from 'xlsx';
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { ManualTransaction, Trip } from "@/lib/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TransactionForm } from "./components/transaction-form";
import { getTrips, getManualTransactions, addManualTransaction } from "@/lib/firebase/firestore";
import { useToast } from "@/hooks/use-toast";


interface Transaction {
    type: 'income' | 'expense';
    description: string;
    amount: number;
    date: Date;
    tripTitle: string;
}

export default function FinanceiroPage() {
    const [manualTransactions, setManualTransactions] = useState<ManualTransaction[]>([]);
    const [trips, setTrips] = useState<Trip[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const { toast } = useToast();
    
    const currentYear = new Date().getFullYear();
    const [filterYear, setFilterYear] = useState<string>(String(currentYear));
    const [filterMonth, setFilterMonth] = useState<string>('all');

    const fetchData = useCallback(async () => {
        setIsLoading(true);
        try {
            const [tripsData, transactionsData] = await Promise.all([
                getTrips(),
                getManualTransactions()
            ]);
            setTrips(tripsData || []);
            setManualTransactions(transactionsData || []);
        } catch (error) {
            toast({ title: "Erro", description: "Falha ao carregar dados financeiros.", variant: "destructive" });
            setTrips([]);
            setManualTransactions([]);
        } finally {
            setIsLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const allTransactions = useMemo((): Transaction[] => {
        if (isLoading || !trips || !manualTransactions) return [];
        
        const tripTransactions: Transaction[] = [];

        trips.forEach(trip => {
            // Expenses
            (trip.partners || []).forEach(partner => {
                tripTransactions.push({
                    type: 'expense',
                    description: `Custo Parceiro: ${partner.name} (${partner.type})`,
                    amount: partner.cost,
                    date: parseISO(trip.startDate),
                    tripTitle: trip.title,
                });
            });
            (trip.otherCosts || []).forEach(cost => {
                tripTransactions.push({
                    type: 'expense',
                    description: `Custo Adicional: ${cost.description}`,
                    amount: cost.cost,
                    date: parseISO(trip.startDate),
                    tripTitle: trip.title,
                });
            });

            // Incomes
            (trip.clients || []).forEach(client => {
                if (client.amountPaid && client.amountPaid > 0) {
                    tripTransactions.push({
                        type: 'income',
                        description: `Pagamento Cliente: ${client.name}`,
                        amount: client.amountPaid,
                        date: new Date(), // Simulating payment date - should be stored with payment
                        tripTitle: trip.title,
                    });
                }
            });
        });
        
        const manualTransformed: Transaction[] = manualTransactions.map(t => ({
            ...t,
            date: parseISO(t.date),
            tripTitle: 'N/A'
        }))

        return [...tripTransactions, ...manualTransformed].sort((a, b) => b.date.getTime() - a.date.getTime());
    }, [trips, manualTransactions, isLoading]);

    const filteredTransactions = useMemo(() => {
        return allTransactions.filter(t => {
            const yearMatch = filterYear === 'all' || t.date.getFullYear() === parseInt(filterYear);
            const monthMatch = filterMonth === 'all' || t.date.getMonth() === parseInt(filterMonth);
            return yearMatch && monthMatch;
        });
    }, [allTransactions, filterYear, filterMonth]);
    
    const totals = useMemo(() => {
        return filteredTransactions.reduce((acc, t) => {
            if (t.type === 'income') {
                acc.income += t.amount;
            } else {
                acc.expense += t.amount;
            }
            return acc;
        }, { income: 0, expense: 0 });
    }, [filteredTransactions]);


    const netProfit = totals.income - totals.expense;
    
    const handleExport = () => {
        const worksheet = XLSX.utils.json_to_sheet(filteredTransactions.map(t => ({
            Descrição: t.description,
            Viagem: t.tripTitle,
            Tipo: t.type === 'income' ? 'Receita' : 'Despesa',
            Data: format(t.date, 'dd/MM/yyyy'),
            Valor: t.amount
        })));
        
        worksheet['!cols'] = [ { wch: 40 }, { wch: 30 }, { wch: 15 }, { wch: 15 }, { wch: 15 } ];
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Transações");
        XLSX.utils.writeFile(workbook, "Transacoes_Financeiras.xlsx");
    };

    const handleSaveTransaction = async (transaction: Omit<ManualTransaction, 'id'>) => {
        try {
            await addManualTransaction(transaction);
            await fetchData();
            toast({ title: "Sucesso", description: "Transação salva." });
            setIsFormOpen(false);
        } catch (error) {
            toast({ title: "Erro", description: "Não foi possível salvar a transação.", variant: "destructive" });
        }
    };

    const availableYears = useMemo(() => {
        const years = new Set(allTransactions.map(t => t.date.getFullYear()));
        return Array.from(years).sort((a,b) => b-a);
    }, [allTransactions]);

    return (
        <>
            <PageHeader
                title="Controle Financeiro"
                description="Gerencie pagamentos, despesas e o fluxo de caixa."
            >
                <Button onClick={handleExport} variant="outline"> <FileDown /> Exportar XLS </Button>
                <Button onClick={() => setIsFormOpen(true)}> <PlusCircle /> Adicionar Transação </Button>
            </PageHeader>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-6">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Receita Total</CardTitle>
                        <ArrowUpCircle className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">R$ {totals.income.toFixed(2)}</div>
                        <p className="text-xs text-muted-foreground">no período selecionado</p>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Despesas Totais</CardTitle>
                        <ArrowDownCircle className="h-4 w-4 text-red-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">R$ {totals.expense.toFixed(2)}</div>
                         <p className="text-xs text-muted-foreground">no período selecionado</p>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Lucro Líquido</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className={`text-2xl font-bold ${netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>R$ {netProfit.toFixed(2)}</div>
                         <p className="text-xs text-muted-foreground">no período selecionado</p>
                    </CardContent>
                </Card>
            </div>
             <Card>
                <CardHeader>
                     <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
                        <div>
                            <CardTitle>Transações Recentes</CardTitle>
                            <CardDescription>
                                Visualize as movimentações financeiras.
                            </CardDescription>
                        </div>
                        <div className="flex gap-2">
                             <Select value={filterMonth} onValueChange={setFilterMonth}>
                                <SelectTrigger className="w-full md:w-[180px]"> <SelectValue placeholder="Filtrar por mês" /> </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todos os Meses</SelectItem>
                                    {Array.from({length: 12}).map((_, i) => (
                                        <SelectItem key={i} value={String(i)}>{format(new Date(0, i), 'MMMM', { locale: ptBR })}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Select value={filterYear} onValueChange={setFilterYear}>
                                <SelectTrigger className="w-full md:w-[120px]"> <SelectValue placeholder="Filtrar por ano" /> </SelectTrigger>
                                <SelectContent>
                                     <SelectItem value="all">Todos os Anos</SelectItem>
                                     {availableYears.map(year => <SelectItem key={year} value={String(year)}>{year}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Descrição</TableHead>
                                    <TableHead className="hidden md:table-cell">Viagem</TableHead>
                                    <TableHead className="text-center">Tipo</TableHead>
                                    <TableHead className="hidden md:table-cell">Data</TableHead>
                                    <TableHead className="text-right">Valor</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center">
                                            <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                                        </TableCell>
                                    </TableRow>
                                ) : filteredTransactions.length > 0 ? (
                                    filteredTransactions.map((t, i) => (
                                        <TableRow key={i}>
                                            <TableCell className="font-medium">{t.description}</TableCell>
                                            <TableCell className="hidden md:table-cell text-muted-foreground">{t.tripTitle}</TableCell>
                                            <TableCell className="text-center">
                                                <Badge variant={t.type === 'income' ? 'default' : 'destructive'}>
                                                    {t.type === 'income' ? 'Receita' : 'Despesa'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="hidden md:table-cell">{format(t.date, 'dd/MM/yyyy')}</TableCell>
                                            <TableCell className="text-right font-mono">
                                                R$ {t.amount.toFixed(2)}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center">Nenhuma transação encontrada para este período.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Adicionar Transação Manual</DialogTitle>
                    </DialogHeader>
                    <TransactionForm onSave={handleSaveTransaction} onCancel={() => setIsFormOpen(false)} />
                </DialogContent>
            </Dialog>
        </>
    )
}
