import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from "three";

import { WHEEL_WIDTH, type WheelState } from "@/features/driving/sim";

const MAX_SEGMENTS = 2400;
const VERTICES = 6;
/** Shortest mark segment (m) */
const SPACING = 0.18;
const HEIGHT = 0.045;

type Trail = { left: Vector3; right: Vector3; center: Vector3 } | null;

/** Dark strips where a tire slides. Old marks are reused once it is full */
export class SkidMarks {
  readonly mesh: Mesh;
  private readonly positions = new BufferAttribute(
    new Float32Array(MAX_SEGMENTS * VERTICES * 3),
    3,
  );
  private readonly colors = new BufferAttribute(
    new Float32Array(MAX_SEGMENTS * VERTICES * 4),
    4,
  );
  private readonly trails: Trail[] = [null, null, null, null];
  private next = 0;

  constructor() {
    const geometry = new BufferGeometry();
    this.positions.setUsage(DynamicDrawUsage);
    this.colors.setUsage(DynamicDrawUsage);
    geometry.setAttribute("position", this.positions);
    geometry.setAttribute("color", this.colors);
    this.mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        vertexColors: true,
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  clear(): void {
    this.colors.array.fill(0);
    this.colors.needsUpdate = true;
    this.trails.fill(null);
  }

  /**
   * @param wheels - wheel states
   * @param isPaved - tells whether a point can take a mark
   */
  update(
    wheels: readonly WheelState[],
    isPaved: (x: number, z: number) => boolean,
  ): void {
    wheels.forEach((wheel, index) => {
      const { contact, grounded, slide } = wheel;
      if (!grounded || slide < 1.25 || !isPaved(contact.x, contact.z)) {
        this.trails[index] = null;
        return;
      }
      const last = this.trails[index];
      const travel = last
        ? contact.clone().sub(last.center)
        : new Vector3(0, 0, 1);
      const length = travel.length();
      if (last && length < SPACING) return;
      const across = new Vector3(travel.z, 0, -travel.x)
        .normalize()
        .multiplyScalar(WHEEL_WIDTH * 0.4);
      const center = contact.clone();
      const edge = (side: number) =>
        center
          .clone()
          .addScaledVector(across, side)
          .setY(center.y + HEIGHT);
      const trail = { left: edge(1), right: edge(-1), center };
      // A jump means the car was moved, not that it slid there
      if (last && length < 3)
        this.addSegment(last, trail, Math.min(0.6, (slide - 1.1) * 0.35));
      this.trails[index] = trail;
    });
  }

  private addSegment(
    from: NonNullable<Trail>,
    to: NonNullable<Trail>,
    strength: number,
  ): void {
    const start = this.next * VERTICES;
    const corners = [
      from.left,
      to.left,
      from.right,
      from.right,
      to.left,
      to.right,
    ];
    corners.forEach(({ x, y, z }, offset) => {
      this.positions.setXYZ(start + offset, x, y, z);
      this.colors.setXYZW(start + offset, 0.02, 0.02, 0.02, strength);
    });
    this.positions.needsUpdate = true;
    this.colors.needsUpdate = true;
    this.next = (this.next + 1) % MAX_SEGMENTS;
  }
}
