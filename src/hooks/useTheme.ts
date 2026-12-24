import { useEffect, useState } from 'react';
import { THEME_CHANGE_EVENT, getThemePreference, resolveTheme, type ResolvedTheme, type ThemePreference } from '@/lib/theme';

export const useTheme = () => {
  const [preference, setPreference] = useState<ThemePreference>(() => getThemePreference());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(getThemePreference()));

  useEffect(() => {
    const onChange = (e: Event) => {
      const next = (e as CustomEvent<ThemePreference>).detail ?? getThemePreference();
      setPreference(next);
      setResolved(resolveTheme(next));
    };
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onMedia = () => {
      if (getThemePreference() === 'system') setResolved(resolveTheme('system'));
    };
    window.addEventListener(THEME_CHANGE_EVENT, onChange);
    media.addEventListener('change', onMedia);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, onChange);
      media.removeEventListener('change', onMedia);
    };
  }, []);

  return { preference, resolved };
};
