import React, { useState, useMemo } from 'react';
import { 
  X, 
  DollarSign, 
  Smartphone, 
  CreditCard, 
  BookOpen, 
  Banknote, 
  CheckCircle2, 
  AlertCircle, 
  UserPlus, 
  MessageCircle, 
  Star,
  Printer,
  Fingerprint,
  ShoppingBag
} from 'lucide-react';
import { PaymentMethod, PaymentSplit, SaleTicket, Customer } from '../../types';
import { useCurrency } from '../../context/CurrencyContext';
import { useCustomers } from '../../context/CustomersContext';
import { useReports } from '../../context/ReportsContext';
import { useAuth } from '../../context/AuthContext';
import { generateSaleTicketWhatsApp, openWhatsAppLink } from '../../services/whatsapp';
import { printSaleTicket } from '../../services/ticketPrinter';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: any[];
  totalUSD: number;
  totalVES: number;
  onSaleCompleted: (ticket: SaleTicket) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  totalUSD,
  totalVES,
  onSaleCompleted,
}) => {
  const { effectiveRate, toVES, toUSD } = useCurrency();
  const { customers, addCustomer } = useCustomers();
  const { recordSale } = useReports();
  const { tenant } = useAuth();

  // Payment inputs
  const [usdCash, setUsdCash] = useState<string>('');
  const [vesCash, setVesCash] = useState<string>('');
  const [pagoMovil, setPagoMovil] = useState<string>('');
  const [puntoVenta, setPuntoVenta] = useState<string>('');
  const [biopago, setBiopago] = useState<string>('');
  const [creditMode, setCreditMode] = useState<'fiado' | 'cashea'>('fiado');
  const [creditUSD, setCreditUSD] = useState<string>('');
  const [casheaRef, setCasheaRef] = useState<string>('');

  // Selected customer for credit or saldo a favor
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [showNewCustomer, setShowNewCustomer] = useState<boolean>(false);
  const [newCustName, setNewCustName] = useState<string>('');
  const [newCustPhone, setNewCustPhone] = useState<string>('');

  // Decision on surplus change
  const [saveSurplusAsCredit, setSaveSurplusAsCredit] = useState<boolean>(true);

  // Completed state
  const [completedTicket, setCompletedTicket] = useState<SaleTicket | null>(null);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId),
    [customers, selectedCustomerId]
  );

  // Parse entered numbers
  const valUsdCash = parseFloat(usdCash) || 0;
  const valVesCash = parseFloat(vesCash) || 0;
  const valPagoMovil = parseFloat(pagoMovil) || 0;
  const valPuntoVenta = parseFloat(puntoVenta) || 0;
  const valBiopago = parseFloat(biopago) || 0;
  const valCreditUSD = parseFloat(creditUSD) || 0;
  const valCasheaUSD = creditMode === 'cashea' ? valCreditUSD : 0;
  const valFiadoUSD = creditMode === 'fiado' ? valCreditUSD : 0;

  // Convert Bs inputs to USD to evaluate remaining total
  const totalPaidInUSD = useMemo(() => {
    const fromVesCash = toUSD(valVesCash);
    const fromPagoMovil = toUSD(valPagoMovil);
    const fromPunto = toUSD(valPuntoVenta);
    const fromBiopago = toUSD(valBiopago);
    return Math.round((valUsdCash + fromVesCash + fromPagoMovil + fromPunto + fromBiopago + valCreditUSD) * 100) / 100;
  }, [valUsdCash, valVesCash, valPagoMovil, valPuntoVenta, valBiopago, valCreditUSD, toUSD]);

  const remainingUSD = Math.round((totalUSD - totalPaidInUSD) * 100) / 100;
  const remainingVES = toVES(Math.max(0, remainingUSD));
  const isPaidInFull = remainingUSD <= 0;
  const changeUSD = remainingUSD < 0 ? Math.abs(remainingUSD) : 0;
  const changeVES = toVES(changeUSD);

  // Smart fill: fills the remaining balance if another channel has a value, otherwise fills the full total
  const fillChannel = (
    channel: 'usd_cash' | 'ves_cash' | 'pago_movil' | 'punto_venta' | 'biopago' | 'fiado' | 'cashea'
  ) => {
    const currentByChannel = {
      usd_cash: valUsdCash,
      ves_cash: toUSD(valVesCash),
      pago_movil: toUSD(valPagoMovil),
      punto_venta: toUSD(valPuntoVenta),
      biopago: toUSD(valBiopago),
      fiado: valFiadoUSD,
      cashea: valCasheaUSD,
    };
    const otherPaidUSD = Math.round((totalPaidInUSD - currentByChannel[channel]) * 100) / 100;
    const targetUSD = otherPaidUSD > 0 ? Math.max(0, Math.round((totalUSD - otherPaidUSD) * 100) / 100) : totalUSD;
    const targetVES = Math.round(toVES(targetUSD) * 100) / 100;

    if (channel === 'usd_cash') setUsdCash(targetUSD.toFixed(2));
    if (channel === 'ves_cash') setVesCash(targetVES.toFixed(2));
    if (channel === 'pago_movil') setPagoMovil(targetVES.toFixed(2));
    if (channel === 'punto_venta') setPuntoVenta(targetVES.toFixed(2));
    if (channel === 'biopago') setBiopago(targetVES.toFixed(2));
    if (channel === 'fiado') {
      setCreditMode('fiado');
      setCreditUSD(targetUSD.toFixed(2));
    }
    if (channel === 'cashea') {
      setCreditMode('cashea');
      setCreditUSD(targetUSD.toFixed(2));
    }
  };

  const hasAnyOtherAmount = (
    channel: 'usd_cash' | 'ves_cash' | 'pago_movil' | 'punto_venta' | 'biopago' | 'credit'
  ) => {
    const currentUSD =
      channel === 'usd_cash'
        ? valUsdCash
        : channel === 'ves_cash'
        ? toUSD(valVesCash)
        : channel === 'pago_movil'
        ? toUSD(valPagoMovil)
        : channel === 'punto_venta'
        ? toUSD(valPuntoVenta)
        : channel === 'biopago'
        ? toUSD(valBiopago)
        : valCreditUSD;
    return totalPaidInUSD - currentUSD > 0.005 && totalUSD - (totalPaidInUSD - currentUSD) > 0.005;
  };

  const handleCreateNewCustomer = () => {
    if (newCustName.trim()) {
      const created = addCustomer(newCustName.trim(), newCustPhone.trim(), 0);
      setSelectedCustomerId(created.id);
      setShowNewCustomer(false);
      setNewCustName('');
      setNewCustPhone('');
    }
  };

  const handleProcessSale = () => {
    if (!isPaidInFull) return;

    // Check if fiado or cashea requires a customer
    if ((valFiadoUSD > 0 || valCasheaUSD > 0) && !selectedCustomerId) {
      alert('Debes seleccionar o crear un cliente para registrar una venta por Fiado o Cashea.');
      return;
    }

    // Build payment split
    const payments: PaymentSplit[] = [];
    if (valUsdCash > 0) {
      payments.push({
        method: 'usd_cash',
        amountUSD: valUsdCash,
        amountVES: toVES(valUsdCash),
      });
    }
    if (valVesCash > 0) {
      payments.push({
        method: 'ves_cash',
        amountUSD: toUSD(valVesCash),
        amountVES: valVesCash,
      });
    }
    if (valPagoMovil > 0) {
      payments.push({
        method: 'pago_movil',
        amountUSD: toUSD(valPagoMovil),
        amountVES: valPagoMovil,
      });
    }
    if (valPuntoVenta > 0) {
      payments.push({
        method: 'punto_venta',
        amountUSD: toUSD(valPuntoVenta),
        amountVES: valPuntoVenta,
      });
    }
    if (valBiopago > 0) {
      payments.push({
        method: 'biopago',
        amountUSD: toUSD(valBiopago),
        amountVES: valBiopago,
      });
    }
    if (valCasheaUSD > 0) {
      payments.push({
        method: 'cashea',
        amountUSD: valCasheaUSD,
        amountVES: toVES(valCasheaUSD),
        reference: casheaRef.trim() || undefined,
      });
    }
    if (valFiadoUSD > 0) {
      payments.push({
        method: 'fiado',
        amountUSD: valFiadoUSD,
        amountVES: toVES(valFiadoUSD),
      });
    }

    const ticket = recordSale({
      items: cartItems.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        quantity: item.quantity,
        unit: item.product.unit,
        finalPriceUSD: item.finalPriceUSD,
        finalPriceVES: item.finalPriceVES,
        costUSD: item.product.costUSD,
      })),
      payments,
      changeGivenUSD: !saveSurplusAsCredit ? changeUSD : 0,
      changeGivenVES: !saveSurplusAsCredit ? changeVES : 0,
      changeCreditedUSD: saveSurplusAsCredit && selectedCustomerId ? changeUSD : 0,
      customerId: selectedCustomerId || undefined,
      customerName: selectedCustomer ? selectedCustomer.name : undefined,
      cashierName: tenant.ownerName || 'Cajero',
    });

    setCompletedTicket(ticket);
    onSaleCompleted(ticket);
  };

  const handleSendWhatsApp = () => {
    if (!completedTicket) return;
    const text = generateSaleTicketWhatsApp(completedTicket, tenant.name);
    const phone = selectedCustomer ? selectedCustomer.phone : '';
    openWhatsAppLink(phone, text);
  };

  const handlePrintTicket = () => {
    if (!completedTicket) return;
    printSaleTicket(completedTicket, {
      storeName: tenant.name || 'ComercioPro',
      storePhone: tenant.phone || '',
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[94vh]">
        
        {/* Compact Header */}
        <div className="bg-brand-slate-900 text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="text-[10px] text-brand-emerald-400 font-bold uppercase tracking-wider">
              Cobro y Métodos de Pago
            </span>
            <div className="flex items-baseline space-x-2">
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                ${totalUSD.toFixed(2)}
              </h2>
              <span className="text-xs sm:text-sm font-semibold text-slate-300">
                / Bs {totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        {!completedTicket ? (
          <div className="p-3 sm:p-4 overflow-y-auto space-y-2.5 text-slate-800">
            
            <p className="text-[11px] text-slate-500 px-0.5">
              Toca el nombre o <span className="font-bold text-slate-700">Todo / Resto</span> para llenar automático. Soporta pago mixto.
            </p>

            {/* Compact Payment Methods Grid (2 cols on PC, 1 col on mobile) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              
              {/* USD Cash */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus-within:border-emerald-500 focus-within:bg-white transition">
                <button
                  type="button"
                  onClick={() => fillChannel('usd_cash')}
                  className="flex items-center space-x-2 min-w-0 text-left group"
                  title="Llenar monto exacto o restante en Efectivo $"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0 group-hover:bg-emerald-200 transition">
                    <DollarSign className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 truncate group-hover:text-emerald-700">
                    Efectivo $
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => fillChannel('usd_cash')}
                    className="px-1.5 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold transition"
                  >
                    {hasAnyOtherAmount('usd_cash') ? 'Resto' : 'Todo'}
                  </button>
                  <span className="text-xs font-bold text-slate-400 pl-0.5">$</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={usdCash}
                    onChange={(e) => setUsdCash(e.target.value)}
                    className="w-20 text-right font-black text-sm px-1 py-0.5 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              {/* Bs Cash */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus-within:border-blue-500 focus-within:bg-white transition">
                <button
                  type="button"
                  onClick={() => fillChannel('ves_cash')}
                  className="flex items-center space-x-2 min-w-0 text-left group"
                  title="Llenar monto exacto o restante en Efectivo Bs"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center text-blue-700 shrink-0 group-hover:bg-blue-200 transition">
                    <Banknote className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 truncate group-hover:text-blue-700">
                    Efectivo Bs
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => fillChannel('ves_cash')}
                    className="px-1.5 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold transition"
                  >
                    {hasAnyOtherAmount('ves_cash') ? 'Resto' : 'Todo'}
                  </button>
                  <span className="text-xs font-bold text-slate-400 pl-0.5">Bs</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={vesCash}
                    onChange={(e) => setVesCash(e.target.value)}
                    className="w-20 text-right font-black text-sm px-1 py-0.5 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              {/* Pago Móvil */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus-within:border-indigo-500 focus-within:bg-white transition">
                <button
                  type="button"
                  onClick={() => fillChannel('pago_movil')}
                  className="flex items-center space-x-2 min-w-0 text-left group"
                  title="Llenar monto exacto o restante en Pago Móvil"
                >
                  <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-700 shrink-0 group-hover:bg-indigo-200 transition">
                    <Smartphone className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 truncate group-hover:text-indigo-700">
                    Pago Móvil
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => fillChannel('pago_movil')}
                    className="px-1.5 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-bold transition"
                  >
                    {hasAnyOtherAmount('pago_movil') ? 'Resto' : 'Todo'}
                  </button>
                  <span className="text-xs font-bold text-slate-400 pl-0.5">Bs</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={pagoMovil}
                    onChange={(e) => setPagoMovil(e.target.value)}
                    className="w-20 text-right font-black text-sm px-1 py-0.5 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              {/* Punto de Venta */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus-within:border-amber-500 focus-within:bg-white transition">
                <button
                  type="button"
                  onClick={() => fillChannel('punto_venta')}
                  className="flex items-center space-x-2 min-w-0 text-left group"
                  title="Llenar monto exacto o restante en Punto de Venta"
                >
                  <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0 group-hover:bg-amber-200 transition">
                    <CreditCard className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 truncate group-hover:text-amber-700">
                    Punto
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => fillChannel('punto_venta')}
                    className="px-1.5 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-[10px] font-bold transition"
                  >
                    {hasAnyOtherAmount('punto_venta') ? 'Resto' : 'Todo'}
                  </button>
                  <span className="text-xs font-bold text-slate-400 pl-0.5">Bs</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={puntoVenta}
                    onChange={(e) => setPuntoVenta(e.target.value)}
                    className="w-20 text-right font-black text-sm px-1 py-0.5 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              {/* BioPago */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus-within:border-cyan-500 focus-within:bg-white transition">
                <button
                  type="button"
                  onClick={() => fillChannel('biopago')}
                  className="flex items-center space-x-2 min-w-0 text-left group"
                  title="Llenar monto exacto o restante en BioPago"
                >
                  <div className="w-7 h-7 rounded-lg bg-cyan-100 flex items-center justify-center text-cyan-700 shrink-0 group-hover:bg-cyan-200 transition">
                    <Fingerprint className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 truncate group-hover:text-cyan-700">
                    BioPago
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => fillChannel('biopago')}
                    className="px-1.5 py-0.5 rounded-md bg-cyan-50 hover:bg-cyan-100 text-cyan-700 border border-cyan-200 text-[10px] font-bold transition"
                  >
                    {hasAnyOtherAmount('biopago') ? 'Resto' : 'Todo'}
                  </button>
                  <span className="text-xs font-bold text-slate-400 pl-0.5">Bs</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={biopago}
                    onChange={(e) => setBiopago(e.target.value)}
                    className="w-20 text-right font-black text-sm px-1 py-0.5 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              {/* Fiado / Cashea (Unificados) */}
              <div
                className={`px-2.5 py-2 rounded-xl border transition space-y-1.5 ${
                  creditMode === 'cashea'
                    ? 'border-yellow-300 bg-yellow-50/50 focus-within:border-yellow-500 focus-within:bg-white'
                    : 'border-rose-200 bg-rose-50/30 focus-within:border-rose-500 focus-within:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        creditMode === 'cashea'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {creditMode === 'cashea' ? (
                        <ShoppingBag className="w-3.5 h-3.5" />
                      ) : (
                        <BookOpen className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 text-[10px] font-bold shrink-0">
                      <button
                        type="button"
                        onClick={() => setCreditMode('fiado')}
                        className={`px-1.5 py-0.5 rounded-md transition ${
                          creditMode === 'fiado'
                            ? 'bg-rose-600 text-white shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Fiado
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreditMode('cashea')}
                        className={`px-1.5 py-0.5 rounded-md transition ${
                          creditMode === 'cashea'
                            ? 'bg-yellow-400 text-yellow-950 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Cashea
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => fillChannel(creditMode)}
                      className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold transition ${
                        creditMode === 'cashea'
                          ? 'bg-yellow-100 hover:bg-yellow-200 text-yellow-900 border-yellow-300'
                          : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                      }`}
                    >
                      {hasAnyOtherAmount('credit') ? 'Resto' : 'Todo'}
                    </button>
                    <span className="text-xs font-bold text-slate-400 pl-0.5">$</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={creditUSD}
                      onChange={(e) => setCreditUSD(e.target.value)}
                      className={`w-16 text-right font-black text-sm px-0.5 py-0.5 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                        creditMode === 'cashea' ? 'text-yellow-900' : 'text-rose-600'
                      }`}
                    />
                  </div>
                </div>
                {creditMode === 'cashea' && valCreditUSD > 0 && (
                  <input
                    type="text"
                    placeholder="# orden Cashea o nota (opcional)"
                    value={casheaRef}
                    onChange={(e) => setCasheaRef(e.target.value)}
                    className="w-full px-2.5 py-1 rounded-lg border border-yellow-200 bg-white text-[11px] font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-yellow-400"
                  />
                )}
              </div>
            </div>

            {/* Compact Customer Selection (Single line) */}
            <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-bold text-slate-600 shrink-0">
                  Cliente:
                </label>
                {!showNewCustomer ? (
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-emerald-500"
                  >
                    <option value="">-- Cliente Mostrador (General) --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.currentDebtUSD > 0 ? `(Deuda: $${c.currentDebtUSD.toFixed(2)})` : ''}
                        {c.positiveBalanceUSD > 0 ? ` [Saldo a favor: $${c.positiveBalanceUSD.toFixed(2)}]` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="flex-1 text-[11px] font-semibold text-brand-emerald-700">
                    Nuevo cliente rápido
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowNewCustomer(!showNewCustomer)}
                  className="text-[11px] text-brand-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-1 rounded-lg font-bold flex items-center space-x-1 shrink-0 transition"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>{showNewCustomer ? 'Lista' : 'Nuevo'}</span>
                </button>
              </div>

              {showNewCustomer && (
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
                  <input
                    type="text"
                    placeholder="Nombre del cliente"
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                  />
                  <input
                    type="tel"
                    placeholder="Teléfono (ej: 04121234567)"
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleCreateNewCustomer}
                    className="px-3 py-1.5 bg-brand-slate-900 text-white text-xs font-bold rounded-lg"
                  >
                    Guardar
                  </button>
                </div>
              )}
            </div>

            {/* Compact Balance and Change Summary */}
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 font-medium">
                  Total: <strong className="text-slate-800">${totalUSD.toFixed(2)}</strong> (Bs {totalVES.toFixed(2)})
                </span>
                <span className="text-slate-500 font-medium">
                  Ingresado: <strong className="text-slate-900">${totalPaidInUSD.toFixed(2)}</strong>
                </span>
              </div>

              <div className="pt-1.5 border-t border-slate-200/80 flex items-center justify-between">
                {remainingUSD > 0 ? (
                  <>
                    <span className="text-xs font-bold text-rose-600 flex items-center space-x-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Falta por cobrar:</span>
                    </span>
                    <span className="text-base font-black text-rose-600">
                      ${remainingUSD.toFixed(2)} <span className="text-xs">/ Bs {remainingVES.toFixed(2)}</span>
                    </span>
                  </>
                ) : (
                  <>
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-emerald-700 flex items-center space-x-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Pago Completo {changeUSD > 0 ? `(Vuelto: $${changeUSD.toFixed(2)} / Bs ${changeVES.toFixed(2)})` : ''}</span>
                      </span>
                      {changeUSD > 0 && selectedCustomerId && (
                        <label className="flex items-center space-x-2 text-[11px] text-slate-600 cursor-pointer pt-0.5">
                          <input
                            type="checkbox"
                            checked={saveSurplusAsCredit}
                            onChange={(e) => setSaveSurplusAsCredit(e.target.checked)}
                            className="rounded text-brand-emerald-600"
                          />
                          <span className="flex items-center space-x-1 font-semibold text-emerald-800">
                            <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                            <span>Acreditar vuelto ($) como saldo a favor del cliente</span>
                          </span>
                        </label>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Sale Success Screen */
          <div className="p-8 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-md animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                Venta Procesada Exitosamente
              </span>
              <h3 className="text-2xl font-black text-slate-900 mt-1">
                Ticket #{completedTicket.ticketNumber}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total: ${completedTicket.totalUSD.toFixed(2)} • Bs {completedTicket.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600 space-y-1.5 text-left">
              <p><strong>Artículos:</strong> {completedTicket.items.length} productos registrados.</p>
              <p><strong>Ganancia neta calculada:</strong> ${completedTicket.netProfitUSD.toFixed(2)}</p>
              <p><strong>Tasa inmutable:</strong> Bs {completedTicket.exchangeRateSnapshot.appliedRate.toFixed(2)}</p>
            </div>

            {/* Actions: Thermal Print & WhatsApp */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handlePrintTicket}
                className="w-full py-3.5 px-4 rounded-xl bg-brand-slate-900 hover:bg-brand-slate-800 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-lg transition active:scale-[0.99]"
              >
                <Printer className="w-5 h-5 text-brand-emerald-400" />
                <span>Imprimir Ticket en Impresora</span>
              </button>

              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-md transition active:scale-[0.99]"
              >
                <MessageCircle className="w-5 h-5" />
                <span>Enviar Recibo por WhatsApp</span>
              </button>
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="bg-slate-100/90 px-6 py-4 border-t border-slate-200 flex justify-between items-center">
          {!completedTicket ? (
            <>
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900"
              >
                Cancelar
              </button>
              <button
                disabled={!isPaidInFull}
                onClick={handleProcessSale}
                className={`px-6 py-2.5 rounded-xl text-sm font-bold shadow-md transition ${
                  isPaidInFull
                    ? 'bg-brand-emerald-600 text-white hover:bg-brand-emerald-700'
                    : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                }`}
              >
                Completar Venta
              </button>
            </>
          ) : (
            <button
              onClick={onClose}
              className="w-full py-2.5 bg-brand-slate-900 text-white text-sm font-bold rounded-xl hover:bg-brand-slate-800 transition"
            >
              Nueva Venta
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
