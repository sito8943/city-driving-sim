import RAPIER from "@dimforge/rapier3d-compat";
import { Vector3 } from "three";

import { GameAudio } from "@/features/driving/audio";
import { loadCity } from "@/features/driving/cities";
import type { GameConfig } from "@/features/driving/config";
import { STOCK_FLAGS, type CarFlags } from "@/features/driving/flags";
import {
  DriverCommand,
  InputManager,
  ReverseAssist,
} from "@/features/driving/input";
import { SceneRenderer } from "@/features/driving/render";
import type { Sky } from "@/features/driving/setup";
import {
  createPlace,
  DrivingSim,
  PlaceId,
  TurnSignal,
  type CarSetup,
  type CityPlan,
  type DriverInput,
  type DriveSummary,
} from "@/features/driving/sim";

import { DriveRecorder } from "./DriveRecorder";
import { BRAKE_LIGHTS, IDLE_TELEMETRY, LONGEST_FRAME } from "./constants";
import type { GameHandlers, GameOptions, Telemetry } from "./types";

/** Runs input, physics and drawing. React only sees the telemetry */
export class DrivingGame {
  private readonly sim: DrivingSim;
  private readonly renderer: SceneRenderer;
  private readonly input: InputManager;
  private readonly audio = new GameAudio();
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
  private config: Readonly<GameConfig>;
  private telemetry = IDLE_TELEMETRY;
  private frame = 0;
  private lastTime = 0;
  private sinceTelemetry = 0;
  private sinceDraw = 0;
  /** Something changed: draw the next frame even if the game is paused */
  private outdated = true;
  private paused = false;
  private soundOn = false;

  /**
   * Loads the physics engine and the city, and starts the game
   * @param options - canvas, setup and page handlers
   * @returns the running game
   */
  static async start(options: GameOptions): Promise<DrivingGame> {
    const [plan] = await Promise.all([
      options.place === PlaceId.City ? loadCity(options.city) : undefined,
      RAPIER.init(),
    ]);
    return new DrivingGame(options, plan);
  }

  private constructor(
    { canvas, setup, place, config, ...handlers }: GameOptions,
    plan: CityPlan | undefined,
  ) {
    this.handlers = handlers;
    this.config = config;
    this.sim = new DrivingSim(RAPIER, setup, createPlace(place, plan), config);
    this.renderer = new SceneRenderer(canvas, this.sim);
    this.input = new InputManager(this.onCommand, (key, down) =>
      this.recorder?.add("key", { key, down }),
    );
    const fit = () => {
      this.renderer.resize(canvas.clientWidth, canvas.clientHeight);
      this.outdated = true;
    };
    this.resizeObserver = new ResizeObserver(fit);
    this.resizeObserver.observe(canvas);
    fit();
    this.configure(config);
    this.frame = requestAnimationFrame(this.onFrame);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.input.dispose();
    this.audio.dispose();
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

  /** Hour of the day now, 0 to 24 */
  get hour(): number {
    return this.sim.weather.hour;
  }

  /** What the player chose. The clock goes on from there */
  setSky({ weather, hour }: Sky): void {
    this.sim.setSky(weather, hour);
    this.outdated = true;
    this.recorder?.add("sky", { weather, hour });
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.input.enabled = !paused;
    if (paused) this.input.release();
    this.followSound();
  }

  /** @param on - what the player chose */
  setSound(on: boolean): void {
    this.soundOn = on;
    this.followSound();
  }

  applySetup(setup: CarSetup): void {
    this.sim.vehicle.applySetup(setup);
  }

  /** Changes how everything behaves while it runs */
  configure(config: Readonly<GameConfig>): void {
    this.config = config;
    this.sim.configure(config);
    this.renderer.configure(config);
    this.input.options = config.controls;
    this.reverseAssist.options = config.controls;
    this.outdated = true;
    this.recorder?.add("config", config);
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
      traffic.hornsEnabled = flags.features.horn;
    }
    if (this.sim.police) this.sim.police.enabled = flags.features.police;
    const { weather, headlights } = this.sim;
    weather.weatherOn = flags.features.weather;
    weather.clockOn = flags.features.dayNight;
    headlights.automatic = flags.features.autoLights;
    if (!flags.features.turnSignals) this.sim.signals.off();
    this.followSound();
    this.recorder?.add("flags", flags);
  }

  reset(): void {
    this.sim.reset();
    this.renderer.reset();
    this.audio.reset();
    this.outdated = true;
  }

  /** @returns how the drive went, and what has to be paid */
  finish(): DriveSummary {
    const summary = this.sim.finish();
    this.recorder?.add("end", summary);
    return summary;
  }

  /** Another drive, from the start and with nothing to pay */
  startOver(): void {
    this.sim.startOver();
    this.reset();
  }

  nextCamera(): void {
    this.renderer.chaseCamera.next();
    this.outdated = true;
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
      case DriverCommand.Lights:
        this.sim.headlights.toggle();
        break;
      case DriverCommand.HighBeam:
        this.sim.headlights.toggleHigh();
        break;
      case DriverCommand.Sound:
        this.handlers.onToggleSound();
        break;
      case DriverCommand.Pause:
        this.handlers.onPause();
        break;
    }
  };

  private followSound(): void {
    this.audio.setPlaying(
      !this.paused && this.soundOn && this.flags.features.sound,
    );
  }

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
      LONGEST_FRAME,
      Math.max(0, (time - (this.lastTime || time)) / 1000),
    );
    this.lastTime = time;
    const pressed = this.input.read(elapsed);
    const input = this.flags.features.reverseOnBrake
      ? this.reverseAssist.apply(pressed, this.sim.vehicle)
      : pressed;
    this.sim.horn = this.input.horn && this.flags.features.horn;
    if (!this.paused) this.sim.advance(elapsed, input);
    this.draw(input, elapsed);
    const { camera, inside } = this.renderer.chaseCamera;
    this.audio.update(
      {
        sim: this.sim,
        throttle: input.throttle,
        limiterRpm: this.config.car.limiterRpm,
        options: this.config.sound,
        elapsed,
      },
      camera,
      inside,
    );

    this.sinceTelemetry += elapsed;
    if (this.paused) return;
    if (this.sinceTelemetry < 1 / this.config.dashboard.refreshRate) return;
    this.sinceTelemetry = 0;
    this.telemetry = this.readTelemetry(input);
    this.record(input);
    for (const listener of this.listeners) listener();
  };

  /** Nothing moves while paused, so a few pictures per second are enough */
  private draw(input: DriverInput, elapsed: number): void {
    this.sinceDraw += elapsed;
    const wait = this.paused ? 1 / this.config.graphics.pausedFps : 0;
    if (!this.outdated && this.sinceDraw < wait) return;
    this.sinceDraw = 0;
    this.outdated = false;
    this.renderer.render(this.sim, {
      braking: input.brake > BRAKE_LIGHTS,
      elapsed,
      fullSpeed: !this.paused,
      readings: this.telemetry,
      mirrors: this.flags.features.mirrors,
    });
  }

  private record(input: DriverInput): void {
    const { vehicle, carPose, place, weather } = this.sim;
    const { x, z } = carPose.position;
    this.recorder?.add("state", {
      ...this.telemetry,
      steer: input.steer,
      steerAngle: (vehicle.steerAngle * 180) / Math.PI,
      yawRate: (vehicle.body.angvel().y * 180) / Math.PI,
      x,
      z,
      surface: place.surfaceAt(x, z),
      fromCenter: Math.min(999, place.distanceToCenter(x, z)),
      place: place.id,
      weather: weather.now,
      water: weather.water,
      setup: vehicle.setup,
    });
  }

  private readTelemetry(input: DriverInput): Telemetry {
    const { vehicle, carPose, place, signals, headlights, weather } = this.sim;
    this.heading.set(0, 0, 1).applyQuaternion(carPose.rotation);
    const speed = Math.abs(vehicle.forwardSpeed) * 3.6;
    const notice = this.flags.features.signAlert
      ? place.noticeAt(carPose.position, this.heading)
      : undefined;
    return {
      speed,
      rpm: vehicle.powertrain.rpm,
      limiterRpm: this.config.car.limiterRpm,
      gear: vehicle.powertrain.gear,
      throttle: input.throttle,
      brake: input.brake,
      handbrake: input.handbrake > 0.1,
      abs: vehicle.absActive,
      tractionControl: vehicle.tractionActive,
      stability: vehicle.stabilityActive,
      signal: signals.active,
      arrows: signals.lit,
      beam: headlights.beam,
      hour: weather.hour,
      notice,
      tooFast:
        !!notice && speed > notice.kmh + this.config.dashboard.speedTolerance,
      police: this.sim.police?.report,
      inside: this.renderer.chaseCamera.inside,
      lateralG: vehicle.acceleration.left,
      forwardG: vehicle.acceleration.forward,
      held: this.input.heldActions,
      wheels: vehicle.wheels.map(({ load, slide }) => ({ load, slide })),
    };
  }
}
