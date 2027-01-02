import { MathUtils, Vector3 } from "three";

import { seededRandom } from "@/features/driving/sim/random";
import { SurfaceKind } from "@/features/driving/sim/surface";

import { STOCK_WEATHER, type WeatherOptions } from "./options";
import { cloudsAt, type Clouds } from "./clouds";
import { heightOf, sunAt } from "./sun";
import { WeatherChoice, WeatherKind, type Air, type Conditions } from "./types";

const HOURS = 24;

/** What each weather brings */
const AIR: Record<WeatherKind, Readonly<Air>> = {
  clear: { clouds: 0.4, rain: 0, fog: 0 },
  cloudy: { clouds: 0.9, rain: 0, fog: 0 },
  rain: { clouds: 1, rain: 1, fog: 0 },
  fog: { clouds: 0.8, rain: 0, fog: 1 },
};

/** How often each one comes up when the weather changes */
const LOT: readonly WeatherKind[] = [
  WeatherKind.Clear,
  WeatherKind.Clear,
  WeatherKind.Cloudy,
  WeatherKind.Cloudy,
  WeatherKind.Rain,
  WeatherKind.Rain,
  WeatherKind.Fog,
];

/** Lamps go on at this much darkness, rain or fog, and off at the other */
const LAMPS = { on: 0.3, off: 0.2 };

const WET: Record<
  SurfaceKind,
  "wetAsphalt" | "wetKerb" | "wetSidewalk" | "wetGrass"
> = {
  [SurfaceKind.Asphalt]: "wetAsphalt",
  [SurfaceKind.Kerb]: "wetKerb",
  [SurfaceKind.Sidewalk]: "wetSidewalk",
  [SurfaceKind.Grass]: "wetGrass",
};

/** Towards a value, never past it */
const towards = (value: number, target: number, most: number) =>
  value + MathUtils.clamp(target - value, -most, most);

/** The sky, the clock and what they do to the road */
export class Weather {
  /** Off: a clear day, and a dry road */
  weatherOn = true;
  /** Off: it is always the same hour */
  clockOn = true;
  /** Hour of the day, 0 to 24 */
  hour: number;
  readonly air: Air = { ...AIR.clear };
  /** Water on the road, 0 to 1 */
  water = 0;
  /** From day to complete night, 0 to 1 */
  dark = 0;
  /** Drivers need their lights to see and to be seen */
  lampsNeeded = false;
  /** Changed in place: traffic keeps this object */
  readonly conditions: Conditions = { speed: 1, headway: 1, grip: 1 };
  /** Direction of the sun, unit vector */
  readonly sun = new Vector3();
  readonly clouds: Clouds = { x: 0, z: 0, shape: 0 };
  private readonly options: Readonly<WeatherOptions>;
  private asked: WeatherChoice = WeatherChoice.Clear;
  /** Age of the clouds (s) */
  private cloudTime = 0;
  private kind: WeatherKind = WeatherKind.Clear;
  private sinceChange = 0;
  private readonly random = seededRandom(77);

  /** @param options - later changes to this object count */
  constructor(options: Readonly<WeatherOptions> = STOCK_WEATHER) {
    this.options = options;
    this.hour = options.dayHour;
    this.setHour(options.dayHour);
  }

  /** What was asked for the last time */
  get choice(): WeatherChoice {
    return this.asked;
  }

  /** What the weather is, or what it turns into */
  get now(): WeatherKind {
    return this.weatherOn ? this.kind : WeatherKind.Clear;
  }

  /** @param choice - comes at once, with the road as wet as it should be */
  setWeather(choice: WeatherChoice): void {
    this.asked = choice;
    this.sinceChange = 0;
    this.kind = choice === WeatherChoice.Changing ? WeatherKind.Clear : choice;
    Object.assign(this.air, AIR[this.now]);
    this.water = this.air.rain;
    this.step(0);
  }

  /** @param hour - the clock goes on from there, with the clouds of that hour */
  setHour(hour: number): void {
    this.hour = MathUtils.euclideanModulo(hour, HOURS);
    this.cloudTime = (this.hour / HOURS) * this.options.dayMinutes * 60;
    this.step(0);
  }

  /**
   * @param surface - what is under the tire
   * @param speed - of the car (m/s)
   * @returns share of its dry grip that is left
   */
  gripOn(surface: SurfaceKind, speed: number): number {
    if (this.water === 0) return 1;
    const { floatStart, floatFull, floatGrip } = this.options;
    const wet = this.options[WET[surface]];
    const floating = MathUtils.smoothstep(
      Math.abs(speed) * 3.6,
      floatStart,
      Math.max(floatStart + 1, floatFull),
    );
    // Only deep water carries a car
    const left = wet * (1 - floating * this.water * (1 - floatGrip));
    return 1 - this.water * (1 - left);
  }

  /** @param seconds - of real time */
  step(seconds: number): void {
    const { options, air, conditions } = this;
    const { dayMinutes } = options;
    if (!this.clockOn) this.hour = options.dayHour;
    else if (dayMinutes > 0)
      this.hour = (this.hour + (seconds * HOURS) / (dayMinutes * 60)) % HOURS;
    this.cloudTime += seconds;
    cloudsAt(this.cloudTime, options, this.clouds);

    this.change(seconds);
    const wanted = AIR[this.now];
    const most = seconds / options.turnTime;
    air.clouds = towards(air.clouds, wanted.clouds, most);
    air.rain = towards(air.rain, wanted.rain, most);
    air.fog = towards(air.fog, wanted.fog, most);
    const { wetTime, dryTime } = options;
    this.water = towards(
      this.water,
      air.rain,
      seconds / (air.rain > this.water ? wetTime : dryTime),
    );

    const height = heightOf(sunAt(this.hour, options, this.sun));
    this.dark = MathUtils.smoothstep(-height, -2, options.twilight);
    const need = Math.max(this.dark, air.rain, air.fog);
    this.lampsNeeded = need > (this.lampsNeeded ? LAMPS.off : LAMPS.on);

    conditions.speed =
      MathUtils.lerp(1, options.rainSpeed, air.rain) *
      MathUtils.lerp(1, options.fogSpeed, air.fog) *
      MathUtils.lerp(1, options.nightSpeed, this.dark);
    conditions.headway = MathUtils.lerp(
      1,
      options.rainHeadway,
      Math.max(this.water, air.fog),
    );
    conditions.grip = MathUtils.lerp(1, options.wetAsphalt, this.water);
  }

  private change(seconds: number): void {
    if (this.asked !== WeatherChoice.Changing) return;
    this.sinceChange += seconds;
    if (this.sinceChange < this.options.changeTime * 60) return;
    this.sinceChange = 0;
    const others = LOT.filter((kind) => kind !== this.kind);
    this.kind = others[Math.floor(this.random() * others.length)];
  }
}
