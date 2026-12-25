import { useState, useEffect } from 'react';

/**
 * Debounces a value by the given delay in milliseconds.
 * Returns the previous value until the delay has elapsed without
 * the value changing. Useful for search inputs to avoid firing
 * a request on every keystroke.
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}
