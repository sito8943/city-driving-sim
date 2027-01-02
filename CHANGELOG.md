# Changelog

## 0.5.0 - 2027-01-02

### Features

- Day and night. The sun moves across the sky, and at night there are street lamps, lit windows, stars and a moon (`aa2d008`)
- `dayMinutes` in `game-config.json` says how many minutes a day lasts: 24 by default. The next visit goes on at the same hour (`fedb62b`)
- Clouds that move with the wind and change their shape. They come from a seed: the same number at the same hour is the same sky (`fedb62b`)
- Horn: key G, or the left stick of a gamepad. Other drivers honk when you scare them or block the road, each level with its own patience (`fedb62b`)
- Weather: clear, cloudy, rain, fog, or one that changes by itself. Choose it and the time of day in the pause menu (`aa2d008`)
- Wet roads have less grip, and at high speed tires float on the water. Other drivers slow down, keep more distance and turn their lights on (`aa2d008`)
- Headlights with low and high beam (L and K, or D-pad up), which go on by themselves. Driving without them when they are needed is an offence (`aa2d008`)
- Drops on the windscreen, wipers, and the sound of rain and of water under the tires (`aa2d008`)
- Clock and lights on the dashboard (`aa2d008`)
- `game-config.json`: section `weather`, and lights and sight in `graphics`. `car-flags.json`: switches `weather`, `dayNight`, `autoLights` and `horn` (`fedb62b`)
- The city is made of blocks in a file, streets included: `public/cities/center.json`. Write another one and open it with `?city=name`, without a build. There is a guide for people and for an AI, a schema, and a second city, `garden` (`5e7fa22`)
- Cities do not have to be a grid: T junctions, bends, dead ends, long blocks and parks over a street, with their signs, traffic and people (`5e7fa22`)
- A city that cannot be built says what is wrong and where (`5e7fa22`)

### Changed

- `game-config.json`: `sunHeight` and `sunDirection` moved from `graphics` to `weather` (`aa2d008`)
- The list of keys in the pause menu has two columns (`aa2d008`)

## 0.4.0 - 2027-01-02

### Features

- Road rules and police. Patrol cars that see you break a rule chase you with lights and siren. Stop and it is written down, or get out of their sight and pay nothing (`f66d80f`)
- They also stop reckless drivers, who drive better for a while (`f66d80f`)
- You meet the police now and then wherever you drive: after a while without them, a patrol car comes from a street nearby (`8d7eecc`)
- End of the drive, in the pause menu: time, distance, top speed, and the fines and licence points you were caught for (`f66d80f`)
- Each speed has a name, from very slow to elite hypercar, on the dashboard and at the end of the drive (`f66d80f`)
- `game-config.json`: sections `rules` and `police`. `car-flags.json`: switch `police` (`f66d80f`)
- Highway, joined to the city without loading: a ring around it, and a straight of 3 km at 120 with a place to turn around. Ramps, a bridge, guard rails, blue signs and trees (`0173ef3`)
- Cars drive in and out of the city, get on the highway by the ramps, keep right, pass on the left and make room for others (`0173ef3`)
- `game-config.json`: section `highway` (`0173ef3`)
- Drivers of four levels: rookies with an L on the car, normal, skilled and reckless. `game-config.json` sets how many there are of each, and their habits (`1ad86cb`)
- Other drivers are not perfect: rookies wander in their lane and turn wide, reckless drivers cut corners (`7e55c5c`)
- Cars change lane on avenues to overtake (`1ad86cb`)
- Sound, made by code without audio files: engine, tires that roll and squeal, wind, turn signals and hits (`d2f3ada`)
- Other cars are heard where they are, and change pitch as they pass (`d2f3ada`)
- From the driver's seat the car keeps part of the noise out (`d2f3ada`)
- Key M and a button to turn the sound off. The choice is remembered (`d2f3ada`)
- `game-config.json`: section `sound`, with the volume of each thing (`d2f3ada`)

### Performance

- Everything that stands still is a few solids for the physics engine: a step of an empty city takes a ninth of the time (`0173ef3`)
- Mirrors show up to 600 m and leave out signs and other small things, so each one costs about half on the highway. `mirrorDistance` in `game-config.json` changes it (`7e55c5c`)

### Fixes

- Tires, wind and passing cars no longer cover the engine on the highway, and changing from the driver's seat to the far view is less of a jump (`f66d80f`)
- Asphalt and grass have less grain, which turned into visible noise at speed (`f66d80f`)
- Speed limit signs of the highway no longer cover each other where a ramp joins (`f66d80f`)
- Drivers who wait to turn left go at amber, once the others stop, instead of waiting for several lights (`0173ef3`)
- Both mirrors are drawn in every picture. They took turns, so each one moved at half the speed (`7e55c5c`)
- The steering wheel on the dashboard turns smoothly, without jumps (`7e55c5c`)
- Drivers brake for a car that is moving into their lane before it is in front of them (`7e55c5c`)
- Cars that change lane where the road is slanted no longer skip forward (`7e55c5c`)

## 0.3.0 - 2027-01-01

### Features

- Turn signals that cancel after the turn, and hazard lights: keys Z, X and H, or the D-pad (`3bf36b3`)
- Traffic in the city: cars that keep their lane and obey limits, lights and stop signs (`f96ab0c`)
- Other drivers brake softly and no harder than they need to, and their cars dip and lean on the suspension (`91b0e90`)
- People who walk on the sidewalks and use the crossings. Cars let them pass (`f96ab0c`)
- Collisions with other cars, which slide, stop and turn on their hazard lights (`f96ab0c`)
- `game-config.json`: 108 numbers of the car, traffic, lights, graphics and controls that change live, without a build (`af5dc98`)
- Sharpness that adapts to the device to keep 60 pictures per second (`af5dc98`)
- Pedestrian crossing signs, street name plates, lane arrows and STOP painted on the road (`3bf36b3`)

### Performance

- Cars, people, trees, lamps and signs out of sight are not drawn: half the triangles in the city (`af5dc98`)
- Ground and sky are drawn last, so the GPU skips what buildings hide (`af5dc98`)
- While paused, 4 pictures per second instead of 60 (`af5dc98`)

### Fixes

- Cars no longer drive through speed limit signs (`3bf36b3`)

## 0.2.0 - 2027-01-01

### Features

- Small city: two avenues, side streets, buildings, parks, kerbs and street lamps (`43941ec`)
- Traffic lights that change, stop signs, zebra crossings and speed limits of 30 and 50 (`43941ec`)
- Speed limit of the current street on the dashboard (`43941ec`)
- Choice between the city and the test track, remembered for the next visit (`43941ec`)

## 0.1.0 - 2027-01-01

### Features

- Car physics: combined-slip tires, suspension, engine, clutch, gearbox, ABS and traction control
- Test track with a lap, slalom, skid circle, hill and speed bumps
- Driver's seat view with steering wheel, instruments and live mirrors
- Car flags: `car-flags.json` switches and tunes the car while it drives, without a build
- Advised speed on the dashboard, blinking when it is exceeded
- Bend warning and advised speed signs before each corner
- Front wheels that line up with the road by themselves in a slide
- Stability control that cuts the throttle when the car runs wide, and reverse on the brake key
- Car setup panel that changes the car while driving
- Keyboard and gamepad input, four cameras, Spanish and English
