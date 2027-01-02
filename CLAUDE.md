# city-driving-sim

Before changing code: load skill `sito-web` (releases: `sito-release`). This file only holds what is specific to this repo; it wins over the skill.
Realistic driving simulator in the browser. No backend: settings live in localStorage.

## Hard rules

- `src/features/driving/sim/` is pure simulation: no React, no DOM, no drawing. It must run headless in Vitest.
- `render/` and `audio/` read the simulation and never change it. React only reads telemetry (20 Hz), never per-frame state.
- Car axes: forward +Z, left +X, up +Y, body origin = center of mass. Positive steering and lateral force = left. SI units everywhere.
- After any physics change run `pnpm test`: it checks 0-100, braking distance, cornering g and hill hold against real-car ranges. Do not widen a range to make a test pass.
- Search `sim/`, `shared/` and `@sito/*` before writing a new helper.

## Structure (`src/features/driving/`)

- `sim/`: `tire` (combined slip + relaxation), `powertrain` (engine, clutch, gearbox), `vehicle` (suspension, ABS, TC), `place` (what any place offers), `track` and `city` (the two places; `city` is built from blocks), `highway` (ring and long straight around the city), `surface` (grip), `weather` (clock, rain, fog), `headlights`, `traffic` (lanes, footpaths, other cars and people; city only), `rules` (what breaks the law, and its price), `police` (who saw it, chases), `DrivingSim` (Rapier world, 120 Hz fixed step)
- `speed/` names of speeds, `input/` keyboard and gamepad, `render/` Three.js, `setup/` saved car setup, `audio/` sound, `flags/` live switches, `config/` live numbers, `cities/` which city to load, `game/` frame loop, `components/` + `pages/` UI

## Conventions

- No inline Tailwind chains: sibling `styles.css` with `@apply` and `@reference "@/styles/global.css";`.
- `text-base` is a color here (token `--color-base`), not a font size.
- Texts in `src/lang/{es,en}`; fallback language is es.

## Car flags

`public/car-flags.json` controls the car live: the page reads it every second in `pnpm dev` (every minute once published), no build or reload. Use it to try a change before touching code.

- `features`: on/off switches. `tuning`: numbers behind steering and aids. `setup`: forces any `CarSetup` value and greys it out for the player.
- A new car function needs a switch in `CarFeatures` (or `VehicleFeatures`), its stock value and an entry in the file; a test checks that none is missing.
- Stock values live in `sim/vehicle/constants.ts` (tuning) and `flags/constants.ts`: once a value is proven, move it there and restore the file. Flag changes show up in the drive log as `flags` lines.

## Game config

`public/game-config.json` holds every other number that can be tuned (car, surfaces, traffic, people, lights, graphics, camera, controls), read live like the flags.

- No tunable number in the middle of the code: add it to the `options.ts` of its part as `number(stock, min, max)` with its meaning and unit, and to the file. A test checks that file and stock values are the same.
- Parts get their options as an object that the simulation changes in place (`DrivingSim.configure`): read them when they are used, never copy them in a constructor.
- Not options: measures of the 3D models, the cities (`public/cities`), the track, tire curve (`sim/tire`), colors, and tolerances of an algorithm. Those are named constants.

## City

- `sim/city/plan/` is the city as data (`CityPlan`: a map of blocks, streets included). A `City` is built from a plan: nothing about a city is written in the code, and everybody asks the instance (`city.map`, `city.approaches`...).
- The shape of a street (bend, T, crossing, dead end, gate) comes from the blocks around it, in `sim/city/map/CityMap.ts`. Never write it down, and never count columns to find the next junction: use `approach.before` or `map.follow`.
- A new kind of block starts in `plan/kinds.ts`, with its symbol, and goes in `public/cities/city.schema.json` (a test checks it).
- `validate/` must refuse whatever the builder cannot do, with a sentence that says where. A test builds cities at random: what the validator accepts has to work.
- `stock.test.ts` has digests of the stock city. If they change on purpose, say why in the commit.
- Edits are copies: `withBlock`, and then `findProblems`.

## Drivers

- `sim/traffic/levels.ts` has the habits of each level. Traffic code asks `car.driver`, never `TRAFFIC_OPTIONS`, for anything a level can change.
- `HumanError` moves a car off its line by the road driven, never by time: a car that stands still must not slide sideways.
- Whoever is inside a junction must hold its way (`car.holding`), or others drive into it.
- `Traffic.hasReason` says if somebody may stand where it does. A new reason to stop (bus stop, loading) goes there, or others honk at it.
- Tests about obeying rules use normal drivers only (`withTraffic` default).

## Rules and police

- `RuleWatch` only says what the player does wrong. `Police` decides if it matters: seen by an officer, then caught. Only `record` is paid for; never charge for what nobody saw.
- Prices in `sim/rules/law.ts` follow the law, so they are constants and not options.
- Police cars are traffic cars with `police`. `duty` is who they are after (lights and siren follow it), `pulled` is a car they told to stop.
- `Beat` moves the job of police to a car near the player. Never for a car that can be seen, and never by moving cars.
- `sim/traffic/pursuit.ts` finds the way. U-turns use pieces of a lane (`Lane.whole` is the real one): compare lanes by `whole` when it is there.

## Highway

- `sim/highway/layout.ts` lists every stretch (`Section`) and how lanes are joined. Drawing, rails, signs, surface and traffic all come from it. Places are in `constants.ts`.
- Roads can pass over each other: compare heights (`LEVEL`) before saying that two things are close.
- For traffic a highway lane is a `Strip` (no junction) and a city lane is a `Lane`. Choices of drivers there are in `sim/traffic/highwayDriving.ts`; `Population` decides how many cars are in each, and only moves them out of sight.
- Solids go to the physics engine as compound shapes. Never one collider each: the engine looks at all of them in every step.

## Weather and night

- `sim/weather` decides everything (clock, sun, rain, water on the road, darkness) and `render/weather` only shows it. Traffic reads `conditions`, and tires get their grip from `Weather.gripOn`.
- The sky has no clock of its own: sun and clouds are functions of `Weather` (`sunAt`, `cloudsAt`) and of options, so the same hour is always the same sky. Never use real time or `Math.random` there.
- Jumps of the clock go through `setHour`. The sky for reflections is painted again only when it has changed enough, in two frames (`SkyReflection`): it is slow.
- Street lamps and lamps of other cars are not real lights: hundreds would be too slow. `WorldLook` adds them, and the water, to the shader of every material. Call `look.apply` for everything new in the scene, or it stays dark and dry. Something that shines at night uses `glowsAtNight`.
- The only real lamp is `BeamLight`, always in the scene: lights that come and go make every shader compile again.

## Drawing only what is seen

- Anything repeated uses `render/visibility`: `StaticInstances` for what never moves, `CulledInstances` + `sortVisible` for what does. Copies change place every frame, so matrix and color are written together.
- A new camera (mirror, map) has to be in the list given to `Visibility.update`, or things disappear from it. To show small things too, it enables `DETAIL_LAYER`; mirrors do not, they are drawn in every picture and must stay cheap.
- Pixels cost more than triangles here. Solid things in front are drawn first, ground and sky last (`renderOrder`).

## Sound

- `audio/synth/` makes every recording (pure, tested), `levels.ts` decides volume and pitch (pure, tested), the rest is Web Audio. No audio files.
- `audio/` reads the simulation and never changes it, like `render/`.
- Recordings all have the same strength (`LOOP_LEVEL`): set volumes where they are played.

## Drive log

`pnpm dev` saves every drive to `logs/drive-<timestamp>.jsonl` (git-ignored): `key` lines are presses, `state` lines are the car at 20 Hz. Read the newest one when the user reports how the car feels.

## Commands

Setup: `pnpm install`. Then `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`.

## Don't read

`node_modules`, `dist`, `pnpm-lock.yaml`
