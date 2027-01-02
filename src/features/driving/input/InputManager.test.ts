import { afterEach, expect, it, vi } from "vitest";

import { InputManager } from "./InputManager";

const press = (type: "keydown" | "keyup", code: string) =>
  window.dispatchEvent(new KeyboardEvent(type, { code }));

const input = new InputManager(vi.fn(), vi.fn());

afterEach(() => {
  input.enabled = true;
  input.release();
});

it("honks for as long as the key is down", () => {
  expect(input.horn).toBe(false);
  press("keydown", "KeyG");
  expect(input.horn).toBe(true);
  press("keyup", "KeyG");
  expect(input.horn).toBe(false);
});

it("lets go of the horn in a pause, and does not honk in a dialog", () => {
  press("keydown", "KeyG");
  input.release();
  expect(input.horn).toBe(false);
  input.enabled = false;
  press("keydown", "KeyG");
  expect(input.horn).toBe(false);
});
