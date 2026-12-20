import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Plus, 
  Package, 
  Box, 
  AlertTriangle, 
  Edit, 
  Trash2, 
  DollarSign, 
  Banknote, 
  AlertCircle,
  Tags,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Truck
} from 'lucide-react';
import { Product } from '../../types';
import { useInventory } from '../../context/InventoryContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useAuth } from '../../context/AuthContext';
import { exportInventoryCSV } from '../../services/csvExport';
import { ProductModal } from './ProductModal';
import { BulkUnpackModal } from './BulkUnpackModal';
import { WasteModal } from './WasteModal';
import { CategoryManagerModal } from './CategoryManagerModal';

interface InventoryViewProps {
  onOpenSuppliers?: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({ onOpenSuppliers }) => {
  const { 
    products, 
    categories: customCategories,
    addProduct, 
    updateProduct, 
    deleteProduct, 
    unpackBulk, 
    recordWaste,
    getProductBasePriceUSD,
    getProductPriceUSD,
    getProductPriceVES 
  } = useInventory();
  const { effectiveRate } = useCurrency();
  const { tenant } = useAuth();

  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [sortField, setSortField] = useState<'name' | 'stock'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showValuation, setShowValuation] = useState<boolean>(true);

  // Valor total del inventario a precio de venta vigente (USD)
  const totalInventoryRetailUSD = useMemo(() => {
    return products.reduce((acc, p) => {
      const stock = Number(p.stock) || 0;
      if (stock <= 0) return acc;
      const price = getProductPriceUSD(p);
      return acc + (price * stock);
    }, 0);
  }, [products, getProductPriceUSD]);

  // Modals
  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productToUnpack, setProductToUnpack] = useState<Product | null>(null);
  const [productForWaste, setProductForWaste] = useState<Product | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    customCategories.forEach((c) => set.add(c.name));
    products.forEach((p) => set.add(p.category));
    return ['Todos', ...Array.from(set)];
  }, [customCategories, products]);

  const toggleStockSort = () => {
    if (sortField !== 'stock') {
      setSortField('stock');
      setSortOrder('asc'); // Menor stock primero (0, 1, 2...)
    } else if (sortOrder === 'asc') {
      setSortOrder('desc'); // Mayor stock primero
    } else {
      setSortField('name');
      setSortOrder('asc'); // Volver al orden alfabético
    }
  };

  const toggleNameSort = () => {
    if (sortField !== 'name') {
      setSortField('name');
      setSortOrder('asc');
    } else {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    }
  };

  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.barcode && p.barcode.includes(search));
      const matchCategory = selectedCategory === 'Todos' || p.category === selectedCategory;
      return matchSearch && matchCategory;
    });

    return [...list].sort((a, b) => {
      if (sortField === 'stock') {
        const stockA = Number(a.stock) || 0;
        const stockB = Number(b.stock) || 0;
        const diff = stockA - stockB;
        if (diff !== 0) {
          return sortOrder === 'asc' ? diff : -diff;
        }
        return a.name.localeCompare(b.name);
      } else {
        const comp = a.name.localeCompare(b.name);
        return sortOrder === 'asc' ? comp : -comp;
      }
    });
  }, [products, search, selectedCategory, sortField, sortOrder]);

  const handleSaveProduct = (data: any) => {
    if (editingProduct) {
      updateProduct(editingProduct.id, data);
    } else {
      addProduct(data);
    }
    setEditingProduct(null);
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-slate-50 overflow-hidden pb-16 md:pb-0">
      
      {/* Top Action Header */}
      <div className="p-4 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center space-x-2">
            <span>Inventario y Doble Anclaje</span>
            <span className="text-xs bg-slate-100 text-slate-600 font-bold px-2.5 py-0.5 rounded-full">
              {products.length} productos
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Administra precios en USD o Bs, control de bultos y registro de mermas.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* Card Valor Total en Venta */}
          <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl px-3 py-1.5 flex items-center space-x-2 shadow-2xs">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600 shrink-0">
              <DollarSign className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider flex items-center space-x-1">
                <span>Valor Venta Stock</span>
                <button
                  type="button"
                  onClick={() => setShowValuation(!showValuation)}
                  className="text-emerald-600 hover:text-emerald-900 p-0.5 rounded transition"
                  title={showValuation ? "Ocultar monto" : "Mostrar monto"}
                >
                  {showValuation ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
              </div>
              <div className="text-sm font-black text-emerald-950 flex items-baseline space-x-1.5">
                <span>
                  {showValuation 
                    ? `$${totalInventoryRetailUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : '••••••'}
                </span>
                {showValuation && effectiveRate > 0 && (
                  <span className="text-[10px] text-emerald-700 font-semibold hidden md:inline">
                    / Bs. {(totalInventoryRetailUSD * effectiveRate).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                )}
              </div>
            </div>
          </div>

          {onOpenSuppliers && (
            <button
              type="button"
              onClick={onOpenSuppliers}
              className="md:hidden px-3.5 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs flex items-center space-x-1.5 shadow-xs transition"
              title="Abrir módulo de Proveedores y Compras"
            >
              <Truck className="w-4 h-4 text-amber-700" />
              <span>Proveedores</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              exportInventoryCSV(
                products,
                tenant?.name || 'ComercioPro',
                effectiveRate,
                getProductPriceUSD
              )
            }
            className="px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-800 font-bold text-xs flex items-center space-x-1.5 shadow-xs transition"
            title="Exportar inventario completo a CSV (compatible con Excel, Google Sheets e IA)"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>CSV</span>
          </button>

          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-bold text-xs flex items-center space-x-1.5 shadow-xs transition"
          >
            <Tags className="w-4 h-4 text-blue-600" />
            <span>Categorías</span>
          </button>
          <button
            onClick={() => {
              setEditingProduct(null);
              setIsProductModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-black text-xs flex items-center justify-center space-x-2 shadow-md transition"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Producto</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="p-4 bg-white border-b border-slate-200 flex flex-col gap-2.5 shrink-0">
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre o código de barras..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-emerald-500"
          />
        </div>

        <div className="flex items-center space-x-2 overflow-x-auto w-full scrollbar-none">
          {/* Botón rápido para ordenar por stock (menor a mayor) */}
          <button
            onClick={toggleStockSort}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap flex items-center space-x-1.5 shrink-0 ${
              sortField === 'stock'
                ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-1 ring-amber-600/30'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            title="Ordenar productos por stock (menor a mayor)"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>
              {sortField === 'stock'
                ? (sortOrder === 'asc' ? 'Stock: Menor a Mayor 📉' : 'Stock: Mayor a Menor 📈')
                : 'Ordenar por Stock'}
            </span>
          </button>

          <div className="h-4 w-px bg-slate-200 shrink-0" />

          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-brand-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="flex-1 p-4 overflow-y-auto">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-400 uppercase tracking-wider select-none">
                  <th 
                    className="py-3 px-4 cursor-pointer group hover:bg-slate-100 transition"
                    onClick={toggleNameSort}
                    title="Clic para ordenar alfabéticamente"
                  >
                    <div className="flex items-center space-x-1.5">
                      <span className={sortField === 'name' ? 'text-slate-800 font-extrabold' : ''}>Producto</span>
                      {sortField === 'name' && (
                        sortOrder === 'asc' 
                          ? <ArrowUp className="w-3 h-3 text-slate-600" /> 
                          : <ArrowDown className="w-3 h-3 text-slate-600" />
                      )}
                    </div>
                  </th>
                  <th className="py-3 px-4">Anclaje / Modalidad</th>
                  <th className="py-3 px-4">Precio Venta</th>
                  <th className="py-3 px-4">Último Costo</th>
                  <th 
                    className="py-3 px-4 cursor-pointer group hover:bg-amber-50/80 transition"
                    onClick={toggleStockSort}
                    title="Clic para ordenar por stock (menor a mayor / mayor a menor)"
                  >
                    <div className="flex items-center space-x-1.5">
                      <span className={sortField === 'stock' ? 'text-amber-900 font-black' : 'group-hover:text-amber-800'}>
                        Stock
                      </span>
                      {sortField === 'stock' ? (
                        sortOrder === 'asc' ? (
                          <span className="inline-flex items-center text-[10px] bg-amber-100 text-amber-900 font-black px-1.5 py-0.5 rounded border border-amber-300">
                            <ArrowUp className="w-3 h-3 mr-0.5 text-amber-800" /> Menor primero
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[10px] bg-slate-200 text-slate-800 font-black px-1.5 py-0.5 rounded border border-slate-300">
                            <ArrowDown className="w-3 h-3 mr-0.5 text-slate-700" /> Mayor primero
                          </span>
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 transition" />
                      )}
                    </div>
                  </th>
                  <th className="py-3 px-4 text-right">Acciones Rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {filteredProducts.map((product) => {
                  const priceUSD = getProductPriceUSD(product);
                  const priceVES = getProductPriceVES(product);
                  const basePriceUSD = getProductBasePriceUSD(product);
                  const hasDiscount = Boolean(product.discountPercent && product.discountPercent > 0);
                  const isLow = product.stock <= 3;
                  const marginUSD = Math.round((priceUSD - product.costUSD) * 100) / 100;
                  const marginPercent = product.costUSD > 0 ? Math.round((marginUSD / product.costUSD) * 100) : 0;

                  return (
                    <tr key={product.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div className="flex flex-col">
                          <span>{product.name}</span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {product.category} {product.barcode ? `• ${product.barcode}` : ''}
                          </span>
                        </div>
                      </td>

                      {/* Modalidad Anclaje */}
                      <td className="py-3 px-4">
                        {product.pricingMode === 'USD' ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <DollarSign className="w-3 h-3 text-emerald-600" />
                            <span>Anclado USD</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                            <Banknote className="w-3 h-3 text-blue-600" />
                            <span>Fijo Bs</span>
                          </span>
                        )}
                      </td>

                      {/* Precio */}
                      <td className="py-3 px-4 font-bold text-slate-900">
                        <div>
                          {hasDiscount ? (
                            <div className="flex items-center space-x-1.5 flex-wrap">
                              <span className="text-amber-700 font-black">${priceUSD.toFixed(2)}</span>
                              <span className="text-[10px] line-through text-slate-400 font-normal">
                                ${basePriceUSD.toFixed(2)}
                              </span>
                              <span className="text-[9px] font-black bg-amber-100 text-amber-800 border border-amber-300 px-1 py-0.2 rounded">
                                -{product.discountPercent}%
                              </span>
                            </div>
                          ) : (
                            <span>${priceUSD.toFixed(2)}</span>
                          )}
                          <span className="text-[10px] text-slate-500 font-normal block">
                            Bs {priceVES.toFixed(2)}
                          </span>
                        </div>
                      </td>

                      {/* Costo y Margen */}
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-600">${product.costUSD.toFixed(2)}</span>
                        <span className="text-[10px] text-emerald-600 font-bold block">
                          +{marginPercent}% margen
                        </span>
                      </td>

                      {/* Stock */}
                      <td className="py-3 px-4">
                        <span
                          className={`font-black px-2 py-0.5 rounded-lg text-xs ${
                            isLow ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {product.stock} {product.unit}s
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          {/* Despiece de bulto */}
                          {product.isBulkPack && (
                            <button
                              onClick={() => setProductToUnpack(product)}
                              className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
                              title="Desempacar bulto (Despiece)"
                            >
                              <Box className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Merma / Consumo propio */}
                          <button
                            onClick={() => setProductForWaste(product)}
                            className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition"
                            title="Registrar merma o consumo propio"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>

                          {/* Editar */}
                          <button
                            onClick={() => {
                              setEditingProduct(product);
                              setIsProductModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
                            title="Editar producto"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>

                          {/* Eliminar */}
                          <button
                            onClick={() => {
                              if (confirm(`¿Eliminar ${product.name}?`)) {
                                deleteProduct(product.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                      <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      <span>No se encontraron productos con los filtros aplicados.</span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modals */}
      {isProductModalOpen && (
        <ProductModal
          isOpen={isProductModalOpen}
          onClose={() => {
            setIsProductModalOpen(false);
            setEditingProduct(null);
          }}
          productToEdit={editingProduct}
          onSave={handleSaveProduct}
        />
      )}

      {productToUnpack && (
        <BulkUnpackModal
          product={productToUnpack}
          onClose={() => setProductToUnpack(null)}
          onUnpack={(id, packs) => {
            const res = unpackBulk(id, packs);
            alert(res.message);
          }}
        />
      )}

      {productForWaste && (
        <WasteModal
          product={productForWaste}
          onClose={() => setProductForWaste(null)}
          onRecord={(id, qty, reason, notes) => {
            recordWaste(id, qty, reason, notes);
          }}
        />
      )}

      <CategoryManagerModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
      />
    </div>
  );
};
