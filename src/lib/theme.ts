export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'budgetbuddy-theme';
export const THEME_CHANGE_EVENT = 'budgetbuddy:theme-change';

const isPreference = (value: string | null): value is ThemePreference =>
  value === 'light' || value === 'dark' || value === 'system';

export const getThemePreference = (): ThemePreference => {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
};

export const resolveTheme = (preference: ThemePreference): ResolvedTheme =>
  preference === 'dark' || (preference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    ? 'dark'
    : 'light';

export const applyTheme = (preference: ThemePreference): ResolvedTheme => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // storage unavailable (private mode) — theme still applies for this session
  }
  const resolved = resolveTheme(preference);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: preference }));
  return resolved;
};

export const toggleTheme = (): ResolvedTheme => {
  const next: ThemePreference = resolveTheme(getThemePreference()) === 'dark' ? 'light' : 'dark';
  return applyTheme(next);
};
