import webpush from 'web-push';
import { createHash, timingSafeEqual } from 'crypto';

interface ScheduleEntry { prayer: string; ts: number; title: string; body: string; }
interface PushRecord {
  subscription: webpush.PushSubscription;
  schedule: ScheduleEntry[];
  language: string;
  showRakats: boolean;
  fired?: number[];
  // Stored on first subscribe so the server can rebuild the schedule autonomously.
  lat?: number;
  lng?: number;
  method?: number;
  offsets?: Record<string, number>;
  preAlertMinutes?: number;
  silentHoursEnabled?: boolean;
  silentHoursStart?: number;
  silentHoursEnd?: number;
  jumuahReminder?: boolean;
}

const EC_ID = process.env.EC_ID;
const EC_READ_TOKEN = process.env.EC_READ_TOKEN;
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const GRACE_MS = 20 * 60 * 1000;
const FIRED_TTL_MS = 24 * 60 * 60 * 1000;
// Rebuild schedule when fewer than this many days of future entries remain.
const REBUILD_TRIGGER_DAYS = 5;
// How many days to store after a rebuild.
const REBUILD_HORIZON_DAYS = 30;

// ── Notification text (mirrors usePushNotifications.ts) ──────────────────────

const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
const RAKAT_MAP: Record<string, number> = { Fajr: 2, Dhuhr: 4, Asr: 4, Maghrib: 3, Isha: 4 };

const PRAYER_TITLES: Record<string, Record<string, string>> = {
  en: { Fajr: 'Fajr', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
  es: { Fajr: 'Fajr', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
  ar: { Fajr: 'الفجر', Dhuhr: 'الظهر', Asr: 'العصر', Maghrib: 'المغرب', Isha: 'العشاء' },
  fr: { Fajr: 'Fajr', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
  de: { Fajr: 'Fadschr', Dhuhr: 'Duhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Ischa' },
  tr: { Fajr: 'İmsak', Dhuhr: 'Öğle', Asr: 'İkindi', Maghrib: 'Akşam', Isha: 'Yatsı' },
  pt: { Fajr: 'Fajr', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
};

const NOTIF_TITLES: Record<string, string> = {
  en: 'Prayer Reminder', es: 'Recordatorio de Rezo', ar: 'تنبيه الصلاة',
  fr: 'Rappel de Prière', de: 'Gebetserinnerung', tr: 'Namaz Hatırlatıcısı', pt: 'Lembrete de Oração',
};

const NOTIF_BODIES: Record<string, (n: string) => string> = {
  en: (n) => `Time for ${n} prayer.`,
  es: (n) => `Es hora del rezo de ${n}.`,
  ar: (n) => `حان وقت صلاة ${n}.`,
  fr: (n) => `C'est l'heure de la prière de ${n}.`,
  de: (n) => `Es ist Zeit für das ${n}-Gebet.`,
  tr: (n) => `${n} namaz vakti geldi.`,
  pt: (n) => `Chegou a hora da oração de ${n}.`,
};

const PRE_BODIES: Record<string, (n: string, m: number) => string> = {
  en: (n, m) => `${n} in ${m} minutes.`,
  es: (n, m) => `${n} en ${m} minutos.`,
  ar: (n, m) => `صلاة ${n} بعد ${m} دقائق.`,
  fr: (n, m) => `${n} dans ${m} minutes.`,
  de: (n, m) => `${n} in ${m} Minuten.`,
  tr: (n, m) => `${n} ${m} dakika sonra.`,
  pt: (n, m) => `${n} em ${m} minutos.`,
};

const JUMUAH_TITLES: Record<string, string> = {
  en: "Jumu'ah Reminder", es: "Recordatorio de Jumu'ah", ar: 'تذكير صلاة الجمعة',
  fr: "Rappel du Jumu'ah", de: "Jumu'ah Erinnerung", tr: 'Cuma Namazı Hatırlatıcı', pt: "Lembrete do Jumu'ah",
};
const JUMUAH_BODIES: Record<string, string> = {
  en: "Jumu'ah begins in 30 minutes. Prepare with wudu.",
  es: "El Jumu'ah comienza en 30 minutos. Prepárate con wudu.",
  ar: 'موعد صلاة الجمعة خلال 30 دقيقة. استعد بالوضوء.',
  fr: "Le Jumu'ah commence dans 30 minutes. Préparez-vous avec le wudu.",
  de: "Jumu'ah beginnt in 30 Minuten. Bereite dich mit Wudu vor.",
  tr: 'Cuma namazı 30 dakika sonra. Abdestini al.',
  pt: 'Jumu\'ah começa em 30 minutos. Prepare-se com wudu.',
};

function isInSilentHours(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  if (start > end) return hour >= start || hour < end;
  return hour >= start && hour < end;
}

// ── Timezone-correct wall-clock → UTC conversion ──────────────────────────────
// The Aladhan times are wall-clock in the PRAYER LOCATION's timezone. The server
// runs in UTC, so we must convert using the location's IANA timezone (DST-safe),
// otherwise notifications land hours off. The browser client avoids this because
// it already runs in the user's local timezone.

const tzFormatters = new Map<string, Intl.DateTimeFormat>();

function tzOffsetMs(utcMs: number, tz: string): number {
  let dtf = tzFormatters.get(tz);
  if (!dtf) {
    dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    tzFormatters.set(tz, dtf);
  }
  const parts = dtf.formatToParts(new Date(utcMs));
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  const asUTC = Date.UTC(+map.year, +map.month - 1, +map.day, +map.hour, +map.minute, +map.second);
  return asUTC - utcMs;
}

// Convert a wall-clock time in `tz` to a UTC timestamp (handles DST boundaries).
function zonedWallTimeToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const off1 = tzOffsetMs(guess, tz);
  let utc = guess - off1;
  const off2 = tzOffsetMs(utc, tz);
  if (off2 !== off1) utc = guess - off2;
  return utc;
}

// What weekday (0=Sun..6=Sat) is this Y/M/D? Calendar date only — no tz needed.
function weekdayOf(y: number, mo: number, d: number): number {
  return new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
}

// ── Server-side schedule builder ──────────────────────────────────────────────

function buildServerSchedule(monthlyData: any[], record: PushRecord, now: number, tz: string): ScheduleEntry[] {
  const lang = record.language || 'es';
  const horizon = now + REBUILD_HORIZON_DAYS * 24 * 60 * 60 * 1000;
  const preMin = record.preAlertMinutes ?? 0;
  const offsets = record.offsets ?? {};
  const schedule: ScheduleEntry[] = [];

  for (const dayData of monthlyData) {
    const greg = dayData?.date?.gregorian;
    if (!greg) continue;
    const y = parseInt(greg.year);
    const mo = typeof greg.month === 'object' ? parseInt(greg.month?.number) : parseInt(greg.month);
    const d = parseInt(greg.day);
    if (isNaN(y) || isNaN(mo) || isNaN(d)) continue;
    const isFriday = weekdayOf(y, mo, d) === 5;

    for (const prayer of PRAYER_NAMES) {
      const timeStr = dayData.timings?.[prayer];
      if (!timeStr) continue;
      const clean = timeStr.replace(/ \(.*?\)/, '').trim();
      const [h, m] = clean.split(':').map(Number);
      if (isNaN(h) || isNaN(m)) continue;

      const rawTs = zonedWallTimeToUtc(y, mo, d, h, m, tz);
      const mainTs = rawTs + (offsets[prayer] ?? 0) * 60_000;
      if (mainTs <= now || mainTs > horizon) continue;

      // Silent-hours check uses the local wall hour at the prayer location.
      const prayerHour = Math.floor(((mainTs + tzOffsetMs(mainTs, tz)) % 86_400_000) / 3_600_000);
      const silent = (record.silentHoursEnabled ?? false) && prayer !== 'Fajr'
        && isInSilentHours(prayerHour, record.silentHoursStart ?? 23, record.silentHoursEnd ?? 5);

      if (!silent) {
        const localName = (PRAYER_TITLES[lang] ?? PRAYER_TITLES.en)[prayer] ?? prayer;
        let body = (NOTIF_BODIES[lang] ?? NOTIF_BODIES.en)(localName);
        if (record.showRakats && RAKAT_MAP[prayer]) {
          body += lang === 'ar' ? ` (${RAKAT_MAP[prayer]} ركعات)` : ` (${RAKAT_MAP[prayer]} Rakats)`;
        }
        schedule.push({ prayer, ts: mainTs, title: NOTIF_TITLES[lang] ?? NOTIF_TITLES.en, body });

        if (preMin > 0) {
          const preTs = rawTs - preMin * 60_000;
          if (preTs > now && preTs <= horizon) {
            const preBody = (PRE_BODIES[lang] ?? PRE_BODIES.en)(localName, preMin);
            schedule.push({ prayer: `${prayer}_pre`, ts: preTs, title: NOTIF_TITLES[lang] ?? NOTIF_TITLES.en, body: preBody });
          }
        }
      }

      if (isFriday && prayer === 'Dhuhr' && (record.jumuahReminder ?? true)) {
        const jumuahTs = rawTs - 30 * 60_000;
        const jHour = Math.floor(((jumuahTs + tzOffsetMs(jumuahTs, tz)) % 86_400_000) / 3_600_000);
        const jSilent = (record.silentHoursEnabled ?? false)
          && isInSilentHours(jHour, record.silentHoursStart ?? 23, record.silentHoursEnd ?? 5);
        if (!jSilent && jumuahTs > now && jumuahTs <= horizon) {
          schedule.push({
            prayer: 'jumuah',
            ts: jumuahTs,
            title: JUMUAH_TITLES[lang] ?? JUMUAH_TITLES.en,
            body: JUMUAH_BODIES[lang] ?? JUMUAH_BODIES.en,
          });
        }
      }
    }
  }

  return schedule.sort((a, b) => a.ts - b.ts);
}

async function fetchAndRebuildSchedule(record: PushRecord, now: number): Promise<ScheduleEntry[] | null> {
  if (record.lat == null || record.lng == null) return null;
  try {
    // Fallback must match the app's default (SettingsContext calculationMethod = 18,
    // Tunisia). The old fallback of 2 (ISNA) rebuilt schedules with Fajr ~25-30 min
    // later than the times shown in the app.
    const method = record.method ?? 18;
    const d = new Date(now);
    const ym = [0, 1].map(i => {
      const m0 = d.getMonth() + i;
      return { y: d.getFullYear() + Math.floor(m0 / 12), mo: (m0 % 12) + 1 };
    });
    const pages = await Promise.all(ym.map(async ({ y, mo }) => {
      const url = `https://api.aladhan.com/v1/calendar/${y}/${mo}?latitude=${record.lat}&longitude=${record.lng}&method=${method}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json.data) ? json.data : [];
    }));
    const months: any[] = pages.flat();
    const tz: string = months[0]?.meta?.timezone || '';
    if (!months.length || !tz) return null;
    const rebuilt = buildServerSchedule(months, record, now, tz);
    return rebuilt.length ? rebuilt : null;
  } catch {
    return null;
  }
}

// ── Edge Config helpers ───────────────────────────────────────────────────────

async function ecReadAll(): Promise<Record<string, any>> {
  const res = await fetch(`https://edge-config.vercel.com/${EC_ID}/items?token=${EC_READ_TOKEN}`);
  if (!res.ok) return {};
  return res.json();
}

// ── Supabase dedup ────────────────────────────────────────────────────────────

async function claimPrayerSend(dedupKey: string): Promise<boolean> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return true;
  try {
    const safePath = dedupKey.replace(/[^a-zA-Z0-9_-]/g, '_');
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/push-dedup/${safePath}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        'Content-Type': 'application/octet-stream',
        'x-upsert': 'false',
      },
      body: '1',
    });
    if (res.status === 200) return true;
    if (res.status === 409) return false;
    if (res.status === 400) {
      const body = await res.json().catch(() => ({}));
      if (body?.error === 'Duplicate' || body?.statusCode === '409') return false;
    }
    return true;
  } catch {
    return true;
  }
}

// ── Supabase Storage as push-state store ──────────────────────────────────────
// Edge Config on Hobby caps writes at 250/month, which the per-trigger heartbeat
// + dedup writes exhaust in hours (then ALL writes fail for ~30 days). Supabase
// Storage has no such cap, so device records + heartbeat live here instead.
// Bucket `push-dedup`, prefix `state/`. Reads from Edge Config are kept as a
// free, unlimited legacy fallback until each device re-subscribes.

const SB_BUCKET = 'push-dedup';
const STATE_PREFIX = 'state/';

function sbHeaders() {
  return { apikey: SUPABASE_SERVICE_KEY as string, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}` };
}

async function sbList(prefix: string): Promise<string[]> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return [];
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
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${SB_BUCKET}/${path}`, { headers: sbHeaders() });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function sbPut(path: string, obj: any): Promise<boolean> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${SB_BUCKET}/${path}`, {
      method: 'POST',
      headers: { ...sbHeaders(), 'Content-Type': 'application/json', 'x-upsert': 'true' },
      body: JSON.stringify(obj),
    });
    return res.ok;
  } catch { return false; }
}

async function sbDelete(path: string): Promise<void> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/storage/v1/object/${SB_BUCKET}/${path}`, { method: 'DELETE', headers: sbHeaders() });
  } catch {}
}

// Run `fn` over `items` with at most `limit` in flight.
async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => { while (next < items.length) await fn(items[next++]); };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

// Read every device record, merging legacy Edge Config (free reads) with the
// Supabase Storage state. Supabase wins when a device exists in both.
async function readAllDevices(): Promise<Record<string, PushRecord>> {
  const out: Record<string, PushRecord> = {};
  const [ec, names] = await Promise.all([ecReadAll().catch(() => ({})), sbList(STATE_PREFIX)]);
  for (const k of Object.keys(ec)) {
    if (k.startsWith('sub_') && ec[k]?.subscription) out[k] = ec[k];
  }
  await mapLimit(names.filter(n => n.startsWith('sub_')), 32, async (n) => {
    const rec = await sbGet(`${STATE_PREFIX}${n}`);
    if (rec?.subscription) out[n.replace(/\.json$/, '')] = rec;
  });
  return out;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
// The full fan-out (every device) plus `?test=1` / `?debug=1` are reserved for
// trusted callers that send `Authorization: Bearer $CRON_SECRET`: the Vercel
// cron (Vercel adds this header automatically when CRON_SECRET is set) and the
// GitHub Actions trigger. Clients only get the per-device path below.

function isTrustedCaller(req: any): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = String(req.headers?.authorization || '');
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Same key derivation as subscribe.ts: sub_<first 32 hex chars of sha256(endpoint)>.
function deviceKeyFor(endpoint: string): string {
  return `sub_${createHash('sha256').update(endpoint).digest('hex').slice(0, 32)}`;
}

async function ecReadItem(key: string): Promise<any | null> {
  try {
    const res = await fetch(`https://edge-config.vercel.com/${EC_ID}/item/${key}?token=${EC_READ_TOKEN}`);
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function readOneDevice(key: string): Promise<PushRecord | null> {
  const rec = (await sbGet(`${STATE_PREFIX}${key}.json`)) || (await ecReadItem(key));
  return rec?.subscription ? rec : null;
}

// ── Per-device processing ─────────────────────────────────────────────────────

interface RunState {
  now: number;
  debug: boolean;
  sent: number;
  errors: number;
  diag: any[];
  // Collected Supabase Storage writes (unlimited, unlike Edge Config's 250/mo cap).
  toWrite: { key: string; value: PushRecord }[];
  toDelete: string[];
}

async function processDevice(key: string, record: PushRecord, st: RunState): Promise<void> {
  if (!record?.subscription || !Array.isArray(record.schedule)) return;
  const { now } = st;

  const fired = new Set<number>(Array.isArray(record.fired) ? record.fired : []);

  if (st.debug) {
    const future = record.schedule.filter(e => e.ts > now).sort((a, b) => a.ts - b.ts);
    const daysLeft = future.length
      ? Math.round((future[future.length - 1].ts - now) / 86_400_000)
      : 0;
    st.diag.push({
      device: key.slice(0, 12),
      total: record.schedule.length,
      future: future.length,
      daysLeft,
      next: future[0] ? new Date(future[0].ts).toISOString() : null,
      nextPrayer: future[0]?.prayer ?? null,
      hasCoords: record.lat != null && record.lng != null,
      method: record.method ?? null,
      // Next few entries so stored times can be checked against the app/masjid.
      upcoming: future.slice(0, 8).map(e => `${e.prayer}@${new Date(e.ts).toISOString().slice(11, 16)}Z`),
    });
  }

  const due = record.schedule.filter(
    e => e.ts <= now && e.ts > now - GRACE_MS && !fired.has(e.ts),
  );

  let changed = false;
  let dead = false;
  for (const entry of due) {
    const tsMin = Math.round(entry.ts / 60_000) * 60_000;
    const claimed = await claimPrayerSend(`${key}_${tsMin}`);
    if (!claimed) continue;
    try {
      const isPreAlert = entry.prayer.endsWith('_pre') || entry.prayer === 'jumuah'
        || entry.prayer === 'adhkar_morning' || entry.prayer === 'adhkar_evening' || entry.prayer === 'khatmah';
      // `topic` (URL-safe, ≤32 chars) tells the push service to REPLACE any earlier
      // still-undelivered push for the same prayer instead of queuing both — so an
      // offline device that reconnects gets at most one push per prayer.
      const topic = `pr-${entry.prayer}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
      await webpush.sendNotification(
        record.subscription,
        JSON.stringify({ title: entry.title, body: entry.body, prayer: entry.prayer, lang: record.language || 'en', isPreAlert, ts: entry.ts }),
        // TTL caps how long the push service queues this if the device is offline.
        // A prayer reminder that can't be delivered within ~20 min is pointless, so
        // we let it EXPIRE instead of being dumped on the user hours later when they
        // reconnect (the main source of stale/duplicate-feeling notifications).
        { TTL: 1200, urgency: 'high', topic },
      );
      st.sent++;
      fired.add(entry.ts);
      changed = true;
    } catch (e: any) {
      if (e?.statusCode === 410 || e?.statusCode === 404) dead = true;
      else st.errors++;
    }
  }

  if (dead) { st.toDelete.push(key); return; }

  // ── Auto-rebuild: when fewer than REBUILD_TRIGGER_DAYS of future entries
  // remain, fetch fresh prayer times from Aladhan and replenish the schedule.
  // Keeps notifications running indefinitely without the app being opened.
  const futureEntries = record.schedule.filter(e => e.ts > now);
  const lastFutureTs = futureEntries.length
    ? futureEntries.reduce((mx, e) => Math.max(mx, e.ts), 0)
    : 0;
  const daysRemaining = (lastFutureTs - now) / 86_400_000;

  if (daysRemaining < REBUILD_TRIGGER_DAYS) {
    const rebuilt = await fetchAndRebuildSchedule(record, now);
    if (rebuilt && rebuilt.length > 0) {
      const prunedFired = [...fired].filter(ts => ts > now - FIRED_TTL_MS);
      st.toWrite.push({ key, value: { ...record, schedule: rebuilt, fired: prunedFired } });
      return;
    }
  }

  if (changed) {
    const prunedFired = [...fired].filter(ts => ts > now - FIRED_TTL_MS);
    const prunedSchedule = record.schedule.filter(e => e.ts > now - GRACE_MS);
    st.toWrite.push({ key, value: { ...record, fired: prunedFired, schedule: prunedSchedule } });
  }
}

// ── Handler ───────────────────────────────────────────────────────────────────

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'POST') { res.status(405).end(); return; }

  const vapidPublic = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  if (!EC_ID || !EC_READ_TOKEN || !vapidPublic || !vapidPrivate) {
    res.status(503).json({ error: 'Missing env vars' }); return;
  }

  const trusted = isTrustedCaller(req);
  // Client heartbeat: POST { endpoint } processes ONLY that device. Knowing the
  // push endpoint (an unguessable capability URL) is the proof of ownership.
  const endpoint = req.method === 'POST' && typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';

  if (!trusted && !endpoint) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  webpush.setVapidDetails('mailto:adamelouinissi@gmail.com', vapidPublic, vapidPrivate);

  const now = Date.now();
  const st: RunState = {
    now, debug: false, sent: 0, errors: 0, diag: [], toWrite: [], toDelete: [],
  };

  if (endpoint) {
    if (endpoint.length > 2048 || !/^https:\/\//.test(endpoint)) {
      res.status(400).json({ error: 'invalid endpoint' }); return;
    }
    const key = deviceKeyFor(endpoint);
    const record = await readOneDevice(key);
    // Must match the stored subscription exactly (guards against hash collisions
    // and against probing keys with made-up endpoints).
    if (record && record.subscription.endpoint === endpoint) {
      await processDevice(key, record, st);
      await Promise.all([
        ...st.toWrite.map(u => sbPut(`${STATE_PREFIX}${u.key}.json`, u.value)),
        ...st.toDelete.map(k => sbDelete(`${STATE_PREFIX}${k}.json`)),
      ]);
    }
    res.status(200).json({ ok: true, sent: st.sent });
    return;
  }

  // ── Trusted callers only below this line ──
  const [devices, hb] = await Promise.all([readAllDevices(), sbGet(`${STATE_PREFIX}_heartbeat.json`)]);
  const subKeys = Object.keys(devices);

  if (req.query?.test === '1') {
    let ok = 0, bad = 0;
    await Promise.all(subKeys.map(async (key) => {
      const record = devices[key];
      if (!record?.subscription) return;
      try {
        await webpush.sendNotification(
          record.subscription,
          JSON.stringify({ title: 'Al Nour', body: 'Las notificaciones funcionan correctamente.', prayer: 'Test', lang: record.language || 'es' }),
        );
        ok++;
      } catch { bad++; }
    }));
    res.status(200).json({ ok: true, test: true, devices: subKeys.length, sent: ok, failed: bad });
    return;
  }

  st.debug = req.query?.debug === '1';

  await Promise.all(subKeys.map((key) => processDevice(key, devices[key], st)));

  // Persist all changes to Supabase Storage (no Edge Config write-quota limits).
  await Promise.all([
    ...st.toWrite.map(u => sbPut(`${STATE_PREFIX}${u.key}.json`, u.value)),
    ...st.toDelete.map(k => sbDelete(`${STATE_PREFIX}${k}.json`)),
    st.debug ? Promise.resolve() : sbPut(`${STATE_PREFIX}_heartbeat.json`, { ts: now, sent: st.sent }),
  ]);

  res.status(200).json({
    ok: true,
    devices: subKeys.length,
    sent: st.sent,
    errors: st.errors,
    stale: st.toDelete.length,
    serverTime: new Date(now).toISOString(),
    lastTriggerAgoSec: hb?.ts ? Math.round((now - hb.ts) / 1000) : null,
    ...(st.debug ? { diag: st.diag } : {}),
  });
}
