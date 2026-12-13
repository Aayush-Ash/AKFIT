import { useCallback, useState } from 'react';

export type ThemeMode = 'dark' | 'light';

const STORAGE_KEY_THEME = 'akf_theme';

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  });

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
      if (next === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      try {
        localStorage.setItem(STORAGE_KEY_THEME, next);
      } catch {
        // Ignore storage quota or private mode errors
      }
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
