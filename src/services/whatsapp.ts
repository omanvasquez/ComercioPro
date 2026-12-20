import { SaleTicket, Customer, CreditTransaction } from '../types';

export function sanitizePhone(phone: string): string {
  // Limpiar caracteres no numéricos
  let clean = phone.replace(/\D/g, '');
  // Si empieza con 0 (ej. 0412...), reemplazar por 58
  if (clean.startsWith('0')) {
    clean = '58' + clean.slice(1);
  } else if (!clean.startsWith('58') && clean.length === 10) {
    clean = '58' + clean;
  }
  return clean;
}

export function generateSaleTicketWhatsApp(ticket: SaleTicket, storeName: string): string {
  const dateStr = new Date(ticket.timestamp).toLocaleString('es-VE', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  const itemsList = ticket.items
    .map(
      (item) =>
        `• ${item.quantity} ${item.unit} x ${item.productName}: $${item.totalUSD.toFixed(2)} (Bs ${item.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })})`
    )
    .join('\n');

  const paymentDetails = ticket.payments
    .map((p) => {
      const labels: Record<string, string> = {
        usd_cash: '💵 Efectivo $',
        ves_cash: '💵 Efectivo Bs',
        pago_movil: '📱 Pago Móvil',
        punto_venta: '💳 Punto de Venta',
        biopago: '🧬 BioPago',
        cashea: '🛍️ Cashea (Por cobrar)',
        fiado: '📝 Fiado (Crédito)',
      };
      return `  - ${labels[p.method] || p.method}: $${p.amountUSD.toFixed(2)} (Bs ${p.amountVES.toFixed(2)})`;
    })
    .join('\n');

  const text = `🏪 *${storeName}*
🧾 *Ticket #${ticket.ticketNumber}*
📅 Fecha: ${dateStr}
👤 Atendido por: ${ticket.cashierName}
💱 Tasa aplicada: Bs ${ticket.exchangeRateSnapshot.appliedRate.toFixed(2)}

🛒 *Detalle de compra:*
${itemsList}

💰 *TOTAL:* $${ticket.totalUSD.toFixed(2)} / *Bs ${ticket.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}*

💳 *Forma de pago:*
${paymentDetails}
${ticket.changeGivenVES ? `🔄 Vuelto entregado: Bs ${ticket.changeGivenVES.toFixed(2)}\n` : ''}${ticket.changeCreditedUSD ? `⭐ Vuelto a favor guardado: $${ticket.changeCreditedUSD.toFixed(2)}\n` : ''}
¡Muchas gracias por su compra! 🙏`;

  return encodeURIComponent(text);
}

export function generateCreditChargeWhatsApp(
  customer: Customer,
  chargeAmountUSD: number,
  chargeAmountVES: number,
  storeName: string,
  rate: number
): string {
  const text = `🏪 *${storeName}*
Hola *${customer.name}*, registramos un nuevo consumo a crédito:

➕ *Monto cargado:* $${chargeAmountUSD.toFixed(2)} (Aprox. Bs ${chargeAmountVES.toFixed(2)} a tasa Bs ${rate.toFixed(2)})
📊 *Saldo total adeudado:* *$${customer.currentDebtUSD.toFixed(2)}*
${customer.positiveBalanceUSD > 0 ? `⭐ Saldo a favor disponible: $${customer.positiveBalanceUSD.toFixed(2)}\n` : ''}
Gracias por su confianza. 🤝`;

  return encodeURIComponent(text);
}

export interface PendingCreditItemLine {
  quantity: number;
  unit: string;
  productName: string;
  totalUSD: number;
}

export interface PendingCreditEntry {
  transactionId: string;
  timestamp: number;
  ticketNumber?: number;
  ticketTotalUSD?: number;
  originalChargeUSD: number;
  remainingUSD: number;
  isPartiallyPaid: boolean;
  isMixedPayment: boolean;
  notes?: string;
  items: PendingCreditItemLine[];
}

export function getPendingCreditBreakdown(
  customerDebtUSD: number,
  customerTransactions: CreditTransaction[],
  sales: SaleTicket[]
): PendingCreditEntry[] {
  const debt = Math.max(0, Math.round(customerDebtUSD * 100) / 100);
  if (debt <= 0) return [];

  // Orden cronológico: más antiguo primero (FIFO)
  const cargos = customerTransactions
    .filter((tx) => tx.type === 'cargo' && tx.amountUSD > 0)
    .sort((a, b) => a.timestamp - b.timestamp);

  if (cargos.length === 0) return [];

  const totalCargosUSD = cargos.reduce((sum, tx) => sum + tx.amountUSD, 0);
  let coveredUSD = Math.max(0, Math.round((totalCargosUSD - debt) * 100) / 100);

  const pending: PendingCreditEntry[] = [];

  for (const tx of cargos) {
    const chargeAmount = Math.round(tx.amountUSD * 100) / 100;

    if (coveredUSD >= chargeAmount - 0.005) {
      coveredUSD = Math.max(0, Math.round((coveredUSD - chargeAmount) * 100) / 100);
      continue;
    }

    const isPartiallyPaid = coveredUSD > 0.005;
    const remainingUSD = Math.round((chargeAmount - coveredUSD) * 100) / 100;
    coveredUSD = 0;

    const linkedTicket = tx.saleTicketId
      ? sales.find((s) => s.id === tx.saleTicketId)
      : undefined;

    const isMixedPayment = Boolean(
      linkedTicket && linkedTicket.totalUSD > chargeAmount + 0.009
    );

    pending.push({
      transactionId: tx.id,
      timestamp: tx.timestamp,
      ticketNumber: linkedTicket?.ticketNumber,
      ticketTotalUSD: linkedTicket?.totalUSD,
      originalChargeUSD: chargeAmount,
      remainingUSD,
      isPartiallyPaid,
      isMixedPayment,
      notes: tx.notes,
      items: linkedTicket
        ? linkedTicket.items.map((item) => ({
            quantity: item.quantity,
            unit: item.unit,
            productName: item.productName,
            totalUSD: item.totalUSD,
          }))
        : [],
    });
  }

  return pending;
}

export function generateCreditReminderWhatsApp(
  customer: Customer,
  customerTransactions: CreditTransaction[],
  sales: SaleTicket[],
  storeName: string,
  rate: number
): string {
  const MAX_DETAILED_TICKETS = 10;
  const MAX_TOTAL_ITEMS = 40;

  const pending = getPendingCreditBreakdown(
    customer.currentDebtUSD,
    customerTransactions,
    sales
  );

  // Proteger el límite de longitud de enlaces wa.me priorizando los más recientes en detalle
  const detailedEntries: PendingCreditEntry[] = [];
  let itemCount = 0;

  for (let i = pending.length - 1; i >= 0; i--) {
    const entry = pending[i];
    const nextItemCount = itemCount + entry.items.length;
    if (
      detailedEntries.length >= MAX_DETAILED_TICKETS ||
      (detailedEntries.length > 0 && nextItemCount > MAX_TOTAL_ITEMS)
    ) {
      break;
    }
    detailedEntries.unshift(entry);
    itemCount = nextItemCount;
  }

  const olderCount = pending.length - detailedEntries.length;
  const olderEntries = olderCount > 0 ? pending.slice(0, olderCount) : [];
  const olderSumUSD = olderEntries.reduce((sum, e) => sum + e.remainingUSD, 0);

  const sections: string[] = [];

  if (olderEntries.length > 0) {
    sections.push(
      `• ${olderEntries.length} ${olderEntries.length === 1 ? 'ticket anterior pendiente' : 'tickets anteriores pendientes'}: *$${olderSumUSD.toFixed(2)}*`
    );
  }

  for (const entry of detailedEntries) {
    const dateStr = new Date(entry.timestamp).toLocaleDateString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    const header = entry.ticketNumber
      ? `🧾 *Ticket #${entry.ticketNumber}* (${dateStr})`
      : `🧾 *Cargo fiado* (${dateStr})`;

    const lines: string[] = [header];

    if (entry.items.length > 0) {
      const MAX_ITEMS_PER_TICKET = 25;
      const shownItems = entry.items.slice(0, MAX_ITEMS_PER_TICKET);
      for (const item of shownItems) {
        lines.push(
          `• ${item.quantity} ${item.unit} × ${item.productName} ($${item.totalUSD.toFixed(2)})`
        );
      }
      if (entry.items.length > MAX_ITEMS_PER_TICKET) {
        lines.push(`• ...y ${entry.items.length - MAX_ITEMS_PER_TICKET} artículo(s) más`);
      }
    } else if (entry.notes && entry.notes !== 'Compra a crédito en caja') {
      lines.push(`• ${entry.notes}`);
    }

    if (entry.isMixedPayment && entry.ticketTotalUSD !== undefined && entry.isPartiallyPaid) {
      lines.push(
        `Total ticket: $${entry.ticketTotalUSD.toFixed(2)} • Fiado: $${entry.originalChargeUSD.toFixed(2)} (restan *$${entry.remainingUSD.toFixed(2)}* por abonos previos)`
      );
    } else if (entry.isMixedPayment && entry.ticketTotalUSD !== undefined) {
      lines.push(
        `Total ticket: $${entry.ticketTotalUSD.toFixed(2)} • Subtotal fiado: *$${entry.remainingUSD.toFixed(2)}*`
      );
    } else if (entry.isPartiallyPaid) {
      lines.push(
        `Subtotal fiado: $${entry.originalChargeUSD.toFixed(2)} (restan *$${entry.remainingUSD.toFixed(2)}* por abonos previos)`
      );
    } else {
      lines.push(`Subtotal fiado: *$${entry.remainingUSD.toFixed(2)}*`);
    }

    sections.push(lines.join('\n'));
  }

  const totalVES = customer.currentDebtUSD * rate;
  const formattedVES = totalVES.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const formattedRate = rate.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const detailBlock = sections.length > 0 ? `\n\n${sections.join('\n\n')}` : '';

  const text = `🏪 *${storeName}*
Hola *${customer.name}*, te compartimos el resumen de tu cuenta pendiente:${detailBlock}

💰 *Total pendiente:* *$${customer.currentDebtUSD.toFixed(2)}*
(Aprox. Bs ${formattedVES} a tasa Bs ${formattedRate})

¡Gracias por tu confianza! 🙏`;

  return encodeURIComponent(text);
}

export function generateCreditPaymentWhatsApp(
  customer: Customer,
  paidUSD: number,
  paidVES: number,
  storeName: string
): string {
  const text = `🏪 *${storeName}*
Hola *${customer.name}*, hemos registrado su abono con éxito:

✅ *Abono recibido:* $${paidUSD.toFixed(2)} (Bs ${paidVES.toFixed(2)})
📉 *Saldo restante pendiente:* *$${customer.currentDebtUSD.toFixed(2)}*
${customer.positiveBalanceUSD > 0 ? `⭐ Saldo a favor disponible: $${customer.positiveBalanceUSD.toFixed(2)}\n` : ''}
¡Gracias por mantener su cuenta al día! 🙏`;

  return encodeURIComponent(text);
}

export function generateDailyClosingWhatsApp(
  summary: {
    date: string;
    totalUSD: number;
    totalVES: number;
    grossProfitUSD?: number;
    netProfitUSD: number;
    expensesUSD?: number;
    expensesVES?: number;
    cashUSD: number;
    cashVES: number;
    pagoMovilVES: number;
    puntoVES: number;
    biopagoVES?: number;
    creditIssuedUSD: number;
    creditCollectedUSD: number;
  },
  storeName: string,
  productsSold?: { name: string; quantity: number; unit: string; totalUSD: number }[],
  expensesList?: { description: string; amountUSD: number; category: string }[],
  wastesList?: { productName: string; quantity: number; unit: string; costUSD: number; reason: string }[],
  hideProfit?: boolean
): string {
  let productsBlock = '';
  if (productsSold && productsSold.length > 0) {
    const list = productsSold
      .slice(0, 15) // Top 15 productos
      .map((p) => `• ${p.quantity} ${p.unit} × ${p.name} ($${p.totalUSD.toFixed(2)})`)
      .join('\n');
    productsBlock = `\n\n🛒 *Salida de Mercancía Hoy (${productsSold.length}):*\n${list}${productsSold.length > 15 ? '\n• ...y otros más' : ''}`;
  }

  let expensesBlock = '';
  if (expensesList && expensesList.length > 0) {
    const list = expensesList
      .map((e) => `• ${e.description}: -$${e.amountUSD.toFixed(2)}`)
      .join('\n');
    expensesBlock = `\n\n💸 *Salidas / Gastos de Caja (-$${(summary.expensesUSD || 0).toFixed(2)}):*\n${list}`;
  }

  let wastesBlock = '';
  if (wastesList && wastesList.length > 0) {
    const totalWasteCost = wastesList.reduce((acc, w) => acc + w.costUSD, 0);
    const list = wastesList
      .map((w) => `• ${w.quantity} ${w.unit} × ${w.productName} (-$${w.costUSD.toFixed(2)}) [${w.reason}]`)
      .join('\n');
    wastesBlock = `\n\n⚠️ *Mermas / Consumo Propio (-$${totalWasteCost.toFixed(2)}):*\n${list}`;
  }

  const text = `📊 *CIERRE DIARIO - ${storeName}*
📅 Fecha: ${summary.date}

💵 *Facturación Total:* $${summary.totalUSD.toFixed(2)} (Bs ${summary.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })})
${summary.expensesUSD ? `💸 *Total Gastos de Caja:* -$${summary.expensesUSD.toFixed(2)}\n` : ''}${hideProfit ? '' : `📈 *Ganancia Neta de Bolsillo:* $${summary.netProfitUSD.toFixed(2)}`}

📦 *Arqueo de Gaveta y Bancos (Dinero Real):*
- 💵 Efectivo $: $${summary.cashUSD.toFixed(2)}
- 💵 Efectivo Bs: Bs ${summary.cashVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
- 📱 Pago Móvil: Bs ${summary.pagoMovilVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
- 💳 Punto de Venta: Bs ${summary.puntoVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
- 🧬 BioPago: Bs ${(summary.biopagoVES || 0).toLocaleString('es-VE', { minimumFractionDigits: 2 })}

📝 *Balance de Fiados:*
- Fiados concedidos hoy: $${summary.creditIssuedUSD.toFixed(2)}
- Abonos cobrados hoy: $${summary.creditCollectedUSD.toFixed(2)}${expensesBlock}${wastesBlock}${productsBlock}

Generado automáticamente por ComercioPro.`;

  return encodeURIComponent(text);
}

export function generateWeeklyReportWhatsApp(
  summary: {
    totalUSD: number;
    totalVES: number;
    grossProfitUSD: number;
    expensesUSD: number;
    netProfitUSD: number;
    profitMarginPercent: number;
    ticketsCount: number;
    averageTicketUSD: number;
    averageDailyUSD: number;
    cashUSD: number;
    cashVES: number;
    pagoMovilVES: number;
    puntoVES: number;
    biopagoVES?: number;
    creditIssuedUSD: number;
    creditCollectedUSD: number;
  },
  storeName: string
): string {
  const text = `📈 *REPORTE SEMANAL (7 DÍAS) - ${storeName}*
🗓️ Período: Últimos 7 días

💵 *Facturación 7 Días:* $${summary.totalUSD.toFixed(2)} (Bs ${summary.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })})
💸 *Gastos de Operación:* -$${summary.expensesUSD.toFixed(2)}
🏆 *Ganancia Neta Real:* +$${summary.netProfitUSD.toFixed(2)} (Margen: ${summary.profitMarginPercent.toFixed(1)}%)

📊 *Rendimiento y Promedios:*
• Venta diaria promedio: $${summary.averageDailyUSD.toFixed(2)} / día
• Total tickets cobrados: ${summary.ticketsCount} compras
• Ticket promedio: $${summary.averageTicketUSD.toFixed(2)} / cliente

📦 *Canales de Cobro de la Semana:*
• 💵 Efectivo $: $${summary.cashUSD.toFixed(2)}
• 💵 Efectivo Bs: Bs ${summary.cashVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
• 📱 Pago Móvil: Bs ${summary.pagoMovilVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
• 💳 Punto de Venta: Bs ${summary.puntoVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
• 🧬 BioPago: Bs ${(summary.biopagoVES || 0).toLocaleString('es-VE', { minimumFractionDigits: 2 })}

📝 *Movimiento de Fiados de la Semana:*
• Fiados otorgados: $${summary.creditIssuedUSD.toFixed(2)}
• Abonos cobrados: $${summary.creditCollectedUSD.toFixed(2)}

Generado automáticamente por ComercioPro.`;

  return encodeURIComponent(text);
}

export function generateMonthlyReportWhatsApp(
  summary: {
    monthName: string;
    totalUSD: number;
    totalVES: number;
    grossProfitUSD: number;
    expensesUSD: number;
    netProfitUSD: number;
    profitMarginPercent: number;
    growthPercent: number;
    ticketsCount: number;
    averageTicketUSD: number;
    averageDailyUSD: number;
    cashUSD: number;
    cashVES: number;
    pagoMovilVES: number;
    puntoVES: number;
    biopagoVES?: number;
    creditIssuedUSD: number;
    creditCollectedUSD: number;
    collectionRatePercent: number;
  },
  storeName: string
): string {
  const text = `📊 *CIERRE FINANCIERO MENSUAL - ${storeName}*
🗓️ Mes: ${summary.monthName.toUpperCase()}
${summary.growthPercent !== 0 ? `🚀 Crecimiento vs mes anterior: ${summary.growthPercent > 0 ? '+' : ''}${summary.growthPercent}%\n` : ''}
💵 *Facturación Acumulada:* $${summary.totalUSD.toFixed(2)} (Bs ${summary.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })})
💸 *Gastos de Caja / Operación:* -$${summary.expensesUSD.toFixed(2)}
🏆 *Utilidad Neta de Bolsillo:* +$${summary.netProfitUSD.toFixed(2)} (Margen: ${summary.profitMarginPercent.toFixed(1)}%)

📈 *Indicadores Clave del Mes:*
• Venta promedio por día: $${summary.averageDailyUSD.toFixed(2)}
• Tickets / compras cobradas: ${summary.ticketsCount} tickets
• Compra promedio: $${summary.averageTicketUSD.toFixed(2)} / ticket

📦 *Ingresos por Canal de Pago:*
• 💵 Efectivo $: $${summary.cashUSD.toFixed(2)}
• 💵 Efectivo Bs: Bs ${summary.cashVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
• 📱 Pago Móvil: Bs ${summary.pagoMovilVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
• 💳 Punto de Venta: Bs ${summary.puntoVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
• 🧬 BioPago: Bs ${(summary.biopagoVES || 0).toLocaleString('es-VE', { minimumFractionDigits: 2 })}

📝 *Créditos y Fiados del Mes:*
• Fiados otorgados: $${summary.creditIssuedUSD.toFixed(2)}
• Abonos recuperados: $${summary.creditCollectedUSD.toFixed(2)}
• Tasa de cobranza: ${summary.collectionRatePercent.toFixed(1)}%

Generado automáticamente por ComercioPro.`;

  return encodeURIComponent(text);
}

export function openWhatsAppLink(phone: string, encodedText: string): void {
  const clean = sanitizePhone(phone);
  const url = clean.length > 5 
    ? `https://wa.me/${clean}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
  window.open(url, '_blank');
}
