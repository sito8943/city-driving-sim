import { fromLocal, toLocal } from "@/shared/lib/storage";

import { SOUND_STORAGE_KEY } from "./constants";

const OFF = "off";

/** @returns whether the last visit had sound. On for new players */
export const loadSound = (): boolean => fromLocal(SOUND_STORAGE_KEY) !== OFF;

/** @param on - whether to start with sound next time */
export const saveSound = (on: boolean): void => {
  try {
    toLocal(SOUND_STORAGE_KEY, on ? "on" : OFF);
  } catch (error) {
    // Private mode or full storage: the choice still works for this visit
    console.warn("The sound choice could not be saved", error);
  }
};
