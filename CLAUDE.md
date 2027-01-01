# city-driving-sim

Before changing code: load skill `sito-web` (releases: `sito-release`). This file only holds what is specific to this repo; it wins over the skill.
Realistic driving simulator in the browser. No backend: settings live in localStorage.

## Hard rules

- `src/features/driving/sim/` is pure simulation: no React, no DOM, no drawing. It must run headless in Vitest.
- `render/` reads the simulation and never changes it. React only reads telemetry (20 Hz), never per-frame state.
- Car axes: forward +Z, left +X, up +Y, body origin = center of mass. Positive steering and lateral force = left. SI units everywhere.
- After any physics change run `pnpm test`: it checks 0-100, braking distance, cornering g and hill hold against real-car ranges. Do not widen a range to make a test pass.
- Search `sim/`, `shared/` and `@sito/*` before writing a new helper.

## Structure (`src/features/driving/`)

- `sim/`: `tire` (combined slip + relaxation), `powertrain` (engine, clutch, gearbox), `vehicle` (suspension, ABS, TC), `place` (what any place offers), `track` and `city` (the two places), `surface` (grip), `traffic` (lanes, footpaths, other cars and people; city only), `DrivingSim` (Rapier world, 120 Hz fixed step)
- `input/` keyboard and gamepad, `render/` Three.js, `setup/` saved car setup, `flags/` live switches, `game/` frame loop, `components/` + `pages/` UI

## Conventions

- No inline Tailwind chains: sibling `styles.css` with `@apply` and `@reference "@/styles/global.css";`.
- `text-base` is a color here (token `--color-base`), not a font size.
- Texts in `src/lang/{es,en}`; fallback language is es.

## Car flags

`public/car-flags.json` controls the car live: the page reads it every second in `pnpm dev` (every minute once published), no build or reload. Use it to try a change before touching code.

- `features`: on/off switches. `tuning`: numbers behind steering and aids. `setup`: forces any `CarSetup` value and greys it out for the player.
- A new car function needs a switch in `CarFeatures` (or `VehicleFeatures`), its stock value and an entry in the file; a test checks that none is missing.
- Stock values live in `sim/vehicle/constants.ts`: once a value is proven, move it there and restore the file. Flag changes show up in the drive log as `flags` lines.

## Drive log

`pnpm dev` saves every drive to `logs/drive-<timestamp>.jsonl` (git-ignored): `key` lines are presses, `state` lines are the car at 20 Hz. Read the newest one when the user reports how the car feels.

## Commands

Setup: `pnpm install`. Then `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`.

## Don't read

`node_modules`, `dist`, `pnpm-lock.yaml`
