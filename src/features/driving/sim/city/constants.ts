import type { Street } from "./types";

const street = (at: number, name: string): Street => ({
  name,
  at,
  half: 4,
  lanes: 1,
  // Spanish rule: 30 with one lane each way, 50 with two
  limitKmh: 30,
});

const avenue = (at: number, name: string): Street => ({
  name,
  at,
  half: 7.25,
  lanes: 2,
  limitKmh: 50,
});

/** Streets along Z, by x. Uneven blocks look less like a chessboard */
export const COLUMNS: readonly Street[] = [
  street(-172, "Calle del Olmo"),
  street(-92, "Calle de la Luna"),
  avenue(0, "Avenida del Puerto"),
  street(78, "Calle del Molino"),
  street(164, "Calle de los Pinos"),
];

/** Streets along X, by z */
export const ROWS: readonly Street[] = [
  street(-165, "Calle del Río"),
  street(-88, "Calle Mayor"),
  avenue(0, "Avenida de la Estación"),
  street(92, "Calle del Sol"),
  street(170, "Calle Nueva"),
];

/** Blocks without buildings: [column, row] */
export const PARKS: ReadonlyArray<readonly [number, number]> = [
  [1, 2],
  [3, 0],
];

export const SIDEWALK_WIDTH = 3.5;
export const KERB_HEIGHT = 0.12;
export const CORNER_RADIUS = 5;

/** From the corner of a junction back to the line where cars stop (m) */
export const CROSSING = { length: 3.6, gap: 1.1, line: 0.4 };

/** Traffic light cycle of one direction (s) */
export const SIGNAL = { green: 16, amber: 3, allRed: 1.5 };
export const SIGNAL_CYCLE = 2 * (SIGNAL.green + SIGNAL.amber + SIGNAL.allRed);

export const LAMP_SPACING = 34;
export const LAMP_HEIGHT = 7;

export const GROUND_FLOOR = 4;
export const FLOOR = 3.1;
export const BUILDING_STYLES = 5;
