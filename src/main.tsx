import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Si un archivo JS antiguo deja de existir tras un deploy, recargar una sola vez de forma segura
window.addEventListener('vite:preloadError', () => {
  try {
    const key = 'comerciopro_preload_retry_at';
    const lastRetry = Number(sessionStorage.getItem(key) || '0');
    const now = Date.now();
    if (!lastRetry || now - lastRetry > 10000) {
      sessionStorage.setItem(key, String(now));
      window.location.reload();
    }
  } catch {
    // No bloquear la app si sessionStorage no está disponible
  }
});

registerSW({ immediate: true });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
