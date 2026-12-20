import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CreditTransaction,
  Expense,
  InventoryWaste,
  SaleTicket,
} from '../types';

export interface DailyClosingProductSummary {
  name: string;
  unit: string;
  quantity: number;
  totalUSD: number;
  totalVES: number;
  ticketsCount: number;
}

export interface DailyClosingPdfData {
  storeName: string;
  storePhone?: string;
  ownerEmail?: string;
  generatedBy?: string;
  effectiveRate: number;
  bcvRate: number;
  isManualRate: boolean;
  summary: {
    date: string;
    totalUSD: number;
    totalVES: number;
    totalCostUSD: number;
    grossProfitUSD: number;
    netProfitUSD: number;
    expensesUSD: number;
    expensesVES: number;
    cashUSD: number;
    cashVES: number;
    pagoMovilVES: number;
    puntoVES: number;
    biopagoVES: number;
    creditIssuedUSD: number;
    creditCollectedUSD: number;
    ticketsCount: number;
  };
  expensesByMethod: {
    cashUSD: number;
    cashVES: number;
    pagoMovilVES: number;
    puntoVES: number;
    biopagoVES: number;
  };
  productsSold: DailyClosingProductSummary[];
  totalItemsSold: number;
  sales: SaleTicket[];
  expenses: Expense[];
  wastes: InventoryWaste[];
  creditTransactions: CreditTransaction[];
  hideProfitMetrics?: boolean;
  reportDateKey?: string;
}

const COLORS = {
  slate900: [15, 23, 42] as [number, number, number],
  slate700: [51, 65, 85] as [number, number, number],
  slate500: [100, 116, 139] as [number, number, number],
  slate200: [226, 232, 240] as [number, number, number],
  slate100: [241, 245, 249] as [number, number, number],
  slate50: [248, 250, 252] as [number, number, number],
  emerald700: [4, 120, 87] as [number, number, number],
  emerald600: [5, 150, 105] as [number, number, number],
  emerald50: [236, 253, 245] as [number, number, number],
  rose700: [190, 18, 60] as [number, number, number],
  rose50: [255, 241, 242] as [number, number, number],
  amber700: [180, 83, 9] as [number, number, number],
  amber50: [255, 251, 235] as [number, number, number],
  indigo700: [67, 56, 202] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

const PAYMENT_LABELS: Record<string, string> = {
  usd_cash: 'Efectivo $',
  ves_cash: 'Efectivo Bs',
  pago_movil: 'Pago Movil',
  punto_venta: 'Punto de Venta',
  biopago: 'BioPago',
  cashea: 'Cashea (Por cobrar)',
  fiado: 'Fiado (Credito)',
};

const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  gasolina: 'Gasolina / Planta',
  personal: 'Personal / Sueldos',
  proveedor: 'Pago a Proveedor',
  servicios: 'Servicios',
  suministros: 'Bolsas / Hielo',
  mantenimiento: 'Mantenimiento',
  otro: 'Otro Imprevisto',
};

const WASTE_REASON_LABELS: Record<string, string> = {
  consumo_propio: 'Consumo Propio',
  danado: 'Producto Danado',
  vencido: 'Producto Vencido',
  otro: 'Ajuste Inventario',
};

function fmtUSD(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return `$${num.toFixed(2)}`;
}

function fmtVES(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return `Bs ${num.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('es-VE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function slugifyStore(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'comerciopro';
}

function buildFileName(storeName: string, reportDateKey?: string): string {
  if (reportDateKey && /^\d{4}-\d{2}-\d{2}$/.test(reportDateKey)) {
    return `cierre-diario-${slugifyStore(storeName)}-${reportDateKey}.pdf`;
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `cierre-diario-${slugifyStore(storeName)}-${y}-${m}-${d}.pdf`;
}

function getLastY(doc: jsPDF, fallback: number): number {
  const last = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof last?.finalY === 'number' ? last.finalY : fallback;
}

function drawSectionTitle(
  doc: jsPDF,
  title: string,
  subtitle: string,
  y: number,
  margin: number,
  pageWidth: number
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 34) {
    doc.addPage();
    y = 14;
  }

  doc.setFillColor(...COLORS.emerald600);
  doc.rect(margin, y, 2.2, 7.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.slate900);
  doc.text(title, margin + 4.5, y + 3.8);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.slate500);
    doc.text(subtitle, margin + 4.5, y + 7.2);
  }

  doc.setDrawColor(...COLORS.slate200);
  doc.setLineWidth(0.2);
  doc.line(margin, y + 9, pageWidth - margin, y + 9);

  return y + 12;
}

function drawEmptyBox(
  doc: jsPDF,
  text: string,
  y: number,
  margin: number,
  contentWidth: number
): number {
  doc.setFillColor(...COLORS.slate50);
  doc.setDrawColor(...COLORS.slate200);
  doc.roundedRect(margin, y, contentWidth, 9, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.slate500);
  doc.text(text, margin + contentWidth / 2, y + 5.7, { align: 'center' });
  return y + 13;
}

export function buildDailyClosingPDF(data: DailyClosingPdfData): {
  doc: jsPDF;
  fileName: string;
} {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  const generatedAtStr = new Date().toLocaleString('es-VE', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const totalWastesCostUSD =
    Math.round(data.wastes.reduce((acc, w) => acc + w.costUSD, 0) * 100) / 100;
  const totalWastesCostVES =
    Math.round(totalWastesCostUSD * data.effectiveRate * 100) / 100;
  const avgTicketUSD =
    data.summary.ticketsCount > 0
      ? data.summary.totalUSD / data.summary.ticketsCount
      : 0;
  const marginPercent =
    data.summary.totalUSD > 0
      ? (data.summary.netProfitUSD / data.summary.totalUSD) * 100
      : 0;

  // ================= HEADER =================
  doc.setFillColor(...COLORS.slate900);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setFillColor(...COLORS.emerald600);
  doc.rect(0, 32, pageWidth, 1.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(52, 211, 153);
  doc.text('CIERRE DIARIO DE CAJA  •  REPORTE DETALLADO', margin, 9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.white);
  doc.text(data.storeName || 'ComercioPro', margin, 16.8);

  const contactParts: string[] = [];
  if (data.storePhone) contactParts.push(`Tel: ${data.storePhone}`);
  if (data.ownerEmail) contactParts.push(data.ownerEmail);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    contactParts.length > 0 ? contactParts.join('  |  ') : 'Control Comercial ComercioPro',
    margin,
    22.5
  );

  if (data.generatedBy) {
    doc.setFontSize(7.3);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generado por: ${data.generatedBy}`, margin, 27.6);
  }

  // Right side header metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.white);
  const capitalizedDate =
    data.summary.date.charAt(0).toUpperCase() + data.summary.date.slice(1);
  doc.text(capitalizedDate, pageWidth - margin, 11.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Emitido: ${generatedAtStr}`, pageWidth - margin, 17, { align: 'right' });
  doc.text(
    `Tasa aplicada: Bs ${data.effectiveRate.toFixed(2)} / USD${
      data.isManualRate ? ' (Manual)' : ' (BCV)'
    }`,
    pageWidth - margin,
    22.2,
    { align: 'right' }
  );
  if (data.isManualRate && data.bcvRate > 0) {
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Ref. BCV: Bs ${data.bcvRate.toFixed(2)} / USD`,
      pageWidth - margin,
      27.2,
      { align: 'right' }
    );
  }

  let y = 39;

  // ================= 1. RESUMEN FINANCIERO =================
  const hideProfit = Boolean(data.hideProfitMetrics);
  y = drawSectionTitle(
    doc,
    '1. Resumen Financiero de la Jornada',
    hideProfit
      ? 'Totales operativos de facturacion, gastos, mermas y tickets emitidos.'
      : 'Totales consolidados de facturacion, costos, gastos, mermas y utilidad neta real.',
    y,
    margin,
    pageWidth
  );

  const gap = 2.5;
  const cardW = (contentWidth - gap * 3) / 4;
  const cardH = 16.5;

  const drawKpi = (
    col: number,
    row: number,
    label: string,
    value: string,
    sub: string,
    bg: [number, number, number],
    border: [number, number, number],
    valueColor: [number, number, number]
  ) => {
    const x = margin + col * (cardW + gap);
    const cy = y + row * (cardH + gap);
    doc.setFillColor(...bg);
    doc.setDrawColor(...border);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cy, cardW, cardH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...COLORS.slate500);
    doc.text(label.toUpperCase(), x + 2.8, cy + 4.4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...valueColor);
    doc.text(value, x + 2.8, cy + 10.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(...COLORS.slate700);
    doc.text(sub, x + 2.8, cy + 14.3, { maxWidth: cardW - 5.2 });
  };

  if (hideProfit) {
    drawKpi(
      0,
      0,
      'Facturacion Total',
      fmtUSD(data.summary.totalUSD),
      fmtVES(data.summary.totalVES),
      COLORS.slate50,
      COLORS.slate200,
      COLORS.slate900
    );
    drawKpi(
      1,
      0,
      'Gastos de Caja',
      `-${fmtUSD(data.summary.expensesUSD)}`,
      fmtVES(data.summary.expensesVES),
      COLORS.rose50,
      [254, 205, 211],
      COLORS.rose700
    );
    drawKpi(
      2,
      0,
      'Mermas / Consumo',
      `-${fmtUSD(totalWastesCostUSD)}`,
      `${fmtVES(totalWastesCostVES)} (${data.wastes.length})`,
      COLORS.amber50,
      [253, 230, 138],
      COLORS.amber700
    );
    drawKpi(
      3,
      0,
      'Tickets Emitidos',
      String(data.summary.ticketsCount),
      `Promedio: ${fmtUSD(avgTicketUSD)} / ticket`,
      COLORS.slate50,
      COLORS.slate200,
      COLORS.slate900
    );
    y += cardH + 5;
  } else {
    drawKpi(
      0,
      0,
      'Facturacion Total',
      fmtUSD(data.summary.totalUSD),
      fmtVES(data.summary.totalVES),
      COLORS.slate50,
      COLORS.slate200,
      COLORS.slate900
    );
    drawKpi(
      1,
      0,
      'Costo Mercancia',
      fmtUSD(data.summary.totalCostUSD),
      'Costo de reposicion vendido',
      COLORS.slate50,
      COLORS.slate200,
      COLORS.slate700
    );
    drawKpi(
      2,
      0,
      'Ganancia Bruta',
      fmtUSD(data.summary.grossProfitUSD),
      'Facturacion - Costo',
      COLORS.slate50,
      COLORS.slate200,
      COLORS.indigo700
    );
    drawKpi(
      3,
      0,
      'Gastos de Caja',
      `-${fmtUSD(data.summary.expensesUSD)}`,
      fmtVES(data.summary.expensesVES),
      COLORS.rose50,
      [254, 205, 211],
      COLORS.rose700
    );

    drawKpi(
      0,
      1,
      'Ganancia Neta Real',
      `${data.summary.netProfitUSD >= 0 ? '+' : ''}${fmtUSD(data.summary.netProfitUSD)}`,
      'Descontando costos y gastos',
      COLORS.emerald50,
      [167, 243, 208],
      data.summary.netProfitUSD >= 0 ? COLORS.emerald700 : COLORS.rose700
    );
    drawKpi(
      1,
      1,
      'Margen Neto',
      `${marginPercent.toFixed(1)}%`,
      'Utilidad / Facturacion',
      COLORS.slate50,
      COLORS.slate200,
      COLORS.slate900
    );
    drawKpi(
      2,
      1,
      'Mermas / Consumo',
      `-${fmtUSD(totalWastesCostUSD)}`,
      `${fmtVES(totalWastesCostVES)} (${data.wastes.length})`,
      COLORS.amber50,
      [253, 230, 138],
      COLORS.amber700
    );
    drawKpi(
      3,
      1,
      'Tickets Emitidos',
      String(data.summary.ticketsCount),
      `Promedio: ${fmtUSD(avgTicketUSD)} / ticket`,
      COLORS.slate50,
      COLORS.slate200,
      COLORS.slate900
    );

    y += cardH * 2 + gap + 5;
  }

  // ================= 2. ARQUEO DE GAVETA Y BANCOS =================
  y = drawSectionTitle(
    doc,
    '2. Arqueo de Gaveta y Bancos (Cuadre de Caja)',
    'Desglose exacto por canal: ventas + abonos recibidos menos gastos pagados desde cada canal.',
    y,
    margin,
    pageWidth
  );

  const salesByChannel = { cashUSD: 0, cashVES: 0, pagoMovilVES: 0, puntoVES: 0, biopagoVES: 0 };
  for (const t of data.sales) {
    for (const p of t.payments) {
      if (p.method === 'usd_cash') salesByChannel.cashUSD += p.amountUSD;
      if (p.method === 'ves_cash') salesByChannel.cashVES += p.amountVES;
      if (p.method === 'pago_movil') salesByChannel.pagoMovilVES += p.amountVES;
      if (p.method === 'punto_venta') salesByChannel.puntoVES += p.amountVES;
      if (p.method === 'biopago') salesByChannel.biopagoVES += p.amountVES;
    }
  }

  const abonosByChannel = { cashUSD: 0, cashVES: 0, pagoMovilVES: 0, puntoVES: 0, biopagoVES: 0 };
  for (const tx of data.creditTransactions) {
    if (tx.type === 'abono' && tx.payments) {
      for (const p of tx.payments) {
        if (p.method === 'usd_cash') abonosByChannel.cashUSD += p.amountUSD;
        if (p.method === 'ves_cash') abonosByChannel.cashVES += p.amountVES;
        if (p.method === 'pago_movil') abonosByChannel.pagoMovilVES += p.amountVES;
        if (p.method === 'punto_venta') abonosByChannel.puntoVES += p.amountVES;
        if (p.method === 'biopago') abonosByChannel.biopagoVES += p.amountVES;
      }
    }
  }

  const cashNetBalanceFiados =
    data.summary.creditCollectedUSD - data.summary.creditIssuedUSD;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: COLORS.slate900,
      textColor: COLORS.white,
      fontSize: 7.5,
      fontStyle: 'bold',
      cellPadding: 2.2,
    },
    bodyStyles: {
      fontSize: 7.6,
      textColor: COLORS.slate700,
      cellPadding: 2.2,
    },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: COLORS.slate900, cellWidth: 42 },
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', textColor: COLORS.rose700 },
      5: { halign: 'right', fontStyle: 'bold', textColor: COLORS.emerald700 },
    },
    head: [[
      'Canal / Cuenta',
      'Ingresos Ventas',
      'Abonos Cobrados',
      'Total Ingresos',
      '(-) Gastos Canal',
      '(=) Saldo Esperado',
    ]],
    body: [
      [
        'Efectivo en Dolares ($)',
        fmtUSD(salesByChannel.cashUSD),
        fmtUSD(abonosByChannel.cashUSD),
        fmtUSD(salesByChannel.cashUSD + abonosByChannel.cashUSD),
        `-${fmtUSD(data.expensesByMethod.cashUSD)}`,
        fmtUSD(data.summary.cashUSD),
      ],
      [
        'Efectivo en Bolivares (Bs)',
        fmtVES(salesByChannel.cashVES),
        fmtVES(abonosByChannel.cashVES),
        fmtVES(salesByChannel.cashVES + abonosByChannel.cashVES),
        `-${fmtVES(data.expensesByMethod.cashVES)}`,
        fmtVES(data.summary.cashVES),
      ],
      [
        'Pago Movil (Banco)',
        fmtVES(salesByChannel.pagoMovilVES),
        fmtVES(abonosByChannel.pagoMovilVES),
        fmtVES(salesByChannel.pagoMovilVES + abonosByChannel.pagoMovilVES),
        `-${fmtVES(data.expensesByMethod.pagoMovilVES)}`,
        fmtVES(data.summary.pagoMovilVES),
      ],
      [
        'Punto de Venta (Terminal)',
        fmtVES(salesByChannel.puntoVES),
        fmtVES(abonosByChannel.puntoVES),
        fmtVES(salesByChannel.puntoVES + abonosByChannel.puntoVES),
        `-${fmtVES(data.expensesByMethod.puntoVES)}`,
        fmtVES(data.summary.puntoVES),
      ],
      [
        'BioPago (BDV)',
        fmtVES(salesByChannel.biopagoVES),
        fmtVES(abonosByChannel.biopagoVES),
        fmtVES(salesByChannel.biopagoVES + abonosByChannel.biopagoVES),
        `-${fmtVES(data.expensesByMethod.biopagoVES)}`,
        fmtVES(data.summary.biopagoVES),
      ],
    ],
  });

  y = getLastY(doc, y + 28) + 2.5;

  // Compact Fiados summary bar
  doc.setFillColor(...COLORS.slate50);
  doc.setDrawColor(...COLORS.slate200);
  doc.roundedRect(margin, y, contentWidth, 9.5, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.slate900);
  doc.text('Balance de Fiados del Dia:', margin + 3, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.slate700);
  doc.text(
    `Otorgados hoy: ${fmtUSD(data.summary.creditIssuedUSD)}    |    Abonos cobrados hoy: ${fmtUSD(data.summary.creditCollectedUSD)}`,
    margin + 42,
    y + 6
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(
    ...(cashNetBalanceFiados >= 0 ? COLORS.emerald700 : COLORS.rose700)
  );
  doc.text(
    `Balance Neto: ${cashNetBalanceFiados >= 0 ? '+' : ''}${fmtUSD(cashNetBalanceFiados)}`,
    pageWidth - margin - 3,
    y + 6,
    { align: 'right' }
  );

  y += 14.5;

  // ================= 3. SALIDA DE MERCANCIA COMPLETA =================
  y = drawSectionTitle(
    doc,
    `3. Salida de Mercancia del Dia (${data.productsSold.length} productos)`,
    `Listado completo sin limite de productos vendidos hoy. Total despachado: ${data.totalItemsSold} unidades/articulos.`,
    y,
    margin,
    pageWidth
  );

  if (data.productsSold.length === 0) {
    y = drawEmptyBox(
      doc,
      'No se registraron ventas de productos en la jornada.',
      y,
      margin,
      contentWidth
    );
  } else {
    const prodSumUSD = data.productsSold.reduce((a, p) => a + p.totalUSD, 0);
    const prodSumVES = data.productsSold.reduce((a, p) => a + p.totalVES, 0);

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: {
        fillColor: COLORS.slate900,
        textColor: COLORS.white,
        fontSize: 7.4,
        fontStyle: 'bold',
        cellPadding: 2,
      },
      bodyStyles: {
        fontSize: 7.4,
        textColor: COLORS.slate700,
        cellPadding: 1.8,
      },
      footStyles: {
        fillColor: COLORS.emerald50,
        textColor: COLORS.emerald700,
        fontSize: 7.6,
        fontStyle: 'bold',
        cellPadding: 2,
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        1: { textColor: COLORS.slate900 },
        2: { halign: 'right', cellWidth: 26, fontStyle: 'bold' },
        3: { halign: 'center', cellWidth: 16 },
        4: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
        5: { halign: 'right', cellWidth: 30 },
      },
      head: [['#', 'Producto', 'Cantidad', 'Tickets', 'Total USD', 'Total Bs']],
      body: data.productsSold.map((p, idx) => [
        String(idx + 1),
        p.name,
        `${p.quantity} ${p.unit}`,
        String(p.ticketsCount),
        fmtUSD(p.totalUSD),
        fmtVES(p.totalVES),
      ]),
      foot: [[
        '',
        `TOTAL (${data.productsSold.length} productos distintos)`,
        `${data.totalItemsSold} total`,
        '',
        fmtUSD(prodSumUSD),
        fmtVES(prodSumVES),
      ]],
    });

    y = getLastY(doc, y + 18) + 6;
  }

  // ================= 4. GASTOS DE CAJA =================
  y = drawSectionTitle(
    doc,
    `4. Gastos de Caja del Dia (${data.expenses.length})`,
    'Salidas operativas descontadas de gaveta o bancos.',
    y,
    margin,
    pageWidth
  );

  if (data.expenses.length === 0) {
    y = drawEmptyBox(
      doc,
      'No se registraron gastos de caja en la jornada.',
      y,
      margin,
      contentWidth
    );
  } else {
    const sortedExpenses = [...data.expenses].sort((a, b) => a.timestamp - b.timestamp);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: {
        fillColor: COLORS.rose700,
        textColor: COLORS.white,
        fontSize: 7.3,
        fontStyle: 'bold',
        cellPadding: 2,
      },
      bodyStyles: {
        fontSize: 7.2,
        textColor: COLORS.slate700,
        cellPadding: 1.8,
      },
      footStyles: {
        fillColor: COLORS.rose50,
        textColor: COLORS.rose700,
        fontSize: 7.5,
        fontStyle: 'bold',
        cellPadding: 2,
      },
      columnStyles: {
        0: { cellWidth: 16 },
        1: { textColor: COLORS.slate900 },
        2: { cellWidth: 28 },
        3: { cellWidth: 24 },
        4: { halign: 'right', cellWidth: 20, fontStyle: 'bold' },
        5: { halign: 'right', cellWidth: 26 },
        6: { cellWidth: 32 },
      },
      head: [['Hora', 'Descripcion', 'Categoria', 'Metodo', 'Monto USD', 'Monto Bs', 'Resp. / Notas']],
      body: sortedExpenses.map((e) => {
        const extra = [e.registeredBy, e.notes].filter(Boolean).join(' - ') || '-';
        return [
          fmtTime(e.timestamp),
          e.description,
          EXPENSE_CATEGORY_LABELS[e.category] || e.category,
          PAYMENT_LABELS[e.paymentMethod] || e.paymentMethod,
          `-${fmtUSD(e.amountUSD)}`,
          fmtVES(e.amountVES),
          extra,
        ];
      }),
      foot: [[
        '',
        'TOTAL GASTOS DE CAJA',
        '',
        '',
        `-${fmtUSD(data.summary.expensesUSD)}`,
        fmtVES(data.summary.expensesVES),
        '',
      ]],
    });

    y = getLastY(doc, y + 18) + 6;
  }

  // ================= 5. MERMAS Y CONSUMO PROPIO =================
  y = drawSectionTitle(
    doc,
    `5. Mermas y Consumo Propio (${data.wastes.length})`,
    'Salidas de inventario registradas a costo de reposicion (metrica informativa separada de la ganancia neta).',
    y,
    margin,
    pageWidth
  );

  if (data.wastes.length === 0) {
    y = drawEmptyBox(
      doc,
      'No se registraron mermas ni consumo propio en la jornada.',
      y,
      margin,
      contentWidth
    );
  } else {
    const sortedWastes = [...data.wastes].sort((a, b) => a.timestamp - b.timestamp);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: {
        fillColor: COLORS.amber700,
        textColor: COLORS.white,
        fontSize: 7.3,
        fontStyle: 'bold',
        cellPadding: 2,
      },
      bodyStyles: {
        fontSize: 7.2,
        textColor: COLORS.slate700,
        cellPadding: 1.8,
      },
      footStyles: {
        fillColor: COLORS.amber50,
        textColor: COLORS.amber700,
        fontSize: 7.5,
        fontStyle: 'bold',
        cellPadding: 2,
      },
      columnStyles: {
        0: { cellWidth: 16 },
        1: { textColor: COLORS.slate900 },
        2: { halign: 'right', cellWidth: 22 },
        3: { cellWidth: 28 },
        4: { halign: 'right', cellWidth: 20, fontStyle: 'bold' },
        5: { halign: 'right', cellWidth: 26 },
        6: { cellWidth: 34 },
      },
      head: [['Hora', 'Producto', 'Cantidad', 'Motivo', 'Costo USD', 'Equiv. Bs', 'Notas']],
      body: sortedWastes.map((w) => [
        fmtTime(w.timestamp),
        w.productName,
        `${w.quantity} ${w.unit}`,
        WASTE_REASON_LABELS[w.reason] || w.reason,
        `-${fmtUSD(w.costUSD)}`,
        fmtVES(w.costUSD * data.effectiveRate),
        w.notes || '-',
      ]),
      foot: [[
        '',
        'TOTAL MERMAS / CONSUMO PROPIO',
        '',
        '',
        `-${fmtUSD(totalWastesCostUSD)}`,
        fmtVES(totalWastesCostVES),
        '',
      ]],
    });

    y = getLastY(doc, y + 18) + 6;
  }

  // ================= 6. FIADOS Y ABONOS =================
  y = drawSectionTitle(
    doc,
    `6. Movimientos de Fiados y Abonos (${data.creditTransactions.length})`,
    'Creditos otorgados y abonos cobrados durante la jornada.',
    y,
    margin,
    pageWidth
  );

  if (data.creditTransactions.length === 0) {
    y = drawEmptyBox(
      doc,
      'No se registraron movimientos de fiado ni abonos en la jornada.',
      y,
      margin,
      contentWidth
    );
  } else {
    const sortedTx = [...data.creditTransactions].sort(
      (a, b) => a.timestamp - b.timestamp
    );
    const totalCargosUSD = sortedTx
      .filter((t) => t.type === 'cargo')
      .reduce((a, t) => a + t.amountUSD, 0);
    const totalAbonosUSD = sortedTx
      .filter((t) => t.type === 'abono')
      .reduce((a, t) => a + t.amountUSD, 0);

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: {
        fillColor: COLORS.indigo700,
        textColor: COLORS.white,
        fontSize: 7.2,
        fontStyle: 'bold',
        cellPadding: 2,
      },
      bodyStyles: {
        fontSize: 7.1,
        textColor: COLORS.slate700,
        cellPadding: 1.8,
      },
      footStyles: {
        fillColor: COLORS.slate100,
        textColor: COLORS.slate900,
        fontSize: 7.4,
        fontStyle: 'bold',
        cellPadding: 2,
      },
      columnStyles: {
        0: { cellWidth: 16 },
        1: { textColor: COLORS.slate900, cellWidth: 32 },
        2: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
        3: { cellWidth: 34 },
        4: { cellWidth: 22 },
        5: { halign: 'right', cellWidth: 20, fontStyle: 'bold' },
        6: { halign: 'right', cellWidth: 24 },
      },
      head: [['Hora', 'Cliente', 'Tipo', 'Metodo / Notas', 'Cajero', 'Monto USD', 'Monto Bs']],
      body: sortedTx.map((tx) => {
        const payDesc =
          tx.payments && tx.payments.length > 0
            ? tx.payments
                .map((p) => {
                  const lbl = PAYMENT_LABELS[p.method] || p.method;
                  return `${lbl} ${fmtUSD(p.amountUSD)}${p.reference ? ` (Ref: ${p.reference})` : ''}`;
                })
                .join(', ')
            : '';
        const detail = [payDesc, tx.notes].filter(Boolean).join(' | ') || '-';
        return [
          fmtTime(tx.timestamp),
          tx.customerName,
          tx.type === 'cargo'
            ? (tx.notes?.toLowerCase().includes('cashea') ? 'CASHEA' : 'FIADO')
            : 'ABONO',
          detail,
          tx.cashierName || '-',
          fmtUSD(tx.amountUSD),
          fmtVES(tx.amountVES),
        ];
      }),
      foot: [[
        '',
        'RESUMEN CREDITOS',
        '',
        `Fiados: ${fmtUSD(totalCargosUSD)}  |  Abonos: ${fmtUSD(totalAbonosUSD)}`,
        'Balance:',
        `${totalAbonosUSD - totalCargosUSD >= 0 ? '+' : ''}${fmtUSD(totalAbonosUSD - totalCargosUSD)}`,
        '',
      ]],
    });

    y = getLastY(doc, y + 18) + 6;
  }

  // ================= 7. DETALLE DE TICKETS EMITIDOS =================
  y = drawSectionTitle(
    doc,
    `7. Detalle Completo de Tickets Emitidos (${data.sales.length})`,
    'Desglose individual de cada venta: articulos, formas de pago, referencias, vueltos, costo y ganancia.',
    y,
    margin,
    pageWidth
  );

  if (data.sales.length === 0) {
    y = drawEmptyBox(
      doc,
      'No se emitieron tickets de venta en la jornada.',
      y,
      margin,
      contentWidth
    );
  } else {
    const sortedSales = [...data.sales].sort(
      (a, b) => a.timestamp - b.timestamp
    );

    for (const ticket of sortedSales) {
      // Reserve space for ticket header + at least 2 item lines so blocks don't orphan
      if (y > pageHeight - 46) {
        doc.addPage();
        y = 14;
      }

      // Ticket header bar
      doc.setFillColor(...COLORS.slate100);
      doc.setDrawColor(...COLORS.slate200);
      doc.roundedRect(margin, y, contentWidth, 9.5, 1.2, 1.2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.slate900);
      const clientPart = ticket.customerName ? `  •  Cliente: ${ticket.customerName}` : '';
      doc.text(
        `Ticket #${ticket.ticketNumber}  •  ${fmtTime(ticket.timestamp)}  •  Cajero: ${ticket.cashierName || 'Cajero'}${clientPart}`,
        margin + 2.5,
        y + 4.1
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.9);
      doc.setTextColor(...COLORS.slate500);
      doc.text(
        hideProfit
          ? `Tasa: Bs ${ticket.exchangeRateSnapshot.appliedRate.toFixed(2)}`
          : `Tasa: Bs ${ticket.exchangeRateSnapshot.appliedRate.toFixed(2)}  |  Costo: ${fmtUSD(ticket.totalCostUSD)}  |  Ganancia: ${fmtUSD(ticket.netProfitUSD)}`,
        margin + 2.5,
        y + 7.9
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLORS.slate900);
      doc.text(
        `${fmtUSD(ticket.totalUSD)} / ${fmtVES(ticket.totalVES)}`,
        pageWidth - margin - 2.5,
        y + 5.7,
        { align: 'right' }
      );

      y += 10.5;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        theme: 'plain',
        styles: {
          fontSize: 7,
          cellPadding: 1.3,
          textColor: COLORS.slate700,
          lineColor: COLORS.slate200,
          lineWidth: 0.1,
        },
        headStyles: {
          fillColor: COLORS.slate50,
          textColor: COLORS.slate500,
          fontStyle: 'bold',
          fontSize: 6.6,
        },
        columnStyles: {
          0: { cellWidth: 22 },
          1: { textColor: COLORS.slate900 },
          2: { halign: 'right', cellWidth: 22 },
          3: { halign: 'right', cellWidth: 22, fontStyle: 'bold' },
          4: { halign: 'right', cellWidth: 28 },
        },
        head: [['Cantidad', 'Articulo', 'P. Unit USD', 'Total USD', 'Total Bs']],
        body: ticket.items.map((item) => [
          `${item.quantity} ${item.unit}`,
          item.productName,
          fmtUSD(item.priceUSDAtSale),
          fmtUSD(item.totalUSD),
          fmtVES(item.totalVES),
        ]),
      });

      y = getLastY(doc, y + 10) + 1.2;

      // Payment splits & change line
      const payText = ticket.payments
        .map((p) => {
          const lbl = PAYMENT_LABELS[p.method] || p.method;
          const ref = p.reference ? ` [Ref: ${p.reference}]` : '';
          return `${lbl}: ${fmtUSD(p.amountUSD)} (${fmtVES(p.amountVES)})${ref}`;
        })
        .join('  •  ');

      const extras: string[] = [];
      if (ticket.changeGivenUSD && ticket.changeGivenUSD > 0) {
        extras.push(`Vuelto $: ${fmtUSD(ticket.changeGivenUSD)}`);
      }
      if (ticket.changeGivenVES && ticket.changeGivenVES > 0) {
        extras.push(`Vuelto Bs: ${fmtVES(ticket.changeGivenVES)}`);
      }
      if (ticket.changeCreditedUSD && ticket.changeCreditedUSD > 0) {
        extras.push(`Vuelto a favor: ${fmtUSD(ticket.changeCreditedUSD)}`);
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...COLORS.slate700);
      const wrappedPay = doc.splitTextToSize(`Pago: ${payText}`, contentWidth - 4);
      doc.text(wrappedPay, margin + 2, y + 2.8);
      y += wrappedPay.length * 3.1 + 1;

      if (extras.length > 0) {
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(...COLORS.emerald700);
        doc.text(extras.join('  •  '), margin + 2, y + 2);
        y += 3.5;
      }

      y += 4;
    }
  }

  // ================= SIGNATURES BLOCK =================
  if (y > pageHeight - 34) {
    doc.addPage();
    y = 22;
  } else {
    y += 4;
  }

  const sigW = 68;
  const leftSigX = margin + 10;
  const rightSigX = pageWidth - margin - 10 - sigW;

  doc.setDrawColor(...COLORS.slate500);
  doc.setLineWidth(0.3);
  doc.line(leftSigX, y + 10, leftSigX + sigW, y + 10);
  doc.line(rightSigX, y + 10, rightSigX + sigW, y + 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.slate700);
  doc.text('Cajero / Responsable de Caja', leftSigX + sigW / 2, y + 14.5, {
    align: 'center',
  });
  doc.text('Dueno / Supervisor (Conforme)', rightSigX + sigW / 2, y + 14.5, {
    align: 'center',
  });

  // ================= FOOTER ON ALL PAGES =================
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.slate500);
    doc.text(
      'Generado automaticamente por ComercioPro',
      margin,
      pageHeight - 5.8
    );
    doc.text(
      `${data.storeName || 'ComercioPro'}  •  ${generatedAtStr}`,
      pageWidth / 2,
      pageHeight - 5.8,
      { align: 'center' }
    );
    doc.text(`Pagina ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 5.8, {
      align: 'right',
    });
  }

  return { doc, fileName: buildFileName(data.storeName || 'ComercioPro', data.reportDateKey) };
}

export async function downloadOrShareDailyClosingPDF(
  data: DailyClosingPdfData
): Promise<'shared' | 'downloaded'> {
  const { doc, fileName } = buildDailyClosingPDF(data);

  // On mobile/touch devices that support Web Share API with files,
  // open the native share sheet so users can send to WhatsApp, email, Drive, etc.
  const isMobileLike =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    (navigator.maxTouchPoints > 0 ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));

  if (isMobileLike && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const pdfBlob = doc.output('blob');
      const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });
      if (
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [pdfFile] })
      ) {
        await navigator.share({
          title: `Cierre Diario - ${data.storeName || 'ComercioPro'}`,
          text: `Cierre diario de ${data.storeName || 'ComercioPro'} (${data.summary.date}).`,
          files: [pdfFile],
        });
        return 'shared';
      }
    } catch (err) {
      // If user intentionally cancelled share sheet, don't force download
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
      // Otherwise fallback to normal download
    }
  }

  doc.save(fileName);
  return 'downloaded';
}
