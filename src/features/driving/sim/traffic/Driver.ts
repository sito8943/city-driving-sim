import {
  DriverLevel,
  levelFor,
  type DriverLevels,
  type LevelOptions,
} from "./levels";
import { HumanError } from "./HumanError";
import type { Conditions } from "@/features/driving/sim/weather";
import type { TrafficOptions } from "./options";

type DriverRules = Readonly<DriverLevels> & {
  traffic: Readonly<TrafficOptions>;
  /** What the weather does to everybody */
  conditions: Readonly<Conditions>;
};

/** What a driver wanted some time ago (m/s2) */
type Thought = { wanted: number; age: number };

/** Habits of one person: the numbers of traffic, as changed by its level */
export class Driver {
  /** From the slowest driver of its level to the fastest, 0 to 1 */
  private readonly temper: number;
  private readonly lot: number;
  private readonly rules: DriverRules;
  /** Looked up every time the driver thinks: it is asked for all the time */
  level: DriverLevel;
  /** How it strays from its line */
  readonly error: HumanError;
  /** A police officer, who drives well */
  officer = false;
  /** Share of the normal speed: more behind somebody who flees */
  hurry = 1;
  /** Drives like anybody else for a while, after a fine (s) */
  calm = 0;
  private thoughts: Thought[] = [];
  private hesitated = 0;

  /**
   * @param rules - read all the time, so later changes count
   * @param lot - decides its level, 0 to 1
   * @param temper - from the slowest to the fastest, 0 to 1
   */
  constructor(rules: DriverRules, lot: number, temper: number) {
    this.rules = rules;
    this.lot = lot;
    this.temper = temper;
    this.level = levelFor(lot, rules);
    this.error = new HumanError(() => this.habits, (lot * 7 + temper) % 1);
  }

  get habits(): Readonly<LevelOptions> {
    return this.rules[this.level];
  }

  /** Share of the speed limit this driver likes */
  get haste(): number {
    const { slowestDriver, fastestDriver } = this.rules.traffic;
    return (
      (slowestDriver + this.temper * (fastestDriver - slowestDriver)) *
      this.habits.speed *
      this.rules.conditions.speed *
      this.hurry
    );
  }

  get accelerate(): number {
    return this.rules.traffic.accelerate * this.habits.accelerate * this.hurry;
  }

  get brake(): number {
    return this.rules.traffic.brake * this.habits.brake * this.grip;
  }

  get turnBrake(): number {
    return this.rules.traffic.turnBrake * this.habits.brake * this.grip;
  }

  /** Hardest braking the road allows (m/s2) */
  get panic(): number {
    return this.rules.traffic.panic * this.grip;
  }

  get pedal(): number {
    return this.rules.traffic.pedal * this.habits.pedal;
  }

  get cornering(): number {
    const { cornering } = this.rules.traffic;
    return cornering * this.habits.cornering * this.hurry * this.grip;
  }

  get headway(): number {
    const { traffic, conditions } = this.rules;
    return (
      (traffic.headway * this.habits.headway * conditions.headway) / this.hurry
    );
  }

  get lineHeadway(): number {
    return this.rules.traffic.lineHeadway * this.habits.headway;
  }

  /** Time behind somebody who does not go, before it honks (s) */
  get patience(): number {
    return this.habits.patience * (1.3 - 0.6 * this.temper);
  }

  /** Could go, but has not noticed yet */
  get hesitates(): boolean {
    return this.hesitated > 0;
  }

  get yieldTime(): number {
    return this.rules.traffic.yieldTime * this.habits.yieldTime;
  }

  get stopTime(): number {
    return this.rules.traffic.stopTime * this.habits.stopTime;
  }

  /**
   * From what would be right now to what this person does: some notice it
   * late, and some take their time to get going
   * @param wanted - right acceleration (m/s2)
   * @param standing - the car does not move
   * @param seconds - since the last time
   * @returns acceleration the driver asks for (m/s2)
   */
  decide(wanted: number, standing: boolean, seconds: number): number {
    this.calm = Math.max(0, this.calm - seconds);
    this.level = this.levelNow();
    const noticed = this.notice(wanted, seconds);
    if (!standing || noticed <= 0) {
      this.hesitated = 0;
      return noticed;
    }
    this.hesitated += seconds;
    return this.hesitated > this.habits.hesitation ? noticed : 0;
  }

  /** Somebody honks at it: no more dreaming */
  hearHorn(): void {
    if (this.hesitates) this.hesitated = Infinity;
  }

  /** In another place: nothing of before counts */
  forget(): void {
    this.thoughts = [];
    this.hesitated = 0;
    this.error.forget();
  }

  private get grip(): number {
    return this.rules.conditions.grip;
  }

  private levelNow(): DriverLevel {
    if (this.officer) return DriverLevel.Skilled;
    return this.calm > 0 ? DriverLevel.Normal : levelFor(this.lot, this.rules);
  }

  private notice(wanted: number, seconds: number): number {
    const { reaction } = this.habits;
    for (const thought of this.thoughts) thought.age += seconds;
    this.thoughts.push({ wanted, age: 0 });
    while (this.thoughts.length > 1 && this.thoughts[1].age >= reaction)
      this.thoughts.shift();
    const late = this.thoughts[0].wanted;
    return wanted < -this.brake ? Math.min(wanted, late) : late;
  }
}
