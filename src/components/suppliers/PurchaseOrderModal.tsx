import React, { useState, useMemo, useEffect } from 'react';
import { X, Plus, Trash2, Truck, AlertTriangle, Package } from 'lucide-react';
import { PurchaseOrder } from '../../types';
import { useSuppliers } from '../../context/SuppliersContext';
import { useInventory } from '../../context/InventoryContext';
import { useCurrency } from '../../context/CurrencyContext';

type ExpenseMethod = 'usd_cash' | 'ves_cash' | 'pago_movil' | 'punto_venta' | 'biopago';

interface PurchaseOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSupplierId?: string;
}

const METHOD_OPTIONS: { id: ExpenseMethod; label: string }[] = [
  { id: 'usd_cash', label: 'Efectivo $' },
  { id: 'ves_cash', label: 'Efectivo Bs' },
  { id: 'pago_movil', label: 'Pago Móvil' },
  { id: 'punto_venta', label: 'Punto de Venta' },
  { id: 'biopago', label: 'BioPago' },
];

export const PurchaseOrderModal: React.FC<PurchaseOrderModalProps> = ({
  isOpen,
  onClose,
  defaultSupplierId,
}) => {
  const { suppliers, addSupplier, recordPurchaseOrder } = useSuppliers();
  const { products, getProductPriceUSD } = useInventory();
  const { toVES } = useCurrency();

  const [supplierId, setSupplierId] = useState<string>(defaultSupplierId || '');
  const [showNewSupplier, setShowNewSupplier] = useState<boolean>(false);
  const [newSupName, setNewSupName] = useState<string>('');
  const [newSupPhone, setNewSupPhone] = useState<string>('');

  const [status, setStatus] = useState<'pendiente' | 'pagado'>('pendiente');
  const [dueDateStr, setDueDateStr] = useState<string>('');
  const [invoiceRef, setInvoiceRef] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [recordAsExpense, setRecordAsExpense] = useState<boolean>(false);
  const [expenseMethod, setExpenseMethod] = useState<ExpenseMethod>('usd_cash');

  // Line item builder state
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [mode, setMode] = useState<'unidad' | 'bulto'>('unidad');
  const [qtyInput, setQtyInput] = useState<string>('1');
  const [unitsPerBultoInput, setUnitsPerBultoInput] = useState<string>('12');
  const [costInput, setCostInput] = useState<string>('');
  const [newPriceInput, setNewPriceInput] = useState<string>('');
  const [items, setItems] = useState<PurchaseOrder['items']>([]);

  useEffect(() => {
    if (isOpen) {
      setSupplierId(defaultSupplierId || suppliers[0]?.id || '');
      setShowNewSupplier(suppliers.length === 0);
      setNewSupName('');
      setNewSupPhone('');
      setStatus('pendiente');
      setDueDateStr('');
      setInvoiceRef('');
      setNotes('');
      setRecordAsExpense(false);
      setExpenseMethod('usd_cash');
      setSelectedProductId('');
      setMode('unidad');
      setQtyInput('1');
      setUnitsPerBultoInput('12');
      setCostInput('');
      setNewPriceInput('');
      setItems([]);
    }
  }, [isOpen, defaultSupplierId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId]
  );

  // Pre-fill cost & bulto data when choosing a product
  const handleSelectProduct = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find((p) => p.id === prodId);
    if (!prod) {
      setCostInput('');
      setNewPriceInput('');
      return;
    }
    if (prod.isBulkPack && prod.packUnits && prod.packUnits > 1) {
      setMode('bulto');
      setUnitsPerBultoInput(String(prod.packUnits));
      setCostInput(
        prod.packCostUSD
          ? String(prod.packCostUSD)
          : prod.costUSD
          ? String(Math.round(prod.costUSD * prod.packUnits * 100) / 100)
          : ''
      );
    } else {
      setMode('unidad');
      setCostInput(prod.costUSD ? String(prod.costUSD) : '');
    }
    setNewPriceInput('');
  };

  // Preview unit cost & margin for the line being added
  const rawQty = parseFloat(qtyInput) || 0;
  const rawUnitsPerBulto = parseFloat(unitsPerBultoInput) || 1;
  const rawCost = parseFloat(costInput) || 0;
  const computedUnitCostUSD =
    mode === 'bulto' && rawUnitsPerBulto > 0 ? rawCost / rawUnitsPerBulto : rawCost;
  const currentPvpUSD = selectedProduct ? getProductPriceUSD(selectedProduct) : 0;
  const effectivePvpUSD = parseFloat(newPriceInput) > 0 ? parseFloat(newPriceInput) : currentPvpUSD;
  const projectedMarginPct =
    effectivePvpUSD > 0 && computedUnitCostUSD > 0
      ? Math.round(((effectivePvpUSD - computedUnitCostUSD) / effectivePvpUSD) * 1000) / 10
      : null;
  const isLowMargin = projectedMarginPct !== null && projectedMarginPct < 15;

  const handleAddItem = () => {
    if (!selectedProduct || rawQty <= 0 || computedUnitCostUSD <= 0) return;
    if (mode === 'bulto' && rawUnitsPerBulto <= 0) return;

    const newItem: PurchaseOrder['items'][number] = {
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      quantity: Math.round(rawQty * 1000) / 1000,
      unitCostUSD: Math.round(computedUnitCostUSD * 1000) / 1000,
      isBulto: mode === 'bulto',
      unitsPerBulto: mode === 'bulto' ? rawUnitsPerBulto : undefined,
      newPriceUSD: parseFloat(newPriceInput) > 0 ? Math.round(parseFloat(newPriceInput) * 100) / 100 : undefined,
    };

    setItems((prev) => [...prev, newItem]);
    setSelectedProductId('');
    setQtyInput('1');
    setCostInput('');
    setNewPriceInput('');
  };

  const handleCreateQuickSupplier = () => {
    if (!newSupName.trim()) return;
    const created = addSupplier({
      name: newSupName.trim(),
      phone: newSupPhone.trim(),
    });
    setSupplierId(created.id);
    setShowNewSupplier(false);
    setNewSupName('');
    setNewSupPhone('');
  };

  const totalUSD = useMemo(() => {
    return (
      Math.round(
        items.reduce((acc, it) => {
          const addedUnits = it.isBulto && it.unitsPerBulto ? it.quantity * it.unitsPerBulto : it.quantity;
          return acc + addedUnits * it.unitCostUSD;
        }, 0) * 100
      ) / 100
    );
  }, [items]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenSupplier = suppliers.find((s) => s.id === supplierId);
    if (!chosenSupplier) {
      alert('Selecciona o registra un proveedor.');
      return;
    }
    if (items.length === 0) {
      alert('Agrega al menos un producto a la compra.');
      return;
    }

    let dueDateTs: number | undefined;
    if (status === 'pendiente' && dueDateStr) {
      const [y, m, d] = dueDateStr.split('-').map(Number);
      dueDateTs = new Date(y, (m || 1) - 1, d || 1, 23, 59, 59).getTime();
    }

    recordPurchaseOrder({
      supplierId: chosenSupplier.id,
      supplierName: chosenSupplier.name,
      dueDate: dueDateTs,
      status,
      invoiceRef,
      notes,
      items,
      recordAsExpense: status === 'pagado' ? recordAsExpense : false,
      expenseMethod,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-brand-slate-900 text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base text-white leading-tight">Registrar Compra / Factura</h3>
              <p className="text-[11px] text-slate-400">Suma stock y actualiza costo de reposición automáticamente</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {/* Proveedor + Factura */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-700">Proveedor *</label>
                <button
                  type="button"
                  onClick={() => setShowNewSupplier(!showNewSupplier)}
                  className="text-[11px] font-bold text-brand-emerald-700 hover:underline"
                >
                  {showNewSupplier ? 'Elegir existente' : '+ Nuevo proveedor'}
                </button>
              </div>
              {!showNewSupplier ? (
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-emerald-500"
                >
                  <option value="">-- Selecciona proveedor --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Nombre del proveedor"
                    value={newSupName}
                    onChange={(e) => setNewSupName(e.target.value)}
                    className="flex-1 px-2.5 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                  <input
                    type="tel"
                    placeholder="Teléfono"
                    value={newSupPhone}
                    onChange={(e) => setNewSupPhone(e.target.value)}
                    className="w-28 px-2.5 py-2 rounded-xl border border-slate-300 font-medium"
                  />
                  <button
                    type="button"
                    onClick={handleCreateQuickSupplier}
                    className="px-3 py-2 rounded-xl bg-brand-slate-900 text-white font-bold shrink-0"
                  >
                    Crear
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700">Nro. Factura / Nota</label>
              <input
                type="text"
                placeholder="Opcional (ej. F-0045)"
                value={invoiceRef}
                onChange={(e) => setInvoiceRef(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
              />
            </div>
          </div>

          {/* Constructor de ítems */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-amber-600" />
                <span>Agregar productos recibidos</span>
              </span>
              <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setMode('unidad')}
                  className={`px-2 py-0.5 rounded-md transition ${
                    mode === 'unidad' ? 'bg-brand-slate-900 text-white' : 'text-slate-500'
                  }`}
                >
                  Por Unidad
                </button>
                <button
                  type="button"
                  onClick={() => setMode('bulto')}
                  className={`px-2 py-0.5 rounded-md transition ${
                    mode === 'bulto' ? 'bg-brand-slate-900 text-white' : 'text-slate-500'
                  }`}
                >
                  Por Bulto
                </button>
              </div>
            </div>

            <select
              value={selectedProductId}
              onChange={(e) => handleSelectProduct(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-emerald-500"
            >
              <option value="">-- Selecciona un producto del inventario --</option>
              {[...products]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stock: {p.stock} {p.unit} • Costo actual: ${(p.costUSD || 0).toFixed(2)})
                  </option>
                ))}
            </select>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  {mode === 'bulto' ? 'Cant. Bultos' : 'Cantidad'}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                />
              </div>

              {mode === 'bulto' && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                    Unid. x Bulto
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={unitsPerBultoInput}
                    onChange={(e) => setUnitsPerBultoInput(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  {mode === 'bulto' ? 'Costo Bulto ($)' : 'Costo Unit. ($)'}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder="0.00"
                  value={costInput}
                  onChange={(e) => setCostInput(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={!selectedProduct || rawQty <= 0 || computedUnitCostUSD <= 0}
                  className="w-full py-2 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold flex items-center justify-center gap-1 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Agregar</span>
                </button>
              </div>
            </div>

            {/* Live unit cost & margin alert */}
            {selectedProduct && computedUnitCostUSD > 0 && (
              <div
                className={`p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  isLowMargin
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-start gap-1.5 text-[11px]">
                  {isLowMargin && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />}
                  <span>
                    Costo unit.: <strong>${computedUnitCostUSD.toFixed(2)}</strong>
                    {mode === 'bulto' && rawUnitsPerBulto > 0 && (
                      <> ({rawQty * rawUnitsPerBulto} {selectedProduct.unit} al stock)</>
                    )}
                    {' • '}PVP actual: <strong>${currentPvpUSD.toFixed(2)}</strong>
                    {projectedMarginPct !== null && (
                      <>
                        {' • '}Margen:{' '}
                        <strong className={isLowMargin ? 'text-rose-600' : 'text-emerald-700'}>
                          {projectedMarginPct.toFixed(1)}%
                        </strong>
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="text-[10px] font-bold whitespace-nowrap">Nuevo PVP ($):</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={currentPvpUSD.toFixed(2)}
                    value={newPriceInput}
                    onChange={(e) => setNewPriceInput(e.target.value)}
                    className="w-20 px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold text-[11px]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Lista de ítems agregados */}
          {items.length > 0 && (
            <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
              {items.map((it, idx) => {
                const addedUnits = it.isBulto && it.unitsPerBulto ? it.quantity * it.unitsPerBulto : it.quantity;
                const lineTotal = addedUnits * it.unitCostUSD;
                return (
                  <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 block truncate">{it.productName}</span>
                      <span className="text-[11px] text-slate-500">
                        {it.isBulto && it.unitsPerBulto
                          ? `${it.quantity} bulto(s) × ${it.unitsPerBulto} = +${addedUnits} unid.`
                          : `+${addedUnits} unid.`}{' '}
                        • Costo unit.: ${it.unitCostUSD.toFixed(2)}
                        {it.newPriceUSD ? ` • Nuevo PVP: $${it.newPriceUSD.toFixed(2)}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-black text-slate-900">${lineTotal.toFixed(2)}</span>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              <div className="px-3.5 py-2.5 bg-slate-50 flex items-center justify-between">
                <span className="font-bold text-slate-600">Total Compra:</span>
                <div className="text-right">
                  <span className="font-black text-base text-slate-900">${totalUSD.toFixed(2)}</span>
                  <span className="text-[11px] text-slate-500 font-semibold ml-2">
                    Bs {toVES(totalUSD).toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Estado de pago */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Estado de la factura</label>
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200 font-bold">
                <button
                  type="button"
                  onClick={() => setStatus('pendiente')}
                  className={`py-2 rounded-lg transition ${
                    status === 'pendiente' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Pendiente (Crédito)
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('pagado')}
                  className={`py-2 rounded-lg transition ${
                    status === 'pagado' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Pagada hoy
                </button>
              </div>
            </div>

            {status === 'pendiente' ? (
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Fecha límite de pago (opcional)</label>
                <input
                  type="date"
                  value={dueDateStr}
                  onChange={(e) => setDueDateStr(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Notas (opcional)</label>
                <input
                  type="text"
                  placeholder="Ej. Pagado a chofer, transf..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
                />
              </div>
            )}
          </div>

          {status === 'pendiente' && (
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Notas (opcional)</label>
              <input
                type="text"
                placeholder="Ej. Crédito 15 días, acuerdo con vendedor..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium"
              />
            </div>
          )}

          {/* Checkbox opcional de gasto de caja (desmarcado por defecto) */}
          {status === 'pagado' && (
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={recordAsExpense}
                  onChange={(e) => setRecordAsExpense(e.target.checked)}
                  className="mt-0.5 rounded text-brand-emerald-600"
                />
                <span>
                  <strong className="text-slate-900 block">
                    Descontar también de la gaveta / banco de hoy
                  </strong>
                  <span className="text-[11px] text-amber-900/80">
                    Déjalo desmarcado si pagaste con tu fondo de reposición (así no se duplica el costo en la ganancia neta). Márcalo solo si sacaste dinero del arqueo del día.
                  </span>
                </span>
              </label>
              {recordAsExpense && (
                <select
                  value={expenseMethod}
                  onChange={(e) => setExpenseMethod(e.target.value as ExpenseMethod)}
                  className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white font-semibold text-slate-800"
                >
                  {METHOD_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      Sacado de: {m.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!supplierId || items.length === 0}
              className="px-5 py-2.5 rounded-xl bg-brand-emerald-600 hover:bg-brand-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-black shadow-md transition"
            >
              Guardar Compra ({totalUSD > 0 ? `$${totalUSD.toFixed(2)}` : '$0.00'})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
