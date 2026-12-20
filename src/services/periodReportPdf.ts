import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CreditTransaction,
  Customer,
  Expense,
  InventoryWaste,
  Product,
  SaleTicket,
} from '../types';

export interface PeriodReportPdfData {
  periodType: 'weekly' | 'monthly';
  periodLabel: string; // e.g. "Ultimos 7 dias" or "Diciembre 2026"
  dateRangeLabel: string; // e.g. "14/12/2026 - 20/12/2026"
  storeName: string;
  storePhone?: string;
  ownerEmail?: string;
  generatedBy?: string;
  effectiveRate: number;
  bcvRate: number;
  isManualRate: boolean;
  summary: {
    totalUSD: number;
    totalVES: number;
    totalCostUSD: number;
    grossProfitUSD: number;
    expensesUSD: number;
    expensesVES: number;
    netProfitUSD: number;
    profitMarginPercent: number;
    ticketsCount: number;
    averageTicketUSD: number;
    averageDailyUSD: number;
    cashUSD: number;
    cashVES: number;
    pagoMovilVES: number;
    puntoVES: number;
    biopagoVES: number;
    creditIssuedUSD: number;
    creditCollectedUSD: number;
    expensesByCategory: Record<string, number>;
    growthPercent?: number;
    collectionRatePercent?: number;
  };
  sales: SaleTicket[];
  expenses: Expense[];
  wastes: InventoryWaste[];
  allProducts: Product[];
  customers: Customer[];
  allTransactions: CreditTransaction[];
  inventoryValuationUSD: number;
  inventoryRetailValuationUSD: number;
  inventoryPotentialProfitUSD: number;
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
  indigo700: [67, 56, 202] as [number, number, number],
  indigo50: [238, 242, 255] as [number, number, number],
  rose700: [190, 18, 60] as [number, number, number],
  rose50: [255, 241, 242] as [number, number, number],
  amber700: [180, 83, 9] as [number, number, number],
  amber50: [255, 251, 235] as [number, number, number],
  yellow900: [113, 63, 18] as [number, number, number],
  yellow50: [254, 252, 232] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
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

const PAYMENT_LABELS: Record<string, string> = {
  usd_cash: 'Efectivo $',
  ves_cash: 'Efectivo Bs',
  pago_movil: 'Pago Movil',
  punto_venta: 'Punto de Venta',
  biopago: 'BioPago',
  cashea: 'Cashea',
  fiado: 'Fiado',
};

const WASTE_REASON_LABELS: Record<string, string> = {
  consumo_propio: 'Consumo Propio',
  danado: 'Producto Danado',
  vencido: 'Producto Vencido',
  otro: 'Ajuste Inventario',
};

function fmtUSD(v: number): string {
  const n = Number.isFinite(v) ? v : 0;
  return `$${n.toFixed(2)}`;
}

function fmtVES(v: number): string {
  const n = Number.isFinite(v) ? v : 0;
  return `Bs ${n.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function slugifyStore(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'comerciopro'
  );
}

function buildFileName(periodType: 'weekly' | 'monthly', storeName: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = periodType === 'weekly' ? 'reporte-semanal' : 'reporte-mensual';
  const suffix = periodType === 'weekly' ? `${y}-${m}-${d}` : `${y}-${m}`;
  return `${prefix}-${slugifyStore(storeName)}-${suffix}.pdf`;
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
  pageWidth: number,
  accentColor: [number, number, number]
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 34) {
    doc.addPage();
    y = 14;
  }

  doc.setFillColor(...accentColor);
  doc.rect(margin, y, 2.2, 7.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.slate900);
  doc.text(title, margin + 4.5, y + 3.8);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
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

export function buildPeriodReportPDF(data: PeriodReportPdfData): {
  doc: jsPDF;
  fileName: string;
} {
  const isWeekly = data.periodType === 'weekly';
  const accentColor = isWeekly ? COLORS.indigo700 : COLORS.emerald600;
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

  // ================= HEADER =================
  doc.setFillColor(...COLORS.slate900);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setFillColor(...accentColor);
  doc.rect(0, 32, pageWidth, 1.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(isWeekly ? 165 : 52, isWeekly ? 180 : 211, isWeekly ? 252 : 153);
  doc.text(
    isWeekly
      ? 'REPORTE SEMANAL (7 DIAS)  •  ANALISIS DETALLADO'
      : 'CIERRE FINANCIERO MENSUAL  •  ANALISIS DETALLADO',
    margin,
    9
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.white);
  doc.text(data.storeName || 'ComercioPro', margin, 16.8);

  const contactParts: string[] = [];
  if (data.storePhone) contactParts.push(`Tel: ${data.storePhone}`);
  if (data.ownerEmail) contactParts.push(data.ownerEmail);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.7);
  doc.setTextColor(203, 213, 225);
  doc.text(
    contactParts.length > 0 ? contactParts.join('  |  ') : 'Control Comercial ComercioPro',
    margin,
    22.5
  );

  if (data.generatedBy) {
    doc.setFontSize(7.2);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generado por: ${data.generatedBy}`, margin, 27.6);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.white);
  doc.text(data.periodLabel, pageWidth - margin, 11.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(203, 213, 225);
  doc.text(`Rango: ${data.dateRangeLabel}`, pageWidth - margin, 16.8, { align: 'right' });
  doc.text(`Emitido: ${generatedAtStr}`, pageWidth - margin, 21.8, { align: 'right' });
  doc.text(
    `Tasa: Bs ${data.effectiveRate.toFixed(2)} / USD${data.isManualRate ? ' (Manual)' : ' (BCV)'}`,
    pageWidth - margin,
    26.8,
    { align: 'right' }
  );

  let y = 39;

  // ================= 1. RESUMEN FINANCIERO =================
  y = drawSectionTitle(
    doc,
    '1. Resumen Financiero y KPIs del Periodo',
    'Indicadores consolidados de ventas, costos, gastos, mermas, utilidad neta y promedios.',
    y,
    margin,
    pageWidth,
    accentColor
  );

  const gap = 2.5;
  const cardW = (contentWidth - gap * 3) / 4;
  const cardH = 16;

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
    doc.setFontSize(6.1);
    doc.setTextColor(...COLORS.slate500);
    doc.text(label.toUpperCase(), x + 2.6, cy + 4.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...valueColor);
    doc.text(value, x + 2.6, cy + 9.9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.slate700);
    doc.text(sub, x + 2.6, cy + 13.9, { maxWidth: cardW - 5 });
  };

  drawKpi(0, 0, 'Facturacion Total', fmtUSD(data.summary.totalUSD), fmtVES(data.summary.totalVES), COLORS.slate50, COLORS.slate200, COLORS.slate900);
  drawKpi(1, 0, 'Costo Mercancia', fmtUSD(data.summary.totalCostUSD), 'Costo de reposicion vendido', COLORS.slate50, COLORS.slate200, COLORS.slate700);
  drawKpi(2, 0, 'Ganancia Bruta', fmtUSD(data.summary.grossProfitUSD), 'Facturacion - Costo', COLORS.slate50, COLORS.slate200, COLORS.indigo700);
  drawKpi(3, 0, 'Gastos Operacion', `-${fmtUSD(data.summary.expensesUSD)}`, fmtVES(data.summary.expensesVES), COLORS.rose50, [254, 205, 211], COLORS.rose700);

  drawKpi(
    0,
    1,
    'Ganancia Neta Real',
    `${data.summary.netProfitUSD >= 0 ? '+' : ''}${fmtUSD(data.summary.netProfitUSD)}`,
    `Margen neto: ${data.summary.profitMarginPercent.toFixed(1)}%`,
    COLORS.emerald50,
    [167, 243, 208],
    data.summary.netProfitUSD >= 0 ? COLORS.emerald700 : COLORS.rose700
  );
  drawKpi(
    1,
    1,
    'Venta Diaria Prom.',
    fmtUSD(data.summary.averageDailyUSD),
    isWeekly ? 'Promedio sobre 7 dias' : 'Promedio dias transcurridos',
    COLORS.slate50,
    COLORS.slate200,
    COLORS.slate900
  );
  drawKpi(
    2,
    1,
    'Tickets Emitidos',
    String(data.summary.ticketsCount),
    `Ticket prom.: ${fmtUSD(data.summary.averageTicketUSD)}`,
    COLORS.slate50,
    COLORS.slate200,
    COLORS.slate900
  );
  drawKpi(
    3,
    1,
    'Mermas / Consumo',
    `-${fmtUSD(totalWastesCostUSD)}`,
    `${fmtVES(totalWastesCostVES)} (${data.wastes.length})`,
    COLORS.amber50,
    [253, 230, 138],
    COLORS.amber700
  );

  y += cardH * 2 + gap + 3.5;

  if (!isWeekly) {
    const growthVal = data.summary.growthPercent || 0;
    const collVal = data.summary.collectionRatePercent ?? 100;
    doc.setFillColor(...COLORS.indigo50);
    doc.setDrawColor(199, 210, 254);
    doc.roundedRect(margin, y, contentWidth, 8.5, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...COLORS.indigo700);
    doc.text(
      `Crecimiento vs mes anterior: ${growthVal > 0 ? '+' : ''}${growthVal}%`,
      margin + 3,
      y + 5.5
    );
    doc.text(
      `Tasa de cobranza de creditos (Fiado / Cashea): ${collVal.toFixed(1)}%`,
      pageWidth - margin - 3,
      y + 5.5,
      { align: 'right' }
    );
    y += 12.5;
  } else {
    y += 2;
  }

  // ================= 2. RENDIMIENTO DIA POR DIA =================
  y = drawSectionTitle(
    doc,
    '2. Rendimiento Dia por Dia',
    'Evolucion cronologica de ventas, costos, gastos y utilidad neta para detectar tendencias.',
    y,
    margin,
    pageWidth,
    accentColor
  );

  const dayMap = new Map<
    string,
    { label: string; sortKey: string; tickets: number; salesUSD: number; costUSD: number; expensesUSD: number }
  >();

  const toDayKey = (ts: number) => {
    const d = new Date(ts);
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return {
      key: `${yy}-${mm}-${dd}`,
      label: d.toLocaleDateString('es-VE', { weekday: 'short', day: '2-digit', month: '2-digit' }),
    };
  };

  if (isWeekly) {
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const { key, label } = toDayKey(d.getTime());
      dayMap.set(key, { label, sortKey: key, tickets: 0, salesUSD: 0, costUSD: 0, expensesUSD: 0 });
    }
  } else {
    const now = new Date();
    for (let day = 1; day <= now.getDate(); day++) {
      const d = new Date(now.getFullYear(), now.getMonth(), day);
      const { key, label } = toDayKey(d.getTime());
      dayMap.set(key, { label, sortKey: key, tickets: 0, salesUSD: 0, costUSD: 0, expensesUSD: 0 });
    }
  }

  for (const s of data.sales) {
    const { key, label } = toDayKey(s.timestamp);
    const existing = dayMap.get(key) || { label, sortKey: key, tickets: 0, salesUSD: 0, costUSD: 0, expensesUSD: 0 };
    existing.tickets += 1;
    existing.salesUSD += s.totalUSD;
    existing.costUSD += s.totalCostUSD;
    dayMap.set(key, existing);
  }

  for (const e of data.expenses) {
    const { key, label } = toDayKey(e.timestamp);
    const existing = dayMap.get(key) || { label, sortKey: key, tickets: 0, salesUSD: 0, costUSD: 0, expensesUSD: 0 };
    existing.expensesUSD += e.amountUSD;
    dayMap.set(key, existing);
  }

  const dailyRows = Array.from(dayMap.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map((d) => {
      const net = d.salesUSD - d.costUSD - d.expensesUSD;
      const mrg = d.salesUSD > 0 ? (net / d.salesUSD) * 100 : 0;
      return [
        d.label,
        String(d.tickets),
        fmtUSD(d.salesUSD),
        fmtUSD(d.costUSD),
        `-${fmtUSD(d.expensesUSD)}`,
        `${net >= 0 ? '+' : ''}${fmtUSD(net)}`,
        `${mrg.toFixed(1)}%`,
      ];
    });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'striped',
    headStyles: { fillColor: COLORS.slate900, textColor: COLORS.white, fontSize: 7.2, fontStyle: 'bold', cellPadding: 1.9 },
    bodyStyles: { fontSize: 7.1, textColor: COLORS.slate700, cellPadding: 1.6 },
    footStyles: { fillColor: COLORS.emerald50, textColor: COLORS.emerald700, fontSize: 7.3, fontStyle: 'bold', cellPadding: 1.9 },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: COLORS.slate900, cellWidth: 28 },
      1: { halign: 'center', cellWidth: 16 },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', textColor: COLORS.rose700 },
      5: { halign: 'right', fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 18 },
    },
    head: [['Dia', 'Tickets', 'Ventas USD', 'Costo USD', 'Gastos USD', 'Ganancia Neta', 'Margen %']],
    body: dailyRows,
    foot: [[
      'TOTAL PERIODO',
      String(data.summary.ticketsCount),
      fmtUSD(data.summary.totalUSD),
      fmtUSD(data.summary.totalCostUSD),
      `-${fmtUSD(data.summary.expensesUSD)}`,
      `${data.summary.netProfitUSD >= 0 ? '+' : ''}${fmtUSD(data.summary.netProfitUSD)}`,
      `${data.summary.profitMarginPercent.toFixed(1)}%`,
    ]],
  });

  y = getLastY(doc, y + 25) + 6;

  // ================= 3. CANALES DE COBRO Y CREDITOS =================
  y = drawSectionTitle(
    doc,
    '3. Canales de Cobro y Balance de Creditos',
    'Saldos netos por canal de pago (ventas + abonos menos gastos pagados desde ese canal).',
    y,
    margin,
    pageWidth,
    accentColor
  );

  const creditBalance = data.summary.creditCollectedUSD - data.summary.creditIssuedUSD;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: COLORS.slate900, textColor: COLORS.white, fontSize: 7.4, fontStyle: 'bold', cellPadding: 2 },
    bodyStyles: { fontSize: 7.5, textColor: COLORS.slate700, cellPadding: 2 },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: COLORS.slate900 },
      1: { halign: 'right', fontStyle: 'bold', textColor: COLORS.emerald700 },
      2: { halign: 'right', textColor: COLORS.slate500 },
    },
    head: [['Canal / Metodo', 'Saldo Neto (Moneda Original)', 'Equivalente Aprox.']],
    body: [
      ['Efectivo en Dolares ($)', fmtUSD(data.summary.cashUSD), fmtVES(data.summary.cashUSD * data.effectiveRate)],
      ['Efectivo en Bolivares (Bs)', fmtVES(data.summary.cashVES), data.effectiveRate > 0 ? fmtUSD(data.summary.cashVES / data.effectiveRate) : '$0.00'],
      ['Pago Movil (Banco)', fmtVES(data.summary.pagoMovilVES), data.effectiveRate > 0 ? fmtUSD(data.summary.pagoMovilVES / data.effectiveRate) : '$0.00'],
      ['Punto de Venta (Terminal)', fmtVES(data.summary.puntoVES), data.effectiveRate > 0 ? fmtUSD(data.summary.puntoVES / data.effectiveRate) : '$0.00'],
      ['BioPago (BDV)', fmtVES(data.summary.biopagoVES), data.effectiveRate > 0 ? fmtUSD(data.summary.biopagoVES / data.effectiveRate) : '$0.00'],
    ],
  });

  y = getLastY(doc, y + 26) + 2.5;

  doc.setFillColor(...COLORS.slate50);
  doc.setDrawColor(...COLORS.slate200);
  doc.roundedRect(margin, y, contentWidth, 9, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.3);
  doc.setTextColor(...COLORS.slate900);
  doc.text('Creditos (Fiado + Cashea):', margin + 3, y + 5.7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.slate700);
  doc.text(
    `Otorgados: ${fmtUSD(data.summary.creditIssuedUSD)}   |   Abonos cobrados: ${fmtUSD(data.summary.creditCollectedUSD)}`,
    margin + 42,
    y + 5.7
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...(creditBalance >= 0 ? COLORS.emerald700 : COLORS.rose700));
  doc.text(
    `Balance neto: ${creditBalance >= 0 ? '+' : ''}${fmtUSD(creditBalance)}`,
    pageWidth - margin - 3,
    y + 5.7,
    { align: 'right' }
  );

  y += 14;

  // ================= 4. RANKING COMPLETO DE PRODUCTOS =================
  const prodMap = new Map<
    string,
    { name: string; unit: string; qty: number; tickets: number; totalUSD: number; costUSD: number }
  >();

  for (const s of data.sales) {
    for (const it of s.items) {
      const key = it.productId || it.productName;
      const cur = prodMap.get(key) || {
        name: it.productName,
        unit: it.unit,
        qty: 0,
        tickets: 0,
        totalUSD: 0,
        costUSD: 0,
      };
      cur.qty = Math.round((cur.qty + it.quantity) * 1000) / 1000;
      cur.tickets += 1;
      cur.totalUSD = Math.round((cur.totalUSD + it.totalUSD) * 100) / 100;
      cur.costUSD = Math.round((cur.costUSD + it.costUSDAtSale * it.quantity) * 100) / 100;
      prodMap.set(key, cur);
    }
  }

  const rankedProducts = Array.from(prodMap.values()).sort((a, b) => b.totalUSD - a.totalUSD);

  y = drawSectionTitle(
    doc,
    `4. Ranking Completo de Productos Vendidos (${rankedProducts.length})`,
    'Todos los articulos del periodo con ventas, costo, ganancia y margen % (ordenados por facturacion).',
    y,
    margin,
    pageWidth,
    accentColor
  );

  if (rankedProducts.length === 0) {
    y = drawEmptyBox(doc, 'No se registraron ventas de productos en este periodo.', y, margin, contentWidth);
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: COLORS.slate900, textColor: COLORS.white, fontSize: 7.1, fontStyle: 'bold', cellPadding: 1.9 },
      bodyStyles: { fontSize: 7, textColor: COLORS.slate700, cellPadding: 1.6 },
      footStyles: { fillColor: COLORS.emerald50, textColor: COLORS.emerald700, fontSize: 7.3, fontStyle: 'bold', cellPadding: 1.9 },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { textColor: COLORS.slate900 },
        2: { halign: 'right', cellWidth: 22 },
        3: { halign: 'center', cellWidth: 13 },
        4: { halign: 'right', cellWidth: 20, fontStyle: 'bold' },
        5: { halign: 'right', cellWidth: 20 },
        6: { halign: 'right', cellWidth: 20, fontStyle: 'bold' },
        7: { halign: 'right', cellWidth: 16 },
      },
      head: [['#', 'Producto', 'Cantidad', 'Tkts', 'Ventas USD', 'Costo USD', 'Ganancia', 'Margen']],
      body: rankedProducts.map((p, idx) => {
        const profit = p.totalUSD - p.costUSD;
        const marginPct = p.totalUSD > 0 ? (profit / p.totalUSD) * 100 : 0;
        return [
          String(idx + 1),
          p.name,
          `${p.qty} ${p.unit}`,
          String(p.tickets),
          fmtUSD(p.totalUSD),
          fmtUSD(p.costUSD),
          fmtUSD(profit),
          `${marginPct.toFixed(1)}%`,
        ];
      }),
      foot: [[
        '',
        `TOTAL (${rankedProducts.length} productos distintos)`,
        '',
        String(data.summary.ticketsCount),
        fmtUSD(data.summary.totalUSD),
        fmtUSD(data.summary.totalCostUSD),
        fmtUSD(data.summary.grossProfitUSD),
        data.summary.totalUSD > 0
          ? `${((data.summary.grossProfitUSD / data.summary.totalUSD) * 100).toFixed(1)}%`
          : '0.0%',
      ]],
    });

    y = getLastY(doc, y + 20) + 6;
  }

  // ================= 5. GASTOS POR CATEGORIA Y DETALLE =================
  y = drawSectionTitle(
    doc,
    `5. Gastos de Operacion (${data.expenses.length})`,
    'Distribucion por categoria y registro detallado de salidas del periodo.',
    y,
    margin,
    pageWidth,
    accentColor
  );

  if (data.expenses.length === 0) {
    y = drawEmptyBox(doc, 'No se registraron gastos operativos en este periodo.', y, margin, contentWidth);
  } else {
    const catRows = Object.entries(data.summary.expensesByCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, amount]) => {
        const pct = data.summary.expensesUSD > 0 ? (amount / data.summary.expensesUSD) * 100 : 0;
        return [EXPENSE_CATEGORY_LABELS[cat] || cat, fmtUSD(amount), `${pct.toFixed(1)}%`];
      });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: COLORS.rose700, textColor: COLORS.white, fontSize: 7.2, fontStyle: 'bold', cellPadding: 1.8 },
      bodyStyles: { fontSize: 7.2, textColor: COLORS.slate700, cellPadding: 1.7 },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: COLORS.slate900 },
        1: { halign: 'right', cellWidth: 28, fontStyle: 'bold', textColor: COLORS.rose700 },
        2: { halign: 'right', cellWidth: 22 },
      },
      head: [['Categoria de Gasto', 'Total USD', '% del Total']],
      body: catRows,
    });

    y = getLastY(doc, y + 16) + 3;

    const sortedExpenses = [...data.expenses].sort((a, b) => a.timestamp - b.timestamp);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: COLORS.slate700, textColor: COLORS.white, fontSize: 7, fontStyle: 'bold', cellPadding: 1.7 },
      bodyStyles: { fontSize: 6.9, textColor: COLORS.slate700, cellPadding: 1.5 },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { textColor: COLORS.slate900 },
        2: { cellWidth: 26 },
        3: { cellWidth: 22 },
        4: { halign: 'right', cellWidth: 20, fontStyle: 'bold' },
        5: { halign: 'right', cellWidth: 24 },
      },
      head: [['Fecha', 'Descripcion', 'Categoria', 'Metodo', 'Monto USD', 'Monto Bs']],
      body: sortedExpenses.map((e) => [
        new Date(e.timestamp).toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit' }),
        e.notes ? `${e.description} (${e.notes})` : e.description,
        EXPENSE_CATEGORY_LABELS[e.category] || e.category,
        PAYMENT_LABELS[e.paymentMethod] || e.paymentMethod,
        `-${fmtUSD(e.amountUSD)}`,
        fmtVES(e.amountVES),
      ]),
    });

    y = getLastY(doc, y + 18) + 6;
  }

  // ================= 6. MERMAS Y CONSUMO PROPIO =================
  y = drawSectionTitle(
    doc,
    `6. Mermas y Consumo Propio (${data.wastes.length})`,
    'Salidas de inventario a costo de reposicion (metrica informativa separada de la ganancia neta).',
    y,
    margin,
    pageWidth,
    accentColor
  );

  if (data.wastes.length === 0) {
    y = drawEmptyBox(doc, 'No se registraron mermas ni consumo propio en este periodo.', y, margin, contentWidth);
  } else {
    const sortedWastes = [...data.wastes].sort((a, b) => a.timestamp - b.timestamp);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: COLORS.amber700, textColor: COLORS.white, fontSize: 7.1, fontStyle: 'bold', cellPadding: 1.8 },
      bodyStyles: { fontSize: 7, textColor: COLORS.slate700, cellPadding: 1.5 },
      footStyles: { fillColor: COLORS.amber50, textColor: COLORS.amber700, fontSize: 7.3, fontStyle: 'bold', cellPadding: 1.8 },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { textColor: COLORS.slate900 },
        2: { halign: 'right', cellWidth: 22 },
        3: { cellWidth: 28 },
        4: { halign: 'right', cellWidth: 22, fontStyle: 'bold' },
        5: { cellWidth: 34 },
      },
      head: [['Fecha', 'Producto', 'Cantidad', 'Motivo', 'Costo USD', 'Notas']],
      body: sortedWastes.map((w) => [
        new Date(w.timestamp).toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit' }),
        w.productName,
        `${w.quantity} ${w.unit}`,
        WASTE_REASON_LABELS[w.reason] || w.reason,
        `-${fmtUSD(w.costUSD)}`,
        w.notes || '-',
      ]),
      foot: [['', 'TOTAL MERMAS', '', '', `-${fmtUSD(totalWastesCostUSD)}`, fmtVES(totalWastesCostVES)]],
    });

    y = getLastY(doc, y + 18) + 6;
  }

  // ================= 7. ESTADO DE INVENTARIO (ESPECIALMENTE UTIL PARA IA) =================
  if (!isWeekly) {
    const lowStockProducts = [...data.allProducts]
      .filter((p) => (Number(p.stock) || 0) <= 5)
      .sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));

    y = drawSectionTitle(
      doc,
      '7. Estado Actual del Inventario y Alertas de Reposicion',
      'Valoracion vigente y productos agotados o con stock bajo (<= 5 unidades) para planificar compras.',
      y,
      margin,
      pageWidth,
      accentColor
    );

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: COLORS.slate900, textColor: COLORS.white, fontSize: 7.3, fontStyle: 'bold', cellPadding: 1.9 },
      bodyStyles: { fontSize: 7.4, textColor: COLORS.slate700, cellPadding: 1.9 },
      columnStyles: {
        0: { halign: 'right', fontStyle: 'bold' },
        1: { halign: 'right', fontStyle: 'bold', textColor: COLORS.indigo700 },
        2: { halign: 'right', fontStyle: 'bold', textColor: COLORS.emerald700 },
        3: { halign: 'center' },
      },
      head: [['Valor a Costo (USD)', 'Valor a Precio Venta (USD)', 'Ganancia Potencial (USD)', 'Productos <= 5 stock']],
      body: [[
        fmtUSD(data.inventoryValuationUSD),
        fmtUSD(data.inventoryRetailValuationUSD),
        fmtUSD(data.inventoryPotentialProfitUSD),
        `${lowStockProducts.length} de ${data.allProducts.length}`,
      ]],
    });

    y = getLastY(doc, y + 16) + 3;

    if (lowStockProducts.length > 0) {
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        theme: 'striped',
        headStyles: { fillColor: COLORS.amber700, textColor: COLORS.white, fontSize: 7.1, fontStyle: 'bold', cellPadding: 1.7 },
        bodyStyles: { fontSize: 7, textColor: COLORS.slate700, cellPadding: 1.5 },
        columnStyles: {
          0: { textColor: COLORS.slate900 },
          1: { cellWidth: 28 },
          2: { halign: 'right', cellWidth: 22, fontStyle: 'bold' },
          3: { halign: 'right', cellWidth: 22 },
          4: { halign: 'right', cellWidth: 22 },
        },
        head: [['Producto (Agotado / Bajo Stock)', 'Categoria', 'Stock Actual', 'Costo USD', 'PVP USD']],
        body: lowStockProducts.map((p) => [
          p.name,
          p.category,
          `${Math.max(0, Number(p.stock) || 0)} ${p.unit}`,
          fmtUSD(p.costUSD || 0),
          fmtUSD(p.priceUSD || 0),
        ]),
      });

      y = getLastY(doc, y + 18) + 6;
    } else {
      y = drawEmptyBox(doc, 'Todos los productos tienen stock mayor a 5 unidades.', y, margin, contentWidth);
    }
  }

  // ================= 8. CUENTAS POR COBRAR (CASHEA VS FIADOS) =================
  const debtors = data.customers
    .filter((c) => c.currentDebtUSD > 0)
    .map((c) => {
      const isCashea = data.allTransactions.some(
        (t) =>
          t.customerId === c.id &&
          t.type === 'cargo' &&
          Boolean(t.notes?.toLowerCase().includes('cashea'))
      );
      return { ...c, isCashea };
    })
    .sort((a, b) => Number(b.isCashea) - Number(a.isCashea) || b.currentDebtUSD - a.currentDebtUSD);

  const totalCasheaDebt = debtors.filter((d) => d.isCashea).reduce((a, d) => a + d.currentDebtUSD, 0);
  const totalNormalDebt = debtors.filter((d) => !d.isCashea).reduce((a, d) => a + d.currentDebtUSD, 0);

  y = drawSectionTitle(
    doc,
    `${isWeekly ? '7' : '8'}. Cuentas por Cobrar Actuales (${debtors.length} clientes)`,
    `Total en calle: ${fmtUSD(totalCasheaDebt + totalNormalDebt)}  |  Cashea: ${fmtUSD(totalCasheaDebt)}  |  Fiados normales: ${fmtUSD(totalNormalDebt)}`,
    y,
    margin,
    pageWidth,
    accentColor
  );

  if (debtors.length === 0) {
    y = drawEmptyBox(doc, 'No hay clientes con deuda pendiente actualmente.', y, margin, contentWidth);
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: COLORS.slate900, textColor: COLORS.white, fontSize: 7.1, fontStyle: 'bold', cellPadding: 1.8 },
      bodyStyles: { fontSize: 7, textColor: COLORS.slate700, cellPadding: 1.5 },
      footStyles: { fillColor: COLORS.yellow50, textColor: COLORS.yellow900, fontSize: 7.3, fontStyle: 'bold', cellPadding: 1.8 },
      columnStyles: {
        0: { textColor: COLORS.slate900 },
        1: { cellWidth: 28 },
        2: { halign: 'center', cellWidth: 20, fontStyle: 'bold' },
        3: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
        4: { halign: 'right', cellWidth: 28 },
      },
      head: [['Cliente', 'Telefono', 'Tipo', 'Deuda USD', 'Equiv. Bs']],
      body: debtors.map((d) => [
        d.name,
        d.phone || '-',
        d.isCashea ? 'CASHEA' : 'FIADO',
        fmtUSD(d.currentDebtUSD),
        fmtVES(d.currentDebtUSD * data.effectiveRate),
      ]),
      foot: [[
        `TOTAL POR COBRAR (${debtors.length} clientes)`,
        '',
        '',
        fmtUSD(totalCasheaDebt + totalNormalDebt),
        fmtVES((totalCasheaDebt + totalNormalDebt) * data.effectiveRate),
      ]],
    });

    y = getLastY(doc, y + 18) + 6;
  }

  // ================= GUIA DE ANALISIS CON IA =================
  if (y > pageHeight - 38) {
    doc.addPage();
    y = 14;
  }
  doc.setFillColor(...COLORS.slate50);
  doc.setDrawColor(...COLORS.slate200);
  doc.roundedRect(margin, y, contentWidth, 24, 1.8, 1.8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.slate900);
  doc.text('Sugerencia para analizar este reporte con tu IA favorita:', margin + 3.5, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.1);
  doc.setTextColor(...COLORS.slate700);
  const tips = [
    '- Sube este PDF a ChatGPT, Gemini o Claude y pide: "Analiza este reporte de mi negocio y dime',
    '  que productos me generan mas ganancia, cuales tienen margen bajo y en que dias vendo mas."',
    '- Tambien puedes preguntar: "Que gastos deberia controlar, que debo reponer urgente y como',
    '  esta mi relacion entre ventas a credito (Fiado/Cashea) y cobranza real?"',
  ];
  doc.text(tips, margin + 3.5, y + 10.5, { lineHeightFactor: 1.45 });

  // ================= FOOTER EN TODAS LAS PAGINAS =================
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.slate500);
    doc.text('Generado automaticamente por ComercioPro', margin, pageHeight - 5.8);
    doc.text(`${data.storeName || 'ComercioPro'}  •  ${data.periodLabel}`, pageWidth / 2, pageHeight - 5.8, {
      align: 'center',
    });
    doc.text(`Pagina ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 5.8, { align: 'right' });
  }

  return { doc, fileName: buildFileName(data.periodType, data.storeName || 'ComercioPro') };
}

export async function downloadOrSharePeriodReportPDF(
  data: PeriodReportPdfData
): Promise<'shared' | 'downloaded'> {
  const { doc, fileName } = buildPeriodReportPDF(data);

  const isMobileLike =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    (navigator.maxTouchPoints > 0 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));

  if (isMobileLike && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const pdfBlob = doc.output('blob');
      const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          title: `${data.periodType === 'weekly' ? 'Reporte Semanal' : 'Reporte Mensual'} - ${data.storeName || 'ComercioPro'}`,
          text: `${data.periodLabel} de ${data.storeName || 'ComercioPro'}.`,
          files: [pdfFile],
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  doc.save(fileName);
  return 'downloaded';
}
