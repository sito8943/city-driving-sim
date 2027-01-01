import { PlaceId } from "@/features/driving/sim";
import { fromLocal, toLocal } from "@/shared/lib/storage";

import { PLACE_STORAGE_KEY } from "./constants";

/** @returns place of the last visit, or the city */
export const loadPlace = (): PlaceId => {
  const stored = fromLocal(PLACE_STORAGE_KEY);
  return Object.values(PlaceId).find((id) => id === stored) ?? PlaceId.City;
};

/** @param place - place to start in next time */
export const savePlace = (place: PlaceId): void => {
  try {
    toLocal(PLACE_STORAGE_KEY, place);
  } catch (error) {
    // Private mode or full storage: the choice still works for this visit
    console.warn("The place could not be saved", error);
  }
};
