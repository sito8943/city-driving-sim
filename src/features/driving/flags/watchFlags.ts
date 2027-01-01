import { FLAGS_INTERVAL, FLAGS_URL } from "./constants";
import { parseFlags } from "./flags";
import type { CarFlags } from "./types";

/**
 * Reads the flags file again and again, so editing it changes the car without
 * a build or a reload. A broken file keeps the last good flags.
 * @param onChange - called with the first flags and after every change
 * @returns function that stops watching
 */
export const watchFlags = (
  onChange: (flags: CarFlags) => void,
): (() => void) => {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  let lastText: string | undefined;
  let lastProblem = "";

  const report = (problem: string) => {
    if (problem && problem !== lastProblem) console.warn(problem);
    lastProblem = problem;
  };

  const read = async () => {
    try {
      const response = await fetch(FLAGS_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      if (stopped || text === lastText) return;
      const { flags, ignored } = parseFlags(JSON.parse(text));
      lastText = text;
      report(ignored.length ? `Car flags ignored: ${ignored.join(", ")}` : "");
      onChange(flags);
    } catch (error) {
      if (!stopped) report(`Car flags not read: ${String(error)}`);
    }
  };
  const loop = async () => {
    await read();
    if (!stopped) timer = setTimeout(() => void loop(), FLAGS_INTERVAL);
  };
  void loop();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
};
