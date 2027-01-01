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

- `sim/`: `tire` (combined slip + relaxation), `powertrain` (engine, clutch, gearbox), `vehicle` (suspension, ABS, TC), `track` (layout, surfaces), `DrivingSim` (Rapier world, 120 Hz fixed step)
- `input/` keyboard and gamepad, `render/` Three.js, `setup/` saved car setup, `game/` frame loop, `components/` + `pages/` UI

## Conventions

- No inline Tailwind chains: sibling `styles.css` with `@apply` and `@reference "@/styles/global.css";`.
- `text-base` is a color here (token `--color-base`), not a font size.
- Texts in `src/lang/{es,en}`; fallback language is es.

## Commands

Setup: `pnpm install`. Then `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`.

## Don't read

`node_modules`, `dist`, `pnpm-lock.yaml`
