import { SOUND_OPTIONS, STOCK_SOUND } from "@/features/driving/audio";
import {
  DASHBOARD_OPTIONS,
  STOCK_DASHBOARD,
} from "@/features/driving/game/options";
import { CONTROL_OPTIONS, STOCK_CONTROLS } from "@/features/driving/input";
import {
  CAMERA_OPTIONS,
  GRAPHICS_OPTIONS,
  STOCK_CAMERA,
  STOCK_GRAPHICS,
} from "@/features/driving/render";
import { SIM_OPTIONS, STOCK_SIM } from "@/features/driving/sim";

import type { GameConfig } from "./types";

export const CONFIG_URL = `${import.meta.env.BASE_URL}game-config.json`;

/** Every option there is. Each one is explained next to its stock value */
export const CONFIG_OPTIONS = {
  graphics: GRAPHICS_OPTIONS,
  camera: CAMERA_OPTIONS,
  controls: CONTROL_OPTIONS,
  dashboard: DASHBOARD_OPTIONS,
  sound: SOUND_OPTIONS,
  ...SIM_OPTIONS,
} as const;

export const STOCK_CONFIG: Readonly<GameConfig> = {
  graphics: STOCK_GRAPHICS,
  camera: STOCK_CAMERA,
  controls: STOCK_CONTROLS,
  dashboard: STOCK_DASHBOARD,
  sound: STOCK_SOUND,
  ...STOCK_SIM,
};
