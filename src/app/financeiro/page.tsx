"use client"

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

const recentTransactions = [
    { type: 'income', description: 'Pagamento Viagem Serras Gaúchas', amount: '2,500.00', date: '25/07/2024' },
    { type: 'expense', description: 'Reserva Hotel ABC', amount: '1,200.00', date: '24/07/2024' },
    { type: 'income', description: 'Pagamento Cliente Ana Silva', amount: '300.00', date: '23/07/2024' },
    { type: 'expense', description: 'Passagens Aéreas', amount: '850.00', date: '22/07/2024' },
    { type: 'income', description: 'Pagamento Viagem Porto de Galinhas', amount: '3,200.00', date: '21/07/2024' },
];

export default function FinanceiroPage() {
    
    const handleExport = () => {
        const worksheet = XLSX.utils.json_to_sheet(recentTransactions.map(t => ({
            Descrição: t.description,
            Tipo: t.type === 'income' ? 'Receita' : 'Despesa',
            Data: t.date,
            Valor: parseFloat(t.amount.replace('.', '').replace(',', '.'))
        })));
        
        // Define column widths
        worksheet['!cols'] = [
            { wch: 40 }, // Description
            { wch: 15 }, // Type
            { wch: 15 }, // Date
            { wch: 15 }  // Amount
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
                        <div className="text-2xl font-bold">R$ 15,231.89</div>
                        <p className="text-xs text-muted-foreground">+12.5% em relação ao mês passado</p>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Despesas Totais (Mês)</CardTitle>
                        <ArrowDownCircle className="h-4 w-4 text-red-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">R$ 8,750.40</div>
                        <p className="text-xs text-muted-foreground">+5.2% em relação ao mês passado</p>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Lucro Líquido (Mês)</CardTitle>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">R$ 6,481.49</div>
                         <p className="text-xs text-muted-foreground">+20.1% em relação ao mês passado</p>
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
                                    <TableHead className="text-center">Tipo</TableHead>
                                    <TableHead className="hidden md:table-cell">Data</TableHead>
                                    <TableHead className="text-right">Valor</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {recentTransactions.map((t, i) => (
                                    <TableRow key={i}>
                                        <TableCell className="font-medium">{t.description}</TableCell>
                                        <TableCell className="text-center">
                                            <Badge variant={t.type === 'income' ? 'default' : 'destructive'}>
                                                {t.type === 'income' ? 'Receita' : 'Despesa'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="hidden md:table-cell">{t.date}</TableCell>
                                        <TableCell className="text-right font-mono">
                                            R$ {t.amount}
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
