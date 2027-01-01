import {
  BoxGeometry,
  Color,
  DirectionalLight,
  Matrix4,
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3,
} from "three";
import { describe, expect, it } from "vitest";

import { sortVisible, StaticInstances, Visibility } from ".";

/** Camera at the start looking at +Z, sun right above with 20 m of shadows */
const look = () => {
  const camera = new PerspectiveCamera(60, 1, 0.1, 1000);
  camera.lookAt(0, 0, 1);
  const sun = new DirectionalLight();
  sun.position.set(0, 50, 0.01);
  Object.assign(sun.shadow.camera, {
    left: -20,
    right: 20,
    top: 20,
    bottom: -20,
    near: 1,
    far: 100,
  });
  sun.shadow.camera.updateProjectionMatrix();
  const visibility = new Visibility();
  visibility.update([camera], sun);
  return { camera, sun, visibility };
};

/** Near and behind, near in front, far in front, far behind, out of range */
const SPOTS = [-10, 10, 100, -100, 500].map((z) => new Vector3(0, 0, z));

describe("visibility", () => {
  it("draws what the camera sees, and what only shows its shadow", () => {
    const { visibility } = look();
    const visible = (distance: number, castShadow?: boolean) =>
      sortVisible(
        SPOTS.length,
        visibility,
        (index) => SPOTS[index],
        () => 1,
        distance,
        castShadow,
      );
    expect(visible(300)).toEqual({ items: [0, 1, 2], shadows: 2 });
    expect(visible(1000).items).toEqual([0, 1, 2, 4]);
    expect(visible(300, false)).toEqual({ items: [1, 2], shadows: 0 });
  });

  it("also draws what a mirror shows", () => {
    const { camera, sun, visibility } = look();
    const mirror = camera.clone();
    mirror.lookAt(0, 0, -1);
    visibility.update([camera, mirror], sun);
    expect(visibility.sees(SPOTS[3], 1, 300)).toBe(true);
    // One camera again: the mirror of the last frame does not count
    visibility.update([camera], sun);
    expect(visibility.sees(SPOTS[3], 1, 300)).toBe(false);
  });

  it("keeps place and color together when only some copies are drawn", () => {
    const { visibility } = look();
    const colors = [0x110000, 0x220000, 0x330000, 0x440000, 0x550000].map(
      (hex) => new Color(hex),
    );
    const mesh = new StaticInstances(
      new BoxGeometry(),
      new MeshBasicMaterial(),
      SPOTS.map((spot) => new Matrix4().setPosition(spot)),
      { small: true, castShadow: false, colors },
    );
    mesh.cull(visibility, 300);
    mesh.onBeforeRender();
    expect(mesh.count).toBe(2);
    const [matrix, color] = [new Matrix4(), new Color()];
    [1, 2].forEach((item, slot) => {
      mesh.getMatrixAt(slot, matrix);
      expect(matrix.elements[14]).toBe(SPOTS[item].z);
      mesh.getColorAt(slot, color);
      expect(color.getHex()).toBe(colors[item].getHex());
    });
    // Left out of cameras that did not ask for small things, like mirrors
    expect(mesh.layers.test(new PerspectiveCamera().layers)).toBe(false);
    mesh.cull(visibility, 5);
    expect(mesh.visible).toBe(false);
  });
});
