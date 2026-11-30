// Selectable app icons. PNG is used for the installed PWA / iOS icon; the SVGs
// render crisply in-app and in the Android/desktop manifest.
export type AppLogo = 'default' | 'purple' | 'mosque';

export const LOGO_URLS: Record<AppLogo, string> = {
  default: '/icon-512.png',
  purple: '/logo-purple.svg',
  mosque: '/logo-mosque.svg',
};

export function logoUrl(id: string): string {
  return (LOGO_URLS as Record<string, string>)[id] || LOGO_URLS.default;
}
