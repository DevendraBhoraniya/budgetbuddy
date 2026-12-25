import { createContext, useContext, useState, useCallback, ReactNode, useEffect } from 'react';
import { convertAmount, currencyLib } from '@/lib/currency';
import { pb } from '@/lib/pocketbase';
import { queryClient } from '@/lib/query';
import type { Currency } from '@/types';

export type RatesStatus = 'loading' | 'ready' | 'unavailable';

interface CurrencyContextType {
  currency: Currency;
  setCurrency: (currency: Currency) => Promise<void>;
  convert: (amount: number, from: string) => number | null;
  rates: Record<string, number> | null;
  ratesStatus: RatesStatus;
  loading: boolean;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider = ({ children, initialCurrency = 'INR' }: { children: ReactNode; initialCurrency?: Currency }) => {
  const [currency, setCurrencyState] = useState<Currency>(initialCurrency);
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [ratesStatus, setRatesStatus] = useState<RatesStatus>('loading');

  useEffect(() => {
    setCurrencyState(initialCurrency);
  }, [initialCurrency]);

  useEffect(() => {
    let cancelled = false;
    currencyLib.fetchRates().then(
      (fetched) => {
        if (cancelled) return;
        setRates(fetched);
        setRatesStatus('ready');
      },
      () => {
        if (cancelled) return;
        setRates(null);
        setRatesStatus('unavailable');
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const setCurrency = useCallback(async (newCurrency: Currency) => {
    setCurrencyState(newCurrency);
    const userId = pb.authStore.isValid ? pb.authStore.record?.id : undefined;
    const keys = userId
      ? [
          ['transactions', userId],
          ['budgets', userId],
          ['savings_goals', userId],
          ['bill_reminders', userId],
        ]
      : [['transactions'], ['budgets'], ['savings_goals'], ['bill_reminders']];
    await Promise.all(keys.map((k) => queryClient.invalidateQueries({ queryKey: k })));
  }, []);

  const convert = useCallback(
    (amount: number, from: string) => convertAmount(amount, from, currency, rates),
    [currency, rates]
  );

  return (
    <CurrencyContext.Provider
      value={{ currency, setCurrency, convert, rates, ratesStatus, loading: ratesStatus === 'loading' }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error('useCurrency must be used within CurrencyProvider');
  return context;
};
