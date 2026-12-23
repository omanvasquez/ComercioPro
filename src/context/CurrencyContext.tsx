import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { ExchangeRates } from '../types';
import { 
  getStoredRates, 
  saveStoredRates, 
  fetchLiveRates, 
  getEffectiveRate, 
  convertUSDToVES, 
  convertVESToUSD 
} from '../services/dolarApi';

interface CurrencyContextType {
  rates: ExchangeRates;
  effectiveRate: number;
  isOverride: boolean;
  isLoading: boolean;
  refreshRates: () => Promise<void>;
  setManualOverride: (active: boolean, customRate?: number) => void;
  toVES: (usd: number) => number;
  toUSD: (ves: number) => number;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [rates, setRates] = useState<ExchangeRates>(() => getStoredRates());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const ratesRef = useRef<ExchangeRates>(rates);

  useEffect(() => {
    ratesRef.current = rates;
  }, [rates]);

  const refreshRates = useCallback(async () => {
    setIsLoading(true);
    try {
      const fetched = await fetchLiveRates(ratesRef.current);
      setRates((prev) => {
        const merged: ExchangeRates = {
          ...prev,
          bcv: fetched.bcv,
          usdt: fetched.usdt,
          lastUpdated: fetched.lastUpdated,
          source: fetched.source,
          manualOverride: prev.manualOverride,
        };
        ratesRef.current = merged;
        saveStoredRates(merged);
        return merged;
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Actualizar al cargar la app
  useEffect(() => {
    refreshRates();
    // Reintentar cada 30 minutos si hay internet
    const interval = setInterval(refreshRates, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [refreshRates]);

  const setManualOverride = (active: boolean, customRate?: number) => {
    setRates((prev) => {
      const updated: ExchangeRates = {
        ...prev,
        manualOverride: {
          active,
          rate: customRate !== undefined ? customRate : prev.manualOverride.rate || prev.bcv,
        },
      };
      ratesRef.current = updated;
      saveStoredRates(updated);
      return updated;
    });
  };

  const effectiveRate = getEffectiveRate(rates);

  const toVES = (usd: number) => convertUSDToVES(usd, effectiveRate);
  const toUSD = (ves: number) => convertVESToUSD(ves, effectiveRate);

  return (
    <CurrencyContext.Provider
      value={{
        rates,
        effectiveRate,
        isOverride: rates.manualOverride.active,
        isLoading,
        refreshRates,
        setManualOverride,
        toVES,
        toUSD,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error('useCurrency must be used within a CurrencyProvider');
  return context;
};
