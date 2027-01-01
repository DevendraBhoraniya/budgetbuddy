const isLocalhost = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);
const FRANKFURTER_BASE = isLocalhost ? '/api/frankfurter' : 'https://api.frankfurter.app';
const BASE_CURRENCY = 'EUR';
const RATE_CACHE_KEY = 'bb_currency_rates_eur';
const RATE_CACHE_TTL_MS = 1000 * 60 * 60 * 24;
const REQUEST_TIMEOUT_MS = 4000;
const MAX_ATTEMPTS = 3;

interface CachedRates {
  rates: Record<string, number>;
  fetchedAt: number;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const requestRates = async (): Promise<Record<string, number>> => {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${FRANKFURTER_BASE}/latest?from=${BASE_CURRENCY}`, { signal: controller.signal });
      if (!response.ok) throw new Error(`Exchange-rate request failed (${response.status}).`);
      const data = await response.json() as { rates?: Record<string, number> };
      if (!data.rates || typeof data.rates !== 'object') throw new Error('Exchange-rate response was invalid.');
      return { ...data.rates, [BASE_CURRENCY]: 1 };
    } catch (error) {
      if (attempt === MAX_ATTEMPTS - 1) throw error;
      await wait(250 * 2 ** attempt);
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error('Exchange-rate request failed.');
};

const readCachedRates = (includeExpired = false): Record<string, number> | null => {
  try {
    const raw = localStorage.getItem(RATE_CACHE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as CachedRates;
    if (!data.rates || (!includeExpired && Date.now() - data.fetchedAt > RATE_CACHE_TTL_MS)) return null;
    return data.rates;
  } catch {
    return null;
  }
};

const writeCachedRates = (rates: Record<string, number>): void => {
  try {
    const data: CachedRates = { rates, fetchedAt: Date.now() };
    localStorage.setItem(RATE_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Storage can be unavailable in private browsing; live conversion still works.
  }
};

export const convertAmount = (
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number> | null
): number | null => {
  if (from === to) return amount;
  const fromRate = rates?.[from];
  const toRate = rates?.[to];
  if (!fromRate || !toRate) return null;
  return (amount / fromRate) * toRate;
};

export const sumConverted = (amounts: (number | null)[]): number | null =>
  amounts.reduce<number | null>((sum, value) => (sum === null || value === null ? null : sum + value), 0);

let inFlightRates: Promise<Record<string, number>> | null = null;

const loadRates = (): Promise<Record<string, number>> => {
  const fresh = readCachedRates();
  if (fresh) return Promise.resolve(fresh);
  if (!inFlightRates) {
    inFlightRates = (async () => {
      try {
        const rates = await requestRates();
        writeCachedRates(rates);
        return rates;
      } catch (error) {
        const stale = readCachedRates(true);
        if (stale) return stale;
        throw error;
      } finally {
        inFlightRates = null;
      }
    })();
  }
  return inFlightRates;
};

export const currencyLib = {
  getCachedRates: readCachedRates,

  fetchRates(): Promise<Record<string, number>> {
    return loadRates();
  },

  async convert(amount: number, from: string, to: string): Promise<number> {
    const converted = convertAmount(amount, from, to, await this.fetchRates());
    if (converted === null) throw new Error('Exchange rates are unavailable. Please try again later.');
    return converted;
  },
};
