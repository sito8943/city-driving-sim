/** Direction of travel: along X or along Z */
export type Axis = "x" | "z";

/** Straight street across the whole city */
export type Street = {
  name: string;
  /** Place on the other axis (m) */
  at: number;
  /** Half the width, kerb to kerb (m) */
  half: number;
  lanes: number;
  limitKmh: number;
};

/** Place on a street, as seen by somebody who drives along it */
export type StreetSpot = {
  street: Street;
  /** From the middle of the street (m) */
  right: number;
  /** Where another street crosses */
  junction: boolean;
};

export type Area = { minX: number; maxX: number; minZ: number; maxZ: number };

/** Flat shape without dents: [x, z] points in order */
export type Outline = ReadonlyArray<readonly [x: number, z: number]>;

/** Ground between four streets, with a sidewalk around it */
export type Block = Area & { park: boolean };

export type Building = Area & {
  height: number;
  /** Look of the front, an index for the drawing */
  style: number;
};

export const Control = { Signal: "signal", Stop: "stop" } as const;

export type Control = (typeof Control)[keyof typeof Control];

/** One way into a junction. Everything stands on the driver's right */
export type Approach = {
  axis: Axis;
  /** Index of the column and the row that meet here */
  junction: { column: number; row: number };
  /** Direction of travel, unit vector */
  heading: { x: number; z: number };
  street: Street;
  control: Control | undefined;
  /** Streets a driver can leave by */
  exits: { left: boolean; ahead: boolean; right: boolean };
  /** Middle of the street where the junction's stop line goes */
  stop: { x: number; z: number };
  /** Pole of the traffic light or stop sign */
  post: { x: number; z: number };
  /** Share of a light cycle this junction runs ahead of the city clock */
  offset: number;
};

/** Speed limit sign after a junction */
export type LimitSign = { x: number; z: number; yaw: number; kmh: number };

export type Post = { x: number; z: number; yaw: number };

/** Street name on a house wall */
export type NamePlate = Post & { name: string };

export const LightColor = {
  Green: "green",
  Amber: "amber",
  Red: "red",
} as const;

export type LightColor = (typeof LightColor)[keyof typeof LightColor];
