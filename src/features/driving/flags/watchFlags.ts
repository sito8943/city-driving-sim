import { watchJson } from "@/shared/lib/watchJson";

import { FLAGS_URL } from "./constants";
import { parseFlags } from "./flags";
import type { CarFlags } from "./types";

/**
 * Follows the flags file while the page is open
 * @param onChange - called with the first flags and after every change
 * @returns function that stops watching
 */
export const watchFlags = (onChange: (flags: CarFlags) => void): (() => void) =>
  watchJson({
    url: FLAGS_URL,
    label: "Car flags",
    parse: (raw) => {
      const { flags, ignored } = parseFlags(raw);
      return { value: flags, ignored };
    },
    onChange,
  });
