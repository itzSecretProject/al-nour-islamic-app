// Cross-device settings sync, backed by Vercel Edge Config.
//
// Requires a valid Supabase session (Authorization: Bearer <access_token>). The
// storage key is derived HERE from the verified account email —
// `settings_<sha256(lowercased email)>`, the same key the client used to compute
// itself, so existing data keeps working — and any `?email=` the client sends is
// ignored. Accounts without an email fall back to `settings_uid_<user id>`.
import { createHash } from 'crypto';

const EC_ID = process.env.EC_ID;
const EC_READ_TOKEN = process.env.EC_READ_TOKEN;
const EC_WRITE_TOKEN = process.env.VERCEL_API_TOKEN;
const EC_TEAM = process.env.VERCEL_TEAM_ID;
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const MAX_SETTINGS_BYTES = 16 * 1024;

async function verifiedKey(req: any): Promise<string | null> {
  const authHeader = String(req.headers?.authorization || '');
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!jwt) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SERVICE_KEY as string, Authorization: `Bearer ${jwt}` },
    });
    if (!r.ok) return null;
    const me = await r.json();
    if (typeof me?.email === 'string' && me.email) {
      return `settings_${createHash('sha256').update(me.email.toLowerCase()).digest('hex')}`;
    }
    if (typeof me?.id === 'string' && me.id) return `settings_uid_${me.id.replace(/[^A-Za-z0-9_-]/g, '')}`;
    return null;
  } catch { return null; }
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }

  if (!EC_ID || !EC_READ_TOKEN || !EC_WRITE_TOKEN || !SUPABASE_URL || !SERVICE_KEY) {
    // Signal the client to use its local fallback.
    res.status(200).json({ error: 'KV_NOT_CONFIGURED' });
    return;
  }

  const key = await verifiedKey(req);
  if (!key) { res.status(401).json({ error: 'UNAUTHORIZED' }); return; }

  try {
    if (req.method === 'GET') {
      const r = await fetch(`https://edge-config.vercel.com/${EC_ID}/item/${key}?token=${EC_READ_TOKEN}`);
      if (r.status === 404) { res.status(200).json({ settings: null }); return; }
      if (!r.ok) throw new Error(`read ${r.status}`);
      const settings = await r.json();
      res.status(200).json({ settings });
    } else if (req.method === 'POST') {
      const { settings } = req.body || {};
      if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
        res.status(400).json({ error: 'SETTINGS_REQUIRED' }); return;
      }
      if (JSON.stringify(settings).length > MAX_SETTINGS_BYTES) {
        res.status(413).json({ error: 'SETTINGS_TOO_LARGE' }); return;
      }
      const url = `https://api.vercel.com/v1/edge-config/${EC_ID}/items${EC_TEAM ? `?teamId=${EC_TEAM}` : ''}`;
      const r = await fetch(url, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${EC_WRITE_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [{ operation: 'upsert', key, value: settings }] }),
      });
      if (!r.ok) throw new Error(`write ${r.status}: ${await r.text()}`);
      res.status(200).json({ success: true });
    } else {
      res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
    }
  } catch (e: any) {
    res.status(500).json({ error: 'SERVER_ERROR', message: e.message });
  }
}
