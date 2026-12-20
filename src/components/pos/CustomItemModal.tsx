import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Minus, PackagePlus } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';

interface CustomItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (data: {
    name: string;
    amountUSD: number;
    amountVES: number;
    quantity: number;
    costUSD: number;
    pricingMode: 'USD' | 'VES';
  }) => void;
}

export const CustomItemModal: React.FC<CustomItemModalProps> = ({
  isOpen,
  onClose,
  onAdd,
}) => {
  const { effectiveRate, toVES, toUSD } = useCurrency();
  const [currencyMode, setCurrencyMode] = useState<'USD' | 'VES'>('USD');
  const [name, setName] = useState<string>('');
  const [priceInput, setPriceInput] = useState<string>('');
  const [quantityInput, setQuantityInput] = useState<string>('1');
  const [costInput, setCostInput] = useState<string>('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrencyMode('USD');
      setName('');
      setPriceInput('');
      setQuantityInput('1');
      setCostInput('');
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const rawPrice = parseFloat(priceInput) || 0;
  const rawQty = parseFloat(quantityInput) || 0;
  const validQty = rawQty > 0 ? Math.round(rawQty * 1000) / 1000 : 0;
  const rawCost = parseFloat(costInput) || 0;
  const costUSD = rawCost > 0 ? Math.round(rawCost * 100) / 100 : 0;

  const unitUSD = currencyMode === 'USD' ? rawPrice : toUSD(rawPrice);
  const unitVES = currencyMode === 'VES' ? rawPrice : toVES(rawPrice);
  const roundedUnitUSD = Math.round(unitUSD * 100) / 100;
  const roundedUnitVES = Math.round(unitVES * 100) / 100;

  const subtotalUSD = Math.round(roundedUnitUSD * validQty * 100) / 100;
  const subtotalVES = Math.round(roundedUnitVES * validQty * 100) / 100;
  const canSubmit = rawPrice > 0 && validQty > 0;

  const handleAdjustQty = (delta: number) => {
    const current = parseFloat(quantityInput) || 1;
    const next = Math.max(1, Math.round((current + delta) * 1000) / 1000);
    setQuantityInput(String(next));
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canSubmit) return;

    onAdd({
      name: name.trim() || 'Artículo libre',
      amountUSD: roundedUnitUSD,
      amountVES: roundedUnitVES,
      quantity: validQty,
      costUSD,
      pricingMode: currencyMode,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">

        {/* Header */}
        <div className="bg-brand-slate-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-emerald-500/20 border border-brand-emerald-500/40 flex items-center justify-center text-brand-emerald-400">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base tracking-tight text-white">Artículo Libre</h3>
              <p className="text-[11px] text-slate-400">Se suma al ticket actual sin descontar inventario</p>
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">

          {/* Descripción */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Descripción del artículo o combo
            </label>
            <input
              ref={nameInputRef}
              type="text"
              placeholder="Ej. Combo del día, Servicio, Encargo..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-emerald-500 focus:bg-white transition"
            />
          </div>

          {/* Moneda */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Moneda del precio
            </label>
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setCurrencyMode('USD')}
                className={`py-2 rounded-lg transition ${
                  currencyMode === 'USD'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Dólares ($ USD)
              </button>
              <button
                type="button"
                onClick={() => setCurrencyMode('VES')}
                className={`py-2 rounded-lg transition ${
                  currencyMode === 'VES'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Bolívares (Bs)
              </button>
            </div>
          </div>

          {/* Precio y Cantidad */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Precio unitario
              </label>
              <div className="relative">
                <div className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-base select-none">
                  {currencyMode === 'USD' ? '$' : 'Bs'}
                </div>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder="0.00"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full pl-11 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xl font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-emerald-500 focus:bg-white transition"
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                <span>
                  {rawPrice > 0 ? (
                    currencyMode === 'USD' ? (
                      <span className="font-semibold text-brand-emerald-700">
                        ≈ Bs {roundedUnitVES.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    ) : (
                      <span className="font-semibold text-brand-emerald-700">
                        ≈ ${roundedUnitUSD.toFixed(2)} USD
                      </span>
                    )
                  ) : (
                    <span>Tasa: Bs {effectiveRate.toFixed(2)}</span>
                  )}
                </span>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Cantidad
              </label>
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => handleAdjustQty(-1)}
                  className="w-9 h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-700 transition shrink-0"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={quantityInput}
                  onChange={(e) => setQuantityInput(e.target.value)}
                  className="w-full h-[46px] text-center text-base font-black bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-emerald-500 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => handleAdjustQty(1)}
                  className="w-9 h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-700 transition shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Costo opcional */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Costo unitario en $ <span className="font-normal normal-case text-slate-400">(opcional, para ganancia real)</span>
            </label>
            <div className="relative">
              <div className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-sm select-none">$</div>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="0.00 (déjalo vacío si no aplica)"
                value={costInput}
                onChange={(e) => setCostInput(e.target.value)}
                className="w-full pl-8 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-emerald-500 focus:bg-white transition"
              />
            </div>
          </div>

          {/* Preview subtotal */}
          {canSubmit && (
            <div className="p-3 rounded-2xl bg-brand-emerald-50 border border-brand-emerald-200 flex items-center justify-between">
              <span className="text-xs font-bold text-brand-emerald-900">
                Se sumará al ticket:
              </span>
              <div className="text-right">
                <span className="text-base font-black text-brand-emerald-800 block leading-tight">
                  ${subtotalUSD.toFixed(2)}
                </span>
                <span className="text-[11px] font-semibold text-brand-emerald-700">
                  Bs {subtotalVES.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="pt-1 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold shadow-md transition flex items-center space-x-1.5 active:scale-95 ${
                canSubmit
                  ? 'bg-brand-emerald-600 hover:bg-brand-emerald-500 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Agregar al Ticket</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
