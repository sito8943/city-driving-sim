/** What a block of road is like. Cars of both directions share it */
export type RoadKind = {
  road: {
    /** Half the width, kerb to kerb (m) */
    half: number;
    /** In each direction */
    lanes: number;
    /** Unless the street says something else (km/h) */
    limitKmh: number;
    /** It goes on outside the city, to the highway */
    leaves: boolean;
  };
};

/** What stands on a block between streets, behind its sidewalk */
export type LotKind = { lot: { houses: boolean; grass: boolean } };

/**
 * Every kind of block a city can be built with. A new one starts here: give it
 * a name, what it is, and a symbol for the map.
 */
export const BLOCK_KINDS = {
  street: {
    symbol: "=",
    // Spanish rule: 30 with one lane each way, 50 with two
    road: { half: 4, lanes: 1, limitKmh: 30, leaves: false },
  },
  avenue: {
    symbol: "#",
    road: { half: 7.25, lanes: 2, limitKmh: 50, leaves: true },
  },
  houses: { symbol: "H", lot: { houses: true, grass: false } },
  park: { symbol: "P", lot: { houses: false, grass: true } },
} as const satisfies Record<string, { symbol: string } & (RoadKind | LotKind)>;

export type BlockKind = keyof typeof BLOCK_KINDS;

export const KIND_NAMES = Object.keys(BLOCK_KINDS) as BlockKind[];

/** @returns how a kind of road is, or undefined when it is not a road */
export const roadOf = (kind: BlockKind): RoadKind["road"] | undefined => {
  const found: RoadKind | LotKind = BLOCK_KINDS[kind];
  return "road" in found ? found.road : undefined;
};

/** @returns what a lot has on it, or undefined when it is a road */
export const lotOf = (kind: BlockKind): LotKind["lot"] | undefined => {
  const found: RoadKind | LotKind = BLOCK_KINDS[kind];
  return "lot" in found ? found.lot : undefined;
};
