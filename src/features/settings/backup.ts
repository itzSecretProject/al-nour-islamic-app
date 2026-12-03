import { localDateKey } from '../prayer/SalahTrackerContext';

// Everything the user created or chose. Caches (prayer months, place names,
// mosques, prices, audio progress) are left out: they rebuild themselves.
const BACKUP_KEYS = [
  'app_reminder_settings',
  'salah_log_v1',
  'qada_recovered_v1',
  'quran_last_read',
  'quran_bookmarks',
  'tasbih_custom_v1',
  'tasbih_history',
  'tasbih_state_v1',
  'memorized_duas_v1',
  'adhkar_progress_v1',
  'app_pilgrimage_completed',
  'learn_prayer_gender',
  'zakat_v1',
  'fasting_log_v1',
  'fasting_owed_v1',
  'alnour.calendarView',
] as const;

const APP_ID = 'al-nour-backup';

type Backup = { app: typeof APP_ID; version: 1; exportedAt: string; data: Record<string, string> };

export async function exportBackup(): Promise<void> {
  const data: Record<string, string> = {};
  for (const key of BACKUP_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) data[key] = value;
  }
  const backup: Backup = { app: APP_ID, version: 1, exportedAt: new Date().toISOString(), data };
  const name = `al-nour-backup-${localDateKey()}.json`;
  const file = new File([JSON.stringify(backup)], name, { type: 'application/json' });

  // iOS home-screen apps can't download files, but they can share them to Files.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Writes the backed-up keys back and returns how many were restored.
// Throws if the file is not an Al Nour backup.
export async function importBackup(file: File): Promise<number> {
  const parsed = JSON.parse(await file.text()) as Partial<Backup>;
  if (parsed.app !== APP_ID || !parsed.data || typeof parsed.data !== 'object') throw new Error('not an Al Nour backup');
  let restored = 0;
  for (const key of BACKUP_KEYS) {
    const value = parsed.data[key];
    if (typeof value !== 'string') continue;
    localStorage.setItem(key, value);
    restored++;
  }
  return restored;
}
