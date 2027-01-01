import RAPIER from "@dimforge/rapier3d-compat";
import { Vector3 } from "three";

import { STOCK_FLAGS, type CarFlags } from "@/features/driving/flags";
import {
  DriverCommand,
  InputManager,
  ReverseAssist,
} from "@/features/driving/input";
import { SceneRenderer } from "@/features/driving/render";
import {
  createPlace,
  DrivingSim,
  TurnSignal,
  type CarSetup,
  type DriverInput,
} from "@/features/driving/sim";

import { DriveRecorder } from "./DriveRecorder";
import {
  IDLE_TELEMETRY,
  SPEED_TOLERANCE,
  TELEMETRY_INTERVAL,
  TRAFFIC,
} from "./constants";
import type { GameHandlers, GameOptions, Telemetry } from "./types";

/** Runs input, physics and drawing. React only sees the telemetry */
export class DrivingGame {
  private readonly sim: DrivingSim;
  private readonly renderer: SceneRenderer;
  private readonly input: InputManager;
  private readonly reverseAssist = new ReverseAssist();
  private readonly handlers: GameHandlers;
  /** Development only: there is no server to keep the log otherwise */
  private readonly recorder = import.meta.env.DEV
    ? new DriveRecorder()
    : undefined;
  private readonly resizeObserver: ResizeObserver;
  private readonly listeners = new Set<() => void>();
  private readonly heading = new Vector3();
  private flags = STOCK_FLAGS;
  private telemetry = IDLE_TELEMETRY;
  private frame = 0;
  private lastTime = 0;
  private sinceTelemetry = 0;
  private paused = false;

  /**
   * Loads the physics engine and starts the game
   * @param options - canvas, setup and page handlers
   * @returns the running game
   */
  static async start(options: GameOptions): Promise<DrivingGame> {
    await RAPIER.init();
    return new DrivingGame(options);
  }

  private constructor({ canvas, setup, place, ...handlers }: GameOptions) {
    this.handlers = handlers;
    this.sim = new DrivingSim(RAPIER, setup, createPlace(place), TRAFFIC);
    this.renderer = new SceneRenderer(canvas, this.sim);
    this.input = new InputManager(this.onCommand, (key, down) =>
      this.recorder?.add("key", { key, down }),
    );
    this.resizeObserver = new ResizeObserver(() =>
      this.renderer.resize(canvas.clientWidth, canvas.clientHeight),
    );
    this.resizeObserver.observe(canvas);
    this.renderer.resize(canvas.clientWidth, canvas.clientHeight);
    this.frame = requestAnimationFrame(this.onFrame);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.input.dispose();
    this.recorder?.dispose();
    this.renderer.dispose();
    this.sim.dispose();
    this.listeners.clear();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getTelemetry = (): Telemetry => this.telemetry;

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.input.enabled = !paused;
    if (paused) this.input.release();
  }

  applySetup(setup: CarSetup): void {
    this.sim.vehicle.applySetup(setup);
  }

  /** Switches parts of the car while it drives */
  applyFlags(flags: CarFlags): void {
    this.flags = flags;
    this.sim.vehicle.features = flags.features;
    this.sim.vehicle.tuning = flags.tuning;
    const { traffic } = this.sim;
    if (traffic) {
      traffic.carsEnabled = flags.features.traffic;
      traffic.peopleEnabled = flags.features.pedestrians;
    }
    if (!flags.features.turnSignals) this.sim.signals.off();
    this.recorder?.add("flags", flags);
  }

  reset(): void {
    this.sim.reset();
    this.renderer.reset();
  }

  nextCamera(): void {
    this.renderer.chaseCamera.next();
  }

  private readonly onCommand = (command: DriverCommand): void => {
    switch (command) {
      case DriverCommand.ShiftUp:
        this.shift(1);
        break;
      case DriverCommand.ShiftDown:
        this.shift(-1);
        break;
      case DriverCommand.Reset:
        this.reset();
        break;
      case DriverCommand.Camera:
        this.nextCamera();
        break;
      case DriverCommand.Tuning:
        this.handlers.onToggleTuning();
        break;
      case DriverCommand.SignalLeft:
        this.signal(TurnSignal.Left);
        break;
      case DriverCommand.SignalRight:
        this.signal(TurnSignal.Right);
        break;
      case DriverCommand.Hazard:
        this.signal(TurnSignal.Hazard);
        break;
      case DriverCommand.Pause:
        this.handlers.onPause();
        break;
    }
  };

  private shift(direction: 1 | -1): void {
    const { powertrain, setup, forwardSpeed } = this.sim.vehicle;
    powertrain.shift(direction, setup.gearbox, forwardSpeed);
  }

  private signal(side: Exclude<TurnSignal, "off">): void {
    if (this.flags.features.turnSignals) this.sim.signals.toggle(side);
  }

  private readonly onFrame = (time: number): void => {
    this.frame = requestAnimationFrame(this.onFrame);
    const elapsed = Math.min(
      0.1,
      Math.max(0, (time - (this.lastTime || time)) / 1000),
    );
    this.lastTime = time;
    const pressed = this.input.read(elapsed);
    const input = this.flags.features.reverseOnBrake
      ? this.reverseAssist.apply(pressed, this.sim.vehicle)
      : pressed;
    if (!this.paused) this.sim.advance(elapsed, input);
    this.renderer.render(this.sim, {
      braking: input.brake > 0.02,
      elapsed,
      readings: this.telemetry,
      mirrors: this.flags.features.mirrors,
    });

    this.sinceTelemetry += elapsed;
    if (this.paused || this.sinceTelemetry < TELEMETRY_INTERVAL) return;
    this.sinceTelemetry = 0;
    this.telemetry = this.readTelemetry(input);
    this.record(input);
    for (const listener of this.listeners) listener();
  };

  private record(input: DriverInput): void {
    const { vehicle, carPose, place } = this.sim;
    const { x, z } = carPose.position;
    this.recorder?.add("state", {
      ...this.telemetry,
      steer: input.steer,
      steerAngle: (vehicle.steerAngle * 180) / Math.PI,
      yawRate: (vehicle.body.angvel().y * 180) / Math.PI,
      x,
      z,
      surface: place.surfaceAt(x, z).kind,
      fromCenter: Math.min(999, place.distanceToCenter(x, z)),
      place: place.id,
      setup: vehicle.setup,
    });
  }

  private readTelemetry(input: DriverInput): Telemetry {
    const { vehicle, carPose, place, signals } = this.sim;
    this.heading.set(0, 0, 1).applyQuaternion(carPose.rotation);
    const speed = Math.abs(vehicle.forwardSpeed) * 3.6;
    const notice = this.flags.features.signAlert
      ? place.noticeAt(carPose.position, this.heading)
      : undefined;
    return {
      speed,
      rpm: vehicle.powertrain.rpm,
      gear: vehicle.powertrain.gear,
      throttle: input.throttle,
      brake: input.brake,
      handbrake: input.handbrake > 0.1,
      abs: vehicle.absActive,
      tractionControl: vehicle.tractionActive,
      stability: vehicle.stabilityActive,
      signal: signals.active,
      arrows: signals.lit,
      notice,
      tooFast: !!notice && speed > notice.kmh + SPEED_TOLERANCE,
      inside: this.renderer.chaseCamera.inside,
      lateralG: vehicle.acceleration.left,
      forwardG: vehicle.acceleration.forward,
      held: this.input.heldActions,
      wheels: vehicle.wheels.map(({ load, slide }) => ({ load, slide })),
    };
  }
}
