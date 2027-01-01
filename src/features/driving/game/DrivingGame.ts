import RAPIER from "@dimforge/rapier3d-compat";

import { DriverCommand, InputManager } from "@/features/driving/input";
import { SceneRenderer } from "@/features/driving/render";
import {
  DrivingSim,
  type CarSetup,
  type DriverInput,
} from "@/features/driving/sim";

import { IDLE_TELEMETRY, TELEMETRY_INTERVAL } from "./constants";
import type { GameHandlers, GameOptions, Telemetry } from "./types";

/** Runs input, physics and drawing. React only sees the telemetry */
export class DrivingGame {
  private readonly sim: DrivingSim;
  private readonly renderer: SceneRenderer;
  private readonly input: InputManager;
  private readonly handlers: GameHandlers;
  private readonly resizeObserver: ResizeObserver;
  private readonly listeners = new Set<() => void>();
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

  private constructor({ canvas, setup, ...handlers }: GameOptions) {
    this.handlers = handlers;
    this.sim = new DrivingSim(RAPIER, setup);
    this.renderer = new SceneRenderer(canvas, this.sim);
    this.input = new InputManager(this.onCommand);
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
      case DriverCommand.Pause:
        this.handlers.onPause();
        break;
    }
  };

  private shift(direction: 1 | -1): void {
    const { powertrain, setup, forwardSpeed } = this.sim.vehicle;
    powertrain.shift(direction, setup.gearbox, forwardSpeed);
  }

  private readonly onFrame = (time: number): void => {
    this.frame = requestAnimationFrame(this.onFrame);
    const elapsed = Math.min(
      0.1,
      Math.max(0, (time - (this.lastTime || time)) / 1000),
    );
    this.lastTime = time;
    const input = this.input.read(elapsed);
    if (!this.paused) this.sim.advance(elapsed, input);
    this.renderer.render(this.sim, input.brake > 0.02, elapsed);

    this.sinceTelemetry += elapsed;
    if (this.paused || this.sinceTelemetry < TELEMETRY_INTERVAL) return;
    this.sinceTelemetry = 0;
    this.telemetry = this.readTelemetry(input);
    for (const listener of this.listeners) listener();
  };

  private readTelemetry(input: DriverInput): Telemetry {
    const { vehicle } = this.sim;
    return {
      speed: Math.abs(vehicle.forwardSpeed) * 3.6,
      rpm: vehicle.powertrain.rpm,
      gear: vehicle.powertrain.gear,
      throttle: input.throttle,
      brake: input.brake,
      handbrake: input.handbrake > 0.1,
      abs: vehicle.absActive,
      tractionControl: vehicle.tractionActive,
      lateralG: vehicle.acceleration.left,
      forwardG: vehicle.acceleration.forward,
      wheels: vehicle.wheels.map(({ load, slide }) => ({ load, slide })),
    };
  }
}
