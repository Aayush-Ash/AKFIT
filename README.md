# AKFitness — Biomechanics & Precision Training Lab

A guest-first, offline-capable training lab combining an interactive anatomical muscle map, Banister fitness-fatigue recovery modeling, Mifflin-St Jeor & Katch-McArdle macro calculations, a drift-free Web Audio HIIT/rest timer, workout logging, and optional Firebase cloud sync.

## Features

- **Guest-First Experience**: Every lab, calculator, split builder, and timer works immediately with `localStorage` persistence—no sign-up wall.
- **2-Minute Strength Matrix Assessment**: Optional calibration flow computing a 6-axis radar profile (Strength, Hypertrophy, Power, Endurance, Mobility, Recovery), bodyweight lift ratios, starting RPE, and recommended training split.
- **Anatomical Muscle Lab**: Front & back interactive SVG anatomy (keyboard-focusable + mobile bottom sheet) with 10 muscle zones, 30 movements, torque cues, and 1-tap split addition.
- **Supercompensation & Recovery Simulator**: 7-day Banister fitness–fatigue curve with RPE, sleep quality, and actionable "What should I do today?" guidance.
- **Macro & TDEE Engine**: Mifflin-St Jeor + optional Body Fat % switching to Katch-McArdle, cut/maintain/bulk goal-rate presets, safe calorie floors (1200 kcal F / 1500 kcal M), copyable plan text, and shareable 1200×630 PNG cards.
- **Kinetic HIIT & Rest Timer**: Timestamp-based drift-free countdown, Web Audio cues, Screen Wake Lock, haptic vibration, custom work/rest/rounds editor, and full-screen Gym Mode.
- **Today's Split & Workout Log**: Checklist with optional auto-start rest timer, local set/rep/weight logger, 7-day volume bar chart, and automatic Est. 1RM PR tracking.
- **PWA & Offline Support**: Installable web app with Workbox precaching and offline status indicator.
- **Optional Firebase Sync**: Google, Email/Password, and Phone OTP sign-in with non-destructive guest-to-cloud conflict resolution.

## Local Setup

```bash
npm install
npm run dev
```

The dev server starts on `http://localhost:3000`.

## Available Scripts

- `npm run dev` — Start Vite dev server on port 3000
- `npm run build` — Production build (including PWA service worker & manifest)
- `npm run preview` — Preview production build locally
- `npm run lint` — TypeScript type check (`tsc --noEmit`)
- `npm run lint:eslint` — ESLint check across `src/`
- `npm test` — Run Vitest unit tests (`macroCalculations`, `assessmentScoring`)

## Firebase Configuration & Security Notes

- Client Firebase configuration lives in `firebase-applet-config.json` (and Firestore security rules in `firestore.rules`).
- Firebase Web API keys are public project identifiers by design; for production hosting, restrict the key's HTTP referrers to your domain(s) in Google Cloud Console and consider enabling Firebase App Check.
- Firestore rules enforce per-user document isolation (`users/{uid}`) and schema validation (including the 25-exercise cap on `savedSplit`).
- Workout logs stay local in `localStorage` (`akf_workout_logs_v1`) so you can log sets offline at zero Firestore cost.

## Architecture

```text
src/
  assets/images/   # Optimized WebP split photography (statically imported)
  components/      # Labs, drawers, modals, PWA controls, and shared UI primitives (ui/)
  data/            # Exercise database, anatomical definitions, and signature splits
  hooks/           # Modular hooks (useTheme, useSplit, useAuthSync, useWorkoutLog, usePWAInstall, useFocusTrap, useActiveSection)
  lib/             # Firebase SDK initialization & Firestore profile helpers
  utils/           # Pure math/scoring modules + Canvas share card generator + Vitest tests
```
