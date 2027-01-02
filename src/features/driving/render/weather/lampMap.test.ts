import { expect, it } from "vitest";

import { createLampMap, lampAt } from "./lampMap";

const LAMPS = [
  { x: 0, z: 0, yaw: 0 },
  { x: 60, z: 40, yaw: Math.PI / 2 },
];

it("lights the ground under every lamp, and nothing far from them", () => {
  const { texture, area } = createLampMap(LAMPS);
  const { data, width } = texture.image as { data: Uint8Array; width: number };
  const light = (x: number, z: number) => {
    const column = Math.floor((x - area.x) * area.z * width);
    const row = Math.floor((z - area.y) * area.w * width);
    return data[row * width + column];
  };
  for (const lamp of LAMPS) {
    const { x, z } = lampAt(lamp);
    expect(light(x, z)).toBeGreaterThan(150);
    expect(light(x + 8, z)).toBeLessThan(light(x, z));
    expect(light(x + 8, z)).toBeGreaterThan(10);
  }
  expect(light(0, 42)).toBe(0);
});

it("works for a place without lamps", () => {
  const { texture } = createLampMap([]);
  expect((texture.image.data as Uint8Array).every((one) => one === 0)).toBe(
    true,
  );
});
