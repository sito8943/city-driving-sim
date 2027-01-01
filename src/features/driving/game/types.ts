import type { CarSetup } from "@/features/driving/sim";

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
  lateralG: number;
  forwardG: number;
  wheels: WheelTelemetry[];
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
