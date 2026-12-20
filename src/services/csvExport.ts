import { Product, SaleTicket } from '../types';

const PAYMENT_LABELS: Record<string, string> = {
  usd_cash: 'Efectivo $',
  ves_cash: 'Efectivo Bs',
  pago_movil: 'Pago Móvil',
  punto_venta: 'Punto de Venta',
  biopago: 'BioPago',
  cashea: 'Cashea',
  fiado: 'Fiado',
};

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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

function todayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function downloadCsvFile(
  fileName: string,
  headers: string[],
  rows: (string | number | undefined | null)[][]
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // BOM UTF-8 (\uFEFF) para que Excel abra acentos y símbolos correctamente
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportInventoryCSV(
  products: Product[],
  storeName: string,
  effectiveRate: number,
  getProductPriceUSD: (p: Product) => number
): void {
  const headers = [
    'Producto',
    'Categoría',
    'Unidad',
    'Modalidad',
    'Stock',
    'Costo USD',
    'Precio Venta USD',
    'Precio Venta Bs',
    'Descuento %',
    'Margen %',
    'Valor Costo Total USD',
    'Valor Venta Total USD',
    'Código de Barras',
  ];

  const rows = [...products]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => {
      const stock = Math.max(0, Number(p.stock) || 0);
      const costUSD = Number(p.costUSD) || 0;
      const priceUSD = getProductPriceUSD(p);
      const priceVES = Math.round(priceUSD * effectiveRate * 100) / 100;
      const marginPct = priceUSD > 0 ? Math.round(((priceUSD - costUSD) / priceUSD) * 1000) / 10 : 0;
      return [
        p.name,
        p.category,
        p.unit,
        p.pricingMode,
        stock,
        costUSD.toFixed(2),
        priceUSD.toFixed(2),
        priceVES.toFixed(2),
        p.discountPercent || 0,
        marginPct.toFixed(1),
        (costUSD * stock).toFixed(2),
        (priceUSD * stock).toFixed(2),
        p.barcode || '',
      ];
    });

  const fileName = `inventario-${slugifyStore(storeName || 'comerciopro')}-${todayKey()}.csv`;
  downloadCsvFile(fileName, headers, rows);
}

export function exportSalesCSV(
  sales: SaleTicket[],
  storeName: string,
  periodSlug: string,
  options?: { hideProfitMetrics?: boolean }
): void {
  const hideProfit = Boolean(options?.hideProfitMetrics);

  const headers = [
    'Fecha',
    'Hora',
    'Ticket',
    'Cliente',
    'Cajero',
    'Producto',
    'Cantidad',
    'Unidad',
    'Precio Unit USD',
    'Total USD',
    'Total Bs',
    ...(hideProfit ? [] : ['Costo Unit USD', 'Ganancia USD']),
    'Tasa Aplicada',
    'Métodos de Pago',
    'Vuelto USD',
    'Vuelto Bs',
    'Vuelto a Favor USD',
  ];

  const sorted = [...sales].sort((a, b) => a.timestamp - b.timestamp);
  const rows: (string | number)[][] = [];

  for (const ticket of sorted) {
    const dt = new Date(ticket.timestamp);
    const dateStr = dt.toLocaleDateString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const timeStr = dt.toLocaleTimeString('es-VE', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const paymentSummary = ticket.payments
      .map((p) => {
        const lbl = PAYMENT_LABELS[p.method] || p.method;
        const ref = p.reference ? ` [Ref: ${p.reference}]` : '';
        return `${lbl}: $${p.amountUSD.toFixed(2)}${ref}`;
      })
      .join(' | ');

    for (const item of ticket.items) {
      const itemProfitUSD = item.totalUSD - item.costUSDAtSale * item.quantity;
      rows.push([
        dateStr,
        timeStr,
        `#${ticket.ticketNumber}`,
        ticket.customerName || 'Mostrador',
        ticket.cashierName || 'Cajero',
        item.productName,
        item.quantity,
        item.unit,
        item.priceUSDAtSale.toFixed(2),
        item.totalUSD.toFixed(2),
        item.totalVES.toFixed(2),
        ...(hideProfit ? [] : [item.costUSDAtSale.toFixed(2), itemProfitUSD.toFixed(2)]),
        ticket.exchangeRateSnapshot.appliedRate.toFixed(2),
        paymentSummary,
        (ticket.changeGivenUSD || 0).toFixed(2),
        (ticket.changeGivenVES || 0).toFixed(2),
        (ticket.changeCreditedUSD || 0).toFixed(2),
      ]);
    }
  }

  const fileName = `ventas-${periodSlug}-${slugifyStore(storeName || 'comerciopro')}.csv`;
  downloadCsvFile(fileName, headers, rows);
}
