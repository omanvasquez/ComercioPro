import React, { useState, useMemo } from 'react';
import { 
  Users, 
  UserPlus, 
  Search, 
  DollarSign, 
  Phone, 
  ArrowRight, 
  AlertCircle, 
  CheckCircle2, 
  History, 
  Star,
  Pencil,
  Trash2,
  MessageCircle
} from 'lucide-react';
import { Customer } from '../../types';
import { useCustomers } from '../../context/CustomersContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';
import { useReports } from '../../context/ReportsContext';
import { generateCreditReminderWhatsApp, openWhatsAppLink } from '../../services/whatsapp';
import { PaymentModal } from './PaymentModal';
import { CustomerDetailsModal } from './CustomerDetailsModal';

export const CustomersView: React.FC = () => {
  const { customers, transactions, addCustomer, updateCustomer, deleteCustomer, getCustomerTransactions } = useCustomers();
  const { toVES, effectiveRate } = useCurrency();
  const { tenant, isOwner } = useAuth();
  const { sales } = useReports();

  const [search, setSearch] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );
  const [customerForPayment, setCustomerForPayment] = useState<Customer | null>(null);
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState<boolean>(false);

  // Edit customer state
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editPhone, setEditPhone] = useState<string>('');

  // Delete customer state
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);

  // New customer form state
  const [newName, setNewName] = useState<string>('');
  const [newPhone, setNewPhone] = useState<string>('');

  const casheaCustomerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const c of customers) {
      if (c.currentDebtUSD > 0) {
        const hasTag = transactions.some(
          (t) =>
            t.customerId === c.id &&
            t.type === 'cargo' &&
            Boolean(t.notes?.toLowerCase().includes('cashea'))
        );
        if (hasTag) ids.add(c.id);
      }
    }
    return ids;
  }, [customers, transactions]);

  const filteredCustomers = useMemo(() => {
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.phone.includes(search)
      )
      .sort((a, b) => {
        const aCashea = casheaCustomerIds.has(a.id) ? 1 : 0;
        const bCashea = casheaCustomerIds.has(b.id) ? 1 : 0;
        return bCashea - aCashea;
      });
  }, [customers, search, casheaCustomerIds]);

  const {
    totalStreetDebtUSD,
    totalCasheaDebtUSD,
    totalNormalFiadoDebtUSD,
    casheaCustomersCount,
    normalDebtCustomersCount,
  } = useMemo(() => {
    let cashea = 0;
    let normal = 0;
    let casheaCount = 0;
    let normalCount = 0;

    for (const c of customers) {
      if (c.currentDebtUSD > 0) {
        if (casheaCustomerIds.has(c.id)) {
          cashea += c.currentDebtUSD;
          casheaCount += 1;
        } else {
          normal += c.currentDebtUSD;
          normalCount += 1;
        }
      }
    }

    const total = cashea + normal;
    return {
      totalStreetDebtUSD: Math.round(total * 100) / 100,
      totalCasheaDebtUSD: Math.round(cashea * 100) / 100,
      totalNormalFiadoDebtUSD: Math.round(normal * 100) / 100,
      casheaCustomersCount: casheaCount,
      normalDebtCustomersCount: normalCount,
    };
  }, [customers, casheaCustomerIds]);

  const totalStreetDebtVES = toVES(totalStreetDebtUSD);
  const totalCasheaDebtVES = toVES(totalCasheaDebtUSD);
  const totalNormalFiadoDebtVES = toVES(totalNormalFiadoDebtUSD);

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addCustomer(newName.trim(), newPhone.trim(), 0);
    setNewName('');
    setNewPhone('');
    setIsNewCustomerModalOpen(false);
  };

  const handleStartEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setEditName(customer.name);
    setEditPhone(customer.phone);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !editName.trim()) return;
    updateCustomer(editingCustomer.id, {
      name: editName.trim(),
      phone: editPhone.trim(),
      creditLimitUSD: 0,
    });
    setEditingCustomer(null);
  };

  const handleSendReminder = (customer: Customer) => {
    const customerHistory = getCustomerTransactions(customer.id);
    const text = generateCreditReminderWhatsApp(
      customer,
      customerHistory,
      sales,
      tenant.name,
      effectiveRate
    );
    openWhatsAppLink(customer.phone, text);
  };

  const handleConfirmDelete = () => {
    if (!deletingCustomer) return;
    deleteCustomer(deletingCustomer.id);
    if (selectedCustomerId === deletingCustomer.id) {
      setSelectedCustomerId(null);
    }
    setDeletingCustomer(null);
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-slate-50 overflow-hidden pb-16 md:pb-0">
      
      {/* Action Header */}
      <div className="p-4 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
            <span>Control de Clientes y Fiados</span>
            <span className="text-xs bg-slate-100 text-slate-600 font-bold px-2.5 py-0.5 rounded-full">
              {customers.length} clientes
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Micro-ledger con deuda congelada en USD y registro de abonos en tiempo real.
          </p>
        </div>

        <button
          onClick={() => setIsNewCustomerModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-md transition"
        >
          <UserPlus className="w-4 h-4" />
          <span>Registrar Cliente</span>
        </button>
      </div>

      {/* Street Debt Summary Banner */}
      <div className="p-3 sm:p-4 bg-white border-b border-slate-200 shrink-0">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Total General */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-500/10 via-rose-500/5 to-transparent border border-rose-200 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5 font-black" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">
                Total Deuda en la Calle
              </span>
              <div className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-xl font-black text-rose-600">
                  ${totalStreetDebtUSD.toFixed(2)}
                </span>
                <span className="text-[11px] font-bold text-rose-500 truncate">
                  / Bs {totalStreetDebtVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Cashea */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-yellow-400/15 via-yellow-300/10 to-transparent border border-yellow-300 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-[10px] font-black text-yellow-900 uppercase tracking-wider">
                  Cashea
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-yellow-200 text-yellow-900">
                  {casheaCustomersCount} {casheaCustomersCount === 1 ? 'cliente' : 'clientes'}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-1.5 mt-0.5">
                <span className="text-xl font-black text-yellow-900">
                  ${totalCasheaDebtUSD.toFixed(2)}
                </span>
                <span className="text-[11px] font-bold text-yellow-800/80 truncate">
                  / Bs {totalCasheaDebtVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Fiados Normales */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                  Fiados Normales
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
                  {normalDebtCustomersCount} {normalDebtCustomersCount === 1 ? 'cliente' : 'clientes'}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-1.5 mt-0.5">
                <span className="text-xl font-black text-slate-800">
                  ${totalNormalFiadoDebtUSD.toFixed(2)}
                </span>
                <span className="text-[11px] font-bold text-slate-500 truncate">
                  / Bs {totalNormalFiadoDebtVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Search Filter */}
      <div className="p-4 bg-white border-b border-slate-200 shrink-0">
        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre o número telefónico..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-emerald-500"
          />
        </div>
      </div>

      {/* Customer List */}
      <div className="flex-1 p-4 overflow-y-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredCustomers.map((customer) => {
            const hasDebt = customer.currentDebtUSD > 0;
            const hasPositive = customer.positiveBalanceUSD > 0;
            const hasCashea = casheaCustomerIds.has(customer.id);
            const debtVES = toVES(customer.currentDebtUSD);

            return (
              <div
                key={customer.id}
                className="bg-white rounded-2xl p-4 border border-slate-200 hover:border-brand-emerald-500 hover:shadow-md transition flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="pr-2">
                      <h4 className="font-bold text-sm text-slate-900 leading-snug">
                        {customer.name}
                      </h4>
                      <p className="text-[11px] text-slate-400 flex items-center space-x-1 mt-0.5">
                        <Phone className="w-3 h-3" />
                        <span>{customer.phone || 'Sin teléfono'}</span>
                      </p>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      {hasCashea && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-yellow-100 text-yellow-900 border border-yellow-300">
                          Cashea
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          hasDebt ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {hasDebt ? 'Con Deuda' : 'Al Día'}
                      </span>
                      {isOwner && (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartEdit(customer);
                            }}
                            title="Editar datos del cliente"
                            className="p-1 text-slate-400 hover:text-brand-emerald-600 hover:bg-slate-100 rounded-lg transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingCustomer(customer);
                            }}
                            title="Eliminar cliente"
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Balance details */}
                  <div className="mt-3 pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">Deuda en USD:</span>
                      <span className="text-base font-black text-rose-600">
                        ${customer.currentDebtUSD.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold block">
                        Bs {debtVES.toFixed(2)}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 font-bold block">Saldo a Favor:</span>
                      <span className="text-base font-black text-brand-emerald-600">
                        ${customer.positiveBalanceUSD.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick actions */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                  <button
                    onClick={() => setSelectedCustomerId(customer.id)}
                    className="flex-1 py-1.5 px-2 rounded-xl border border-slate-200 text-[11px] sm:text-xs font-semibold text-slate-600 hover:bg-slate-50 transition flex items-center justify-center space-x-1 whitespace-nowrap"
                  >
                    <History className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Historial</span>
                  </button>

                  {hasDebt && !hasCashea && (
                    <button
                      onClick={() => handleSendReminder(customer)}
                      title="Enviar recordatorio detallado por WhatsApp"
                      className="flex-1 py-1.5 px-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] sm:text-xs font-bold transition flex items-center justify-center space-x-1 whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Recordar</span>
                    </button>
                  )}

                  <button
                    onClick={() => setCustomerForPayment(customer)}
                    className="flex-1 py-1.5 px-2 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 text-white text-[11px] sm:text-xs font-bold transition flex items-center justify-center space-x-1 shadow-sm whitespace-nowrap"
                  >
                    <DollarSign className="w-3.5 h-3.5 shrink-0" />
                    <span>Abonar</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Customer Details Modal */}
      {selectedCustomer && (
        <CustomerDetailsModal
          customer={selectedCustomer}
          onClose={() => setSelectedCustomerId(null)}
          onOpenPayment={() => setCustomerForPayment(selectedCustomer)}
          onDeleteCustomer={() => setSelectedCustomerId(null)}
        />
      )}

      {/* Payment (Abono) Modal */}
      {customerForPayment && (
        <PaymentModal
          customer={customerForPayment}
          onClose={() => setCustomerForPayment(null)}
          onPaymentSuccess={() => {
            // refresh
          }}
        />
      )}

      {/* New Customer Modal */}
      {isNewCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-2xl border border-slate-100 space-y-4">
            <h3 className="font-bold text-base text-slate-900">Nuevo Cliente para Fiado</h3>
            
            <form onSubmit={handleCreateCustomer} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Nombre Completo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Carmen Silva (Vecina)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Teléfono (WhatsApp)</label>
                <input
                  type="tel"
                  placeholder="04121234567"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewCustomerModalOpen(false)}
                  className="py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 rounded-xl bg-brand-emerald-600 text-white font-bold hover:bg-brand-emerald-700"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-2xl border border-slate-100 space-y-4">
            <h3 className="font-bold text-base text-slate-900">Editar Cliente</h3>
            
            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Nombre Completo *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-brand-emerald-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Teléfono (WhatsApp)</label>
                <input
                  type="tel"
                  placeholder="04121234567"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-brand-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="py-2 rounded-xl border border-slate-300 font-bold text-slate-600 hover:bg-slate-50 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 rounded-xl bg-brand-emerald-600 text-white font-bold hover:bg-brand-emerald-700 transition"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">¿Eliminar Cliente?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  ¿Estás seguro de eliminar a <strong>{deletingCustomer.name}</strong>?
                </p>
              </div>
            </div>

            {deletingCustomer.currentDebtUSD > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                ⚠️ <strong>Atención:</strong> Este cliente tiene una deuda pendiente de <strong>${deletingCustomer.currentDebtUSD.toFixed(2)} (Bs {toVES(deletingCustomer.currentDebtUSD).toFixed(2)})</strong>. Al eliminarlo, ya no figurará en la lista de fiados activos.
              </div>
            )}

            <p className="text-[11px] text-slate-500">
              ℹ️ Tus reportes históricos de ventas e ingresos mensuales <strong>no se descuadran</strong> ni se alteran (los tickets pasados son inmutables).
            </p>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingCustomer(null)}
                className="py-2 rounded-xl border border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-50 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 transition shadow-sm"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
