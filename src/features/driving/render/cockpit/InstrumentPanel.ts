import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";

import { Beam, SignKind, type SpeedNotice } from "@/features/driving/sim";

import { CLUSTER } from "./constants";
import type { DashboardReadings } from "./types";

const WIDTH = 1280;
const HEIGHT = 512;
const SCALE = CLUSTER.width / WIDTH;

/** Needle travel: from 7 to 5 o'clock (degrees) */
const SWEEP = 240;
/** Low enough to clear the rim of the steering wheel */
const DIAL = { radius: 180, y: 300 };
const REVS = { x: 250, max: 8, step: 1, unit: "x1000 rpm" };
const SPEED = { x: 1030, max: 220, step: 20, unit: "km/h" };

const INK = "#eef2f6";
const MUTED = "#8b95a1";
const AMBER = "#ffae2b";
const GREEN = "#2fd46f";
const BLUE = "#4d8dff";
const UNLIT = "#2a3038";
const BLINK = 350;

const pad = (value: number) => String(value).padStart(2, "0");

/** @param hour - of the day, 0 to 24 */
const clockText = (hour: number): string => {
  const minutes = Math.floor(hour * 60);
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
};

const radians = (degrees: number) => (degrees * Math.PI) / 180;

type Dial = typeof REVS;

/** Dials behind the steering wheel. Faces +Z */
export class InstrumentPanel {
  readonly root = new Group();
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private readonly face: HTMLCanvasElement;
  private readonly needles: { revs: Group; speed: Group };
  private shown = "";
  /** Red zone painted on the dial */
  private limiterRpm = 0;

  constructor() {
    this.face = this.createCanvas().canvas;
    this.context = this.createCanvas();
    this.texture = new CanvasTexture(this.context.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.root.add(
      new Mesh(
        new PlaneGeometry(WIDTH * SCALE, HEIGHT * SCALE),
        new MeshBasicMaterial({ map: this.texture, toneMapped: false }),
      ),
    );
    this.needles = {
      revs: this.createNeedle(REVS),
      speed: this.createNeedle(SPEED),
    };
  }

  /**
   * @param rpm - engine speed
   * @param speed - road speed (km/h), every frame for a smooth needle
   * @param readings - lights, gear and sign
   */
  update(rpm: number, speed: number, readings: DashboardReadings): void {
    this.turn(this.needles.revs, rpm / 1000 / REVS.max);
    this.turn(this.needles.speed, Math.abs(speed) / SPEED.max);

    const lit =
      !readings.tooFast || Math.floor(performance.now() / BLINK) % 2 === 0;
    const shown = JSON.stringify([
      readings.limiterRpm,
      readings.gear,
      Math.round(readings.speed),
      readings.abs,
      readings.tractionControl,
      readings.stability,
      readings.handbrake,
      readings.arrows,
      readings.beam,
      clockText(readings.hour),
      readings.notice?.kmh,
      readings.notice?.kind,
      lit,
    ]);
    // Uploading the picture is slow, so only when something on it changes
    if (shown === this.shown) return;
    this.shown = shown;
    if (readings.limiterRpm !== this.limiterRpm)
      this.drawFace(readings.limiterRpm);
    this.draw(readings, lit);
    this.texture.needsUpdate = true;
  }

  private createCanvas(): CanvasRenderingContext2D {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D canvas is not available");
    context.textAlign = "center";
    context.textBaseline = "middle";
    return context;
  }

  private createNeedle({ x }: Dial): Group {
    const needle = new Group();
    const red = new MeshBasicMaterial({ color: 0xff3b30, toneMapped: false });
    const length = DIAL.radius * 0.86 * SCALE;
    const hand = new Mesh(new BoxGeometry(0.0022, length, 0.001), red);
    hand.position.y = length / 2;
    const cap = new Mesh(
      new CircleGeometry(0.0075, 24),
      new MeshBasicMaterial({ color: 0x1b1f24, toneMapped: false }),
    );
    cap.position.z = 0.001;
    needle.add(hand, cap);
    needle.position.set(
      (x - WIDTH / 2) * SCALE,
      (HEIGHT / 2 - DIAL.y) * SCALE,
      0.003,
    );
    this.root.add(needle);
    return needle;
  }

  private turn(needle: Group, share: number): void {
    const degrees = SWEEP / 2 - Math.min(1.02, share) * SWEEP;
    needle.rotation.z = radians(degrees);
  }

  private drawFace(limiterRpm: number): void {
    this.limiterRpm = limiterRpm;
    const context = this.face.getContext("2d");
    if (!context) return;
    context.fillStyle = "#07090b";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    for (const dial of [REVS, SPEED]) {
      const { x, max, step, unit } = dial;
      const angle = (value: number) =>
        radians((value / max) * SWEEP - SWEEP / 2 - 90);
      const ring = (from: number, to: number, color: string) => {
        context.strokeStyle = color;
        context.lineWidth = 7;
        context.beginPath();
        context.arc(x, DIAL.y, DIAL.radius, angle(from), angle(to));
        context.stroke();
      };
      ring(0, max, "#3a424c");
      if (dial === REVS)
        ring(Math.min(max, limiterRpm / 1000 - 0.5), max, "#e0342b");

      for (let value = 0; value <= max; value += step / 2) {
        const big = value % step === 0;
        const [cos, sin] = [Math.cos(angle(value)), Math.sin(angle(value))];
        const inner = DIAL.radius - (big ? 30 : 18);
        context.strokeStyle = big ? INK : MUTED;
        context.lineWidth = big ? 6 : 3;
        context.beginPath();
        context.moveTo(x + cos * inner, DIAL.y + sin * inner);
        context.lineTo(
          x + cos * (DIAL.radius - 6),
          DIAL.y + sin * (DIAL.radius - 6),
        );
        context.stroke();
        // Every second number is enough on the busy speed dial
        if (!big || (max > 100 && value % (step * 2) !== 0)) continue;
        context.fillStyle = INK;
        context.font = "600 40px Arial, sans-serif";
        const at = DIAL.radius - 56;
        context.fillText(String(value), x + cos * at, DIAL.y + sin * at);
      }
      context.fillStyle = MUTED;
      context.font = "26px Arial, sans-serif";
      context.fillText(unit, x, DIAL.y + 70);
    }
  }

  private draw(readings: DashboardReadings, lit: boolean): void {
    const { context } = this;
    const middle = WIDTH / 2;
    context.drawImage(this.face, 0, 0);

    const { gear, notice } = readings;
    context.fillStyle = INK;
    context.font = "bold 112px Arial, sans-serif";
    context.fillText(String(Math.round(readings.speed)), middle, 200);
    context.font = "bold 92px Arial, sans-serif";
    context.fillText(
      gear < 0 ? "R" : gear ? String(gear) : "N",
      middle - 70,
      330,
    );

    this.drawArrow(-1, readings.arrows.left);
    this.drawArrow(1, readings.arrows.right);
    if (notice && lit) this.drawNotice(notice, readings.tooFast);

    context.fillStyle = MUTED;
    context.font = "34px Arial, sans-serif";
    context.fillText(clockText(readings.hour), middle, 62);
    if (readings.beam !== Beam.Off) this.drawBeam(readings.beam);

    const lights: Array<[string, boolean]> = [
      ["ABS", readings.abs],
      ["TC", readings.tractionControl],
      ["ESC", readings.stability],
      ["P", readings.handbrake],
    ];
    context.font = "bold 32px Arial, sans-serif";
    lights.forEach(([label, on], index) => {
      context.fillStyle = on ? AMBER : UNLIT;
      context.fillText(label, middle + (index - 1.5) * 84, 438);
    });
  }

  /** Green lamp with rays that go down, or a blue one with straight rays */
  private drawBeam(beam: Beam): void {
    const { context } = this;
    const [x, y] = [WIDTH / 2 + 118, 62];
    const color = beam === Beam.High ? BLUE : GREEN;
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, 20, -Math.PI / 2, Math.PI / 2);
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = 5;
    for (const ray of [-13, 0, 13]) {
      context.beginPath();
      context.moveTo(x - 8, y + ray);
      context.lineTo(x - 36, y + ray + (beam === Beam.High ? 0 : 9));
      context.stroke();
    }
  }

  /** @param side - where it points: -1 left, 1 right */
  private drawArrow(side: 1 | -1, on: boolean): void {
    const { context } = this;
    const at = (x: number) => WIDTH / 2 + side * x;
    context.fillStyle = on ? GREEN : UNLIT;
    context.beginPath();
    context.moveTo(at(186), 196);
    context.lineTo(at(148), 160);
    context.lineTo(at(148), 182);
    context.lineTo(at(118), 182);
    context.lineTo(at(118), 210);
    context.lineTo(at(148), 210);
    context.lineTo(at(148), 232);
    context.fill();
  }

  /** Blue square for an advised speed, red ring for a limit */
  private drawNotice({ kind, kmh }: SpeedNotice, tooFast: boolean): void {
    const { context } = this;
    const [x, y] = [WIDTH / 2 + 62, 326];
    const frame = tooFast ? AMBER : INK;
    if (kind === SignKind.Limit) {
      const disc = (radius: number, color: string) => {
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      };
      if (tooFast) disc(68, frame);
      disc(60, "#d3222a");
      disc(45, INK);
      context.fillStyle = "#111111";
      context.font = "bold 56px Arial, sans-serif";
    } else {
      context.fillStyle = frame;
      context.fillRect(x - 62, y - 62, 124, 124);
      context.fillStyle = "#0b4ea2";
      context.fillRect(x - 53, y - 53, 106, 106);
      context.fillStyle = INK;
      context.font = "bold 74px Arial, sans-serif";
    }
    context.fillText(String(kmh), x, y + 4);
  }
}
