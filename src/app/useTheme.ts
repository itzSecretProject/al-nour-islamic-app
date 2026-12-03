import { useEffect } from 'react';
import { useSettings } from '../features/settings/useSettings';

const THEME_COLOR = { light: '#f5f1f6', dark: '#110b14' };

// Resolves the theme setting (following the system when set to "system") onto
// <html data-theme> and the browser's theme-color.
export function useTheme() {
  const { settings } = useSettings();
  const theme = settings.theme || 'system';

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = resolved;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[resolved]);
    };
    apply();
    if (theme !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
}
