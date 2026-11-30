# Al Nour — Islamic PWA

Progressive Web App for daily Islamic practice. Prayer times calculated locally for any location, a full Quran reader, Qibla compass and background push notifications for each prayer — works offline once installed.

---

## Features

**Prayer times**
- Times from the Aladhan API for your location, cached per month so they work offline
- Choice of Sunni calculation methods (Tunisia default, MWL, Umm al-Qura, Egypt, ISNA, Diyanet…)
- Next-prayer countdown, day-by-day schedule (browse past/future days), 12h or 24h clock
- Per-prayer notification bells right on the schedule
- Background push notifications for each prayer, even when the app is closed
- Refreshes automatically at midnight

**Quran reader**
- All 114 surahs with translation, transliteration and recitation audio
- Browse by surah or by juz (all 30 ajza'), with juz/page and sajda markers while reading
- Search by name, number, or jump straight to a verse (e.g. `2:255`)
- Continue reading from where you left off, plus verse bookmarks
- Adjustable Arabic text size, word-by-word mode, offline surah downloads

**More**
- Qibla compass (great-circle bearing, corrected for magnetic declination) and map, with distance to the Kaaba
- Tasbih counter, 61 duas and morning/evening adhkar, translated into Spanish, French, German, Turkish and Portuguese
- Tools: Qibla, Tasbih, Duas, Adhkar, 99 Names, Memorize, Khatmah plan, Hajj & Umrah, Learn to pray
- Prayer tracker with streaks, Hijri calendar (Umm al-Qura)
- No account needed: everything is stored on the device

**PWA**
- Installable on iOS and Android
- Offline-first — service worker caches assets, Quran data and audio

---

## Tech stack

| | |
|---|---|
| Framework | React + TypeScript + Vite |
| Styling | Tailwind CSS |
| Animations | Framer Motion |
| Push notifications | Web Push API + Vercel Edge Functions |
| Storage | localStorage on the device; push subscriptions in Supabase Storage (server only) |
| Deploy | Vercel |

---

## Project structure

```
src/
  app/            app shell: layout, tab bar, loading screen
  features/
    home/         home screen
    prayer/       prayer times, Hijri calendar, timetable, tracker
    notifications/ push + in-app reminders
    quran/        reader, word-by-word, khatmah
    qibla/        compass + map
    dhikr/        tasbih, duas, adhkar, memorize
    learn/        learn to pray, Hajj & Umrah, 99 Names
    tools/        tools hub
    settings/     settings screen + store
  shared/         cross-feature helpers (i18n, audio, storage, UI)
api/push/         Vercel functions for background notifications
```

## Getting started

```bash
npm install
npm run dev
```

For push notifications to work locally you need a `.env.local`:

```
VAPI_PUBLIC_KEY=your_vapid_public_key
VAPI_PRIVATE_KEY=your_vapid_private_key
```

---

Built by [itzSecretProject](https://github.com/itzSecretProject)
