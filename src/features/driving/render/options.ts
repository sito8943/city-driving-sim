import { number, stockOf, type OptionValues } from "@/shared/lib/options";

export const GRAPHICS_OPTIONS = {
  /** The picture gets less sharp when it cannot be drawn this often (1/s) */
  targetFps: number(60, 20, 240),
  /** Device pixels per CSS pixel: the same value in both keeps it fixed */
  minPixelRatio: number(1, 0.25, 4),
  maxPixelRatio: number(2, 0.25, 4),
  /** Pictures per second while the game is paused */
  pausedFps: number(4, 1, 60),
  /** Other cars, people and small things are not drawn beyond (m) */
  carDistance: number(400, 50, 2000),
  peopleDistance: number(170, 20, 2000),
  detailDistance: number(260, 30, 2000),
  /** How far the mirrors show (m) */
  mirrorDistance: number(600, 50, 2000),
  /** Shadows are drawn this far around the car (m) */
  cityShadows: number(76, 15, 300),
  trackShadows: number(38, 15, 300),
  /** Sharpness of the shadows (pixels per meter) */
  shadowDetail: number(27, 2, 100),
  /** Strength of each light. The sun moves with `weather` */
  sunLight: number(3.1, 0, 10),
  skyLight: number(0.9, 0, 5),
  moonLight: number(0.35, 0, 5),
  /** Share of `skyLight` that is left at night */
  nightSky: number(0.2, 0, 1),
  streetLamps: number(2.2, 0, 20),
  headlights: number(420, 0, 5000),
  /** How bright the picture is, by day and at night */
  exposure: number(0.6, 0.05, 3),
  nightExposure: number(0.85, 0.05, 3),
  /** Haze of a clear day starts and hides everything (m) */
  fogStart: number(180, 0, 2000),
  fogEnd: number(900, 20, 5000),
  /** Nothing is seen beyond, in heavy rain and in fog (m) */
  rainSight: number(420, 30, 5000),
  fogSight: number(120, 15, 5000),
  /** Falling drops around the camera */
  rainDrops: number(6000, 0, 12000),
} as const;

export const CAMERA_OPTIONS = {
  /** Behind the car, and above its center (m) */
  distance: number(5.4, 2, 30),
  height: number(1.55, 0.3, 20),
  farDistance: number(9, 2, 60),
  farHeight: number(3.4, 0.3, 40),
  /** Vertical opening (degrees) */
  opening: number(58, 25, 100),
  driverOpening: number(62, 25, 100),
  /** Extra opening when driving fast (degrees) */
  speedOpening: number(14, 0, 40),
  /** How tightly it follows the turns of the car (1/s) */
  follow: number(9, 1, 60),
} as const;

export type GraphicsOptions = OptionValues<typeof GRAPHICS_OPTIONS>;
export type CameraOptions = OptionValues<typeof CAMERA_OPTIONS>;

export const STOCK_GRAPHICS: GraphicsOptions = stockOf(GRAPHICS_OPTIONS);
export const STOCK_CAMERA: CameraOptions = stockOf(CAMERA_OPTIONS);
