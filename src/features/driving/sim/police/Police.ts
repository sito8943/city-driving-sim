import type { City } from "@/features/driving/sim/city";
import {
  Offense,
  RuleWatch,
  type Deed,
  type RuleOptions,
} from "@/features/driving/sim/rules";
import type { Traffic } from "@/features/driving/sim/traffic";

import { Beat } from "./Beat";
import type { PoliceOptions } from "./options";
import { Patrols } from "./Patrols";
import { Sight } from "./Sight";
import { PoliceStatus, type Outcome, type PoliceReport } from "./types";

/** They look around this often (s) */
const LOOK = 0.05;

/** Slower than this the player has stopped (m/s) */
const STANDING = 0.7;

/** Faster than this it drives on (m/s), with them closer than this (m) */
const FLEEING = { speed: 4, distance: 60 } as const;

/** A chase is seen from farther away than a mistake */
const ALERT = 1.5;

/** The dashboard tells how a chase ended for this long (s) */
const NEWS = 6;

type Chase = {
  /** What they have seen: only this counts */
  seen: Set<Deed>;
  unseenFor: number;
  standing: number;
  fleeing: number;
};

/** Watches the player, and goes after it when somebody sees a broken rule */
export class Police {
  /** What the player has to pay for at the end */
  readonly record: Deed[] = [];
  /** Off: rules are still counted, but nobody minds */
  enabled = true;
  /** The player drives without lights when they are needed */
  unlit = false;
  readonly patrols: Patrols;
  private readonly beat: Beat;
  private readonly rules: RuleWatch;
  private readonly traffic: Traffic;
  private readonly sight: Sight;
  private readonly options: Readonly<PoliceOptions>;
  private chase: Chase | undefined;
  private outcome: Outcome | undefined;
  private pending = 0;

  constructor(
    city: City,
    traffic: Traffic,
    options: Readonly<PoliceOptions>,
    rules: Readonly<RuleOptions>,
  ) {
    this.traffic = traffic;
    this.options = options;
    this.sight = new Sight(city.buildings);
    this.rules = new RuleWatch(city, rules);
    this.patrols = new Patrols(traffic, this.sight, options);
    this.beat = new Beat(traffic, this.sight, options);
  }

  get report(): PoliceReport {
    const { chase, outcome } = this;
    return {
      status: chase ? PoliceStatus.Chase : PoliceStatus.Calm,
      lost: chase ? Math.min(1, chase.unseenFor / this.options.escapeTime) : 0,
      outcome:
        outcome && outcome.age < NEWS
          ? { kind: outcome.kind, count: outcome.deeds.length }
          : undefined,
    };
  }

  /** Rules broken without paying for them, so far */
  get unseen(): number {
    return Math.max(0, this.rules.count - this.record.length);
  }

  /** A new drive, with nothing to pay */
  reset(): void {
    this.endChase();
    this.patrols.dropAll();
    this.rules.reset();
    this.beat.reset();
    this.record.length = 0;
    this.outcome = undefined;
  }

  /** The player leaves the road. In the middle of a chase, that is being caught */
  surrender(): void {
    if (this.chase) this.catch(this.chase);
  }

  /** @param seconds - since the last time, after the physics step */
  step(seconds: number): void {
    this.pending += seconds;
    if (this.pending < LOOK) return;
    const passed = this.pending;
    this.pending = 0;
    const { player } = this.traffic;
    this.rules.watch(
      passed,
      { position: player, velocity: player.velocity, unlit: this.unlit },
      this.traffic.takeHits(),
    );
    if (this.outcome) this.outcome.age += passed;
    if (!this.enabled) {
      this.endChase();
      this.patrols.dropAll();
      return;
    }
    this.look();
    if (this.chase) this.pursue(this.chase, passed);
    this.patrols.step(passed);
    if (!this.chase) this.beat.step(passed);
  }

  private get isSeen(): boolean {
    const { sight, mirrorSight } = this.options;
    const { officers, player } = this.traffic;
    const reach = sight * ALERT;
    return officers.some((officer) =>
      officer.duty === player
        ? this.sight.sees(officer, player, reach)
        : this.sight.sees(officer, player, sight, mirrorSight),
    );
  }

  /** Starts a chase, or adds to it, for what somebody sees now */
  private look(): void {
    const fresh = [...this.rules.active].filter(
      (deed) => !this.record.includes(deed) && !this.chase?.seen.has(deed),
    );
    if (fresh.length === 0 || !this.isSeen) return;
    this.chase ??= {
      seen: new Set(),
      unseenFor: 0,
      standing: 0,
      fleeing: 0,
    };
    for (const deed of fresh) this.chase.seen.add(deed);
  }

  private pursue(chase: Chase, seconds: number): void {
    const { call, catchDistance, catchTime, escapeTime, fleeTime } =
      this.options;
    const { officers, player } = this.traffic;
    const near = officers
      .map((officer) => ({
        officer,
        away: Math.hypot(officer.x - player.x, officer.z - player.z),
      }))
      .filter(({ away }) => away < call);
    for (const { officer } of near) {
      if (officer.duty === player) continue;
      this.patrols.drop(officer);
      this.traffic.chase(officer, player);
    }

    const isSeen = this.isSeen;
    const speed = Math.hypot(player.velocity.x, player.velocity.z);
    const closest = Math.min(...near.map(({ away }) => away));
    chase.unseenFor = isSeen ? 0 : chase.unseenFor + seconds;
    chase.standing =
      isSeen && speed < STANDING && closest < catchDistance
        ? chase.standing + seconds
        : 0;
    if (isSeen && speed > FLEEING.speed && closest < FLEEING.distance)
      chase.fleeing += seconds;
    if (chase.fleeing > fleeTime && ![...chase.seen].some(isFlight)) {
      const flight: Deed = { kind: Offense.Flight };
      this.rules.commit(flight);
      chase.seen.add(flight);
    }

    if (chase.standing >= catchTime) this.catch(chase);
    else if (chase.unseenFor >= escapeTime) {
      this.outcome = { kind: "escaped", deeds: [...chase.seen], age: 0 };
      this.endChase();
    }
  }

  private catch({ seen }: Chase): void {
    this.record.push(...seen);
    this.outcome = { kind: "caught", deeds: [...seen], age: 0 };
    this.endChase();
  }

  private endChase(): void {
    if (!this.chase) return;
    this.chase = undefined;
    const { cars, player } = this.traffic;
    for (const car of cars) if (car.duty === player) this.traffic.release(car);
  }
}

const isFlight = ({ kind }: Deed) => kind === Offense.Flight;
