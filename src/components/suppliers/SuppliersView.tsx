import React, { useState, useMemo } from 'react';
import {
  Truck,
  Plus,
  Search,
  Phone,
  MessageCircle,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  DollarSign,
  ChevronDown,
  ChevronUp,
  UserPlus,
  X,
} from 'lucide-react';
import { PurchaseOrder, Supplier } from '../../types';
import { useSuppliers } from '../../context/SuppliersContext';
import { useCurrency } from '../../context/CurrencyContext';
import { openWhatsAppLink } from '../../services/whatsapp';
import { PurchaseOrderModal } from './PurchaseOrderModal';

type ExpenseMethod = 'usd_cash' | 'ves_cash' | 'pago_movil' | 'punto_venta' | 'biopago';

const METHOD_OPTIONS: { id: ExpenseMethod; label: string }[] = [
  { id: 'usd_cash', label: 'Efectivo $' },
  { id: 'ves_cash', label: 'Efectivo Bs' },
  { id: 'pago_movil', label: 'Pago Móvil' },
  { id: 'punto_venta', label: 'Punto de Venta' },
  { id: 'biopago', label: 'BioPago' },
];

export const SuppliersView: React.FC = () => {
  const {
    suppliers,
    purchaseOrders,
    totalPayableUSD,
    overdueCount,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    payPurchaseOrder,
    deletePurchaseOrder,
  } = useSuppliers();
  const { toVES } = useCurrency();

  const [activeTab, setActiveTab] = useState<'orders' | 'directory'>('orders');
  const [orderFilter, setOrderFilter] = useState<'all' | 'pendiente' | 'vencida' | 'pagado'>('all');
  const [search, setSearch] = useState<string>('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const [isOrderModalOpen, setIsOrderModalOpen] = useState<boolean>(false);
  const [orderDefaultSupplierId, setOrderDefaultSupplierId] = useState<string | undefined>(undefined);

  // Add/Edit supplier modal
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState<boolean>(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supName, setSupName] = useState<string>('');
  const [supPhone, setSupPhone] = useState<string>('');
  const [supContact, setSupContact] = useState<string>('');
  const [supNotes, setSupNotes] = useState<string>('');

  // Partial payment modal
  const [orderToPay, setOrderToPay] = useState<PurchaseOrder | null>(null);
  const [payAmountInput, setPayAmountInput] = useState<string>('');
  const [payNote, setPayNote] = useState<string>('');
  const [payAsExpense, setPayAsExpense] = useState<boolean>(false);
  const [payMethod, setPayMethod] = useState<ExpenseMethod>('usd_cash');

  const startOfTodayTs = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, []);

  const threeDaysAheadTs = startOfTodayTs + 3 * 24 * 60 * 60 * 1000;

  const filteredOrders = useMemo(() => {
    return purchaseOrders.filter((o) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        o.supplierName.toLowerCase().includes(q) ||
        (o.invoiceRef || '').toLowerCase().includes(q) ||
        o.items.some((it) => it.productName.toLowerCase().includes(q));
      if (!matchesSearch) return false;

      if (orderFilter === 'pendiente') return o.status === 'pendiente';
      if (orderFilter === 'pagado') return o.status === 'pagado';
      if (orderFilter === 'vencida')
        return o.status === 'pendiente' && Boolean(o.dueDate && o.dueDate < startOfTodayTs);
      return true;
    });
  }, [purchaseOrders, search, orderFilter, startOfTodayTs]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.contactName || '').toLowerCase().includes(q) ||
        s.phone.includes(q)
    );
  }, [suppliers, search]);

  const debtBySupplierId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const o of purchaseOrders) {
      if (o.status === 'pendiente') {
        const rem = Math.max(0, o.totalUSD - (o.paidUSD || 0));
        map[o.supplierId] = Math.round(((map[o.supplierId] || 0) + rem) * 100) / 100;
      }
    }
    return map;
  }, [purchaseOrders]);

  const openNewSupplier = () => {
    setEditingSupplier(null);
    setSupName('');
    setSupPhone('');
    setSupContact('');
    setSupNotes('');
    setIsSupplierModalOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupplier(s);
    setSupName(s.name);
    setSupPhone(s.phone);
    setSupContact(s.contactName || '');
    setSupNotes(s.notes || '');
    setIsSupplierModalOpen(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    if (editingSupplier) {
      updateSupplier(editingSupplier.id, {
        name: supName.trim(),
        phone: supPhone.trim(),
        contactName: supContact.trim() || undefined,
        notes: supNotes.trim() || undefined,
      });
    } else {
      addSupplier({
        name: supName.trim(),
        phone: supPhone.trim(),
        contactName: supContact.trim() || undefined,
        notes: supNotes.trim() || undefined,
      });
    }
    setIsSupplierModalOpen(false);
  };

  const openPaymentModal = (order: PurchaseOrder, fullAmount: boolean) => {
    const paid = order.paidUSD || 0;
    const rem = Math.max(0, Math.round((order.totalUSD - paid) * 100) / 100);
    setOrderToPay(order);
    setPayAmountInput(fullAmount ? rem.toFixed(2) : '');
    setPayNote('');
    setPayAsExpense(false);
    setPayMethod('usd_cash');
  };

  const handleConfirmPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderToPay) return;
    const amt = parseFloat(payAmountInput) || 0;
    if (amt <= 0) return;
    payPurchaseOrder(orderToPay.id, amt, {
      recordAsExpense: payAsExpense,
      expenseMethod: payMethod,
      note: payNote.trim() || undefined,
    });
    setOrderToPay(null);
  };

  const pendingOrdersCount = purchaseOrders.filter((o) => o.status === 'pendiente').length;

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-slate-50 overflow-hidden pb-16 md:pb-0">
      {/* Header */}
      <div className="p-4 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
            <span>Proveedores y Compras</span>
            <span className="text-xs bg-amber-100 text-amber-900 font-bold px-2.5 py-0.5 rounded-full">
              {suppliers.length} {suppliers.length === 1 ? 'proveedor' : 'proveedores'}
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Registra facturas, actualiza stock y costo al instante y controla tus cuentas por pagar.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openNewSupplier}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center space-x-1.5 shadow-xs transition"
          >
            <UserPlus className="w-4 h-4 text-slate-600" />
            <span>Nuevo Proveedor</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOrderDefaultSupplierId(undefined);
              setIsOrderModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center space-x-1.5 shadow-md transition"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Compra</span>
          </button>
        </div>
      </div>

      {/* Summary Banner */}
      <div className="p-3 sm:p-4 bg-white border-b border-slate-200 shrink-0">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-500/10 via-rose-500/5 to-transparent border border-rose-200 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">
                Total Por Pagar ({pendingOrdersCount} {pendingOrdersCount === 1 ? 'fact.' : 'facts.'})
              </span>
              <div className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-xl font-black text-rose-600">${totalPayableUSD.toFixed(2)}</span>
                <span className="text-[11px] font-bold text-rose-500">
                  / Bs {toVES(totalPayableUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-2xl border flex items-center space-x-3 ${
              overdueCount > 0 ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50/50 border-emerald-200'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                overdueCount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {overdueCount > 0 ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                Facturas Vencidas
              </span>
              <span
                className={`text-xl font-black ${
                  overdueCount > 0 ? 'text-amber-800' : 'text-emerald-700'
                }`}
              >
                {overdueCount} {overdueCount === 1 ? 'vencida' : 'vencidas'}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Total Compras Registradas
              </span>
              <span className="text-xl font-black text-slate-800">
                {purchaseOrders.length} {purchaseOrders.length === 1 ? 'compra' : 'compras'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="p-3 sm:p-4 bg-white border-b border-slate-200 space-y-2.5 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold self-start">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === 'orders' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Compras y Facturas ({purchaseOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('directory')}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === 'directory' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Directorio ({suppliers.length})
            </button>
          </div>

          {activeTab === 'orders' && (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'pendiente', label: 'Pendientes' },
                  { id: 'vencida', label: `Vencidas (${overdueCount})` },
                  { id: 'pagado', label: 'Pagadas' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                    orderFilter === f.id
                      ? 'bg-brand-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative w-full">
          <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={
              activeTab === 'orders'
                ? 'Buscar por proveedor, factura o producto...'
                : 'Buscar proveedor por nombre, contacto o teléfono...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-emerald-500"
          />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 overflow-y-auto">
        {activeTab === 'orders' ? (
          filteredOrders.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-2">
              <Truck className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-600">No hay compras para mostrar</p>
              <p className="text-xs">
                Presiona <strong>Registrar Compra</strong> para ingresar mercancía, actualizar stock y costos.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-w-5xl mx-auto">
              {filteredOrders.map((order) => {
                const paid = order.paidUSD !== undefined ? order.paidUSD : order.status === 'pagado' ? order.totalUSD : 0;
                const remaining = Math.max(0, Math.round((order.totalUSD - paid) * 100) / 100);
                const isPaid = order.status === 'pagado';
                const isOverdue = !isPaid && Boolean(order.dueDate && order.dueDate < startOfTodayTs);
                const isDueSoon =
                  !isPaid && !isOverdue && Boolean(order.dueDate && order.dueDate <= threeDaysAheadTs);
                const isExpanded = expandedOrderId === order.id;
                const dateStr = new Date(order.timestamp).toLocaleDateString('es-VE', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                });
                const dueStr = order.dueDate
                  ? new Date(order.dueDate).toLocaleDateString('es-VE', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })
                  : null;
                const progressPct = order.totalUSD > 0 ? Math.min(100, (paid / order.totalUSD) * 100) : 0;

                return (
                  <div
                    key={order.id}
                    className={`bg-white rounded-2xl border shadow-xs p-4 space-y-2.5 ${
                      isOverdue ? 'border-rose-300' : isDueSoon ? 'border-amber-300' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="font-black text-sm text-slate-900">{order.supplierName}</h4>
                          {order.invoiceRef && (
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                              Fact: {order.invoiceRef}
                            </span>
                          )}
                          {isPaid ? (
                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                              PAGADA
                            </span>
                          ) : isOverdue ? (
                            <span className="text-[10px] font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full">
                              VENCIDA
                            </span>
                          ) : isDueSoon ? (
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                              POR VENCER
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                              PENDIENTE
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {dateStr}
                          </span>
                          {dueStr && (
                            <span className={isOverdue ? 'text-rose-600 font-bold' : isDueSoon ? 'text-amber-700 font-bold' : ''}>
                              • Vence: {dueStr}
                            </span>
                          )}
                          {order.notes && <span className="truncate">• {order.notes}</span>}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-lg font-black text-slate-900 block leading-tight">
                          ${order.totalUSD.toFixed(2)}
                        </span>
                        <span className="text-[11px] text-slate-500 font-semibold">
                          Bs {toVES(order.totalUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    {/* Progress bar for partial payments */}
                    {!isPaid && paid > 0 && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span className="text-emerald-700">Abonado: ${paid.toFixed(2)}</span>
                          <span className="text-rose-600">Falta: ${remaining.toFixed(2)}</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-emerald-500 rounded-full"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Actions bar */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                        className="text-[11px] font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1"
                      >
                        <span>
                          {order.items.length} {order.items.length === 1 ? 'producto' : 'productos'}
                        </span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!isPaid && (
                          <>
                            <button
                              type="button"
                              onClick={() => openPaymentModal(order, false)}
                              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700"
                            >
                              Abonar
                            </button>
                            <button
                              type="button"
                              onClick={() => openPaymentModal(order, true)}
                              className="px-2.5 py-1 rounded-lg bg-brand-emerald-600 hover:bg-brand-emerald-700 text-[11px] font-bold text-white flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Marcar Pagada</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              confirm(
                                `¿Eliminar el registro de la compra a ${order.supplierName}? (El stock y costos ya actualizados en inventario no se revierten automáticamente.)`
                              )
                            ) {
                              deletePurchaseOrder(order.id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                          title="Eliminar registro de compra"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="bg-slate-50 rounded-xl border border-slate-200 divide-y divide-slate-200/60 overflow-hidden text-xs">
                        {order.items.map((it, idx) => {
                          const added = it.isBulto && it.unitsPerBulto ? it.quantity * it.unitsPerBulto : it.quantity;
                          return (
                            <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                              <div>
                                <span className="font-bold text-slate-800 block">{it.productName}</span>
                                <span className="text-[10px] text-slate-500">
                                  {it.isBulto && it.unitsPerBulto
                                    ? `${it.quantity} bulto(s) × ${it.unitsPerBulto} = +${added} unid.`
                                    : `+${added} unid.`}{' '}
                                  • Costo unit.: ${it.unitCostUSD.toFixed(2)}
                                </span>
                              </div>
                              <span className="font-black text-slate-900">${(added * it.unitCostUSD).toFixed(2)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredSuppliers.map((sup) => {
              const debt = debtBySupplierId[sup.id] || 0;
              return (
                <div
                  key={sup.id}
                  className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-black text-sm text-slate-900 truncate">{sup.name}</h4>
                        {sup.contactName && (
                          <p className="text-[11px] text-slate-500 font-medium">{sup.contactName}</p>
                        )}
                        <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" />
                          <span>{sup.phone || 'Sin teléfono'}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditSupplier(sup)}
                          className="p-1 text-slate-400 hover:text-brand-emerald-600 rounded-lg hover:bg-slate-100"
                          title="Editar proveedor"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`¿Eliminar al proveedor ${sup.name}?`)) {
                              deleteSupplier(sup.id);
                            }
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                          title="Eliminar proveedor"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {sup.notes && (
                      <p className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg mt-2">
                        {sup.notes}
                      </p>
                    )}

                    <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-500">Por pagar:</span>
                      <span className={`font-black ${debt > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        ${debt.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                    {sup.phone && (
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppLink(
                            sup.phone,
                            encodeURIComponent(`Hola ${sup.contactName || sup.name}, te escribo desde ComercioPro.`)
                          )
                        }
                        className="flex-1 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOrderDefaultSupplierId(sup.id);
                        setIsOrderModalOpen(true);
                      }}
                      className="flex-1 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Compra</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Purchase Order Modal */}
      <PurchaseOrderModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        defaultSupplierId={orderDefaultSupplierId}
      />

      {/* Supplier Add/Edit Modal */}
      {isSupplierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-slate-900">
                {editingSupplier ? 'Editar Proveedor' : 'Nuevo Proveedor'}
              </h3>
              <button
                type="button"
                onClick={() => setIsSupplierModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSupplier} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nombre / Empresa *</label>
                <input
                  type="text"
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="Ej. Distribuidora Polar"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Persona de contacto</label>
                <input
                  type="text"
                  value={supContact}
                  onChange={(e) => setSupContact(e.target.value)}
                  placeholder="Ej. Luis Pérez (Vendedor)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Teléfono (WhatsApp)</label>
                <input
                  type="tel"
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  placeholder="04141234567"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Notas (opcional)</label>
                <input
                  type="text"
                  value={supNotes}
                  onChange={(e) => setSupNotes(e.target.value)}
                  placeholder="Ej. Despacha los martes, crédito 15 días"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(false)}
                  className="py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white font-bold"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay / Partial Payment Modal */}
      {orderToPay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-base text-slate-900">Pago a Proveedor</h3>
                <p className="text-xs text-slate-500">
                  {orderToPay.supplierName}
                  {orderToPay.invoiceRef ? ` • Fact: ${orderToPay.invoiceRef}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrderToPay(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPay} className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between">
                <span className="text-slate-600 font-medium">Saldo pendiente:</span>
                <span className="font-black text-rose-600">
                  ${Math.max(0, orderToPay.totalUSD - (orderToPay.paidUSD || 0)).toFixed(2)}
                </span>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Monto a pagar ($ USD)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={payAmountInput}
                  onChange={(e) => setPayAmountInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-black text-base"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Nota / Referencia (opcional)</label>
                <input
                  type="text"
                  placeholder="Ej. Pago móvil ref 1234"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={payAsExpense}
                    onChange={(e) => setPayAsExpense(e.target.checked)}
                    className="mt-0.5 rounded text-brand-emerald-600"
                  />
                  <span>
                    <strong className="text-slate-900 block">Descontar de la gaveta / banco de hoy</strong>
                    <span className="text-[10px] text-amber-900/80">
                      Déjalo desmarcado si usaste fondo de reposición para no duplicar costos en reportes.
                    </span>
                  </span>
                </label>
                {payAsExpense && (
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as ExpenseMethod)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-semibold"
                  >
                    {METHOD_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        Sacado de: {m.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOrderToPay(null)}
                  className="py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white font-bold"
                >
                  Registrar Pago
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
