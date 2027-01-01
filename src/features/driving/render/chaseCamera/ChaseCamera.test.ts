import { Object3D, Vector3 } from "three";
import { expect, it } from "vitest";

import { ChaseCamera } from ".";

it("puts the driver's eyes on the left seat, also when the car is turned", () => {
  const car = new Object3D();
  car.position.set(10, 0.52, -4);
  car.rotation.y = Math.PI / 2;
  const view = new ChaseCamera();
  view.update(car, 0, 0.016);
  expect(view.inside).toBe(false);

  view.next();
  view.update(car, 0, 0.016);
  expect(view.inside).toBe(true);
  car.updateMatrixWorld();
  const seat = car.worldToLocal(view.camera.position.clone());
  expect(seat.x).toBeGreaterThan(0.2);
  expect(Math.abs(seat.z)).toBeLessThan(0.8);
  // Turned left by 90 degrees, forward is +X
  expect(view.camera.getWorldDirection(new Vector3()).x).toBeGreaterThan(0.98);
});
