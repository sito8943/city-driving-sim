import {
  BoxGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
  type Material,
} from "three";

import {
  MASS_HEIGHT,
  type LitSides,
  type TrackedPose,
  type WheelState,
} from "@/features/driving/sim";

import {
  beam,
  BODY_SHIFT,
  CABIN,
  cabinGeometry,
  createPaint,
  createWheel,
  lowerBodyGeometry,
  quads,
} from "./parts";

const along = (from: Vector3, to: Vector3, share: number) =>
  new Vector3().lerpVectors(from, to, share);

/** Lamps that are on */
export type CarLights = {
  braking: boolean;
  reversing: boolean;
  signals: LitSides;
  /** Headlights, and the red lamps behind */
  lamps: boolean;
};

const createSignalLamp = () =>
  new MeshStandardMaterial({
    color: 0xb05a10,
    emissive: 0xff8a00,
    emissiveIntensity: 0,
    roughness: 0.3,
  });

/** Daytime lights, and real ones */
export const LAMP_GLOW = { off: 0.5, on: 3 } as const;

/** Hatchback built from simple shapes. Its origin is the center of mass */
export class CarModel {
  readonly root = new Group();
  /** Everything a driver sits inside of: hidden in the cockpit view */
  private readonly shell = new Group();
  private readonly wheels: Array<{ steer: Group; roll: Group }>;
  private readonly paint = createPaint();
  private readonly brakeLight = new MeshStandardMaterial({
    color: 0x8d0f14,
    emissive: 0xff1a1a,
    emissiveIntensity: 0.15,
    roughness: 0.3,
  });
  private readonly headlight = new MeshStandardMaterial({
    color: 0xf4f6f8,
    emissive: 0xfff3d6,
    emissiveIntensity: LAMP_GLOW.off,
    roughness: 0.15,
  });
  private readonly reverseLight = new MeshStandardMaterial({
    color: 0xd8d8d8,
    emissive: 0xffffff,
    emissiveIntensity: 0,
  });
  private readonly signalLights = {
    left: createSignalLamp(),
    right: createSignalLamp(),
  };

  /**
   * @param wheels - wheel states, one drawn wheel for each
   * @param smooth - fine curves, for the car seen up close
   */
  constructor(wheels: readonly WheelState[], smooth = true) {
    this.shell.position.set(0, -MASS_HEIGHT, BODY_SHIFT);
    this.buildShell(this.shell, smooth);
    this.root.add(this.shell);
    this.wheels = wheels.map(({ left }) => {
      const steer = new Group();
      const roll = createWheel(left);
      steer.add(roll);
      this.root.add(steer);
      return { steer, roll };
    });
  }

  /** Materials that other cars show in their own way */
  get parts() {
    const { paint, brakeLight, headlight, signalLights } = this;
    return { paint, brakeLight, headlight, signalLights };
  }

  set shellVisible(visible: boolean) {
    this.shell.visible = visible;
  }

  /**
   * Places the car between the last two physics steps
   * @param pose - body pose
   * @param blend - progress between the steps, 0 to 1
   * @param wheels - wheel states
   * @param lights - lamps that are on
   */
  update(
    pose: TrackedPose,
    blend: number,
    wheels: readonly WheelState[],
    { braking, reversing, signals, lamps }: CarLights,
  ): void {
    this.root.position.lerpVectors(pose.lastPosition, pose.position, blend);
    this.root.quaternion.slerpQuaternions(
      pose.lastRotation,
      pose.rotation,
      blend,
    );
    wheels.forEach((wheel, index) => {
      const { steer, roll } = this.wheels[index];
      steer.position.copy(wheel.mount);
      steer.position.y -= wheel.suspensionLength;
      steer.rotation.y = wheel.steerAngle;
      roll.rotation.x = wheel.rotation;
    });
    this.brakeLight.emissiveIntensity = braking ? 2.6 : lamps ? 0.9 : 0.15;
    this.headlight.emissiveIntensity = lamps ? LAMP_GLOW.on : LAMP_GLOW.off;
    this.reverseLight.emissiveIntensity = reversing ? 1.6 : 0;
    for (const side of ["left", "right"] as const)
      this.signalLights[side].emissiveIntensity = signals[side] ? 3 : 0;
  }

  private buildShell(shell: Group, smooth: boolean): void {
    const { paint } = this;
    const glass = new MeshPhysicalMaterial({
      color: 0x0c1116,
      metalness: 0.2,
      roughness: 0.06,
      clearcoat: 1,
    });
    const trim = new MeshStandardMaterial({ color: 0x15171a, roughness: 0.7 });
    const plate = new MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.5 });

    const box = (
      size: [number, number, number],
      at: [number, number, number],
      material: Material,
    ): Mesh => {
      const mesh = new Mesh(new BoxGeometry(...size), material);
      mesh.position.set(...at);
      shell.add(mesh);
      return mesh;
    };

    shell.add(new Mesh(lowerBodyGeometry(smooth), paint));
    shell.add(new Mesh(cabinGeometry(), glass));
    this.buildRoof(shell, paint, trim);

    // Floor and bumpers
    box([1.5, 0.16, 3.7], [0, 0.27, 0], trim);
    box([1.3, 0.14, 0.06], [0, 0.35, 2], trim);
    box([1.05, 0.09, 0.05], [0, 0.56, 2.01], trim);
    box([1.4, 0.16, 0.06], [0, 0.34, -2.01], trim);
    box([0.5, 0.11, 0.02], [0, 0.47, 2.045], plate);
    box([0.5, 0.11, 0.02], [0, 0.62, -2.045], plate);

    for (const side of [1, -1]) {
      box(
        [0.36, 0.1, 0.1],
        [side * 0.64, 0.66, 1.96],
        this.headlight,
      ).rotation.y = side * 0.25;
      box([0.3, 0.16, 0.06], [side * 0.68, 0.78, -2], this.brakeLight);
      box([0.1, 0.05, 0.03], [side * 0.48, 0.74, -2.03], this.reverseLight);
      // Front corner, below the brake light, and on the door mirror
      const signal = this.signalLights[side > 0 ? "left" : "right"];
      box([0.2, 0.06, 0.08], [side * 0.7, 0.57, 2], signal).rotation.y =
        side * 0.25;
      box([0.3, 0.06, 0.06], [side * 0.68, 0.66, -2.03], signal);
      box([0.12, 0.03, 0.02], [side * 0.98, 0.97, 0.775], signal);
      box([0.03, 0.08, 1.75], [side * 0.875, 0.25, 0], trim);
      // Door gap and handles
      box([0.006, 0.58, 0.012], [side * 0.872, 0.62, 0.72], trim);
      box([0.006, 0.58, 0.012], [side * 0.872, 0.62, -0.42], trim);
      box([0.02, 0.025, 0.17], [side * 0.877, 0.8, -0.24], trim);
      box([0.19, 0.12, 0.1], [side * 0.96, 0.99, 0.72], paint);
    }
    shell.traverse((part) => {
      part.castShadow = true;
    });
  }

  private buildRoof(shell: Group, paint: Material, trim: Material): void {
    const { beltFront, beltRear, roofFront, roofRear } = CABIN;
    const length = roofFront.z - roofRear.z;
    const roof = new Mesh(
      new BoxGeometry(roofFront.x * 2 + 0.05, 0.05, length + 0.1),
      paint,
    );
    roof.position.set(0, 1.425, (roofFront.z + roofRear.z) / 2);
    roof.rotation.x = -Math.atan2(roofFront.y - roofRear.y, length);
    const spoiler = new Mesh(new BoxGeometry(1.1, 0.035, 0.24), paint);
    spoiler.position.set(0, 1.415, roofRear.z - 0.13);
    shell.add(roof, spoiler);

    for (const side of [1, -1]) {
      const at = ({ x, y, z }: Vector3) => new Vector3(x * side, y, z);
      // Painted panel behind the rear door window, just outside the glass
      const panel = [
        along(beltFront, beltRear, 0.8),
        beltRear,
        roofRear,
        along(roofFront, roofRear, 0.82),
      ].map((corner) => at(corner).add(new Vector3(side * 0.012, 0, 0)));
      shell.add(
        new Mesh(quads([side > 0 ? panel : panel.toReversed()]), paint),
      );
      shell.add(
        beam(at(beltFront), at(roofFront), 0.06, 0.05, paint),
        beam(at(beltRear), at(roofRear), 0.07, 0.06, paint),
        beam(at(roofFront), at(roofRear), 0.05, 0.05, paint),
        beam(
          at(along(beltFront, beltRear, 0.5)),
          at(along(roofFront, roofRear, 0.38)),
          0.03,
          0.08,
          trim,
        ),
      );
    }
  }
}
