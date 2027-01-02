import { CityPlanError, readPlan, type CityPlan } from "@/features/driving/sim";

/** City of `public/cities` to drive in without a choice */
const DEFAULT_CITY = "center";

/**
 * @param search - of the address: `?city=garden` is `public/cities/garden.json`
 * @returns name of the file, without its ending
 */
export const chosenCity = (search: string): string =>
  new URLSearchParams(search).get("city") ?? DEFAULT_CITY;

/**
 * Reads the plan of a city. There is no other city when it is wrong: whoever
 * writes one has to see what happens
 * @param name - of a file in `public/cities`
 * @returns a plan that can be built. Throws `CityPlanError` otherwise
 */
export const loadCity = async (name: string): Promise<CityPlan> => {
  if (!/^[\w-]+$/.test(name))
    throw new CityPlanError([
      `"${name}" cannot be the name of a city. Use letters, numbers, - and _.`,
    ]);
  const file = `cities/${name}.json`;
  const response = await fetch(`${import.meta.env.BASE_URL}${file}`, {
    cache: "no-store",
  });
  const text = await response.text();
  // Servers answer with the page itself when a file does not exist
  if (!response.ok || text.trimStart().startsWith("<"))
    throw new CityPlanError([`There is no file ${file}.`]);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new CityPlanError([`${file} is not JSON: ${String(error)}`]);
  }
  return readPlan(raw);
};
