# City Driving Sim

Realistic driving simulator for the browser. React, TypeScript, Three.js, Rapier and `@sito/ui`.

## Run

```sh
pnpm install
pnpm dev
```

Needs Node 22 and a browser with WebGL 2. There are no environment variables.

## Controls

| Action              | Keyboard                   | Gamepad                |
| ------------------- | -------------------------- | ---------------------- |
| Throttle / brake    | W S or ↑ ↓                 | RT / LT                |
| Reverse (automatic) | S or ↓ again, once stopped | LT again, once stopped |
| Steer               | A D or ← →                 | Left stick             |
| Handbrake           | Space                      | A                      |
| Gear down / up      | Q / E                      | LB / RB                |
| Camera              | C                          | Y                      |
| Sound on / off      | M                          |                        |
| Back to start       | R                          | View / Select          |
| Car setup           | T                          |                        |
| Pause               | Esc                        | Menu / Start           |

## Change the car without a build

Edit `public/car-flags.json` while driving and save: the car changes within a second. In a published build, edit `car-flags.json` next to `index.html`; open pages pick it up within a minute.

| Section    | What it does                                                    | Example              |
| ---------- | --------------------------------------------------------------- | -------------------- |
| `features` | Turns parts of the car on and off                               | `"stability": false` |
| `tuning`   | Numbers behind the steering and the driver aids                 | `"steerRate": 2`     |
| `setup`    | Forces a value of the setup panel, which the player cannot move | `"layout": "front"`  |

| Feature                               | What it controls                                          |
| ------------------------------------- | --------------------------------------------------------- |
| `abs`, `tractionControl`, `stability` | Driver aids. Off here means the panel cannot turn them on |
| `selfSteer`                           | Front wheels line up with the road in a slide             |
| `steeringLimit`                       | Less steering angle the faster you go                     |
| `creep`                               | An automatic rolls slowly without pedals                  |
| `reverseOnBrake`                      | The brake reverses an automatic once stopped              |
| `mirrors`                             | Live mirrors in the driver's seat view                    |
| `turnSignals`                         | Turn signals and hazard lights                            |
| `traffic`, `pedestrians`              | Other cars, and people on the sidewalks                   |
| `signAlert`                           | Advised speed on the dashboard                            |
| `sound`                               | Everything that is heard                                  |

Wrong names or values are ignored and listed in the browser console.

### Everything else: `game-config.json`

`public/game-config.json` holds the 196 numbers behind the game, all at their stock value. Edit and save while driving: it changes live, without a reload.

| Section                                     | What it controls                                              | Example                    |
| ------------------------------------------- | ------------------------------------------------------------- | -------------------------- |
| `graphics`                                  | Sharpness, draw distances, shadows, sun, fog                  | `"peopleDistance": 100`    |
| `camera`                                    | Distance, height and opening of the views                     | `"distance": 7`            |
| `controls`                                  | Pedal speed, gamepad stick                                    | `"stickDeadzone": 0.15`    |
| `dashboard`                                 | Refresh rate, speed tolerance                                 | `"speedTolerance": 5`      |
| `sound`                                     | Volume of each thing, how closed the cabin is                 | `"engine": 0.6`            |
| `car`                                       | Weight, springs, tires, brakes, engine, gears                 | `"mass": 1800`             |
| `surfaces`                                  | Grip and drag of asphalt, kerb, sidewalk and grass            | `"asphaltGrip": 0.6` (wet) |
| `turnSignals`                               | Blink speed, when they cancel                                 | `"blinkTime": 0.4`         |
| `trafficLights`                             | Seconds of green, amber and all red                           | `"green": 8`               |
| `traffic`                                   | How many cars, and how people drive them                      | `"cars": 80`               |
| `highway`                                   | Cars on the highway, where they appear, how many take an exit | `"cars": 60`               |
| `rookies`, `normals`, `skilled`, `reckless` | How many drivers of each level (`share`), and how they drive  | `"share": 5`               |
| `pedestrians`                               | How many people, and how they walk                            | `"people": 200`            |

Units, ranges and the meaning of every number are in the `options.ts` file of each part. Numbers out of range are moved to the closest limit.

The picture loses sharpness on its own when a device cannot reach `targetFps`, and gets it back when it can. For a fixed sharpness, set `minPixelRatio` and `maxPixelRatio` to the same number.

### Drivers

| Level      | How they drive                                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rookies`  | Green L on the back. Slow, big gaps, late and hard braking, takes long to get going, often forgets to signal, wanders in its lane and turns too wide |
| `normals`  | Keeps the limit and the distance, signals, overtakes now and then                                                                                    |
| `skilled`  | Smooth, gets going at once, always signals, overtakes early, stays on its line                                                                       |
| `reckless` | 35% over the limit, close behind you, goes on at amber, rolls over stop signs, seldom signals, cuts in, cuts corners                                 |

`share` says how many there are of each, compared with the others. For a city of bad drivers, set it to 0 in all but `reckless`. `wander` and `turnWide` are in meters: how far they stray in the lane, and how wide they turn (negative cuts the corner). Most other numbers multiply the same number of `traffic`.

## Highway

Both avenues leave the city. Drive out on any of them, follow the blue signs, and there is no loading in between.

| Road           | Where                                                                                  | Limit    |
| -------------- | -------------------------------------------------------------------------------------- | -------- |
| Ring (Ronda)   | Around the city, 2.9 km. All four exits of the city lead to it                         | 100      |
| Straight (A-8) | East exit, over the bridge. 3 km without a bend, and a place to turn around at the end | 120      |
| Ramps          | Between them and the city                                                              | 40 to 60 |

Two lanes each way and a hard shoulder, with a wall in the middle. Other drivers keep right, pass on the left, and make room for those who get in. Cars far from you are moved to where you are, always out of sight.

## Roadmap

1. Car and test track (done)
2. Small city: blocks, traffic lights, signs (done)
3. Traffic and pedestrians (done)
4. Sound: engine, tires, wind, turn signals, other cars (done)
5. Drivers of different levels, mixed in traffic (done)
6. Highway: a ring around the city and a long straight, with ramps, a bridge and traffic that overtakes (done)
7. Road rules and police. Breaking a rule costs nothing by itself: penalties come at the end, and only if the authorities caught you. They also go after reckless drivers
8. Weather and night
9. Steering wheel and pedals

Backlog, not planned yet: missions (driving test, taxi, deliveries).
