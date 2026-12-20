import React, { useState, useEffect } from 'react';
import { 
  X, 
  User, 
  Phone, 
  DollarSign, 
  ArrowUpRight, 
  ArrowDownLeft, 
  MessageCircle, 
  Pencil, 
  Trash2, 
  AlertTriangle, 
  Check,
  Receipt,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Customer } from '../../types';
import { useCustomers } from '../../context/CustomersContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';
import { useReports } from '../../context/ReportsContext';
import { generateCreditReminderWhatsApp, openWhatsAppLink } from '../../services/whatsapp';

const PAYMENT_METHOD_META: Record<string, { label: string; bg: string; text: string }> = {
  usd_cash: { label: 'Efectivo $', bg: 'bg-emerald-100', text: 'text-emerald-800' },
  ves_cash: { label: 'Efectivo Bs', bg: 'bg-blue-100', text: 'text-blue-800' },
  pago_movil: { label: 'Pago Móvil', bg: 'bg-indigo-100', text: 'text-indigo-800' },
  punto_venta: { label: 'Punto', bg: 'bg-amber-100', text: 'text-amber-800' },
  biopago: { label: 'BioPago', bg: 'bg-cyan-100', text: 'text-cyan-800' },
  cashea: { label: 'Cashea', bg: 'bg-yellow-100', text: 'text-yellow-900' },
  fiado: { label: 'Fiado', bg: 'bg-rose-100', text: 'text-rose-800' },
};

interface CustomerDetailsModalProps {
  customer: Customer | null;
  onClose: () => void;
  onOpenPayment: () => void;
  onEditCustomer?: (customer: Customer) => void;
  onDeleteCustomer?: (customerId: string) => void;
}

export const CustomerDetailsModal: React.FC<CustomerDetailsModalProps> = ({
  customer,
  onClose,
  onOpenPayment,
  onEditCustomer,
  onDeleteCustomer,
}) => {
  const { getCustomerTransactions, updateCustomer, deleteCustomer } = useCustomers();
  const { toVES, effectiveRate } = useCurrency();
  const { tenant, isOwner } = useAuth();
  const { sales } = useReports();

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(customer?.name || '');
  const [editPhone, setEditPhone] = useState(customer?.phone || '');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);

  useEffect(() => {
    if (customer) {
      setEditName(customer.name);
      setEditPhone(customer.phone);
      setIsEditing(false);
      setShowDeleteConfirm(false);
      setExpandedTxId(null);
    }
  }, [customer?.id]);

  if (!customer) return null;

  const history = getCustomerTransactions(customer.id);
  const hasCashea =
    customer.currentDebtUSD > 0 &&
    history.some(
      (tx) => tx.type === 'cargo' && Boolean(tx.notes?.toLowerCase().includes('cashea'))
    );

  const handleSendReminder = () => {
    const text = generateCreditReminderWhatsApp(
      customer,
      history,
      sales,
      tenant.name,
      effectiveRate
    );
    openWhatsAppLink(customer.phone, text);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;

    updateCustomer(customer.id, {
      name: editName.trim(),
      phone: editPhone.trim(),
      creditLimitUSD: 0,
    });

    if (onEditCustomer) {
      onEditCustomer({
        ...customer,
        name: editName.trim(),
        phone: editPhone.trim(),
        creditLimitUSD: 0,
      });
    }

    setIsEditing(false);
  };

  const handleConfirmDelete = () => {
    deleteCustomer(customer.id);
    if (onDeleteCustomer) {
      onDeleteCustomer(customer.id);
    }
    setShowDeleteConfirm(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="bg-brand-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-bold text-base text-white">{customer.name}</h3>
                {hasCashea && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full uppercase bg-yellow-300 text-yellow-950">
                    Cashea
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 flex items-center space-x-1">
                <Phone className="w-3 h-3" />
                <span>{customer.phone || 'Sin teléfono'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1">
            {isOwner && (
              <>
                <button
                  onClick={() => {
                    setEditName(customer.name);
                    setEditPhone(customer.phone);
                    setIsEditing(!isEditing);
                    setShowDeleteConfirm(false);
                  }}
                  title={isEditing ? 'Cancelar edición' : 'Editar cliente'}
                  className={`p-1.5 rounded-lg transition ${
                    isEditing 
                      ? 'bg-brand-emerald-500 text-white' 
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Pencil className="w-4 h-4" />
                </button>

                <button
                  onClick={() => {
                    setShowDeleteConfirm(true);
                    setIsEditing(false);
                  }}
                  title="Eliminar cliente"
                  className="p-1.5 text-rose-400 hover:text-rose-300 rounded-lg hover:bg-rose-950/40 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}

            <button 
              onClick={onClose} 
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Delete Confirmation Alert Banner */}
        {showDeleteConfirm && (
          <div className="p-4 bg-rose-50 border-b border-rose-200 shrink-0">
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-xs text-rose-900">
                  ¿Estás seguro de eliminar a {customer.name}?
                </h4>
                {customer.currentDebtUSD > 0 ? (
                  <p className="text-[11px] text-rose-700 mt-1">
                    ⚠️ <strong>Atención:</strong> Este cliente tiene una deuda pendiente de <strong>${customer.currentDebtUSD.toFixed(2)} (Bs {toVES(customer.currentDebtUSD).toFixed(2)})</strong>. Al eliminarlo, desaparecerá de la lista de fiados activos.
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-600 mt-1">
                    El cliente será removido de tu lista de fiados.
                  </p>
                )}
                <p className="text-[10px] text-slate-500 mt-1 font-medium">
                  ℹ️ <strong>Tus reportes de ventas pasadas y ganancias NO se descuadran</strong> (se mantienen inmutables).
                </p>
                <div className="flex items-center space-x-2 mt-2.5">
                  <button
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-3 py-1 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleConfirmDelete}
                    className="px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white shadow-sm"
                  >
                    Sí, eliminar cliente
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Form when editing */}
        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="p-5 space-y-3.5 overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                Editar Datos del Cliente
              </h4>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Nombre Completo *</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-brand-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Teléfono (WhatsApp)</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="04121234567"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-brand-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="py-2 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white text-xs font-bold flex items-center justify-center space-x-1 shadow-sm transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Guardar Cambios</span>
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Debt & Balance Cards */}
            <div className="p-4 grid grid-cols-2 gap-3 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="p-3 bg-white rounded-xl border border-rose-200 shadow-sm">
                <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider block">
                  Deuda Pendiente (USD)
                </span>
                <span className="text-xl font-black text-rose-600 block">
                  ${customer.currentDebtUSD.toFixed(2)}
                </span>
                <span className="text-[11px] text-slate-400 font-semibold">
                  Bs {toVES(customer.currentDebtUSD).toFixed(2)}
                </span>
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Saldo a Favor
                  </span>
                  <span className="text-xl font-black text-brand-emerald-600 block">
                    ${customer.positiveBalanceUSD.toFixed(2)}
                  </span>
                </div>
                <span className="text-[10px] text-emerald-600 font-semibold">
                  Sin límite de crédito
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="p-3 bg-white border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
              {customer.currentDebtUSD > 0 && !hasCashea && (
                <button
                  onClick={handleSendReminder}
                  className="flex-1 py-2 px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center justify-center space-x-1 transition"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Recordar por WhatsApp</span>
                </button>
              )}

              <button
                onClick={() => {
                  onClose();
                  onOpenPayment();
                }}
                className="flex-1 py-2 px-3 bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center space-x-1 shadow-sm transition"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Registrar Abono</span>
              </button>
            </div>

        {/* Immutable History List (Micro-ledger) */}
        <div className="flex-1 p-4 overflow-y-auto space-y-2.5">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
            Historial Inmutable de Movimientos
          </h4>

          {history.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No hay movimientos registrados.</p>
          ) : (
            history.map((tx) => {
              const isCargo = tx.type === 'cargo';
              const isCasheaCargo = isCargo && Boolean(tx.notes?.toLowerCase().includes('cashea'));
              const dateStr = new Date(tx.timestamp).toLocaleString('es-VE', {
                dateStyle: 'short',
                timeStyle: 'short',
              });
              const linkedTicket = tx.saleTicketId
                ? sales.find((s) => s.id === tx.saleTicketId)
                : undefined;
              const isExpanded = expandedTxId === tx.id;

              return (
                <div
                  key={tx.id}
                  className="p-3 rounded-xl border border-slate-200 bg-white shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isCasheaCargo
                            ? 'bg-yellow-100 text-yellow-800'
                            : isCargo
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {isCargo ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : (
                          <ArrowDownLeft className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-slate-800 block">
                          {isCasheaCargo
                            ? 'Cashea (Por cobrar)'
                            : isCargo
                            ? 'Fiado (Cargo a cuenta)'
                            : 'Abono recibido'}
                        </span>
                        <span className="text-[10px] text-slate-400 block truncate">
                          {dateStr}{tx.notes ? ` • ${tx.notes}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-black text-xs block ${
                          isCargo ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {isCargo ? '+' : '-'}${tx.amountUSD.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Bs {tx.amountVES.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Métodos de pago en abonos */}
                  {!isCargo && tx.payments && tx.payments.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100">
                      {tx.payments.map((p, idx) => {
                        const meta = PAYMENT_METHOD_META[p.method] || {
                          label: p.method,
                          bg: 'bg-slate-100',
                          text: 'text-slate-700',
                        };
                        return (
                          <span
                            key={idx}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${meta.bg} ${meta.text}`}
                          >
                            {meta.label}: ${p.amountUSD.toFixed(2)}
                            {p.method !== 'usd_cash' && p.method !== 'fiado'
                              ? ` (Bs ${p.amountVES.toFixed(2)})`
                              : ''}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Botón desplegable para ver el detalle del ticket fiado */}
                  {linkedTicket && (
                    <div className="pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setExpandedTxId(isExpanded ? null : tx.id)}
                        className="w-full py-1 px-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-[11px] font-bold text-slate-700 flex items-center justify-between transition"
                      >
                        <span className="flex items-center space-x-1.5">
                          <Receipt className="w-3.5 h-3.5 text-indigo-600" />
                          <span>
                            Ticket #{linkedTicket.ticketNumber} ({linkedTicket.items.length}{' '}
                            {linkedTicket.items.length === 1 ? 'artículo' : 'artículos'})
                          </span>
                        </span>
                        <span className="flex items-center space-x-1 text-slate-500">
                          <span>{isExpanded ? 'Ocultar' : 'Ver detalle'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-[11px]">
                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span>Cajero: {linkedTicket.cashierName || 'Cajero'}</span>
                            <span>
                              Tasa: Bs {linkedTicket.exchangeRateSnapshot.appliedRate.toFixed(2)}
                            </span>
                          </div>

                          <div className="divide-y divide-slate-200/60 bg-white rounded-lg border border-slate-200/70">
                            {linkedTicket.items.map((item, idx) => (
                              <div
                                key={idx}
                                className="px-2 py-1.5 flex items-start justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <span className="font-semibold text-slate-800 block truncate">
                                    {item.quantity} {item.unit} × {item.productName}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    ${item.priceUSDAtSale.toFixed(2)} c/u
                                  </span>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="font-bold text-slate-800 block">
                                    ${item.totalUSD.toFixed(2)}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    Bs {item.totalVES.toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-between font-black text-slate-900 px-0.5">
                            <span>Total del ticket:</span>
                            <span>
                              ${linkedTicket.totalUSD.toFixed(2)} / Bs{' '}
                              {linkedTicket.totalVES.toLocaleString('es-VE', {
                                minimumFractionDigits: 2,
                              })}
                            </span>
                          </div>

                          {linkedTicket.payments.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-200/70">
                              {linkedTicket.payments.map((p, pIdx) => {
                                const meta = PAYMENT_METHOD_META[p.method] || {
                                  label: p.method,
                                  bg: 'bg-slate-100',
                                  text: 'text-slate-700',
                                };
                                return (
                                  <span
                                    key={pIdx}
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${meta.bg} ${meta.text}`}
                                  >
                                    {meta.label}: ${p.amountUSD.toFixed(2)}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </>
    )}
  </div>
</div>
);
};
