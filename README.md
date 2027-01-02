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
| Lights / high beam  | L / K                      | D-pad up (lights)      |
| Horn                | G                          | Left stick, pressed    |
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
| `horn`                                | Your horn, and those of other drivers                     |
| `traffic`, `pedestrians`              | Other cars, and people on the sidewalks                   |
| `police`                              | Police cars that go after who breaks the rules            |
| `weather`                             | Rain, fog and clouds. Off: always clear and dry           |
| `dayNight`                            | The clock goes on. Off: always midday                     |
| `autoLights`                          | Headlights go on and off by themselves                    |
| `signAlert`                           | Advised speed on the dashboard                            |
| `sound`                               | Everything that is heard                                  |

Wrong names or values are ignored and listed in the browser console.

### Everything else: `game-config.json`

`public/game-config.json` holds the 259 numbers behind the game, all at their stock value. Edit and save while driving: it changes live, without a reload.

| Section                                     | What it controls                                                                     | Example                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------- |
| `graphics`                                  | Sharpness, draw distances, shadows, lights, fog                                      | `"peopleDistance": 100`    |
| `camera`                                    | Distance, height and opening of the views                                            | `"distance": 7`            |
| `controls`                                  | Pedal speed, gamepad stick                                                           | `"stickDeadzone": 0.15`    |
| `dashboard`                                 | Refresh rate, speed tolerance                                                        | `"speedTolerance": 5`      |
| `sound`                                     | Volume of each thing, how closed the cabin is                                        | `"engine": 0.6`            |
| `car`                                       | Weight, springs, tires, brakes, engine, gears                                        | `"mass": 1800`             |
| `surfaces`                                  | Grip and drag of asphalt, kerb, sidewalk and grass                                   | `"asphaltGrip": 0.6` (wet) |
| `turnSignals`                               | Blink speed, when they cancel                                                        | `"blinkTime": 0.4`         |
| `trafficLights`                             | Seconds of green, amber and all red                                                  | `"green": 8`               |
| `traffic`                                   | How many cars, and how people drive them                                             | `"cars": 80`               |
| `highway`                                   | Cars on the highway, where they appear, how many take an exit                        | `"cars": 60`               |
| `rookies`, `normals`, `skilled`, `reckless` | How many drivers of each level (`share`), and how they drive                         | `"share": 5`               |
| `pedestrians`                               | How many people, and how they walk                                                   | `"people": 200`            |
| `rules`                                     | When something counts as breaking a rule                                             | `"speedMargin": 3`         |
| `weather`                                   | Length of a day, path of the sun, clouds, grip on a wet road, how careful others are | `"dayMinutes": 48`         |
| `police`                                    | How many police cars, how far they see, how long they search                         | `"cars": 12`               |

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

### Horns

Other drivers honk when you make them brake hard, or when you block the road for no reason. Nobody honks at a red light, in a queue, at a crossing with people, or during a police stop. `patience` of each level says how many seconds they wait: 1.5 for reckless drivers, 9 for rookies. Your horn wakes up drivers in front of you who have not noticed that they can go.

## Rules and police

Breaking a rule costs nothing by itself. It counts only if a police car sees it, and then stops you.

| Moment                                                 | What happens                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| Nobody saw it                                          | Nothing. The report at the end only says how many went unpunished     |
| A police car saw it                                    | Lights, siren and a chase. Pull over and stop, and it is written down |
| You keep going                                         | Running away is one more offence, and other police cars join          |
| They lose sight of you for 20 s                        | You got away, and pay nothing                                         |
| You go back to the start, or end the drive, in a chase | You are caught                                                        |

Rules: speed limits, red lights, stop signs, driving on the wrong side or on the sidewalk, driving without lights when they are needed, and hitting cars or people. Houses block the view, and behind them police only see what is in their mirrors. They stop other reckless drivers too.

Police cars are white with blue squares and blue lights. After 30 s without one in view (`meetTime`), a car near you, out of sight, takes over from the one farthest away.

**Pause > End drive** shows time, distance, top speed, and the fines and licence points you were caught for. The amounts follow the Spanish traffic law (`sim/rules/law.ts`).

### Names of speeds

The dashboard and the report give each speed a name. They are a scale for every car: yours still goes only as fast as its engine lets it.

| km/h       | Name           |
| ---------- | -------------- |
| 0 to 20    | Very slow      |
| 20 to 50   | Slow (urban)   |
| 50 to 90   | Moderate       |
| 90 to 120  | High (highway) |
| 120 to 160 | Very high      |
| 160 to 200 | Sporty         |
| 200 to 300 | Extremely high |
| 300 to 400 | Supercar       |
| Over 400   | Elite hypercar |

## Weather and night

Day and night follow each other. A whole day lasts 24 minutes, so each second is a minute of the game. Change `dayMinutes` in `game-config.json`, also while you drive:

| `dayMinutes` | A day and a night last            |
| ------------ | --------------------------------- |
| `0`          | The clock stands still            |
| `24`         | 24 minutes: 1 second is 1 minute  |
| `60`         | An hour: 2.5 seconds are 1 minute |
| `1440`       | As in real life                   |

In the pause menu you can jump to another time of day and choose the weather. The next visit goes on at the hour of your last pause.

Clouds come from a number, `cloudSeed`, and the wind moves them (`cloudWind`, `cloudDirection`, `cloudChange`). The same number at the same hour is always the same sky.

| Weather         | What changes                                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Clear or cloudy | Only the light                                                                                                                     |
| Rain            | The road gets wet: 28% less grip, and half as much road again to stop from 100. Over 85 km/h the tires begin to float on the water |
| Fog             | You see 120 m                                                                                                                      |
| Changing        | Another one every 6 minutes, little by little. After rain the road takes 4 minutes to dry                                          |

Others slow down, keep more distance and turn their lights on. Your headlights go on by themselves when they are needed. L turns them on and off, and K is the high beam. At night, in the rain or in fog, driving without them is an offence.

## Highway

Both avenues leave the city. Drive out on any of them, follow the blue signs, and there is no loading in between.

| Road           | Where                                                                                  | Limit    |
| -------------- | -------------------------------------------------------------------------------------- | -------- |
| Ring (Ronda)   | Around the city, 2.9 km. All four exits of the city lead to it                         | 100      |
| Straight (A-8) | East exit, over the bridge. 3 km without a bend, and a place to turn around at the end | 120      |
| Ramps          | Between them and the city                                                              | 40 to 60 |

Two lanes each way and a hard shoulder, with a wall in the middle. Other drivers keep right, pass on the left, and make room for those who get in. Cars far from you are moved to where you are, always out of sight.

## Build a city

The city is a map of blocks in a JSON file, and streets are blocks too. Each character is one block:

```
==#==
=H#H=
#####
=P#HH
==#HH
```

Draw where the streets go, and the rest comes by itself: bends, T junctions, dead ends, traffic lights, stop signs, crossings, sidewalks, lamps, names, traffic and people.

- Files are in `public/cities`. `?city=garden` in the address drives in `garden.json`, and without it in `center.json`. No build: save the file and load the page again.
- [public/cities/README.md](public/cities/README.md) explains every entry and rule, for people and for an AI, and `city.schema.json` helps in the editor.
- A city that cannot be built is never replaced by another: the page says what is wrong, and in which line and character.

## Roadmap

1. Car and test track (done)
2. Small city: blocks, traffic lights, signs (done)
3. Traffic and pedestrians (done)
4. Sound: engine, tires, wind, turn signals, other cars (done)
5. Drivers of different levels, mixed in traffic (done)
6. Highway: a ring around the city and a long straight, with ramps, a bridge and traffic that overtakes (done)
7. Road rules and police: penalties at the end of the drive, and only if they caught you. They also go after reckless drivers (done)
8. Weather and night: rain, fog, wet roads, street lamps and headlights (done)
9. More vehicles in traffic: vans, trucks and semi-trucks. Longer, heavier and slower, with wide turns, and their own limits on the highway
10. Buses: city buses with routes, bus stops where people get on and off, and bus lanes (a fine for driving in them)
11. Two wheels: motorbikes, bicycles and bike lanes, with the distance to keep when passing them
12. Steering wheel and pedals

Backlog, not planned yet: missions (driving test, taxi, deliveries), and building cities inside the game (the blocks are ready, the editor is not).
