export const TurnSignal = {
  Off: "off",
  Left: "left",
  Right: "right",
  Hazard: "hazard",
} as const;

export type TurnSignal = (typeof TurnSignal)[keyof typeof TurnSignal];

/** Lamps that are bright at this moment of the blink */
export type LitSides = { left: boolean; right: boolean };

/** What the car is doing, to know when a turn is over */
export type TurnMotion = {
  /** Positive = to the left (rad/s) */
  yawRate: number;
  forwardSpeed: number;
  /** Front wheels, positive = left (rad) */
  steerAngle: number;
};
