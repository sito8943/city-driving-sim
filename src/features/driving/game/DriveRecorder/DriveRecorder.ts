import { FLUSH_INTERVAL, LOG_ENDPOINT } from "./constants";

/** Sends keys and car state to the dev server, once per second */
export class DriveRecorder {
  private readonly started = Date.now();
  private readonly timer = setInterval(() => this.flush(), FLUSH_INTERVAL);
  private lines: string[] = [];

  /**
   * @param type - kind of entry
   * @param entry - values to keep
   */
  add(
    type: "config" | "end" | "flags" | "key" | "sky" | "state",
    entry: Record<string, unknown>,
  ): void {
    const t = (Date.now() - this.started) / 1000;
    this.lines.push(
      JSON.stringify({ t, type, ...entry }, (_, value: unknown) =>
        typeof value === "number" ? Number(value.toFixed(3)) : value,
      ),
    );
  }

  dispose(): void {
    clearInterval(this.timer);
    this.flush();
  }

  private flush(): void {
    if (this.lines.length === 0) return;
    const body = `${this.lines.join("\n")}\n`;
    this.lines = [];
    fetch(`${LOG_ENDPOINT}/${this.started}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-ndjson" },
      body,
      keepalive: true,
    }).catch((error: unknown) =>
      console.warn("Part of the drive log was lost", error),
    );
  }
}
