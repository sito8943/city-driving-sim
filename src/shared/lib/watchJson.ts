/** Time between reads (ms): quick while developing, gentle once published */
export const WATCH_INTERVAL = import.meta.env.DEV ? 1000 : 60_000;

type Options<T> = {
  url: string;
  /** For the console, when something in the file is wrong */
  label: string;
  /** Turns the JSON into something safe, and names what it ignored */
  parse: (raw: unknown) => { value: T; ignored: string[] };
  /** Called with the first value and after every change */
  onChange: (value: T) => void;
};

/**
 * Reads a file again and again, so editing it changes the app without a build
 * or a reload. A broken file keeps the last good value.
 * @param options - file, and what to do with it
 * @returns function that stops watching
 */
export const watchJson = <T>({
  url,
  label,
  parse,
  onChange,
}: Options<T>): (() => void) => {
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
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      if (stopped || text === lastText) return;
      const { value, ignored } = parse(JSON.parse(text));
      lastText = text;
      report(ignored.length ? `${label} ignored: ${ignored.join(", ")}` : "");
      onChange(value);
    } catch (error) {
      if (!stopped) report(`${label} not read: ${String(error)}`);
    }
  };
  const loop = async () => {
    await read();
    if (!stopped) timer = setTimeout(() => void loop(), WATCH_INTERVAL);
  };
  void loop();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
};
