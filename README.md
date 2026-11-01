# Innings — Cricket Scoring & Tournament Platform

Broadcast-standard cricket scoring with an iOS frosted-glass dark aesthetic. Next.js 15 (App Router) · TypeScript · Tailwind · Prisma · Supabase · Auth.js v5 · Capacitor Android.

## Features

- **Live scoring console** — broadcast HUD (score, overs, CRR, projected / required rate, striker & non-striker R/B/4s/6s/SR, bowler O/M/R/W/Econ, this-over timeline), tactile keypad (`0 1 2 3 4 6 WD NB Wicket Undo`), byes / leg-byes, manual strike swap.
- **Event-sourced scoring engine** (`lib/scoring-engine.ts`) — pure reducer; 1-tap undo replays the log, so bowler figures, strike and free-hit state are always exact. Handles odd-run rotation, over-end swap, maidens, free hits, MCC catch rule, bowler quotas and consecutive-over checks, all-out / overs / target completion, last-man-stands, box-cricket direct boundaries, net catches and minus-run penalties.
- **Formats** — T10, T20, ODI or any custom overs; single & double round-robin with points (W 2 · T/NR 1 · L 0) and ICC Net Run Rate; seeded knockout brackets; pools → playoffs.
- **Delegation** — tournament head creates team shells with a secret `/claim-team/[token]`; captains share `/join-squad/[teamToken]` on WhatsApp and add offline guest players; toss confirmation locks the XI, (C) and (WK).
- **Voice callouts** via Web Speech API (native TTS plugin on Android) with persistent mute.
- **Commentary** auto-generated in English or Roman Urdu (toggle on the scoring screen).
- **Realtime spectators** via Supabase Realtime broadcast — share the live link.
- **AdMob** — eye-level adaptive banner in a measured safe zone (≥30px from keypad); static interstitials only at innings break / match end.
- **Offline-first** — quick matches live on the device and stream when online.

## Environment

Copy `.env.example` → `.env.local`. On Vercel, set the same keys under Project → Settings → Environment Variables.

| Key | Purpose |
| --- | --- |
| `DATABASE_URL` / `DIRECT_URL` | Supabase Postgres (Settings → Database → Connection string) |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Realtime spectator streaming |
| `AUTH_SECRET` | Auth.js session secret |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional — enables "Continue with Google" |

The database schema is in `prisma/schema.prisma` (SQL in `prisma/migrations/0001_init`).

## Development

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # scoring engine + points table tests
npm run build
```

## Android (Capacitor)

The APK shell loads the live Vercel deployment (`CAP_SERVER_URL` in `capacitor.config.ts`).

- **`build-apk.yml`** — on every push / PR to `main`: tests → Next.js build → `cap sync` → `assembleDebug` → debug APK artifact.
- **`publish-release.yml`** — on a `v*` tag: decodes the keystore from secrets, builds a signed APK + Play Store AAB and attaches both to a GitHub Release.

Required repository secrets for releases: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

```bash
git tag v1.0.0 && git push origin v1.0.0
```

Before publishing to Google Play, replace the AdMob sample IDs (`android/app/src/main/res/values/strings.xml`, `NEXT_PUBLIC_ADMOB_*`) with your own and set the interstitial unit to *display only*.
