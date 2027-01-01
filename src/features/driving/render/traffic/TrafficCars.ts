import {
  Color,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type InstancedMesh,
  type Material,
} from "three";

import {
  CAR_COLORS,
  MASS_HEIGHT,
  WHEEL_RADIUS,
  WHEEL_WIDTH,
  WHEELBASE,
  type TrafficCar,
} from "@/features/driving/sim";

import { BODY_SHIFT, CarModel } from "../car";
import { createInstances, merge } from "./instances";

const WHEEL_X = 0.76;
const WHEELS = [
  [WHEEL_X, WHEELBASE / 2],
  [-WHEEL_X, WHEELBASE / 2],
  [WHEEL_X, -WHEELBASE / 2],
  [-WHEEL_X, -WHEELBASE / 2],
] as const;

/** Lamp colors: [off, on] */
const LAMPS = {
  brake: [0x4a0a0d, 0xff2d22],
  signal: [0x5c3410, 0xffa21c],
} as const;

const ONE = new Vector3(1, 1, 1);
const UP = new Vector3(0, 1, 0);

const lamp = () => new MeshBasicMaterial({ toneMapped: false });

const disc = (radius: number, width: number, sides: number) =>
  new CylinderGeometry(radius, radius, width, sides).rotateZ(Math.PI / 2);

/** Every other car, drawn part by part: one draw for all the bodies, and so on */
export class TrafficCars {
  readonly root = new Group();
  private readonly bodies: InstancedMesh[] = [];
  private readonly lamps: Record<"brake" | "left" | "right", InstancedMesh>;
  private readonly wheels: InstancedMesh[];
  private readonly shown: string[] = [];

  private readonly matrix = new Matrix4();
  private readonly part = new Matrix4();
  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly color = new Color();

  constructor(cars: readonly TrafficCar[]) {
    const model = new CarModel([], false);
    const { paint, brakeLight, signalLights } = model.parts;
    // From the player's center of mass to the ground below the middle
    model.root.position.set(0, MASS_HEIGHT, -BODY_SHIFT);
    model.root.updateMatrixWorld(true);
    const shapes = new Map<Material, BufferGeometry[]>();
    model.root.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const { geometry, material } = part as Mesh<BufferGeometry, Material>;
      const list = shapes.get(material) ?? [];
      list.push(geometry.clone().applyMatrix4(part.matrixWorld));
      shapes.set(material, list);
    });

    const add = (material: Material, drawn = material): InstancedMesh => {
      const mesh = createInstances(
        merge(shapes.get(material) ?? []),
        drawn,
        cars.length,
      );
      shapes.delete(material);
      this.bodies.push(mesh);
      return mesh;
    };
    this.lamps = {
      brake: add(brakeLight, lamp()),
      left: add(signalLights.left, lamp()),
      right: add(signalLights.right, lamp()),
    };
    // White under the color of each car
    paint.color.set(0xffffff);
    const painted = add(paint);
    cars.forEach((car, index) =>
      painted.setColorAt(index, this.color.set(CAR_COLORS[car.color])),
    );
    for (const material of shapes.keys()) add(material);

    this.wheels = this.createWheels(cars.length);
    this.root.add(...this.bodies, ...this.wheels);
  }

  /**
   * @param cars - same cars as in the constructor
   * @param blend - progress between the last two physics steps, 0 to 1
   */
  update(cars: readonly TrafficCar[], blend: number): void {
    cars.forEach((car, index) => {
      const { pose, steerAngle, wheelRotation } = car;
      this.position.lerpVectors(pose.lastPosition, pose.position, blend);
      this.rotation.slerpQuaternions(pose.lastRotation, pose.rotation, blend);
      this.matrix.compose(this.position, this.rotation, ONE);
      for (const body of this.bodies) body.setMatrixAt(index, this.matrix);
      WHEELS.forEach(([x, z], wheel) => {
        this.rotation.setFromAxisAngle(UP, z > 0 ? steerAngle : 0);
        this.part
          .makeRotationX(wheelRotation)
          .premultiply(
            new Matrix4().compose(
              this.position.set(x, WHEEL_RADIUS, z),
              this.rotation,
              ONE,
            ),
          )
          .premultiply(this.matrix);
        for (const mesh of this.wheels)
          mesh.setMatrixAt(index * WHEELS.length + wheel, this.part);
      });
      this.light(car, index);
    });
    for (const mesh of [...this.bodies, ...this.wheels])
      mesh.instanceMatrix.needsUpdate = true;
  }

  private light(car: TrafficCar, index: number): void {
    const { braking, lit } = car;
    const shown = [braking, lit.left, lit.right].join();
    if (shown === this.shown[index]) return;
    this.shown[index] = shown;
    const paint = (
      mesh: InstancedMesh,
      on: boolean,
      [dark, bright]: readonly [number, number],
    ) => {
      mesh.setColorAt(index, this.color.set(on ? bright : dark));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    paint(this.lamps.brake, braking, LAMPS.brake);
    paint(this.lamps.left, lit.left, LAMPS.signal);
    paint(this.lamps.right, lit.right, LAMPS.signal);
  }

  /** Simpler than the player's: there are many, and far away */
  private createWheels(cars: number): InstancedMesh[] {
    const spokes = Array.from({ length: 5 }, (_, index) =>
      disc(0.045, WHEEL_WIDTH + 0.02, 8)
        .translate(0, WHEEL_RADIUS * 0.42, 0)
        .rotateX((index / 5) * Math.PI * 2),
    );
    const count = cars * WHEELS.length;
    return [
      createInstances(
        merge([disc(WHEEL_RADIUS, WHEEL_WIDTH, 22), ...spokes]),
        new MeshStandardMaterial({ color: 0x17181a, roughness: 0.92 }),
        count,
      ),
      createInstances(
        disc(WHEEL_RADIUS * 0.66, WHEEL_WIDTH + 0.01, 18),
        new MeshStandardMaterial({
          color: 0xa9adb4,
          metalness: 0.7,
          roughness: 0.4,
        }),
        count,
      ),
    ];
  }
}
