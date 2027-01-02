/** Between two streets there has to be room for crossings and cars (m) */
export const LOT_SIZE = { min: 45, max: 300 } as const;

/** From the middle of the avenue to the edge: the highway comes next (m) */
export const LARGEST_REACH = 180;

export const LIMIT_KMH = { min: 10, max: 120 } as const;

/** From the edges of a block to where the drive can begin (m) */
export const SPAWN_MARGIN = 3;
