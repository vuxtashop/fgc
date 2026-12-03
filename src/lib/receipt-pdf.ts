import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Trip, TripClient } from './types';
import {
  getClientAmountPaid,
  getClientBalance,
  getClientInsuranceCharged,
  getClientTotalValue,
} from './trip-calculations';
import { formatCpf, formatCurrency } from './utils';

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number };
}

/**
 * Gera recibo profissional em PDF para um passageiro individual ou um grupo/família.
 */
export function generatePaymentReceiptPdf(trip: Trip, clients: TripClient[]): void {
  if (!clients.length) return;

  const doc = new jsPDF() as JsPdfWithAutoTable;
  let currentY = 18;

  // Cabeçalho FGC
  doc.setFillColor(15, 42, 74); // Deep Navy
  doc.rect(0, 0, 210, 32, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text('FGC VIAGENS', 105, 14, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(
    clients.length > 1 ? 'Recibo Consolidado de Pagamento (Grupo / Família)' : 'Recibo de Pagamento',
    105,
    23,
    { align: 'center' }
  );

  currentY = 42;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.text(
    'A FGC Viagens agradece a sua confiança em nossa agência para a realização desta expedição.',
    18,
    currentY
  );
  currentY += 9;

  // Dados da Viagem
  doc.setFont('helvetica', 'bold');
  doc.text(`Viagem: ${trip.title}`, 18, currentY);
  currentY += 6;
  doc.setFont('helvetica', 'normal');
  doc.text(`Destino: ${trip.destination}${trip.hotelName ? ` • ${trip.hotelName}` : ''}`, 18, currentY);
  currentY += 6;
  doc.text(
    `Período: ${format(new Date(trip.startDate), 'dd/MM/yyyy')} a ${format(new Date(trip.endDate), 'dd/MM/yyyy')}`,
    18,
    currentY
  );
  currentY += 6;

  doc.setDrawColor(203, 213, 225);
  doc.line(18, currentY, 192, currentY);
  currentY += 8;

  let groupTotal = 0;
  let groupPaid = 0;

  clients.forEach((client, index) => {
    if (currentY > 235) {
      doc.addPage();
      currentY = 20;
    }

    const totalValue = getClientTotalValue(client, trip);
    const amountPaid = getClientAmountPaid(client);
    const balance = getClientBalance(client, trip);
    const insCharged = getClientInsuranceCharged(client, trip);

    groupTotal += totalValue;
    groupPaid += amountPaid;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 42, 74);
    doc.text(`Passageiro: ${client.name}`, 18, currentY);
    currentY += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    const docLine = [
      client.cpf ? `CPF: ${formatCpf(client.cpf)}` : null,
      client.seatNumber ? `Poltrona: ${client.seatNumber}` : null,
      client.isCourtesy ? 'Cortesia' : null,
    ]
      .filter(Boolean)
      .join('  •  ');
    if (docLine) {
      doc.text(docLine, 18, currentY);
      currentY += 5.5;
    }

    const payments = (client.payments || []).filter((p) => p.type !== 'insurance');
    if (payments.length > 0) {
      autoTable(doc, {
        startY: currentY,
        head: [['Parcela', 'Data do Pagamento', 'Valor Pago']],
        body: payments.map((p, idx) => [
          `${idx + 1}ª Parcela`,
          format(parseISO(p.date), 'dd/MM/yyyy'),
          formatCurrency(p.amount),
        ]),
        theme: 'striped',
        headStyles: { fillColor: [15, 42, 74], textColor: 255, fontSize: 9 },
        styles: { fontSize: 9, cellPadding: 2.5 },
        columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
        margin: { left: 18, right: 18 },
      });
      currentY = (doc.lastAutoTable?.finalY ?? currentY + 15) + 4;
    } else {
      doc.setTextColor(100, 116, 139);
      doc.text('Nenhum pagamento registrado até o momento.', 18, currentY + 2);
      currentY += 8;
    }

    const summaryBody: [string, string][] = [
      ['Valor Total da Passagem', client.isCourtesy ? 'GRÁTIS (Cortesia)' : formatCurrency(totalValue)],
      ['Total Pago', formatCurrency(amountPaid)],
      ['Saldo a Pagar', balance <= 0 ? 'QUITADO (R$ 0,00)' : formatCurrency(balance)],
    ];
    if (client.hasInsurance && insCharged > 0) {
      summaryBody.push([
        'Seguro Viagem (controle separado)',
        `${formatCurrency(insCharged)} (${client.insurancePaid ? 'Pago' : 'Pendente'})`,
      ]);
    }

    autoTable(doc, {
      startY: currentY,
      body: summaryBody,
      theme: 'plain',
      styles: { fontStyle: 'bold', fontSize: 9.5, cellPadding: 1.8 },
      columnStyles: { 1: { halign: 'right' } },
      margin: { left: 18, right: 18 },
    });
    currentY = (doc.lastAutoTable?.finalY ?? currentY + 18) + 8;

    if (index < clients.length - 1) {
      doc.setDrawColor(226, 232, 240);
      doc.line(18, currentY, 192, currentY);
      currentY += 8;
    }
  });

  // Resumo geral quando for grupo com mais de 1 passageiro
  if (clients.length > 1) {
    if (currentY > 230) {
      doc.addPage();
      currentY = 20;
    }
    const groupBalance = Math.max(0, groupTotal - groupPaid);
    autoTable(doc, {
      startY: currentY,
      head: [['Resumo Consolidado do Grupo', 'Valor']],
      body: [
        ['Total das Passagens', formatCurrency(groupTotal)],
        ['Total Já Pago', formatCurrency(groupPaid)],
        ['Saldo Restante do Grupo', groupBalance <= 0 ? 'QUITADO' : formatCurrency(groupBalance)],
      ],
      theme: 'grid',
      headStyles: { fillColor: [21, 128, 61], textColor: 255 },
      styles: { fontStyle: 'bold', fontSize: 10 },
      columnStyles: { 1: { halign: 'right' } },
      margin: { left: 18, right: 18 },
    });
    currentY = (doc.lastAutoTable?.finalY ?? currentY + 25) + 10;
  }

  // Rodapé e Assinatura
  if (currentY > 240) {
    doc.addPage();
    currentY = 25;
  } else {
    currentY += 6;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Emitido em: ${format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}`,
    18,
    currentY
  );
  currentY += 22;

  doc.setDrawColor(100, 116, 139);
  doc.line(60, currentY, 150, currentY);
  currentY += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Carlos Augusto de Souza Júnior', 105, currentY, { align: 'center' });
  currentY += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Proprietário - FGC Viagens', 105, currentY, { align: 'center' });

  const suffix =
    clients.length > 1
      ? `grupo-${clients[0].name.split(' ')[0]}`
      : clients[0].name.replace(/\s+/g, '_');
  doc.save(`recibo-fgc-${suffix}.pdf`);
}
