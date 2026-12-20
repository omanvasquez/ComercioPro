import { Product, Customer, SaleTicket, CreditTransaction, InventoryWaste, Supplier, Tenant, Expense, Category } from '../types';

const INITIAL_TENANT: Tenant = {
  id: 'tenant_comercio_01',
  name: 'Comercio Express',
  ownerName: 'Oman Vásquez',
  ownerEmail: 'omanjrvasquez@gmail.com',
  phone: '04124169949',
  status: 'activo',
  trialEndsAt: Date.now() + 14 * 24 * 60 * 60 * 1000,
  createdAt: Date.now(),
  defaultWhatsAppMsg: 'Gracias por su compra en ComercioPro',
};

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod_1',
    tenantId: 'tenant_comercio_01',
    name: 'Producto de Ejemplo (Unidad)',
    category: 'General',
    pricingMode: 'USD',
    priceUSD: 5.00,
    priceVES: 0,
    costUSD: 3.50,
    stock: 20,
    unit: 'unidad',
    isBulkPack: true,
    packUnits: 12,
    packCostUSD: 42.00,
    updatedAt: Date.now(),
  },
  {
    id: 'prod_2',
    tenantId: 'tenant_comercio_01',
    name: 'Producto de Ejemplo (Por Peso)',
    category: 'General',
    pricingMode: 'USD',
    priceUSD: 8.00,
    priceVES: 0,
    costUSD: 5.50,
    stock: 10,
    unit: 'kg',
    updatedAt: Date.now(),
  },
  {
    id: 'prod_3',
    tenantId: 'tenant_comercio_01',
    name: 'Artículo de Ejemplo (Precio Bs)',
    category: 'Varios',
    pricingMode: 'VES',
    priceUSD: 0,
    priceVES: 500.00,
    costUSD: 0.30,
    stock: 30,
    unit: 'unidad',
    updatedAt: Date.now(),
  },
];

const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: 'cust_1',
    tenantId: 'tenant_comercio_01',
    name: 'Cliente Ejemplo',
    phone: '',
    creditLimitUSD: 0,
    currentDebtUSD: 0,
    positiveBalanceUSD: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];

const INITIAL_SUPPLIERS: Supplier[] = [
  {
    id: 'sup_1',
    tenantId: 'tenant_comercio_01',
    name: 'Proveedor Ejemplo',
    phone: '',
    contactName: 'Contacto de ejemplo',
    notes: 'Puedes editarlo o eliminarlo cuando quieras.',
  },
];

export const INITIAL_CATEGORIES: Category[] = [
  { id: 'cat_1', tenantId: 'tenant_comercio_01', name: 'General', color: '#2563eb', createdAt: Date.now() },
  { id: 'cat_2', tenantId: 'tenant_comercio_01', name: 'Productos', color: '#10b981', createdAt: Date.now() },
  { id: 'cat_3', tenantId: 'tenant_comercio_01', name: 'Servicios', color: '#8b5cf6', createdAt: Date.now() },
  { id: 'cat_4', tenantId: 'tenant_comercio_01', name: 'Promociones', color: '#f59e0b', createdAt: Date.now() },
  { id: 'cat_5', tenantId: 'tenant_comercio_01', name: 'Varios', color: '#64748b', createdAt: Date.now() },
];

export function getLocalData<T>(key: string, defaultData: T): T {
  try {
    const saved = localStorage.getItem(`comerciopro_${key}`);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Error cargando data local', key, e);
  }
  return defaultData;
}

export function saveLocalData<T>(key: string, data: T): void {
  try {
    localStorage.setItem(`comerciopro_${key}`, JSON.stringify(data));
  } catch (e) {
    console.error('Error guardando data local', key, e);
  }
}

export const dbInit = {
  getTenant: (): Tenant => getLocalData<Tenant>('tenant', INITIAL_TENANT),
  saveTenant: (t: Tenant) => saveLocalData('tenant', t),

  getCategories: (): Category[] => getLocalData<Category[]>('categories', INITIAL_CATEGORIES),
  saveCategories: (c: Category[]) => saveLocalData('categories', c),

  getProducts: (): Product[] => getLocalData<Product[]>('products', INITIAL_PRODUCTS),
  saveProducts: (p: Product[]) => saveLocalData('products', p),

  getCustomers: (): Customer[] => getLocalData<Customer[]>('customers', INITIAL_CUSTOMERS),
  saveCustomers: (c: Customer[]) => saveLocalData('customers', c),

  getSales: (): SaleTicket[] => getLocalData<SaleTicket[]>('sales', []),
  saveSales: (s: SaleTicket[]) => saveLocalData('sales', s),

  getTransactions: (): CreditTransaction[] => getLocalData<CreditTransaction[]>('credit_tx', []),
  saveTransactions: (tx: CreditTransaction[]) => saveLocalData('credit_tx', tx),

  getWastes: (): InventoryWaste[] => getLocalData<InventoryWaste[]>('wastes', []),
  saveWastes: (w: InventoryWaste[]) => saveLocalData('wastes', w),

  getSuppliers: (): Supplier[] => getLocalData<Supplier[]>('suppliers', INITIAL_SUPPLIERS),
  saveSuppliers: (s: Supplier[]) => saveLocalData('suppliers', s),

  getPurchaseOrders: (): import('../types').PurchaseOrder[] =>
    getLocalData<import('../types').PurchaseOrder[]>('purchase_orders', []),
  savePurchaseOrders: (orders: import('../types').PurchaseOrder[]) =>
    saveLocalData('purchase_orders', orders),

  getExpenses: (): Expense[] => getLocalData<Expense[]>('expenses', []),
  saveExpenses: (e: Expense[]) => saveLocalData('expenses', e),
};
