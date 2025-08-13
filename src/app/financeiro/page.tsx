
"use client"

import { useMemo } from "react";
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
import { ArrowDownCircle, ArrowUpCircle, DollarSign, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import * as XLSX from 'xlsx';
import { mockTrips } from "@/lib/data";
import { format } from "date-fns";

interface Transaction {
    type: 'income' | 'expense';
    description: string;
    amount: number;
    date: Date;
    tripTitle: string;
}

export default function FinanceiroPage() {

    const allTransactions = useMemo((): Transaction[] => {
        const transactions: Transaction[] = [];

        mockTrips.forEach(trip => {
            // Expenses
            trip.partners.forEach(partner => {
                transactions.push({
                    type: 'expense',
                    description: `Custo Parceiro: ${partner.name} (${partner.type})`,
                    amount: partner.cost,
                    date: trip.startDate, // Assuming cost date is trip start date
                    tripTitle: trip.title,
                });
            });
            trip.otherCosts.forEach(cost => {
                transactions.push({
                    type: 'expense',
                    description: `Custo Adicional: ${cost.description}`,
                    amount: cost.cost,
                    date: trip.startDate,
                    tripTitle: trip.title,
                });
            });

            // Incomes
            trip.clients.forEach(client => {
                if (client.amountPaid && client.amountPaid > 0) {
                    transactions.push({
                        type: 'income',
                        description: `Pagamento Cliente: ${client.name}`,
                        amount: client.amountPaid,
                        date: new Date(), // Assuming payment date is today for simplicity
                        tripTitle: trip.title,
                    });
                }
            });
        });

        return transactions.sort((a, b) => b.date.getTime() - a.date.getTime());
    }, []);

    const totals = useMemo(() => {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        return allTransactions.reduce((acc, t) => {
            const transactionMonth = t.date.getMonth();
            const transactionYear = t.date.getFullYear();

            if (transactionYear === currentYear && transactionMonth === currentMonth) {
                if (t.type === 'income') {
                    acc.income += t.amount;
                } else {
                    acc.expense += t.amount;
                }
            }
            return acc;
        }, { income: 0, expense: 0 });
    }, [allTransactions]);

    const netProfit = totals.income - totals.expense;
    
    const handleExport = () => {
        const worksheet = XLSX.utils.json_to_sheet(allTransactions.map(t => ({
            Descrição: t.description,
            Viagem: t.tripTitle,
            Tipo: t.type === 'income' ? 'Receita' : 'Despesa',
            Data: format(t.date, 'dd/MM/yyyy'),
            Valor: t.amount
        })));
        
        worksheet['!cols'] = [
            { wch: 40 }, 
            { wch: 30 },
            { wch: 15 },
            { wch: 15 },
            { wch: 15 }
        ];

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Transações");
        XLSX.utils.writeFile(workbook, "Transacoes_Financeiras.xlsx");
    };

    return (
        <>
            <PageHeader
                title="Controle Financeiro"
                description="Gerencie pagamentos, despesas e o fluxo de caixa."
            >
                <Button onClick={handleExport} variant="outline">
                    <FileDown />
                    Exportar XLS
                </Button>
            </PageHeader>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-6">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Receita Total (Mês)</CardTitle>
                        <ArrowUpCircle className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">R$ {totals.income.toFixed(2)}</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Despesas Totais (Mês)</CardTitle>
                        <ArrowDownCircle className="h-4 w-4 text-red-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">R$ {totals.expense.toFixed(2)}</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Lucro Líquido (Mês)</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className={`text-2xl font-bold ${netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>R$ {netProfit.toFixed(2)}</div>
                    </CardContent>
                </Card>
            </div>
             <Card>
                <CardHeader>
                    <CardTitle>Transações Recentes</CardTitle>
                    <CardDescription>
                        Visualize as últimas movimentações financeiras.
                    </CardDescription>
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
                                {allTransactions.map((t, i) => (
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
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </>
    )
}
