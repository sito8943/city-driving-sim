import { Vector3, type Camera } from "three";

import { FADE } from "./constants";
import { Recordings } from "./Recordings";
import { SoundScene } from "./SoundScene";
import type { SoundFrame } from "./types";

type Sounding = { context: AudioContext; scene: SoundScene };

/** Starts and stops the sound with the game, as browsers allow it */
export class GameAudio {
  private readonly recordings = new Recordings();
  private sounding: Sounding | undefined;
  private playing = false;
  private failed = false;
  private sleep = 0;
  private readonly position = new Vector3();
  private readonly right = new Vector3();

  constructor() {
    document.addEventListener("visibilitychange", this.follow);
  }

  /** Browsers only allow sound after a click: the first call comes from one */
  setPlaying(playing: boolean): void {
    if (playing === this.playing) return;
    this.playing = playing;
    this.follow();
  }

  /**
   * @param frame - what happens now, without the listener
   * @param camera - the listener
   * @param inside - it is in the driver's seat
   */
  update(
    frame: Omit<SoundFrame, "listener">,
    camera: Camera,
    inside: boolean,
  ): void {
    if (!this.playing || !this.sounding) return;
    this.position.setFromMatrixPosition(camera.matrixWorld);
    this.right.setFromMatrixColumn(camera.matrixWorld, 0);
    this.sounding.scene.update({
      ...frame,
      listener: { position: this.position, right: this.right, inside },
    });
  }

  /** The car was moved to another spot */
  reset(): void {
    this.sounding?.scene.reset();
  }

  dispose(): void {
    document.removeEventListener("visibilitychange", this.follow);
    window.clearTimeout(this.sleep);
    void this.sounding?.context.close();
    this.sounding = undefined;
  }

  /** A hidden page gets no frames: its last sound would go on forever */
  private readonly follow = (): void => {
    window.clearTimeout(this.sleep);
    if (this.playing && !document.hidden) {
      this.sounding ??= this.start();
      this.sounding?.scene.reset();
      this.sounding?.context.resume().catch(this.report);
      return;
    }
    const { sounding } = this;
    if (!sounding) return;
    sounding.scene.silence(FADE);
    this.sleep = window.setTimeout(
      () => void sounding.context.suspend().catch(this.report),
      FADE * 5000,
    );
  };

  /** The game can be played without sound, but it says why */
  private start(): Sounding | undefined {
    if (this.failed) return undefined;
    try {
      const context = new AudioContext({ latencyHint: "interactive" });
      return { context, scene: new SoundScene(context, this.recordings) };
    } catch (error) {
      this.failed = true;
      this.report(error);
      return undefined;
    }
  }

  private readonly report = (error: unknown): void => {
    console.error("Sound is not available", error);
  };
}
