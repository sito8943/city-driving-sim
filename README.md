# City Driving Sim

Realistic driving simulator for the browser. React, TypeScript, Three.js, Rapier and `@sito/ui`.

## Run

```sh
pnpm install
pnpm dev
```

Needs Node 22 and a browser with WebGL 2. There are no environment variables.

## Controls

| Action           | Keyboard   | Gamepad       |
| ---------------- | ---------- | ------------- |
| Throttle / brake | W S or ↑ ↓ | RT / LT       |
| Steer            | A D or ← → | Left stick    |
| Handbrake        | Space      | A             |
| Gear down / up   | Q / E      | LB / RB       |
| Camera           | C          | Y             |
| Back to start    | R          | View / Select |
| Car setup        | T          |               |
| Pause            | Esc        | Menu / Start  |

## Roadmap

1. Car and test track (done)
2. Small city: blocks, traffic lights, signs
3. Traffic and pedestrians
4. Road rules, missions, cockpit, sound, weather, steering wheel
