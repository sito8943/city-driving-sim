import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { Plugin } from "vite";

const MAX_BODY = 1_000_000;

/**
 * Dev server only: saves what the drive recorder sends to logs/drive-<id>.jsonl
 * (git-ignored), so a drive can be studied afterwards.
 * @returns Vite plugin
 */
export const driveLogPlugin = (): Plugin => ({
  name: "drive-log",
  apply: "serve",
  configureServer({ config, middlewares }) {
    middlewares.use("/__drive-log", (request, response) => {
      const reply = (status: number) => {
        response.statusCode = status;
        response.end();
      };
      const session = /^\/(\d{1,16})$/.exec(request.url ?? "")?.[1];
      // This content type forces a CORS check, so other sites cannot post here
      const isLog = request.headers["content-type"] === "application/x-ndjson";
      if (request.method !== "POST" || !session || !isLog) return reply(400);

      let body = "";
      request.setEncoding("utf8");
      request.on("data", (chunk: string) => {
        body += chunk;
        if (body.length > MAX_BODY) request.destroy();
      });
      request.on("end", () => {
        const folder = join(config.root, "logs");
        mkdir(folder, { recursive: true })
          .then(() => appendFile(join(folder, `drive-${session}.jsonl`), body))
          .then(() => reply(204))
          .catch((error: unknown) => {
            config.logger.error(`Drive log not saved: ${String(error)}`);
            reply(500);
          });
      });
    });
  },
});
