import { CityPlanError, type CityPlan } from "../plan";
import { findBandProblems } from "./bands";
import { findBlockProblems } from "./blocks";
import { findShapeProblems } from "./shape";
import { findStreetProblems } from "./streets";

/** Each of these needs the ones before to be right */
const CHECKS: ReadonlyArray<(plan: CityPlan) => string[]> = [
  findBandProblems,
  findBlockProblems,
  findStreetProblems,
];

/**
 * Checks whether a city can be built
 * @param raw - a plan, or anything that should be one
 * @returns what is wrong, in sentences that say where. Nothing when it is fine
 */
export const findProblems = (raw: unknown): string[] => {
  const problems = findShapeProblems(raw);
  if (problems.length > 0) return problems;
  const plan = raw as CityPlan;
  for (const check of CHECKS) {
    const found = check(plan);
    if (found.length > 0) return found;
  }
  return [];
};

/**
 * @param raw - content of a file
 * @returns the plan in it. Throws `CityPlanError` if it cannot be built
 */
export const readPlan = (raw: unknown): CityPlan => {
  const problems = findProblems(raw);
  if (problems.length > 0) throw new CityPlanError(problems);
  return raw as CityPlan;
};
