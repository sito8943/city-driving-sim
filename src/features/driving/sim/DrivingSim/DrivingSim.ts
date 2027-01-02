import type RAPIER from "@dimforge/rapier3d-compat";

import { City } from "@/features/driving/sim/city";
import { Beam, Headlights } from "@/features/driving/sim/headlights";
import { Police, type DriveSummary } from "@/features/driving/sim/police";
import type { DrivingPlace, Solid } from "@/features/driving/sim/place";
import {
  createPose,
  follow,
  type TrackedPose,
} from "@/features/driving/sim/pose";
import { CONE } from "@/features/driving/sim/track";
import {
  QUIET_SIM,
  SIM_OPTIONS,
  type SimOptions,
} from "@/features/driving/sim/options";
import { createSurfaceLookup } from "@/features/driving/sim/surface";
import { Traffic } from "@/features/driving/sim/traffic";
import { TurnSignals } from "@/features/driving/sim/turnSignals";
import { Weather, type WeatherChoice } from "@/features/driving/sim/weather";
import {
  Vehicle,
  type CarSetup,
  type DriverInput,
} from "@/features/driving/sim/vehicle";

import { MAX_FRAME, STEP } from "./constants";

/** Place, cones and car in one physics world. No drawing, so tests can run it */
export class DrivingSim<P extends DrivingPlace = DrivingPlace> {
  readonly place: P;
  readonly vehicle: Vehicle;
  readonly signals: TurnSignals;
  readonly headlights = new Headlights();
  readonly weather: Weather;
  /** The player presses it */
  horn = false;
  readonly carPose = createPose();
  readonly conePoses: TrackedPose[];
  /** Only in the city */
  readonly traffic: Traffic | undefined;
  /** Only in the city */
  readonly police: Police | undefined;
  /** Progress between the last two physics steps, 0 to 1 */
  blend = 0;

  /** Shared with every part, which reads it while it runs */
  private readonly options: SimOptions;
  private readonly world: RAPIER.World;
  private readonly coneBodies: RAPIER.RigidBody[];
  private pending = 0;
  /** Since the drive began */
  private readonly trip = { seconds: 0, meters: 0, topKmh: 0 };

  /**
   * @param rapier - initialized Rapier module (`await RAPIER.init()` first)
   * @param setup - car setup
   * @param place - where to drive
   * @param options - how everything behaves. An empty city by default
   */
  constructor(
    rapier: typeof RAPIER,
    setup: CarSetup,
    place: P,
    options: Readonly<SimOptions> = QUIET_SIM,
  ) {
    this.place = place;
    this.options = structuredClone(options);
    const { car, surfaces, turnSignals, trafficLights } = this.options;
    if (place instanceof City) place.lights = trafficLights;
    this.signals = new TurnSignals(turnSignals);
    this.weather = new Weather(this.options.weather);
    this.world = new rapier.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = STEP;
    this.buildGround(rapier);
    this.coneBodies = this.place.cones.map(() => this.createCone(rapier));
    this.conePoses = this.place.cones.map(createPose);
    this.vehicle = new Vehicle(
      rapier,
      this.world,
      createSurfaceLookup(this.place.surfaceAt, surfaces, (kind) =>
        this.weather.gripOn(kind, this.vehicle.forwardSpeed),
      ),
      this.place.spawn,
      car,
    );
    this.vehicle.applySetup(setup);
    this.traffic =
      place instanceof City
        ? new Traffic(rapier, this.world, place, this.vehicle.body, {
            ...this.options,
            conditions: this.weather.conditions,
          })
        : undefined;
    this.police =
      place instanceof City && this.traffic
        ? new Police(
            place,
            this.traffic,
            this.options.police,
            this.options.rules,
          )
        : undefined;
    // Ray casts only see colliders after one world step
    this.world.step();
    this.reset();
  }

  /**
   * Changes how things behave while they go on
   * @param options - replaces all the values of before
   */
  configure(options: Readonly<SimOptions>): void {
    for (const name of Object.keys(SIM_OPTIONS) as Array<keyof SimOptions>)
      Object.assign(this.options[name], options[name]);
    this.vehicle.refit();
    this.traffic?.fill();
  }

  /**
   * Comes at once, and not little by little
   * @param weather - nothing happens to the one that is there already
   * @param hour - of the day, 0 to 24
   */
  setSky(weather: WeatherChoice, hour: number): void {
    if (weather !== this.weather.choice) this.weather.setWeather(weather);
    this.weather.setHour(hour);
    this.headlights.follow(this.weather.lampsNeeded);
  }

  /** What happened since the drive began */
  get summary(): DriveSummary {
    return {
      ...this.trip,
      deeds: [...(this.police?.record ?? [])],
      unseen: this.police?.unseen ?? 0,
    };
  }

  /** Ends the drive. The police catch whoever they were after */
  finish(): DriveSummary {
    this.police?.surrender();
    return this.summary;
  }

  /** From the start, with nothing to pay */
  startOver(): void {
    this.reset();
    this.police?.reset();
    Object.assign(this.trip, { seconds: 0, meters: 0, topKmh: 0 });
  }

  /** Car back to the start and cones back in place. The drive goes on */
  reset(): void {
    this.police?.surrender();
    this.vehicle.reset(this.place.spawn);
    this.signals.off();
    this.traffic?.makeRoom(this.place.spawn.position);
    this.coneBodies.forEach((body, index) => {
      body.setTranslation(this.place.cones[index], true);
      body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      body.sleep();
    });
    for (const pose of this.conePoses) pose.settled = false;
    this.pending = 0;
    // Twice, so nothing is drawn sliding from the old place
    this.trackPoses();
    this.trackPoses();
  }

  /**
   * Runs as many fixed steps as the frame needs
   * @param elapsed - frame time (s)
   * @param input - driver input
   */
  advance(elapsed: number, input: DriverInput): void {
    this.pending += Math.min(elapsed, MAX_FRAME);
    while (this.pending >= STEP) {
      this.step(input);
      this.pending -= STEP;
    }
    this.blend = this.pending / STEP;
  }

  /**
   * One fixed physics step
   * @param input - driver input
   */
  step(input: DriverInput): void {
    this.place.advance(STEP);
    this.weather.step(STEP);
    this.headlights.follow(this.weather.lampsNeeded);
    this.vehicle.step(STEP, input);
    if (this.traffic) this.traffic.playerHonks = this.horn;
    this.traffic?.drive(STEP);
    this.world.step();
    this.traffic?.settle();
    if (this.police)
      this.police.unlit =
        this.weather.lampsNeeded && this.headlights.beam === Beam.Off;
    this.police?.step(STEP);
    this.trip.seconds += STEP;
    const speed = Math.abs(this.vehicle.forwardSpeed);
    this.trip.meters += speed * STEP;
    this.trip.topKmh = Math.max(this.trip.topKmh, speed * 3.6);
    const { body, forwardSpeed, steerAngle } = this.vehicle;
    this.signals.advance(STEP, {
      yawRate: body.angvel().y,
      forwardSpeed,
      steerAngle,
    });
    this.trackPoses();
  }

  dispose(): void {
    this.world.free();
  }

  private trackPoses(): void {
    follow(this.carPose, this.vehicle.body);
    this.coneBodies.forEach((body, index) =>
      follow(this.conePoses[index], body),
    );
  }

  private buildGround(rapier: typeof RAPIER): void {
    const reach = this.place.groundReach;
    this.world.createCollider(
      rapier.ColliderDesc.cuboid(reach, 1, reach)
        .setTranslation(0, -1, 0)
        .setFriction(0.7),
    );
    const still = { x: 0, y: 0, z: 0, w: 1 };
    this.createCompound(
      rapier,
      this.place.hulls.map((corners) => {
        const hull = rapier.ColliderDesc.convexHull(corners);
        if (!hull) throw new Error("Hull corners are not a valid solid");
        return { shape: hull.shape, position: still, rotation: still };
      }),
    );
    const materials = new Map<string, Solid[]>();
    for (const solid of this.place.solids) {
      const material = `${solid.friction} ${solid.restitution}`;
      const same = materials.get(material) ?? [];
      same.push(solid);
      materials.set(material, same);
    }
    for (const solids of materials.values()) {
      const [{ friction, restitution }] = solids;
      this.createCompound(
        rapier,
        solids.map(({ x, y, z, yaw, size: [width, height, length] }) => ({
          shape: new rapier.Cuboid(width / 2, height / 2, length / 2),
          position: { x, y, z },
          rotation: { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
        })),
        friction,
        restitution,
      );
    }
  }

  /** The engine looks at every collider in each step: thousands cost too much */
  private createCompound(
    rapier: typeof RAPIER,
    parts: ReadonlyArray<{
      shape: RAPIER.Shape;
      position: RAPIER.Vector;
      rotation: RAPIER.Rotation;
    }>,
    friction = 0.5,
    restitution = 0,
  ): void {
    if (parts.length === 0) return;
    this.world.createCollider(
      rapier.ColliderDesc.compound(
        parts.map(({ shape }) => shape),
        parts.map(({ position }) => position),
        parts.map(({ rotation }) => rotation),
      )
        .setFriction(friction)
        .setRestitution(restitution),
    );
  }

  private createCone(rapier: typeof RAPIER): RAPIER.RigidBody {
    const body = this.world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setLinearDamping(0.3)
        .setAngularDamping(0.8),
    );
    this.world.createCollider(
      rapier.ColliderDesc.cylinder(CONE.height / 2, CONE.radius)
        .setMass(CONE.mass)
        .setFriction(0.8),
      body,
    );
    return body;
  }
}
