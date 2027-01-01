import { describe, expect, it } from "vitest";

import { HumanError } from "./HumanError";
import { DriverLevel, STOCK_LEVELS } from "./levels";
import { Path } from "./Path";
import { Turn, type Way } from "./types";

const SEEDS = Array.from({ length: 20 }, (_, index) => index / 20);

const errorOf = (level: DriverLevel, seed: number) =>
  new HumanError(() => STOCK_LEVELS[level], seed);

const along = (error: HumanError, meters: number) =>
  Array.from({ length: meters * 2 }, (_, index) => error.right(index / 2));

const farthest = (level: DriverLevel) =>
  Math.max(
    ...SEEDS.flatMap((seed) => along(errorOf(level, seed), 400)).map(Math.abs),
  );

const way = (turn: Turn) =>
  ({
    turn,
    path: new Path([
      { x: 0, z: 0 },
      { x: 0, z: 15 },
    ]),
  }) as Way;

/** What the turn adds to the wandering, in the middle of it */
const inTurn = (level: DriverLevel, turn: Turn, seed: number) => {
  const [turning, straight] = [errorOf(level, seed), errorOf(level, seed)];
  turning.startTurn(way(turn), 100);
  return turning.right(116) - straight.right(116);
};

describe("human error", () => {
  it("is large for rookies and tiny for skilled drivers", () => {
    expect(farthest(DriverLevel.Rookie)).toBeGreaterThan(0.2);
    expect(farthest(DriverLevel.Rookie)).toBeLessThan(0.3);
    expect(farthest(DriverLevel.Normal)).toBeLessThan(0.1);
    expect(farthest(DriverLevel.Skilled)).toBeLessThan(0.04);
  });

  it("makes rookies turn wide and reckless drivers cut the corner", () => {
    for (const seed of SEEDS) {
      expect(inTurn(DriverLevel.Rookie, Turn.Left, seed)).toBeGreaterThan(0.1);
      expect(inTurn(DriverLevel.Rookie, Turn.Right, seed)).toBeLessThan(-0.05);
      expect(inTurn(DriverLevel.Reckless, Turn.Left, seed)).toBeLessThan(-0.1);
      expect(inTurn(DriverLevel.Reckless, Turn.Right, seed)).toBeGreaterThan(
        0.05,
      );
    }
    expect(inTurn(DriverLevel.Rookie, Turn.Ahead, 0.3)).toBe(0);
  });

  it("never moves the car sideways at once", () => {
    for (const seed of SEEDS) {
      const error = errorOf(DriverLevel.Rookie, seed);
      error.startTurn(way(Turn.Left), 20);
      const places = along(error, 100);
      const steps = places
        .slice(1)
        .map((place, index) => place - places[index]);
      expect(Math.max(...steps.map(Math.abs))).toBeLessThan(0.06);
    }
  });
});
