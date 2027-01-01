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

Wrong names or values are ignored and listed in the browser console.

## Roadmap

1. Car and test track (done)
2. Small city: blocks, traffic lights, signs (done)
3. Traffic and pedestrians (done)
4. Road rules, missions, cockpit, sound, weather, steering wheel
