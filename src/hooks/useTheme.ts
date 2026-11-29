import { useEffect, useState } from 'react';
import { useSettings } from '@/hooks/useSettings';

export function useTheme() {
  const { settings, updateSettings } = useSettings();
  const [systemDark, setSystemDark] = useState(window.matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  const effectiveTheme = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', effectiveTheme === 'dark');
  }, [effectiveTheme]);

  return {
    theme: settings.theme,
    effectiveTheme,
    setTheme: async (theme: 'light' | 'dark' | 'system') => {
      await updateSettings({ theme });
    }
  };
}