/** A value that can be configured, and the range where it makes sense */
type Rule<T> = {
  readonly stock: T;
  readonly min: number;
  readonly max: number;
};

/** Options of one part of the app, by name */
export type OptionRules = Readonly<
  Record<string, Rule<number> | Rule<readonly number[]>>
>;

/** Values for a set of rules */
export type OptionValues<R extends OptionRules> = {
  -readonly [K in keyof R]: R[K]["stock"];
};

/**
 * @param stock - value used unless the configuration says otherwise
 * @param min - smallest value that makes sense
 * @param max - largest value that makes sense
 */
export const number = (
  stock: number,
  min: number,
  max: number,
): Rule<number> => ({ stock, min, max });

/** Like `number`, for a list whose length never changes */
export const list = (
  stock: readonly number[],
  min: number,
  max: number,
): Rule<readonly number[]> => ({ stock, min, max });

/** @returns the stock value of every rule */
export const stockOf = <R extends OptionRules>(rules: R): OptionValues<R> =>
  Object.fromEntries(
    Object.entries(rules).map(([name, { stock }]) => [name, stock]),
  ) as OptionValues<R>;

/** @returns whether a value from a JSON file has entries by name */
export const isSection = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * Reads values written by hand. Numbers are kept inside their range, and what
 * is missing or wrong keeps its stock value.
 * @param rules - options that exist
 * @param raw - values by name
 * @param onIgnored - told the name of every entry that cannot be used
 */
export const readOptions = <R extends OptionRules>(
  rules: R,
  raw: Readonly<Record<string, unknown>>,
  onIgnored: (name: string) => void,
): OptionValues<R> => {
  const values: Record<string, number | readonly number[]> = stockOf(rules);
  for (const [name, value] of Object.entries(raw)) {
    const rule = Object.hasOwn(rules, name) ? rules[name] : undefined;
    const fit = (wanted: number) =>
      rule ? Math.min(rule.max, Math.max(rule.min, wanted)) : wanted;
    if (rule && isNumber(rule.stock) && isNumber(value))
      values[name] = fit(value);
    else if (
      rule &&
      !isNumber(rule.stock) &&
      Array.isArray(value) &&
      value.length === rule.stock.length &&
      value.every(isNumber)
    )
      values[name] = value.map(fit);
    else onIgnored(name);
  }
  return values as OptionValues<R>;
};
