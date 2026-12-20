import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { PurchaseOrder, Supplier } from '../types';
import { dbInit } from '../services/localDatabase';
import { useAuth } from './AuthContext';
import { useInventory } from './InventoryContext';
import { useExpenses } from './ExpensesContext';
import { useCurrency } from './CurrencyContext';
import { db } from '../services/firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';

type ExpenseMethod = 'usd_cash' | 'ves_cash' | 'pago_movil' | 'punto_venta' | 'biopago';

interface SuppliersContextType {
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  totalPayableUSD: number;
  overdueCount: number;
  addSupplier: (data: {
    name: string;
    phone: string;
    contactName?: string;
    notes?: string;
  }) => Supplier;
  updateSupplier: (id: string, updates: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;
  recordPurchaseOrder: (params: {
    supplierId: string;
    supplierName: string;
    dueDate?: number;
    status: 'pagado' | 'pendiente';
    invoiceRef?: string;
    notes?: string;
    items: PurchaseOrder['items'];
    recordAsExpense?: boolean;
    expenseMethod?: ExpenseMethod;
  }) => PurchaseOrder;
  payPurchaseOrder: (
    orderId: string,
    amountUSD: number,
    options?: { recordAsExpense?: boolean; expenseMethod?: ExpenseMethod; note?: string }
  ) => void;
  deletePurchaseOrder: (orderId: string) => void;
}

const SuppliersContext = createContext<SuppliersContextType | undefined>(undefined);

export const SuppliersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => dbInit.getSuppliers());
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() =>
    dbInit.getPurchaseOrders()
  );
  const { tenant, user } = useAuth();
  const { products, updateProduct } = useInventory();
  const { addExpense } = useExpenses();
  const { toVES } = useCurrency();

  useEffect(() => {
    if (!db || !tenant?.id) return;

    const supCol = collection(db, 'tenants', tenant.id, 'suppliers');
    const unsubSup = onSnapshot(
      supCol,
      (snapshot) => {
        if (!snapshot.empty) {
          const cloud: Supplier[] = [];
          snapshot.forEach((d) => cloud.push(d.data() as Supplier));
          cloud.sort((a, b) => a.name.localeCompare(b.name));
          setSuppliers(cloud);
          dbInit.saveSuppliers(cloud);
        } else if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
          setSuppliers([]);
          dbInit.saveSuppliers([]);
        }
      },
      (err) => {
        console.warn('Sincronización de proveedores en segundo plano:', err);
      }
    );

    const poCol = collection(db, 'tenants', tenant.id, 'purchase_orders');
    const unsubPo = onSnapshot(
      poCol,
      (snapshot) => {
        if (!snapshot.empty) {
          const cloud: PurchaseOrder[] = [];
          snapshot.forEach((d) => cloud.push(d.data() as PurchaseOrder));
          cloud.sort((a, b) => b.timestamp - a.timestamp);
          setPurchaseOrders(cloud);
          dbInit.savePurchaseOrders(cloud);
        } else if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
          setPurchaseOrders([]);
          dbInit.savePurchaseOrders([]);
        }
      },
      (err) => {
        console.warn('Sincronización de compras en segundo plano:', err);
      }
    );

    return () => {
      unsubSup();
      unsubPo();
    };
  }, [tenant?.id]);

  const addSupplier = (data: {
    name: string;
    phone: string;
    contactName?: string;
    notes?: string;
  }): Supplier => {
    const newSup: Supplier = {
      id: 'sup_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      tenantId: tenant?.id || 'tenant_cojedes_01',
      name: data.name.trim(),
      phone: data.phone.trim(),
      contactName: data.contactName?.trim() || undefined,
      notes: data.notes?.trim() || undefined,
    };

    const updated = [...suppliers, newSup].sort((a, b) => a.name.localeCompare(b.name));
    setSuppliers(updated);
    dbInit.saveSuppliers(updated);

    if (db && tenant?.id) {
      setDoc(doc(db, 'tenants', tenant.id, 'suppliers', newSup.id), newSup).catch((err) =>
        console.error('[Firestore] Error guardando proveedor:', err)
      );
    }
    return newSup;
  };

  const updateSupplier = (id: string, updates: Partial<Supplier>) => {
    setSuppliers((prev) => {
      let changed: Supplier | null = null;
      const updated = prev
        .map((s) => {
          if (s.id === id) {
            changed = { ...s, ...updates };
            return changed;
          }
          return s;
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      dbInit.saveSuppliers(updated);
      if (db && tenant?.id && changed) {
        setDoc(doc(db, 'tenants', tenant.id, 'suppliers', id), changed).catch((err) =>
          console.error('[Firestore] Error actualizando proveedor:', err)
        );
      }
      return updated;
    });
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      dbInit.saveSuppliers(updated);
      if (db && tenant?.id) {
        deleteDoc(doc(db, 'tenants', tenant.id, 'suppliers', id)).catch((err) =>
          console.error('[Firestore] Error eliminando proveedor:', err)
        );
      }
      return updated;
    });
  };

  const recordPurchaseOrder = (params: {
    supplierId: string;
    supplierName: string;
    dueDate?: number;
    status: 'pagado' | 'pendiente';
    invoiceRef?: string;
    notes?: string;
    items: PurchaseOrder['items'];
    recordAsExpense?: boolean;
    expenseMethod?: ExpenseMethod;
  }): PurchaseOrder => {
    const totalUSD =
      Math.round(
        params.items.reduce((acc, item) => {
          const unitsAdded =
            item.isBulto && item.unitsPerBulto && item.unitsPerBulto > 0
              ? item.quantity * item.unitsPerBulto
              : item.quantity;
          return acc + unitsAdded * item.unitCostUSD;
        }, 0) * 100
      ) / 100;

    const now = Date.now();
    const order: PurchaseOrder = {
      id: 'po_' + now + '_' + Math.random().toString(36).substring(2, 6),
      tenantId: tenant?.id || 'tenant_cojedes_01',
      supplierId: params.supplierId,
      supplierName: params.supplierName,
      timestamp: now,
      dueDate: params.dueDate,
      status: params.status,
      totalUSD,
      paidUSD: params.status === 'pagado' ? totalUSD : 0,
      paidAt: params.status === 'pagado' ? now : undefined,
      invoiceRef: params.invoiceRef?.trim() || undefined,
      notes: params.notes?.trim() || undefined,
      items: params.items,
    };

    // 1. Guardar orden de compra
    setPurchaseOrders((prev) => {
      const updated = [order, ...prev];
      dbInit.savePurchaseOrders(updated);
      return updated;
    });

    if (db && tenant?.id) {
      setDoc(doc(db, 'tenants', tenant.id, 'purchase_orders', order.id), order).catch((err) =>
        console.error('[Firestore] Error guardando compra:', err)
      );
    }

    // 2. Actualizar stock y costo de reposición de cada producto en el inventario
    for (const item of params.items) {
      const liveProd = products.find((p) => p.id === item.productId);
      if (!liveProd) continue;
      const unitsAdded =
        item.isBulto && item.unitsPerBulto && item.unitsPerBulto > 0
          ? item.quantity * item.unitsPerBulto
          : item.quantity;
      const nextStock = Math.round(((Number(liveProd.stock) || 0) + unitsAdded) * 1000) / 1000;
      const updates: Parameters<typeof updateProduct>[1] = {
        stock: nextStock,
        costUSD: Math.round(item.unitCostUSD * 1000) / 1000,
      };
      if (item.newPriceUSD && item.newPriceUSD > 0) {
        if (liveProd.pricingMode === 'USD') {
          updates.priceUSD = Math.round(item.newPriceUSD * 100) / 100;
        } else {
          updates.priceVES = Math.round(toVES(item.newPriceUSD) * 100) / 100;
        }
      }
      updateProduct(liveProd.id, updates);
    }

    // 3. Solo si el usuario lo marcó explícitamente, descontar también como Gasto de Caja
    if (params.status === 'pagado' && params.recordAsExpense && totalUSD > 0) {
      addExpense({
        description: `Compra a ${params.supplierName}${params.invoiceRef ? ` (Fact: ${params.invoiceRef})` : ''}`,
        category: 'proveedor',
        amountUSD: totalUSD,
        amountVES: toVES(totalUSD),
        paymentMethod: params.expenseMethod || 'usd_cash',
        registeredBy: user?.name || tenant?.ownerName || 'Dueño',
        notes: params.notes?.trim() || undefined,
      });
    }

    return order;
  };

  const payPurchaseOrder = (
    orderId: string,
    amountUSD: number,
    options?: { recordAsExpense?: boolean; expenseMethod?: ExpenseMethod; note?: string }
  ) => {
    const cleanAmount = Math.round(Math.max(0, amountUSD) * 100) / 100;
    if (cleanAmount <= 0) return;

    const target = purchaseOrders.find((o) => o.id === orderId);
    if (!target) return;

    const prevPaid = target.paidUSD !== undefined ? target.paidUSD : target.status === 'pagado' ? target.totalUSD : 0;
    const appliedAmount = Math.min(cleanAmount, Math.max(0, Math.round((target.totalUSD - prevPaid) * 100) / 100));
    const nextPaid = Math.round((prevPaid + appliedAmount) * 100) / 100;
    const isNowPaid = nextPaid >= target.totalUSD - 0.005;

    const updatedOrder: PurchaseOrder = {
      ...target,
      paidUSD: isNowPaid ? target.totalUSD : nextPaid,
      status: isNowPaid ? 'pagado' : 'pendiente',
      paidAt: isNowPaid ? Date.now() : target.paidAt,
      notes: options?.note
        ? [target.notes, options.note].filter(Boolean).join(' • ')
        : target.notes,
    };

    setPurchaseOrders((prev) => {
      const updated = prev.map((o) => (o.id === orderId ? updatedOrder : o));
      dbInit.savePurchaseOrders(updated);
      return updated;
    });

    if (db && tenant?.id) {
      setDoc(doc(db, 'tenants', tenant.id, 'purchase_orders', orderId), updatedOrder).catch((err) =>
        console.error('[Firestore] Error registrando pago a proveedor:', err)
      );
    }

    if (options?.recordAsExpense && appliedAmount > 0) {
      addExpense({
        description: `Pago a ${target.supplierName}${target.invoiceRef ? ` (Fact: ${target.invoiceRef})` : ''}`,
        category: 'proveedor',
        amountUSD: appliedAmount,
        amountVES: toVES(appliedAmount),
        paymentMethod: options.expenseMethod || 'usd_cash',
        registeredBy: user?.name || tenant?.ownerName || 'Dueño',
        notes: options.note?.trim() || undefined,
      });
    }
  };

  const deletePurchaseOrder = (orderId: string) => {
    setPurchaseOrders((prev) => {
      const updated = prev.filter((o) => o.id !== orderId);
      dbInit.savePurchaseOrders(updated);
      return updated;
    });
    if (db && tenant?.id) {
      deleteDoc(doc(db, 'tenants', tenant.id, 'purchase_orders', orderId)).catch((err) =>
        console.error('[Firestore] Error eliminando orden de compra:', err)
      );
    }
  };

  const { totalPayableUSD, overdueCount } = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayTs = startOfToday.getTime();

    let payable = 0;
    let overdue = 0;
    for (const o of purchaseOrders) {
      if (o.status === 'pendiente') {
        const paid = o.paidUSD || 0;
        const remaining = Math.max(0, o.totalUSD - paid);
        payable += remaining;
        if (o.dueDate && o.dueDate < todayTs) {
          overdue += 1;
        }
      }
    }
    return {
      totalPayableUSD: Math.round(payable * 100) / 100,
      overdueCount: overdue,
    };
  }, [purchaseOrders]);

  return (
    <SuppliersContext.Provider
      value={{
        suppliers,
        purchaseOrders,
        totalPayableUSD,
        overdueCount,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        recordPurchaseOrder,
        payPurchaseOrder,
        deletePurchaseOrder,
      }}
    >
      {children}
    </SuppliersContext.Provider>
  );
};

export const useSuppliers = () => {
  const ctx = useContext(SuppliersContext);
  if (!ctx) throw new Error('useSuppliers must be used within a SuppliersProvider');
  return ctx;
};
