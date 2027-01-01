import { PerspectiveCamera, Vector3, type Object3D } from "three";

import { DRIVER_EYE } from "../cockpit";

export const CameraView = {
  Chase: "chase",
  Cockpit: "cockpit",
  Far: "far",
  Hood: "hood",
} as const;

export type CameraView = (typeof CameraView)[keyof typeof CameraView];

const VIEWS = Object.values(CameraView);

/** A little down, so the road and the dashboard both fit */
const DRIVER_LOOK = new Vector3(0, -0.11, 1);
const DRIVER_FOV = 62;

const CHASE = {
  [CameraView.Chase]: { distance: 5.4, height: 1.55, look: 0.55 },
  [CameraView.Far]: { distance: 9, height: 3.4, look: 0.4 },
};

/** Follows the car. The chase views lag behind, so weight and slides show */
export class ChaseCamera {
  readonly camera = new PerspectiveCamera(58, 1, 0.25, 1600);
  private view: CameraView = CameraView.Chase;
  private readonly heading = new Vector3(0, 0, 1);
  private readonly target = new Vector3();
  private readonly forward = new Vector3();
  private height = 0;
  private snap = true;

  next(): void {
    this.view = VIEWS[(VIEWS.indexOf(this.view) + 1) % VIEWS.length];
    this.snap = true;
  }

  /** The picture is taken from the driver's seat */
  get inside(): boolean {
    return this.view === CameraView.Cockpit;
  }

  /** Jump to the car on the next frame, e.g. after a reset */
  jump(): void {
    this.snap = true;
  }

  /**
   * @param car - car model, already placed for this frame
   * @param speed - forward speed (m/s)
   * @param elapsed - frame time (s)
   */
  update(car: Object3D, speed: number, elapsed: number): void {
    const { camera } = this;
    if (this.view === CameraView.Cockpit) {
      camera.fov = DRIVER_FOV;
      camera.updateProjectionMatrix();
      camera.position.copy(DRIVER_EYE).applyQuaternion(car.quaternion);
      camera.position.add(car.position);
      camera.up.set(0, 1, 0).applyQuaternion(car.quaternion);
      this.target.copy(DRIVER_LOOK).applyQuaternion(car.quaternion);
      camera.lookAt(this.target.add(camera.position));
      this.snap = false;
      return;
    }
    this.forward.set(0, 0, 1).applyQuaternion(car.quaternion);
    const zoom = 58 + Math.min(14, Math.abs(speed) * 0.28);
    camera.fov +=
      (zoom - camera.fov) * (this.snap ? 1 : 1 - Math.exp(-elapsed * 4));
    camera.updateProjectionMatrix();

    if (this.view === CameraView.Hood) {
      camera.position.set(0, 0.62, 0.55).applyQuaternion(car.quaternion);
      camera.position.add(car.position);
      camera.up.set(0, 1, 0).applyQuaternion(car.quaternion);
      this.target.copy(camera.position).addScaledVector(this.forward, 20);
      camera.lookAt(this.target);
      this.snap = false;
      return;
    }

    const { distance, height, look } = CHASE[this.view];
    const flat = this.forward.setY(0).normalize();
    const turn = this.snap ? 1 : 1 - Math.exp(-elapsed * 9);
    this.heading.lerp(flat, turn).setY(0).normalize();
    this.height +=
      (car.position.y - this.height) *
      (this.snap ? 1 : 1 - Math.exp(-elapsed * 9));
    camera.up.set(0, 1, 0);
    camera.position
      .set(car.position.x, this.height + height, car.position.z)
      .addScaledVector(this.heading, -distance);
    this.target.set(car.position.x, this.height + look, car.position.z);
    camera.lookAt(this.target);
    this.snap = false;
  }
}
