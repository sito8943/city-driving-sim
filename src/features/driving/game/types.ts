import type { KeyAction } from "@/features/driving/input";
import type { CarSetup, CornerSign } from "@/features/driving/sim";

export type WheelTelemetry = {
  /** Vertical load (N) */
  load: number;
  /** 1 = at the grip limit */
  slide: number;
};

/** What the dashboard shows, refreshed a few times per second */
export type Telemetry = {
  speed: number;
  rpm: number;
  gear: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  abs: boolean;
  tractionControl: boolean;
  stability: boolean;
  /** Advised speed in force, if the dashboard shows signs */
  sign: Pick<CornerSign, "toLeft" | "advisedKmh"> | undefined;
  /** Above the advised speed */
  tooFast: boolean;
  /** Driver's seat view, where the car has its own instruments */
  inside: boolean;
  lateralG: number;
  forwardG: number;
  wheels: WheelTelemetry[];
  /** Keys being pressed */
  held: readonly KeyAction[];
};

/** Commands the page handles instead of the game */
export type GameHandlers = {
  onPause: () => void;
  onToggleTuning: () => void;
};

export type GameOptions = GameHandlers & {
  canvas: HTMLCanvasElement;
  setup: CarSetup;
};
