# Plan engine

Pure TypeScript. No React, no database, no network, no clock: the caller passes `today`.
Same input → same output (tested).

## API (`src/engine/index.ts`)

| Function | Input → output |
|---|---|
| `buildSession(input)` | profile, settings, catalogue, training state, history, today's flags, `today` → today's session (warm-up, superset groups, cool-down, RIR, label, `firedRules`, `messages`, `offers`) or `blocked` |
| `adaptAfterSession(state, results, ctx)` | per-exercise results (rating + reps/seconds per set) → new training state (levels, rep/hold targets, extra sets, avoid list) |
| `respondToPain(kind, exercise, area, today, history, state, ctx)` | pain report → action (end / swap / switch / choice), alternatives, updated avoid list |
| `initialState(startingPoint)` | onboarding answer → starting levels |
| `weeklyProgress`, `trainingDates`, `nextTrainingDate`, `alreadyTrainedToday`, `isRechargeWeek` | week helpers |
| `estimateMinutes(session)` | rough duration |

`messages` are keys (e.g. `welcome_back`); the UI turns them into kind words from `strings.en.ts`. The engine never produces day counts or "missed" wording.

## Files

| File | Rules |
|---|---|
| `safety.ts` | A1–A7 (health check, clinician, pregnancy, postnatal, cardiac stop, unwell, 12-month recheck), A9 pain areas |
| `returnScaling.ts` | A30–A34 (1–3 / 4–13 / 14–27 / 28+ days away, comeback weeks) |
| `selection.ts` | A1 gentle kit limits, A3, A8, A9, A35–A39 (kit and safety confirmations) |
| `templates.ts` | A11–A17, A20, A21 (session shapes, rests, rep/hold ranges) |
| `buildSession.ts` | combines the above; A10, A12, A13, A19, A26–A29, B11, B14 |
| `adapt.ts` | A22–A25 (double progression), A8 countdown |
| `pain.ts` | A5, A8, A9, A10 |
| `week.ts` | B5, B6, B10 (weekly goal, resets Monday, 7-min counts), A11, A19, A27, A28, A30 |

Rule IDs: `A#` = research/A-training.md §12, `B#` = research/B-habits-food.md §6.

## Interpretations (Opinion — change here if the owner disagrees)

1. **Set counts.** A15 says a 15-minute session is "3 supersets × 2 rounds (about 6–8 sets)". Three pairs × 2 rounds is 12 sets, so the engine uses 12 and shortens rests to fit (30 s inside a pair, 60 s after it — the low end of A20). Estimated 15-min session at level 1 ≈ 16 min.
2. **Weeks 1–2 RIR** is 3 (A26 says 3–4); gentle mode uses 4.
3. **Return scaling with 2 rounds:** "one fewer set" and "≈60%/50%" all round to 1 set per exercise. Fresh start also drops one level.
4. **Recharge week** repeats every 6th strong week (5 strong weeks → week 6 easy).
5. **pull_v** (vertical pull) needs a band above level 1; without one, the 40-minute session uses a second horizontal pull.
6. **Extra sets at the top level** are capped at +1 per exercise (A22), to avoid lengthening sessions (A19).
7. **Rep ranges** start at 8 reps / 20 s holds and grow by +1 rep / +5 s per "good" rating.
8. **No-kit level 4 squat** is a slow tempo squat (A §4 lists tempo squats at level 3), so people without a backpack can still progress.

## Catalogue

`src/content/catalogue.v1.json` — 53 exercises: 45 strength moves in 10 slots (push, horizontal pull, vertical pull, squat, hinge, lunge, front/side/rotation core, carry) × levels 1–4, plus 8 mobility moves. IDs are stable and never reused; retire instead of deleting. Table rows need `table` (table test passed); towel door rows need `door` (door check). Tested in `__tests__/catalogue-test.ts`.
