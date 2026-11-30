import { useEffect } from 'react';

// When the app opens or comes back to the foreground, asks the server to deliver
// any due-but-missed prayer push for THIS device only (POST { endpoint }). The
// full fan-out over every device is reserved for the cron/GitHub trigger, which
// authenticates with CRON_SECRET. The server dedups via Supabase Storage, so a
// double trigger never produces duplicate notifications.
async function currentPushEndpoint(): Promise<string | null> {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager?.getSubscription();
  return sub?.endpoint ?? null;
}

export function usePushHeartbeat() {
  useEffect(() => {
    const fire = async () => {
      try {
        const endpoint = await currentPushEndpoint();
        if (!endpoint) return;
        await fetch('/api/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint }),
        });
      } catch { /* best effort */ }
    };

    fire(); // catch up on any missed prayers right now

    const onVisibility = () => {
      if (document.visibilityState === 'visible') fire();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
}
