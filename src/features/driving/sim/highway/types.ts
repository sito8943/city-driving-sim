/** Point of a road with its direction of travel, a unit vector */
export type Station = {
  x: number;
  y: number;
  z: number;
  heading: { x: number; z: number };
};

/** Value at the start and at the end of a section. It changes smoothly */
export type Span = readonly [start: number, end: number];

export type SectionLane = {
  /** Middle of the lane, to the right of the section's line (m) */
  offset: Span;
  /** Lane it goes on in. Without one it ends, or arrives in the city */
  onward: { section: Section; lane: number } | undefined;
  /** Only to get in or out of the highway */
  slip: boolean;
};

/** Stretch of road in one direction, always with the same lanes */
export type Section = {
  id: string;
  stations: readonly Station[];
  /** From left to right */
  lanes: SectionLane[];
  /** Edges of the asphalt, to the right of the line (m) */
  left: Span;
  right: Span;
  kmh: number;
  /** Joins two roads, with one lane */
  ramp: boolean;
  /** It has the wall between both directions on its left */
  median: boolean;
};

/** Where an avenue leaves the city */
export type Gate = {
  /** Direction out of the city, unit vector */
  heading: { x: number; z: number };
  /** Sections next to the city */
  out: Section;
  in: Section;
};

export type SignFace =
  | { kind: "limit"; kmh: number }
  | { kind: "panel"; text: readonly string[]; arrow?: "ahead" | "right" };

export type HighwaySign = {
  x: number;
  y: number;
  z: number;
  yaw: number;
} & SignFace;

/** Piece of wall or guard rail, from a point to the next one */
export type Rail = {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  kind: "wall" | "rail";
};

/** Cut across the bridge: a road on top, and what carries it */
export type DeckCut = { x: number; top: number; bottom: number };
