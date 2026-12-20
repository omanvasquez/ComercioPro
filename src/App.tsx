import React, { useState, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { InventoryProvider } from './context/InventoryContext';
import { CartProvider } from './context/CartContext';
import { CustomersProvider } from './context/CustomersContext';
import { ExpensesProvider } from './context/ExpensesContext';
import { ReportsProvider } from './context/ReportsContext';
import { SuppliersProvider } from './context/SuppliersContext';

import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { BottomNav, TabType } from './components/common/BottomNav';
import { SubscriptionBlockedView } from './components/common/SubscriptionBlockedView';

import { LoginView } from './components/auth/LoginView';
import { RegisterTenantView } from './components/auth/RegisterTenantView';
import { PendingApprovalView } from './components/auth/PendingApprovalView';

import { POSView } from './components/pos/POSView';
import { AboutModal } from './components/about/AboutModal';
import { InstallAppModal } from './components/common/InstallAppModal';

// Carga bajo demanda de vistas secundarias para mejorar el arranque en móviles
const InventoryView = lazy(() =>
  import('./components/inventory/InventoryView').then((m) => ({ default: m.InventoryView }))
);
const SuppliersView = lazy(() =>
  import('./components/suppliers/SuppliersView').then((m) => ({ default: m.SuppliersView }))
);
const CustomersView = lazy(() =>
  import('./components/customers/CustomersView').then((m) => ({ default: m.CustomersView }))
);
const ReportsView = lazy(() =>
  import('./components/reports/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const SuperAdminModal = lazy(() =>
  import('./components/superadmin/SuperAdminModal').then((m) => ({ default: m.SuperAdminModal }))
);
import { usePWAInstall } from './hooks/usePWAInstall';
import { Store } from 'lucide-react';

const AppContent: React.FC = () => {
  const { 
    user, 
    authLoading, 
    isSubscriptionActive, 
    isPendingApproval, 
    needsRegistration,
    isCashier 
  } = useAuth();

  const {
    isInstalled,
    isInstallable,
    triggerInstall,
    isInstallModalOpen,
    setIsInstallModalOpen,
    deferredPrompt,
  } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<TabType>('pos');
  const [isAboutOpen, setIsAboutOpen] = useState<boolean>(false);
  const [isSuperAdminOpen, setIsSuperAdminOpen] = useState<boolean>(false);

  // Si es cajero, permitir Punto de Venta (Caja), Clientes (Fiados) y Cierre del Día
  React.useEffect(() => {
    if (isCashier && activeTab !== 'pos' && activeTab !== 'customers' && activeTab !== 'reports') {
      setActiveTab('pos');
    }
  }, [isCashier, activeTab]);

  // 1. Pantalla de carga mientras se verifica el token
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-white p-2 flex items-center justify-center animate-pulse shadow-lg shadow-amber-500/20">
          <img src="/logo.png" alt="ComercioPro" className="w-full h-full object-contain" />
        </div>
        <p className="text-xs text-slate-400 font-semibold tracking-wide">
          Cargando ComercioPro...
        </p>
      </div>
    );
  }

  // 2. Si no hay usuario logueado -> Pantalla de Inicio / Login
  if (!user) {
    return <LoginView />;
  }

  // 3. Si el usuario se logueó por primera vez y no ha registrado su comercio
  if (needsRegistration) {
    return <RegisterTenantView />;
  }

  // 4. Si el comercio está registrado pero en estado PENDIENTE de aprobación
  if (isPendingApproval) {
    return <PendingApprovalView />;
  }

  // 5. Si la suscripción expiró o está inactiva
  if (!isSubscriptionActive) {
    return <SubscriptionBlockedView />;
  }

  // 6. Acceso concedido al Dashboard
  return (
    <div className="min-h-screen flex flex-col bg-brand-pearl selection:bg-amber-500 selection:text-slate-950">
      {/* Top Header */}
      <Header
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenSuperAdmin={() => setIsSuperAdminOpen(true)}
        onOpenInstall={triggerInstall}
        isInstalled={isInstalled}
      />

      {/* Main Layout (Desktop Sidebar + Mobile BottomNav) */}
      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenAbout={() => setIsAboutOpen(true)}
          onOpenSuperAdmin={() => setIsSuperAdminOpen(true)}
          onOpenInstall={triggerInstall}
          isInstalled={isInstalled}
        />

        {/* Center Content View */}
        <main className="flex-1 overflow-hidden">
          <Suspense
            fallback={
              <div className="h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50">
                <div className="text-center space-y-2">
                  <div className="w-8 h-8 border-2 border-brand-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-semibold text-slate-500">Cargando módulo...</p>
                </div>
              </div>
            }
          >
            {activeTab === 'pos' && <POSView />}
            {activeTab === 'inventory' && (
              <InventoryView onOpenSuppliers={() => setActiveTab('suppliers')} />
            )}
            {activeTab === 'suppliers' && <SuppliersView />}
            {activeTab === 'customers' && <CustomersView />}
            {activeTab === 'reports' && <ReportsView onNavigateToPos={() => setActiveTab('pos')} />}
            {activeTab === 'settings' && (
              <SettingsView
                onOpenAbout={() => setIsAboutOpen(true)}
                onOpenSuperAdmin={() => setIsSuperAdminOpen(true)}
              />
            )}
          </Suspense>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Modals */}
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
      {isSuperAdminOpen && (
        <Suspense fallback={null}>
          <SuperAdminModal isOpen={isSuperAdminOpen} onClose={() => setIsSuperAdminOpen(false)} />
        </Suspense>
      )}
      <InstallAppModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        onDirectInstall={triggerInstall}
        hasPrompt={!!deferredPrompt}
      />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <CurrencyProvider>
        <InventoryProvider>
          <CartProvider>
            <CustomersProvider>
              <ExpensesProvider>
                <SuppliersProvider>
                  <ReportsProvider>
                    <AppContent />
                  </ReportsProvider>
                </SuppliersProvider>
              </ExpensesProvider>
            </CustomersProvider>
          </CartProvider>
        </InventoryProvider>
      </CurrencyProvider>
    </AuthProvider>
  );
}

export default App;
