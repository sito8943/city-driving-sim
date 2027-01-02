import type { GameConfig } from "@/features/driving/config";
import type { KeyAction } from "@/features/driving/input";
import type {
  Beam,
  CarSetup,
  LitSides,
  PlaceId,
  PoliceReport,
  SpeedNotice,
  TurnSignal,
} from "@/features/driving/sim";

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
  limiterRpm: number;
  gear: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  abs: boolean;
  tractionControl: boolean;
  stability: boolean;
  signal: TurnSignal;
  /** Arrows that are bright now */
  arrows: LitSides;
  /** Headlights */
  beam: Beam;
  /** Hour of the day, 0 to 24 */
  hour: number;
  /** Limit or advised speed in force, if the dashboard shows signs */
  notice: SpeedNotice | undefined;
  /** Above that speed */
  tooFast: boolean;
  /** What the police are doing, where there are any */
  police: PoliceReport | undefined;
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
  onToggleSound: () => void;
};

export type GameOptions = GameHandlers & {
  config: Readonly<GameConfig>;
  canvas: HTMLCanvasElement;
  setup: CarSetup;
  place: PlaceId;
  /** File of the city, in `public/cities` */
  city: string;
};
