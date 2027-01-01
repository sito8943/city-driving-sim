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

`public/game-config.json` holds the 122 numbers behind the game, all at their stock value. Edit and save while driving: it changes live, without a reload.

| Section         | What it controls                                   | Example                    |
| --------------- | -------------------------------------------------- | -------------------------- |
| `graphics`      | Sharpness, draw distances, shadows, sun, fog       | `"peopleDistance": 100`    |
| `camera`        | Distance, height and opening of the views          | `"distance": 7`            |
| `controls`      | Pedal speed, gamepad stick                         | `"stickDeadzone": 0.15`    |
| `dashboard`     | Refresh rate, speed tolerance                      | `"speedTolerance": 5`      |
| `sound`         | Volume of each thing, how closed the cabin is      | `"engine": 0.6`            |
| `car`           | Weight, springs, tires, brakes, engine, gears      | `"mass": 1800`             |
| `surfaces`      | Grip and drag of asphalt, kerb, sidewalk and grass | `"asphaltGrip": 0.6` (wet) |
| `turnSignals`   | Blink speed, when they cancel                      | `"blinkTime": 0.4`         |
| `trafficLights` | Seconds of green, amber and all red                | `"green": 8`               |
| `traffic`       | How many cars, and how people drive them           | `"cars": 80`               |
| `pedestrians`   | How many people, and how they walk                 | `"people": 200`            |

Units, ranges and the meaning of every number are in the `options.ts` file of each part. Numbers out of range are moved to the closest limit.

The picture loses sharpness on its own when a device cannot reach `targetFps`, and gets it back when it can. For a fixed sharpness, set `minPixelRatio` and `maxPixelRatio` to the same number.

## Roadmap

1. Car and test track (done)
2. Small city: blocks, traffic lights, signs (done)
3. Traffic and pedestrians (done)
4. Sound: engine, tires, wind, turn signals, other cars (done)
5. Drivers of different levels, mixed in traffic. How many of each is set in `game-config.json`
   - Rookie: slow and unsure, big gaps, late and hard braking, forgets signals, takes long to go at a green light
   - Normal: today's drivers
   - Skilled: smooth, looks far ahead, keeps the flow
   - Reckless: too fast, too close, jumps the amber light, cuts in
6. Road rules and police. Breaking a rule costs nothing by itself: penalties come at the end, and only if the authorities caught you. They also go after reckless drivers
7. Weather and night
8. Steering wheel and pedals

Backlog, not planned yet: missions (driving test, taxi, deliveries).
