import { useEffect, useState } from "react";

import {
  CONFIG_URL,
  parseConfig,
  STOCK_CONFIG,
  type GameConfig,
} from "@/features/driving/config";
import { watchJson } from "@/shared/lib/watchJson";

/** @returns values from `game-config.json`, updated while the page is open */
export const useGameConfig = (): Readonly<GameConfig> => {
  const [config, setConfig] = useState<Readonly<GameConfig>>(STOCK_CONFIG);
  useEffect(
    () =>
      watchJson({
        url: CONFIG_URL,
        label: "Game config",
        parse: parseConfig,
        onChange: setConfig,
      }),
    [],
  );
  return config;
};
