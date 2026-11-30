// Sends a push notification to all devices belonging to a specific Supabase
// user. Used by the social module (shared items, nudges, challenge invites).
//
// Requires a valid Supabase session (Authorization: Bearer <access_token>), and
// the caller must be an accepted friend of the recipient. The notification text
// is composed here from `kind`, so callers can't push arbitrary text.
import webpush from 'web-push';

const EC_ID = process.env.EC_ID;
const EC_READ_TOKEN = process.env.EC_READ_TOKEN;
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY;

const SB_BUCKET = 'push-dedup';
const STATE_PREFIX = 'state/';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type NotifyKind = 'verse' | 'dua' | 'annotation' | 'nudge' | 'challenge';

function composeBody(kind: NotifyKind, challengeTitle: unknown): string | null {
  switch (kind) {
    case 'nudge': return '🤲 Alguien te anima a rezar';
    case 'verse': return '📬 Tienes un nuevo versículo';
    case 'dua':
    case 'annotation': return '📬 Tienes un nuevo duá';
    case 'challenge': {
      const t = typeof challengeTitle === 'string'
        ? challengeTitle.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80)
        : '';
      return t ? `🏆 ${t}` : '🏆 Nuevo reto';
    }
    default: return null;
  }
}

function sbHeaders() {
  return { apikey: SERVICE_KEY as string, Authorization: `Bearer ${SERVICE_KEY}` };
}

async function verifyUser(req: any): Promise<string | null> {
  const authHeader = String(req.headers?.authorization || '');
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!jwt) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SERVICE_KEY as string, Authorization: `Bearer ${jwt}` },
    });
    if (!r.ok) return null;
    const me = await r.json();
    return typeof me?.id === 'string' ? me.id : null;
  } catch { return null; }
}

async function areFriends(a: string, b: string): Promise<boolean> {
  const or = `(and(requester.eq.${a},addressee.eq.${b}),and(requester.eq.${b},addressee.eq.${a}))`;
  const url = `${SUPABASE_URL}/rest/v1/friendships?select=id&status=eq.accepted&or=${encodeURIComponent(or)}&limit=1`;
  try {
    const r = await fetch(url, { headers: sbHeaders() });
    if (!r.ok) return false;
    const rows = await r.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch { return false; }
}

// ── Device lookup (same stores as send.ts: Supabase Storage + legacy Edge Config)

async function sbList(prefix: string): Promise<string[]> {
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${SB_BUCKET}`, {
      method: 'POST',
      headers: { ...sbHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, limit: 1000 }),
    });
    if (!res.ok) return [];
    const arr = await res.json();
    return Array.isArray(arr) ? arr.map((o: any) => o.name).filter(Boolean) : [];
  } catch { return []; }
}

async function sbGet(path: string): Promise<any | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${SB_BUCKET}/${path}`, { headers: sbHeaders() });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function ecReadAll(): Promise<Record<string, any>> {
  if (!EC_ID || !EC_READ_TOKEN) return {};
  try {
    const res = await fetch(`https://edge-config.vercel.com/${EC_ID}/items?token=${EC_READ_TOKEN}`);
    if (!res.ok) return {};
    return await res.json();
  } catch { return {}; }
}

async function devicesForUser(userId: string): Promise<Record<string, any>> {
  const out: Record<string, any> = {};
  const ec = await ecReadAll();
  for (const k of Object.keys(ec)) {
    if (k.startsWith('sub_') && ec[k]?.subscription && ec[k]?.userId === userId) out[k] = ec[k];
  }
  const names = await sbList(STATE_PREFIX);
  await Promise.all(
    names.filter(n => n.startsWith('sub_')).map(async (n) => {
      const rec = await sbGet(`${STATE_PREFIX}${n}`);
      const key = n.replace(/\.json$/, '');
      // Supabase is the current store: it wins over a legacy Edge Config copy,
      // including when the device has since been re-linked to another user.
      if (rec?.subscription) {
        if (rec.userId === userId) out[key] = rec;
        else delete out[key];
      }
    }),
  );
  return out;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'POST') { res.status(405).end(); return; }

  if (!SUPABASE_URL || !SERVICE_KEY) { res.status(503).json({ error: 'Storage not configured' }); return; }

  const senderId = await verifyUser(req);
  if (!senderId) { res.status(401).json({ error: 'Unauthorized' }); return; }

  const { recipientId, kind, challengeTitle } = req.body || {};
  if (typeof recipientId !== 'string' || !UUID_RE.test(recipientId)) {
    res.status(400).json({ error: 'recipientId required' }); return;
  }
  const body = composeBody(kind, challengeTitle);
  if (!body) { res.status(400).json({ error: 'invalid kind' }); return; }
  if (recipientId === senderId || !(await areFriends(senderId, recipientId))) {
    res.status(403).json({ error: 'Forbidden' }); return;
  }

  if (!VAPID_PUBLIC || !VAPID_PRIVATE) { res.status(200).json({ sent: 0 }); return; }
  webpush.setVapidDetails('mailto:adamelouinissi@gmail.com', VAPID_PUBLIC, VAPID_PRIVATE);

  const devices = await devicesForUser(recipientId);
  let sent = 0;
  await Promise.all(
    Object.values(devices).map(async (rec: any) => {
      try {
        await webpush.sendNotification(rec.subscription, JSON.stringify({ title: 'Al Nour', body }));
        sent++;
      } catch { /* stale or invalid subscription — skip */ }
    }),
  );

  res.status(200).json({ sent });
}
