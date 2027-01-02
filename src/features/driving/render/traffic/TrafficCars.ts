import {
  Color,
  CylinderGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Fog,
  type Material,
} from "three";

import {
  CAR_COLORS,
  DriverLevel,
  MASS_HEIGHT,
  POLICE_COLOR,
  WHEEL_RADIUS,
  WHEEL_WIDTH,
  WHEELBASE,
  type TrafficCar,
  type Weather,
} from "@/features/driving/sim";

import { BODY_SHIFT, CarModel, LAMP_GLOW } from "../car";
import { CulledInstances, sortVisible, type Visibility } from "../visibility";
import { CarGlow } from "./CarGlow";
import { merge } from "./merge";
import { PoliceParts } from "./PoliceParts";
import { learnerTexture } from "./textures";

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
  /** Not braking, with the lights on */
  tail: [0x9c1712, 0xff2d22],
  signal: [0x5c3410, 0xffa21c],
} as const;

/** Just behind the bodywork, from the middle of the car (m) */
const LEARNER_Z = -2.08;

/** Sphere around a car, from the ground below its middle (m) */
const RADIUS = 2.4;

/** The body tilts around this height, so it stays over its wheels (m) */
const TILT_HEIGHT = WHEEL_RADIUS;

const ONE = new Vector3(1, 1, 1);
const UP = new Vector3(0, 1, 0);

const lamp = () => new MeshBasicMaterial({ toneMapped: false });

const disc = (radius: number, width: number, sides: number) =>
  new CylinderGeometry(radius, radius, width, sides).rotateZ(Math.PI / 2);

/** Every other car in sight, drawn part by part: one draw for all the bodies, and so on */
export class TrafficCars {
  readonly root = new Group();
  private readonly bodies: CulledInstances[] = [];
  private readonly lamps: Record<"brake" | "left" | "right", CulledInstances>;
  private readonly wheels: CulledInstances[];
  private readonly painted: CulledInstances;
  /** L on the cars of new drivers */
  private readonly learners: CulledInstances;

  private readonly police: PoliceParts;
  private readonly glow: CarGlow;
  private readonly headlight: MeshStandardMaterial;
  private lampsOn = false;
  private clock = 0;

  private readonly matrix = new Matrix4();
  private readonly tilted = new Matrix4();
  private readonly tilt = new Euler();
  private readonly axle = new Matrix4();
  private readonly part = new Matrix4();
  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly color = new Color();

  constructor(cars: readonly TrafficCar[]) {
    const model = new CarModel([], false);
    const { paint, brakeLight, signalLights, headlight } = model.parts;
    this.headlight = headlight;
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

    const add = (material: Material, drawn = material): CulledInstances => {
      const mesh = new CulledInstances(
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
    this.painted = add(paint);
    for (const material of shapes.keys()) add(material);

    this.wheels = this.createWheels(cars.length);
    this.learners = new CulledInstances(
      // On the tailgate, left of the number plate
      new PlaneGeometry(0.2, 0.25)
        .rotateY(Math.PI)
        .translate(0.39, 0.64, LEARNER_Z),
      new MeshStandardMaterial({ map: learnerTexture(), roughness: 0.6 }),
      cars.length,
    );
    this.police = new PoliceParts(cars.length);
    this.glow = new CarGlow(cars.length);
    this.root.add(
      ...this.bodies,
      ...this.wheels,
      this.learners,
      this.police.root,
      this.glow.root,
    );
    // Before the first draw, or the shaders would not know about colors
    cars.forEach((car, slot) => this.colorize(car, slot));
  }

  /**
   * @param cars - same cars as in the constructor
   * @param blend - progress between the last two physics steps, 0 to 1
   * @param visibility - what this frame can show
   * @param distance - farther than this they are not drawn (m)
   * @param elapsed - frame time (s)
   */
  update(
    cars: readonly TrafficCar[],
    blend: number,
    visibility: Visibility,
    distance: number,
    elapsed: number,
  ): void {
    this.clock += elapsed;
    this.police.begin();
    this.glow.begin();
    const { items, shadows } = sortVisible(
      cars.length,
      visibility,
      (index) => cars[index].pose.position,
      () => RADIUS,
      distance,
    );
    let learners = 0;
    items.forEach((item, slot) => {
      const car = cars[item];
      const { pose, steerAngle, wheelRotation, sway } = car;
      this.position.lerpVectors(pose.lastPosition, pose.position, blend);
      this.rotation.slerpQuaternions(pose.lastRotation, pose.rotation, blend);
      this.matrix.compose(this.position, this.rotation, ONE);
      this.tilted
        .makeRotationFromEuler(this.tilt.set(sway.pitch, 0, sway.roll))
        .setPosition(0, TILT_HEIGHT, 0)
        .multiply(this.part.makeTranslation(0, -TILT_HEIGHT, 0))
        .premultiply(this.matrix);
      for (const body of this.bodies) body.setMatrixAt(slot, this.tilted);
      if (this.lampsOn) this.glow.add(this.tilted, car.braking);
      if (car.driver.level === DriverLevel.Rookie) {
        this.learners.setMatrixAt(learners, this.tilted);
        learners += 1;
      }
      if (car.police)
        this.police.add(
          this.tilted,
          this.color,
          car.duty !== undefined,
          // Not all at the same time
          this.clock + item * 0.37,
          slot < shadows,
        );
      WHEELS.forEach(([x, z], wheel) => {
        this.rotation.setFromAxisAngle(UP, z > 0 ? steerAngle : 0);
        this.part
          .makeRotationX(wheelRotation)
          .premultiply(
            this.axle.compose(
              this.position.set(x, WHEEL_RADIUS, z),
              this.rotation,
              ONE,
            ),
          )
          .premultiply(this.matrix);
        for (const mesh of this.wheels)
          mesh.setMatrixAt(slot * WHEELS.length + wheel, this.part);
      });
      this.colorize(car, slot);
    });
    this.learners.show(learners, 0);
    this.police.show();
    this.glow.show();
    for (const mesh of this.bodies) mesh.show(items.length, shadows);
    for (const mesh of this.wheels)
      mesh.show(items.length * WHEELS.length, shadows * WHEELS.length);
  }

  /** Everybody has the lights on when they are needed */
  shine({ lampsNeeded, dark }: Weather, fog: Fog): void {
    this.lampsOn = lampsNeeded;
    this.headlight.emissiveIntensity = LAMP_GLOW[lampsNeeded ? "on" : "off"];
    this.glow.shine(lampsNeeded, dark, fog);
  }

  /** The copies of a car change place every frame, so its colors follow */
  private colorize(
    { color, braking, lit, police }: TrafficCar,
    slot: number,
  ): void {
    const paint = (
      mesh: CulledInstances,
      on: boolean,
      [dark, bright]: readonly [number, number],
    ) => mesh.setColorAt(slot, this.color.set(on ? bright : dark));
    this.painted.setColorAt(
      slot,
      this.color.set(police ? POLICE_COLOR : CAR_COLORS[color]),
    );
    paint(this.lamps.brake, braking, LAMPS[this.lampsOn ? "tail" : "brake"]);
    paint(this.lamps.left, lit.left, LAMPS.signal);
    paint(this.lamps.right, lit.right, LAMPS.signal);
  }

  /** Simpler than the player's: there are many, and far away */
  private createWheels(cars: number): CulledInstances[] {
    const spokes = Array.from({ length: 5 }, (_, index) =>
      disc(0.045, WHEEL_WIDTH + 0.02, 8)
        .translate(0, WHEEL_RADIUS * 0.42, 0)
        .rotateX((index / 5) * Math.PI * 2),
    );
    const count = cars * WHEELS.length;
    return [
      new CulledInstances(
        merge([disc(WHEEL_RADIUS, WHEEL_WIDTH, 22), ...spokes]),
        new MeshStandardMaterial({ color: 0x17181a, roughness: 0.92 }),
        count,
      ),
      new CulledInstances(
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
