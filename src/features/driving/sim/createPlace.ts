import { City, type CityPlan } from "./city";
import { PlaceId, type DrivingPlace } from "./place";
import { Track } from "./track";

/**
 * @param id - place the player chose
 * @param plan - what city to build, unless it is the stock one
 */
export const createPlace = (id: PlaceId, plan?: CityPlan): DrivingPlace =>
  id === PlaceId.City ? new City(plan) : new Track();
