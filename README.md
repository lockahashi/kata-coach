# Kata Coach

A personal, offline-capable web app (PWA) for practicing Kyokushin karate kata count by count on iPhone and iPad. There's no backend and no accounts: everything stays on your device.

- **Library**: kata by series, with last-practiced date and session count.
- **Practice**: one count at a time (count number, facing direction, then the move), spoken aloud. Manual mode (tap / Next / Back / Repeat) or Auto mode (1–10 s tempo, count-in, play/pause, waits for speech to finish). Keeps the screen awake.
- **Videos**: reference videos per kata, played on demand, with an "Open in YouTube" fallback.
- **Progress**: sessions, reps, a 30-day activity grid and a streak, stored in IndexedDB. Export/Import JSON backup.
- **Move editor**: correct any move. Edits are stored as overrides on top of the built-in data, so updates don't overwrite them.

> All move lists are marked **Unverified, check with your sensei**. They are compiled from public sources, written in our own words, and cited per kata. Organizations teach slightly different versions; where sources disagree, the app shows both.

## Run locally

Requires Node 20 or newer.

```bash
npm install
npm run dev
```

`npm run dev` also prints a network URL (e.g. `http://192.168.1.20:5173`). You can open it on your phone on the same Wi-Fi, but speech, wake lock and install need **HTTPS**, so for real testing use the deployed site.

To check the production build:

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

1. Create a new **public** repository on GitHub, e.g. `kata-coach` (GitHub Pages on private repos needs a paid plan).
2. Push this folder to it:
   ```bash
   git remote add origin https://github.com/<your-user>/kata-coach.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. The workflow in `.github/workflows/deploy.yml` builds and deploys on every push to `main`. Watch it under the **Actions** tab. When it finishes, the app is at
   `https://<your-user>.github.io/kata-coach/`

The workflow sets `BASE_PATH=/<repo-name>/` automatically, so renaming the repo just works.

## Install on iPhone / iPad (Safari "Add to Home Screen")

1. Open the GitHub Pages URL in **Safari** (not Chrome; on iOS only Safari can add a web app to the home screen with full features).
2. Tap the **Share** button (square with an up arrow; on iPad it's at the top right).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Launch **Kata Coach** from the home screen. It opens full screen and works offline after the first load.

Tips:
- **Speech** starts only after you tap Start (an iOS rule). If you hear nothing, check the volume buttons; the silent switch does not mute speech.
- **Screen awake** uses the Wake Lock API (iOS 16.4+ when installed to the home screen). If your screen still dims, check Low Power Mode.
- **Updates**: the app updates itself the next time you open it online. Close and reopen it once to pick up a new version.
- **Back up regularly**: iOS can clear storage for home-screen apps that haven't been opened for a few weeks. Use **Settings → Export backup** and save the file to iCloud Drive/Files. **Import backup** merges it back.

## Project layout

```
src/
  data/kata/*.json    one file per kata (seed data)
  lib/
    advance.ts        AdvanceSource interface: touch + keyboard today; add voice later
    speech.ts         speechSynthesis wrapper (cancel-before-speak, iOS fallbacks)
    wakeLock.ts       Screen Wake Lock with re-acquire on foreground
    db.ts             IndexedDB: sessions + move overrides
    kata.ts           seed loading and override merging
    stats.ts          per-kata totals, 30-day grid, streak
    backup.ts         JSON export/import
  screens/            Library, KataDetail, Practice, Editor, Stats, Settings
scripts/make_icons.py regenerates the PNG app icons (no dependencies)
```

### Adding voice "next" later

Practice mode only reacts to `AdvanceCommand`s (`next`, `back`, `repeat`, `toggle`). To add voice control, write a class that implements `AdvanceSource` (`start(dispatch)`, `stop()`) and calls `dispatch('next')` when it hears "next". Then add it to the `sources` array in `src/screens/Practice.tsx`. Nothing else changes.

## Kata data

Schema per move: `{ count, facing, stance: {en, jp}, technique: {en, jp}, side, kiai, note, sourceIds[] }`.
Per kata: `name, series, englishMeaning, organizationVariant, status, sources[], variants[], videos[], moves[]`, plus `readyPosition`, `closing` and `needsSource`.

- `facing` is relative to where you start (front = the direction you face at the bow), derived from the turn angles given in the sources.
- `variants[]` records where sources disagree and which organization or dojo each follows. Nothing is merged silently.
- A kata with no reliable count-by-count source has `moves: []` and `needsSource: true`. Moves are never guessed.

### Content status (v0.1)

| Kata | Status | Sources |
| --- | --- | --- |
| Taikyoku Sono Ichi | 20 counts, unverified | Jaap Kooman, Osu Dachi, Aranami Dojo (World So-Kyokushin), Galaz Dojo |
| Taikyoku Sono Ni | 20 counts, unverified | Jaap Kooman, Wikipedia (rule only) |
| Pinan Sono Ichi | 20 counts, unverified | Jaap Kooman, Technique Karate (IKO 2020) |
| Naihanchi / Tekki (Naifanchin Shodan) | 36 counts, unverified, Kyokushin-kan version | Jaap Kooman only (single source) |
| All others | needs source | videos seeded where available |

Video transcripts were tried first. YouTube's caption endpoint returned empty or rate-limited responses (HTTP 429) to scripted requests, so the v0.1 content comes from written sources only. Black Belt Wiki states its text may not be copied, so it was not used as a source.
