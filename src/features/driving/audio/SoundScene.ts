import { SurfaceKind } from "@/features/driving/sim";

import { CLICK_OUTSIDE, FOLLOW, IMPACT, OPEN_AIR } from "./constants";
import { EngineVoice } from "./EngineVoice";
import { Horns } from "./Horns";
import {
  engineVolume,
  impactVolume,
  roadVolume,
  sprayVolume,
  squeal,
  windVolume,
} from "./levels";
import type { Recordings } from "./Recordings";
import { Siren } from "./Siren";
import { TrafficSound } from "./TrafficSound";
import type { SoundFrame } from "./types";
import { Voice } from "./Voice";

/** Everything that is heard while driving. It reads the simulation, like the 3D view */
export class SoundScene {
  private readonly context: BaseAudioContext;
  private readonly recordings: Recordings;
  /** Volume of everything */
  private readonly master: GainNode;
  /** What reaches the driver through the body of the car */
  private readonly outside: BiquadFilterNode;
  private readonly cabin: GainNode;
  private readonly engine: EngineVoice;
  private readonly squeal: Voice;
  private readonly road: Voice;
  private readonly roadTone: BiquadFilterNode;
  private readonly wind: Voice;
  private readonly spray: Voice;
  private readonly rain: Voice;
  private readonly traffic: TrafficSound;
  private readonly siren: Siren;
  private readonly horns: Horns;
  private arrowsOn = false;
  private sinceImpact = 0;
  private lastVelocity: { x: number; y: number; z: number } | undefined;

  constructor(context: BaseAudioContext, recordings: Recordings) {
    this.context = context;
    this.recordings = recordings;
    this.master = new GainNode(context, { gain: 0 });
    // Loud moments are squeezed instead of distorted
    const limiter = new DynamicsCompressorNode(context, {
      threshold: -14,
      knee: 10,
      ratio: 8,
      attack: 0.004,
      release: 0.2,
    });
    this.master.connect(limiter).connect(context.destination);
    this.cabin = new GainNode(context);
    this.cabin.connect(this.master);
    this.outside = new BiquadFilterNode(context, {
      type: "lowpass",
      frequency: OPEN_AIR,
      Q: 0.4,
    });
    this.outside.connect(this.cabin);

    this.engine = new EngineVoice(context, recordings, this.outside);
    this.squeal = new Voice(context, recordings.squeal, this.outside);
    this.roadTone = new BiquadFilterNode(context, { type: "lowpass" });
    this.roadTone.connect(this.outside);
    this.road = new Voice(context, recordings.noise, this.roadTone);
    const windTone = new BiquadFilterNode(context, {
      type: "bandpass",
      frequency: 420,
      Q: 0.5,
    });
    windTone.connect(this.outside);
    this.wind = new Voice(context, recordings.noise, windTone);
    // Water hisses, and dry asphalt rumbles
    const sprayTone = new BiquadFilterNode(context, {
      type: "bandpass",
      frequency: 2600,
      Q: 0.4,
    });
    sprayTone.connect(this.outside);
    this.spray = new Voice(context, recordings.noise, sprayTone);
    const rainTone = new BiquadFilterNode(context, {
      type: "highpass",
      frequency: 900,
    });
    // On the roof over the driver, so the car does not keep it out
    rainTone.connect(this.cabin);
    this.rain = new Voice(context, recordings.rain, rainTone);
    this.traffic = new TrafficSound(context, recordings, this.outside);
    this.siren = new Siren(context, recordings, this.outside);
    this.horns = new Horns(context, recordings, this.outside);
  }

  /** @param frame - what happens now */
  update(frame: SoundFrame): void {
    const { sim, throttle, limiterRpm, listener, options } = frame;
    const { vehicle, carPose, place } = sim;
    const { inside } = listener;
    const { position } = carPose;
    const { currentTime } = this.context;
    const speed = vehicle.forwardSpeed;
    const surface = place.surfaceAt(position.x, position.z);

    this.master.gain.setTargetAtTime(options.volume, currentTime, FOLLOW.noise);
    this.outside.frequency.setTargetAtTime(
      inside ? options.cabinTone : OPEN_AIR,
      currentTime,
      FOLLOW.cabin,
    );
    this.cabin.gain.setTargetAtTime(
      inside ? options.cabinVolume : 1,
      currentTime,
      FOLLOW.cabin,
    );

    const { rpm } = vehicle.powertrain;
    const load = rpm < limiterRpm ? throttle : 0;
    this.engine.set(
      rpm,
      load,
      engineVolume(rpm, load) * options.engine,
      1,
      FOLLOW.engine,
    );
    const sliding = squeal(vehicle.wheels, speed, surface, options);
    this.squeal.set(
      sliding * 0.8 * options.tires,
      0.88 + sliding * 0.2,
      FOLLOW.noise,
    );
    this.road.set(
      roadVolume(speed, surface) * 0.7 * options.road,
      1,
      FOLLOW.noise,
    );
    this.roadTone.frequency.setTargetAtTime(
      surface === SurfaceKind.Grass ? 260 : 380 + Math.abs(speed) * 7,
      currentTime,
      FOLLOW.noise,
    );
    this.wind.set(
      windVolume(speed) * 0.6 * options.wind,
      1 + Math.abs(speed) / 90,
      FOLLOW.noise,
    );
    const { water, air } = sim.weather;
    this.spray.set(
      sprayVolume(speed, water) * 0.45 * options.rain,
      1,
      FOLLOW.noise,
    );
    this.rain.set(
      air.rain * (inside ? 0.3 : 0.2) * options.rain,
      1,
      FOLLOW.noise,
    );
    this.traffic.update(frame);
    this.siren.update(frame);
    this.horns.update(frame);
    this.clickArrows(frame);
    this.hit(frame);
  }

  /** The car was moved: that is not a hit */
  reset(): void {
    this.lastVelocity = undefined;
  }

  /** @param follow - time to go silent (s) */
  silence(follow: number): void {
    this.master.gain.setTargetAtTime(0, this.context.currentTime, follow);
  }

  private clickArrows({ sim, listener, options }: SoundFrame): void {
    const { left, right } = sim.signals.lit;
    const on = left || right;
    if (on === this.arrowsOn) return;
    this.arrowsOn = on;
    const { clickOn, clickOff } = this.recordings;
    this.play(
      on ? clickOn : clickOff,
      options.signals * (listener.inside ? 0.5 : 0.5 * CLICK_OUTSIDE),
      this.master,
    );
  }

  private hit({ sim, options, elapsed }: SoundFrame): void {
    const { x, y, z } = sim.vehicle.body.linvel();
    const last = this.lastVelocity ?? { x, y, z };
    this.lastVelocity = { x, y, z };
    this.sinceImpact += elapsed;
    const change = Math.hypot(x - last.x, y - last.y, z - last.z);
    const volume = impactVolume(change, elapsed);
    if (volume === 0 || this.sinceImpact < IMPACT.wait) return;
    this.sinceImpact = 0;
    this.play(this.recordings.thud, volume * options.impacts, this.cabin);
  }

  private play(buffer: AudioBuffer, volume: number, output: AudioNode): void {
    if (volume <= 0) return;
    const source = new AudioBufferSourceNode(this.context, { buffer });
    source
      .connect(new GainNode(this.context, { gain: volume }))
      .connect(output);
    source.start();
  }
}
