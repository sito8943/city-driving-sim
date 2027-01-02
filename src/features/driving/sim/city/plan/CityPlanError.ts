/** A plan that cannot be built, with everything that is wrong in it */
export class CityPlanError extends Error {
  readonly problems: readonly string[];

  /** @param problems - one sentence each, for whoever wrote the plan */
  constructor(problems: readonly string[]) {
    super(`This city cannot be built:\n${problems.join("\n")}`);
    this.name = "CityPlanError";
    this.problems = problems;
  }
}
