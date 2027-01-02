import type { SoundOptions } from "@/features/driving/audio";
import type { DashboardOptions } from "@/features/driving/game/options";
import type { ControlOptions } from "@/features/driving/input";
import type { CameraOptions, GraphicsOptions } from "@/features/driving/render";
import type { SimOptions } from "@/features/driving/sim";

/** What `public/game-config.json` controls while the simulator runs */
export type GameConfig = SimOptions & {
  graphics: GraphicsOptions;
  camera: CameraOptions;
  controls: ControlOptions;
  dashboard: DashboardOptions;
  sound: SoundOptions;
};
