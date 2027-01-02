import { number, stockOf, type OptionValues } from "@/shared/lib/options";

/** Volumes: 0 = silent, 1 = as designed */
export const SOUND_OPTIONS = {
  /** Everything together */
  volume: number(0.8, 0, 2),
  engine: number(1, 0, 4),
  /** Squeal of tires that slide */
  tires: number(1, 0, 4),
  /** Tires that roll */
  road: number(1, 0, 4),
  wind: number(1, 0, 4),
  /** Rain on the road and on the roof, and water under the tires */
  rain: number(1, 0, 4),
  /** Click of the turn signals */
  signals: number(1, 0, 4),
  /** Bumps and hits */
  impacts: number(1, 0, 4),
  /** Horns, and how far away those of others are heard (m) */
  horn: number(1, 0, 4),
  hornDistance: number(180, 10, 2000),
  /** Other cars */
  traffic: number(1, 0, 4),
  /** Police, and how far away they are heard (m) */
  sirens: number(1, 0, 4),
  sirenDistance: number(260, 20, 2000),
  /** How many of them are heard at once: the closest ones */
  trafficVoices: number(6, 0, 12),
  /** Farther than this they are silent (m) */
  trafficDistance: number(70, 10, 300),
  /** Tires squeal from this share of their grip, and scream at this one */
  squealStart: number(0.95, 0.3, 3),
  squealFull: number(3, 0.5, 8),
  /** Driver's seat: pitch above which the car keeps sound out (Hz) */
  cabinTone: number(900, 100, 20000),
  /** Driver's seat: how much of the sound outside gets in */
  cabinVolume: number(0.7, 0, 2),
} as const;

export type SoundOptions = OptionValues<typeof SOUND_OPTIONS>;

export const STOCK_SOUND: SoundOptions = stockOf(SOUND_OPTIONS);
