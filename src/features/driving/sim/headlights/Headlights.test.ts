import { expect, it } from "vitest";

import { Beam, Headlights } from ".";

it("follows the light outside until the driver uses the switch", () => {
  const lamps = new Headlights();
  expect(lamps.beam).toBe(Beam.Off);
  lamps.follow(true);
  expect(lamps.beam).toBe(Beam.Low);
  lamps.toggle();
  lamps.follow(true);
  expect(lamps.beam).toBe(Beam.Off);
  lamps.follow(false);
  lamps.follow(true);
  expect(lamps.beam).toBe(Beam.Low);
});

it("turns high beam on and off", () => {
  const lamps = new Headlights();
  lamps.toggleHigh();
  expect(lamps.beam).toBe(Beam.High);
  lamps.toggleHigh();
  expect(lamps.beam).toBe(Beam.Low);
  lamps.toggleHigh();
  lamps.toggle();
  expect(lamps.beam).toBe(Beam.Off);
});

it("leaves everything to the driver without the automatic", () => {
  const lamps = new Headlights();
  lamps.automatic = false;
  lamps.follow(true);
  expect(lamps.beam).toBe(Beam.Off);
});
