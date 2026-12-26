import React, { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado en la interfaz.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Error capturado:', error, errorInfo);
  }

  private handleReload = () => {
    try {
      sessionStorage.removeItem('comerciopro_preload_retry_at');
    } catch {
      // sessionStorage puede no estar disponible
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto text-xl font-black">
              !
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-black text-white">Algo salió mal al mostrar la pantalla</h2>
              <p className="text-xs text-slate-400">
                Tus datos guardados en la nube siguen seguros. Recarga para continuar operando.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-left">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Detalle técnico (enviar captura si persiste)
              </p>
              <p className="text-xs text-rose-300 font-mono break-words">
                {this.state.errorMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition cursor-pointer"
            >
              Recargar ComercioPro
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
