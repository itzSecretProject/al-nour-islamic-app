// Selectable app logos. PNG is used for the installed PWA / iOS icon; the SVG
// renders crisply in-app and in the Android/desktop manifest.
export type AppLogo = 'default' | 'mosque';

export const LOGO_URLS: Record<AppLogo, string> = {
  default: '/icon-512.png',
  mosque: '/logo-mosque.svg',
};

export function logoUrl(id: string): string {
  return (LOGO_URLS as Record<string, string>)[id] || LOGO_URLS.default;
}
