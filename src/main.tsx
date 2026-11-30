import {StrictMode, Suspense, lazy} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
      console.warn('Service Worker registration failed:', err);
    });
  } else {
    // In dev the SW would serve stale modules; drop any left over.
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()));
  }
}

const LandingPage = lazy(() => import('./landing/LandingPage'));

// The landing page greets first-time browser visitors at "/" and always lives
// at /bienvenida. The installed app, returning users (saved settings or the
// app already opened) and /app go straight to the app.
function shouldShowLanding(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/bienvenida' || path === '/welcome') return true;
  if (path !== '/') return false;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return false;
  try {
    return !localStorage.getItem('app_reminder_settings') && !localStorage.getItem('al_nour_app_opened');
  } catch {
    return false;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {shouldShowLanding() ? (
      <Suspense fallback={null}><LandingPage /></Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
