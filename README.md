# Flexa app (Expo)

Expo SDK 58 · React Native 0.88 · TypeScript · Expo Router · expo-sqlite + Drizzle · Font Awesome Free.
Product spec: [../BUILD_PROMPT.md](../BUILD_PROMPT.md) · Flow: [../docs/USER_FLOW.md](../docs/USER_FLOW.md).

## Run on your phone (no Android Studio needed)

1. Install **Expo Go** from the Play Store (it must support SDK 58).
2. In this folder: `npm start`
3. Scan the QR code with Expo Go. Phone and computer must be on the same Wi-Fi (or run `npx expo start --tunnel`).

Everything used so far (SQLite, SVG icons, Google fonts) works in Expo Go. A development build (`npx expo run:android`, needs Java + Android SDK) is only required later, for features such as widgets.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Start the dev server |
| `npm test` | Unit tests (Jest 30 + React Native Testing Library) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint (expo config) |
| `npm run db:generate` | Create a new migration after editing `src/db/schema.ts` |
| `npx expo-doctor` | Check dependency versions |

Install new packages with `npx expo install <name>` so versions match the SDK.

## Folder map

```
src/app/            routes — (tabs)/index (Today), plan, progress, settings; onboarding, health,
                    preview, player, finish, pause
src/ui/             tokens.ts ("First Light"), theme.tsx, Icon.tsx (only Font Awesome import), components/
src/content/        strings.en.ts, bannedWords.ts, greeting.ts, coach.ts (wording styles),
                    foodTips.ts, catalogue.v1.json (exercises)
src/db/             schema.ts (data model), client.ts, repo.ts (all reads/writes), mappers.ts
src/engine/         plan engine (pure TS, see src/engine/README.md)
src/features/       session/ (steps, runner, results, voiceCues, why), reminders/, progress/, sync/ (backup),
                    health/, support/
src/services/       preferences.ts (small device prefs), reminders.ts, voice.ts (expo-speech), beeps.ts (expo-audio),
                    syncApi.ts + syncAccount.ts (backup server client), clock.ts
src/state/          AppData.tsx (loads everything the screens need)
scripts/make-icons.py  draws the app icon, Android adaptive layers, splash image and favicon
                    (python scripts/make-icons.py; needs Pillow). Mark geometry matches src/ui/SplashIntro.tsx.
scripts/make-sounds.py writes the countdown beeps in assets/sounds (python scripts/make-sounds.py; no extra packages).
drizzle/            generated SQL migrations (do not edit by hand)
__tests__/          unit tests (also src/**/__tests__/)
```
## Rules enforced by tests

- Every colour pair meets WCAG contrast (text 4.5:1, controls 3:1) in dark and light.
- No palette colour has a blue or purple hue.
- No user-facing string contains banned guilt or diet words.
- The fire icon is never used.
- Engine message text never mentions day counts.
- At most one reminder a day, only on training days; daily reminders stop after 7 days unopened, then 3 weekly gentle ones.
- The finish-screen "win" is always true: it is never picked without real data behind it.
- Every coach style passes the kindness check; neutral never uses "brother"/"sister"; the safety line always says stop, then swap or rest.
- Welcome-back lines and "why this session?" reasons never count days.
- Food tips only ever suggest adding food; protein tips are hidden when told to limit protein; protein grams appear only as rough examples.
- A recharge week or an easier session is offered, never forced; choosing one halves the sets or drops a level.
- Every source file is clean UTF-8.

## Backup (phase 5, optional)

The "Back up my progress" card in Settings talks to the server in `../server`. Set its address
at build time with `EXPO_PUBLIC_SYNC_URL`: for EAS it is set per build profile in `eas.json` (`"env": { "EXPO_PUBLIC_SYNC_URL": "https://flexa-api-5k08.onrender.com" }`)
to the build profile in `eas.json` (the address isn't secret). Without it, the card says backup
isn't set up and nothing is ever sent. The sign-in token is kept in expo-secure-store.
Health answers, pain reports and the pain-based avoid list never leave the phone
(`src/features/sync/rows.ts`, checked field by field against `server/sync/rules.py` in a test).
Android release builds only allow `https://` addresses.
