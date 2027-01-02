import { expect, it } from "vitest";

import { loadSound, saveSound } from ".";

it("starts with sound, and remembers when it was turned off", () => {
  localStorage.clear();
  expect(loadSound()).toBe(true);
  saveSound(false);
  expect(loadSound()).toBe(false);
  saveSound(true);
  expect(loadSound()).toBe(true);
});
