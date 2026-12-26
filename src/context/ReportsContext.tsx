import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { SaleTicket, PaymentSplit, TicketItemSnapshot } from '../types';
import { dbInit } from '../services/localDatabase';
import { useCurrency } from './CurrencyContext';
import { useInventory } from './InventoryContext';
import { useCustomers } from './CustomersContext';
import { useExpenses } from './ExpensesContext';
import { useAuth } from './AuthContext';
import { db } from '../services/firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';

interface ReportsContextType {
  sales: SaleTicket[];
  clearAllCalculations: () => void;
  deleteSale: (ticketId: string) => { success: boolean; message: string; ticket?: SaleTicket };
  recordSale: (params: {
    items: {
      productId: string;
      productName: string;
      quantity: number;
      unit: any;
      finalPriceUSD: number;
      finalPriceVES: number;
      costUSD?: number;
    }[];
    payments: PaymentSplit[];
    changeGivenVES?: number;
    changeGivenUSD?: number;
    changeCreditedUSD?: number;
    customerId?: string;
    customerName?: string;
    cashierName?: string;
  }) => SaleTicket;
  dailySummary: {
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
  weeklySalesData: { day: string; dateStr: string; totalUSD: number; tickets: number }[];
  weeklySummary: {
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
  };
  topSellingProducts: { name: string; quantity: number; totalUSD: number }[];
  monthlySummary: {
    monthName: string;
    totalUSD: number;
    totalVES: number;
    totalCostUSD: number;
    grossProfitUSD: number;
    expensesUSD: number;
    expensesVES: number;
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
    biopagoVES: number;
    creditIssuedUSD: number;
    creditCollectedUSD: number;
    collectionRatePercent: number;
    expensesByCategory: Record<string, number>;
  };
}

const ReportsContext = createContext<ReportsContextType | undefined>(undefined);

export const ReportsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sales, setSales] = useState<SaleTicket[]>(() => dbInit.getSales());
  const { effectiveRate, rates, isOverride } = useCurrency();
  const { products, adjustStock, clearAllWastes } = useInventory();
  const { recordCharge, transactions, revertSaleCharge, resetAllDebtsAndTransactions } = useCustomers();
  const { expenses, todayTotalExpensesUSD, todayTotalExpensesVES, todayExpensesByMethod, clearAllExpenses } = useExpenses();
  const { tenant } = useAuth();

  // Sincronización en segundo plano de tickets de venta (Offline-First)
  useEffect(() => {
    if (!db || !tenant?.id) return;

    const salesCol = collection(db, 'tenants', tenant.id, 'sales');
    const unsubscribe = onSnapshot(
      salesCol,
      (snapshot) => {
        if (!snapshot.empty) {
          const cloudSales: SaleTicket[] = [];
          snapshot.forEach((docSnap) => {
            cloudSales.push(docSnap.data() as SaleTicket);
          });
          cloudSales.sort((a, b) => b.timestamp - a.timestamp);
          setSales(cloudSales);
          dbInit.saveSales(cloudSales);
        } else if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
          // El servidor confirmó que no hay ventas: limpiar caché local para evitar datos fantasma
          setSales([]);
          dbInit.saveSales([]);
        }
      },
      (err) => {
        console.warn('Sincronización de ventas en segundo plano:', err);
      }
    );

    return () => unsubscribe();
  }, [tenant?.id]);

  const recordSale = ({
    items,
    payments,
    changeGivenVES = 0,
    changeGivenUSD = 0,
    changeCreditedUSD = 0,
    customerId,
    customerName,
    cashierName = 'Cajero Principal',
  }: {
    items: {
      productId: string;
      productName: string;
      quantity: number;
      unit: any;
      finalPriceUSD: number;
      finalPriceVES: number;
      costUSD?: number;
    }[];
    payments: PaymentSplit[];
    changeGivenVES?: number;
    changeGivenUSD?: number;
    changeCreditedUSD?: number;
    customerId?: string;
    customerName?: string;
    cashierName?: string;
  }): SaleTicket => {
    let totalUSD = 0;
    let totalVES = 0;
    let totalCostUSD = 0;

    const itemSnapshots: TicketItemSnapshot[] = items.map((cartItem) => {
      const liveProduct = products.find((p) => p.id === cartItem.productId);
      const isQuickSale = cartItem.productId.startsWith('quick_');
      const costUSD = liveProduct
        ? liveProduct.costUSD
        : (isQuickSale ? Math.max(0, cartItem.costUSD || 0) : cartItem.finalPriceUSD * 0.7); // Snapshot del costo en este segundo
      const itemTotalUSD = cartItem.finalPriceUSD * cartItem.quantity;
      const itemTotalVES = cartItem.finalPriceVES * cartItem.quantity;
      const itemCostTotal = costUSD * cartItem.quantity;

      totalUSD += itemTotalUSD;
      totalVES += itemTotalVES;
      totalCostUSD += itemCostTotal;

      // Descontar inventario inmediatamente (solo si es un producto real del inventario)
      if (liveProduct) {
        adjustStock(cartItem.productId, -cartItem.quantity);
      }

      return {
        productId: cartItem.productId,
        productName: cartItem.productName,
        quantity: cartItem.quantity,
        unit: cartItem.unit,
        costUSDAtSale: costUSD,
        priceUSDAtSale: cartItem.finalPriceUSD,
        priceVESAtSale: cartItem.finalPriceVES,
        totalUSD: Math.round(itemTotalUSD * 100) / 100,
        totalVES: Math.round(itemTotalVES * 100) / 100,
      };
    });

    const netProfitUSD = Math.round((totalUSD - totalCostUSD) * 100) / 100;
    const ticketId = 'ticket_' + Date.now();

    const nextTicketNumber =
      sales.reduce((max, s) => ((s?.ticketNumber || 0) > max ? s.ticketNumber : max), 1000) + 1;

    const newTicket: SaleTicket = {
      id: ticketId,
      tenantId: tenant?.id || 'tenant_cojedes_01',
      ticketNumber: nextTicketNumber,
      timestamp: Date.now(),
      cashierName,
      items: itemSnapshots,
      totalUSD: Math.round(totalUSD * 100) / 100,
      totalVES: Math.round(totalVES * 100) / 100,
      totalCostUSD: Math.round(totalCostUSD * 100) / 100,
      netProfitUSD,
      exchangeRateSnapshot: {
        bcv: rates.bcv,
        overrideActive: isOverride,
        appliedRate: effectiveRate,
      },
      payments,
      changeGivenVES,
      changeGivenUSD,
      changeCreditedUSD,
      customerId,
      customerName,
    };

    // Si hubo pago con Fiado y/o Cashea, registrar el cargo en el micro-ledger en una sola operación
    const fiadoPayment = payments.find((p) => p.method === 'fiado');
    const casheaPayment = payments.find((p) => p.method === 'cashea');
    const creditTotalUSD =
      Math.round(((fiadoPayment?.amountUSD || 0) + (casheaPayment?.amountUSD || 0)) * 100) / 100;

    if (customerId && creditTotalUSD > 0) {
      let chargeNotes: string | undefined;
      if (casheaPayment && fiadoPayment) {
        const refPart = casheaPayment.reference ? ` (Ref: ${casheaPayment.reference})` : '';
        chargeNotes = `Cashea $${casheaPayment.amountUSD.toFixed(2)}${refPart} + Fiado $${fiadoPayment.amountUSD.toFixed(2)}`;
      } else if (casheaPayment) {
        chargeNotes = casheaPayment.reference
          ? `Cashea • Ref: ${casheaPayment.reference}`
          : 'Cashea';
      }
      recordCharge(customerId, creditTotalUSD, ticketId, cashierName, chargeNotes);
    }

    const updated = [newTicket, ...sales];
    setSales(updated);
    dbInit.saveSales(updated);

    if (db && tenant?.id) {
      setDoc(doc(db, 'tenants', tenant.id, 'sales', newTicket.id), newTicket).catch((err) => console.error('[Firestore] Error guardando venta:', err));
    }

    return newTicket;
  };

  const clearAllCalculations = () => {
    const oldSales = [...sales];
    setSales([]);
    dbInit.saveSales([]);

    // Clear expenses, debts, transactions, and wastes
    clearAllExpenses();
    resetAllDebtsAndTransactions();
    clearAllWastes();

    if (db && tenant?.id) {
      oldSales.forEach((s) => {
        deleteDoc(doc(db, 'tenants', tenant.id, 'sales', s.id)).catch((err) => console.error('[Firestore] Error limpiando venta:', err));
      });
    }
  };

  const deleteSale = (ticketId: string): { success: boolean; message: string; ticket?: SaleTicket } => {
    const ticketToDelete = sales.find((s) => s.id === ticketId);
    if (!ticketToDelete) {
      return { success: false, message: 'Ticket de venta no encontrado.' };
    }

    // 1. Devolver al inventario cada producto vendido (si no es venta rápida)
    (ticketToDelete.items || []).forEach((item) => {
      if (!item.productId.startsWith('quick_')) {
        adjustStock(item.productId, item.quantity);
      }
    });

    // 2. Si hubo fiado o vuelto a favor acreditado, revertirlo en la cuenta del cliente
    revertSaleCharge(ticketToDelete.id, ticketToDelete.customerId, ticketToDelete.changeCreditedUSD);

    // 3. Eliminar de la lista de ventas
    const updated = sales.filter((s) => s.id !== ticketId);
    setSales(updated);
    dbInit.saveSales(updated);

    // 4. Eliminar de Firestore
    if (db && tenant?.id) {
      deleteDoc(doc(db, 'tenants', tenant.id, 'sales', ticketToDelete.id)).catch((err) => console.error('[Firestore] Error anulando venta:', err));
    }

    return {
      success: true,
      message: `Ticket #${ticketToDelete.ticketNumber} anulado con éxito. Se reincorporaron los productos al inventario.`,
      ticket: ticketToDelete,
    };
  };

  // Resumen Diario (Hoy)
  const dailySummary = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfToday = today.getTime();

    const todaySales = sales.filter((s) => s && s.timestamp >= startOfToday);
    const todayTx = transactions.filter((t) => t && t.timestamp >= startOfToday);

    let totalUSD = 0;
    let totalVES = 0;
    let totalCostUSD = 0;
    let cashUSD = 0;
    let cashVES = 0;
    let pagoMovilVES = 0;
    let puntoVES = 0;
    let biopagoVES = 0;
    let creditIssuedUSD = 0;

    for (const ticket of todaySales) {
      totalUSD += ticket.totalUSD;
      totalVES += ticket.totalVES;
      totalCostUSD += ticket.totalCostUSD;

      for (const p of ticket.payments || []) {
        if (p.method === 'usd_cash') cashUSD += p.amountUSD;
        if (p.method === 'ves_cash') cashVES += p.amountVES;
        if (p.method === 'pago_movil') pagoMovilVES += p.amountVES;
        if (p.method === 'punto_venta') puntoVES += p.amountVES;
        if (p.method === 'biopago') biopagoVES += p.amountVES;
        if (p.method === 'fiado' || p.method === 'cashea') creditIssuedUSD += p.amountUSD;
      }
    }

    // Abonos cobrados hoy de fiados anteriores
    let creditCollectedUSD = 0;
    for (const tx of todayTx) {
      if (tx.type === 'abono') {
        creditCollectedUSD += tx.amountUSD;
        if (tx.payments) {
          for (const p of tx.payments) {
            if (p.method === 'usd_cash') cashUSD += p.amountUSD;
            if (p.method === 'ves_cash') cashVES += p.amountVES;
            if (p.method === 'pago_movil') pagoMovilVES += p.amountVES;
            if (p.method === 'punto_venta') puntoVES += p.amountVES;
            if (p.method === 'biopago') biopagoVES += p.amountVES;
          }
        }
      }
    }

    const grossProfitUSD = Math.round((totalUSD - totalCostUSD) * 100) / 100;
    const netProfitUSD = Math.round((grossProfitUSD - todayTotalExpensesUSD) * 100) / 100;

    // Descontar salidas de efectivo y gastos pagados de la gaveta / cuentas
    const finalCashUSD = Math.max(0, Math.round((cashUSD - todayExpensesByMethod.cashUSD) * 100) / 100);
    const finalCashVES = Math.max(0, Math.round((cashVES - todayExpensesByMethod.cashVES) * 100) / 100);
    const finalPagoMovilVES = Math.max(0, Math.round((pagoMovilVES - todayExpensesByMethod.pagoMovilVES) * 100) / 100);
    const finalPuntoVES = Math.max(0, Math.round((puntoVES - todayExpensesByMethod.puntoVES) * 100) / 100);
    const finalBiopagoVES = Math.max(0, Math.round((biopagoVES - todayExpensesByMethod.biopagoVES) * 100) / 100);

    return {
      date: new Date().toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long' }),
      totalUSD: Math.round(totalUSD * 100) / 100,
      totalVES: Math.round(totalVES * 100) / 100,
      totalCostUSD: Math.round(totalCostUSD * 100) / 100,
      grossProfitUSD,
      netProfitUSD,
      expensesUSD: todayTotalExpensesUSD,
      expensesVES: todayTotalExpensesVES,
      cashUSD: finalCashUSD,
      cashVES: finalCashVES,
      pagoMovilVES: finalPagoMovilVES,
      puntoVES: finalPuntoVES,
      biopagoVES: finalBiopagoVES,
      creditIssuedUSD: Math.round(creditIssuedUSD * 100) / 100,
      creditCollectedUSD: Math.round(creditCollectedUSD * 100) / 100,
      ticketsCount: todaySales.length,
    };
  }, [sales, transactions, todayTotalExpensesUSD, todayTotalExpensesVES, todayExpensesByMethod]);

  // Resumen Semanal (Últimos 7 días - Gráfico diario)
  const weeklySalesData = useMemo(() => {
    const daysName = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const result = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const start = d.getTime();
      const end = start + 24 * 60 * 60 * 1000;

      const daySales = sales.filter((s) => s && s.timestamp >= start && s.timestamp < end);
      const dayTotal = daySales.reduce((acc, s) => acc + s.totalUSD, 0);

      result.push({
        day: daysName[d.getDay()],
        dateStr: `${d.getDate()}/${d.getMonth() + 1}`,
        totalUSD: Math.round(dayTotal * 100) / 100,
        tickets: daySales.length,
      });
    }

    return result;
  }, [sales]);

  // Resumen Semanal Consolidado (Últimos 7 días)
  const weeklySummary = useMemo(() => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const startOfSevenDays = sevenDaysAgo.getTime();

    const weekSales = sales.filter((s) => s && s.timestamp >= startOfSevenDays);
    const weekExpenses = expenses.filter((e) => e && e.timestamp >= startOfSevenDays);
    const weekTrans = transactions.filter((t) => t && t.timestamp >= startOfSevenDays);

    let totalUSD = 0;
    let totalVES = 0;
    let totalCostUSD = 0;
    let cashUSD = 0;
    let cashVES = 0;
    let pagoMovilVES = 0;
    let puntoVES = 0;
    let biopagoVES = 0;

    let creditIssuedUSD = 0;
    for (const s of weekSales) {
      totalUSD += s.totalUSD;
      totalVES += s.totalVES;
      totalCostUSD += s.totalCostUSD;
      for (const p of s.payments || []) {
        if (p.method === 'usd_cash') cashUSD += p.amountUSD;
        if (p.method === 'ves_cash') cashVES += p.amountVES;
        if (p.method === 'pago_movil') pagoMovilVES += p.amountVES;
        if (p.method === 'punto_venta') puntoVES += p.amountVES;
        if (p.method === 'biopago') biopagoVES += p.amountVES;
        if (p.method === 'fiado' || p.method === 'cashea') creditIssuedUSD += p.amountUSD;
      }
    }

    let expensesUSD = 0;
    let expensesVES = 0;
    const expensesByCategory: Record<string, number> = {};

    for (const e of weekExpenses) {
      expensesUSD += e.amountUSD;
      expensesVES += e.amountVES;
      expensesByCategory[e.category] = (expensesByCategory[e.category] || 0) + e.amountUSD;
      if (e.paymentMethod === 'usd_cash') cashUSD -= e.amountUSD;
      if (e.paymentMethod === 'ves_cash') cashVES -= e.amountVES;
      if (e.paymentMethod === 'pago_movil') pagoMovilVES -= e.amountVES;
      if (e.paymentMethod === 'punto_venta') puntoVES -= e.amountVES;
      if (e.paymentMethod === 'biopago') biopagoVES -= e.amountVES;
    }

    let creditCollectedUSD = 0;
    for (const t of weekTrans) {
      if (t.type === 'cargo' && !t.saleTicketId) creditIssuedUSD += t.amountUSD;
      if (t.type === 'abono') {
        creditCollectedUSD += t.amountUSD;
        if (t.payments) {
          for (const p of t.payments) {
            if (p.method === 'usd_cash') cashUSD += p.amountUSD;
            if (p.method === 'ves_cash') cashVES += p.amountVES;
            if (p.method === 'pago_movil') pagoMovilVES += p.amountVES;
            if (p.method === 'punto_venta') puntoVES += p.amountVES;
            if (p.method === 'biopago') biopagoVES += p.amountVES;
          }
        }
      }
    }

    const grossProfitUSD = Math.round((totalUSD - totalCostUSD) * 100) / 100;
    const netProfitUSD = Math.round((grossProfitUSD - expensesUSD) * 100) / 100;
    const profitMarginPercent = totalUSD > 0 ? Math.round((netProfitUSD / totalUSD) * 1000) / 10 : 0;
    const ticketsCount = weekSales.length;
    const averageTicketUSD = ticketsCount > 0 ? Math.round((totalUSD / ticketsCount) * 100) / 100 : 0;
    const averageDailyUSD = Math.round((totalUSD / 7) * 100) / 100;

    return {
      totalUSD: Math.round(totalUSD * 100) / 100,
      totalVES: Math.round(totalVES * 100) / 100,
      totalCostUSD: Math.round(totalCostUSD * 100) / 100,
      grossProfitUSD,
      expensesUSD: Math.round(expensesUSD * 100) / 100,
      expensesVES: Math.round(expensesVES * 100) / 100,
      netProfitUSD,
      profitMarginPercent,
      ticketsCount,
      averageTicketUSD,
      averageDailyUSD,
      cashUSD: Math.max(0, Math.round(cashUSD * 100) / 100),
      cashVES: Math.max(0, Math.round(cashVES * 100) / 100),
      pagoMovilVES: Math.max(0, Math.round(pagoMovilVES * 100) / 100),
      puntoVES: Math.max(0, Math.round(puntoVES * 100) / 100),
      biopagoVES: Math.max(0, Math.round(biopagoVES * 100) / 100),
      creditIssuedUSD: Math.round(creditIssuedUSD * 100) / 100,
      creditCollectedUSD: Math.round(creditCollectedUSD * 100) / 100,
      expensesByCategory,
    };
  }, [sales, expenses, transactions]);

  // Top Productos Más Vendidos
  const topSellingProducts = useMemo(() => {
    const map: Record<string, { quantity: number; totalUSD: number }> = {};
    for (const sale of sales) {
      if (!sale) continue;
      for (const item of sale.items || []) {
        if (!map[item.productName]) {
          map[item.productName] = { quantity: 0, totalUSD: 0 };
        }
        map[item.productName].quantity += item.quantity;
        map[item.productName].totalUSD += item.totalUSD;
      }
    }

    return Object.entries(map)
      .map(([name, data]) => ({
        name,
        quantity: Math.round(data.quantity * 100) / 100,
        totalUSD: Math.round(data.totalUSD * 100) / 100,
      }))
      .sort((a, b) => b.totalUSD - a.totalUSD)
      .slice(0, 8);
  }, [sales]);

  // Resumen Mensual Completo
  const monthlySummary = useMemo(() => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();

    const currentMonthSales = sales.filter((s) => s && s.timestamp >= startOfMonth);
    const prevMonthSales = sales.filter(
      (s) => s && s.timestamp >= startOfPrevMonth && s.timestamp < startOfMonth
    );
    const currentMonthExpenses = expenses.filter((e) => e && e.timestamp >= startOfMonth);
    const currentMonthTrans = transactions.filter((t) => t && t.timestamp >= startOfMonth);

    let totalUSD = 0;
    let totalVES = 0;
    let totalCostUSD = 0;
    let cashUSD = 0;
    let cashVES = 0;
    let pagoMovilVES = 0;
    let puntoVES = 0;
    let biopagoVES = 0;

    let creditIssuedUSD = 0;
    for (const s of currentMonthSales) {
      totalUSD += s.totalUSD;
      totalVES += s.totalVES;
      totalCostUSD += s.totalCostUSD;
      for (const p of s.payments || []) {
        if (p.method === 'usd_cash') cashUSD += p.amountUSD;
        if (p.method === 'ves_cash') cashVES += p.amountVES;
        if (p.method === 'pago_movil') pagoMovilVES += p.amountVES;
        if (p.method === 'punto_venta') puntoVES += p.amountVES;
        if (p.method === 'biopago') biopagoVES += p.amountVES;
        if (p.method === 'fiado' || p.method === 'cashea') creditIssuedUSD += p.amountUSD;
      }
    }

    let expensesUSD = 0;
    let expensesVES = 0;
    const expensesByCategory: Record<string, number> = {};

    for (const e of currentMonthExpenses) {
      expensesUSD += e.amountUSD;
      expensesVES += e.amountVES;
      expensesByCategory[e.category] = (expensesByCategory[e.category] || 0) + e.amountUSD;
      if (e.paymentMethod === 'usd_cash') cashUSD -= e.amountUSD;
      if (e.paymentMethod === 'ves_cash') cashVES -= e.amountVES;
      if (e.paymentMethod === 'pago_movil') pagoMovilVES -= e.amountVES;
      if (e.paymentMethod === 'punto_venta') puntoVES -= e.amountVES;
      if (e.paymentMethod === 'biopago') biopagoVES -= e.amountVES;
    }

    let creditCollectedUSD = 0;
    for (const t of currentMonthTrans) {
      if (t.type === 'cargo' && !t.saleTicketId) creditIssuedUSD += t.amountUSD;
      if (t.type === 'abono') {
        creditCollectedUSD += t.amountUSD;
        if (t.payments) {
          for (const p of t.payments) {
            if (p.method === 'usd_cash') cashUSD += p.amountUSD;
            if (p.method === 'ves_cash') cashVES += p.amountVES;
            if (p.method === 'pago_movil') pagoMovilVES += p.amountVES;
            if (p.method === 'punto_venta') puntoVES += p.amountVES;
            if (p.method === 'biopago') biopagoVES += p.amountVES;
          }
        }
      }
    }

    const prevUSD = prevMonthSales.reduce((acc, s) => acc + s.totalUSD, 0);
    const growth = prevUSD > 0 ? Math.round(((totalUSD - prevUSD) / prevUSD) * 100) : 0;
    const grossProfitUSD = Math.round((totalUSD - totalCostUSD) * 100) / 100;
    const netProfitUSD = Math.round((grossProfitUSD - expensesUSD) * 100) / 100;
    const profitMarginPercent = totalUSD > 0 ? Math.round((netProfitUSD / totalUSD) * 1000) / 10 : 0;
    const ticketsCount = currentMonthSales.length;
    const averageTicketUSD = ticketsCount > 0 ? Math.round((totalUSD / ticketsCount) * 100) / 100 : 0;
    const daysElapsed = Math.max(1, now.getDate());
    const averageDailyUSD = Math.round((totalUSD / daysElapsed) * 100) / 100;
    const collectionRatePercent = creditIssuedUSD > 0 ? Math.round((creditCollectedUSD / creditIssuedUSD) * 1000) / 10 : 100;

    return {
      monthName: now.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' }),
      totalUSD: Math.round(totalUSD * 100) / 100,
      totalVES: Math.round(totalVES * 100) / 100,
      totalCostUSD: Math.round(totalCostUSD * 100) / 100,
      grossProfitUSD,
      expensesUSD: Math.round(expensesUSD * 100) / 100,
      expensesVES: Math.round(expensesVES * 100) / 100,
      netProfitUSD,
      profitMarginPercent,
      growthPercent: growth,
      ticketsCount,
      averageTicketUSD,
      averageDailyUSD,
      cashUSD: Math.max(0, Math.round(cashUSD * 100) / 100),
      cashVES: Math.max(0, Math.round(cashVES * 100) / 100),
      pagoMovilVES: Math.max(0, Math.round(pagoMovilVES * 100) / 100),
      puntoVES: Math.max(0, Math.round(puntoVES * 100) / 100),
      biopagoVES: Math.max(0, Math.round(biopagoVES * 100) / 100),
      creditIssuedUSD: Math.round(creditIssuedUSD * 100) / 100,
      creditCollectedUSD: Math.round(creditCollectedUSD * 100) / 100,
      collectionRatePercent,
      expensesByCategory,
    };
  }, [sales, expenses, transactions]);

  return (
    <ReportsContext.Provider
      value={{
        sales,
        recordSale,
        deleteSale,
        clearAllCalculations,
        dailySummary,
        weeklySalesData,
        weeklySummary,
        topSellingProducts,
        monthlySummary,
      }}
    >
      {children}
    </ReportsContext.Provider>
  );
};

export const useReports = () => {
  const context = useContext(ReportsContext);
  if (!context) throw new Error('useReports must be used within a ReportsProvider');
  return context;
};
