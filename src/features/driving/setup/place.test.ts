import { beforeEach, expect, it } from "vitest";

import { PlaceId } from "@/features/driving/sim";

import { loadPlace, savePlace } from ".";
import { PLACE_STORAGE_KEY } from "./constants";

beforeEach(() => localStorage.clear());

it("starts in the city and remembers another choice", () => {
  expect(loadPlace()).toBe(PlaceId.City);
  savePlace(PlaceId.Track);
  expect(loadPlace()).toBe(PlaceId.Track);
  localStorage.setItem(PLACE_STORAGE_KEY, "moon");
  expect(loadPlace()).toBe(PlaceId.City);
});
