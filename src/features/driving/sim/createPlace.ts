import { City } from "./city";
import { PlaceId, type DrivingPlace } from "./place";
import { Track } from "./track";

/** @param id - place the player chose */
export const createPlace = (id: PlaceId): DrivingPlace =>
  id === PlaceId.City ? new City() : new Track();
