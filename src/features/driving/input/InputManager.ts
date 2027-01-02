import { clamp, type DriverInput } from "@/features/driving/sim";

import { KEYS, PAD_BUTTONS } from "./constants";
import { STOCK_CONTROLS, type ControlOptions } from "./options";
import type { DriverCommand, KeyAction } from "./types";

const approach = (value: number, target: number, step: number) =>
  value + clamp(target - value, -step, step);

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.matches("input:not([type=range]), textarea, select");

/** Turns keyboard and gamepad into driver input */
export class InputManager {
  private readonly held = new Set<KeyAction>();
  private readonly pressedButtons = new Set<number>();
  private readonly onCommand: (command: DriverCommand) => void;
  private readonly onKey: (key: string, down: boolean) => void;
  private readonly state: DriverInput = {
    throttle: 0,
    brake: 0,
    handbrake: 0,
    steer: 0,
  };
  private padHonks = false;
  /** Off while a dialog is open, so its keys do not drive the car */
  enabled = true;
  options: Readonly<ControlOptions> = STOCK_CONTROLS;

  /**
   * @param onCommand - runs on one-time actions: shift, reset, camera...
   * @param onKey - told about every game key, for the drive log
   */
  constructor(
    onCommand: (command: DriverCommand) => void,
    onKey: (key: string, down: boolean) => void,
  ) {
    this.onCommand = onCommand;
    this.onKey = onKey;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.release);
  }

  get heldActions(): KeyAction[] {
    return [...this.held];
  }

  /** Down now, on any device */
  get horn(): boolean {
    return this.held.has("horn") || this.padHonks;
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.release);
  }

  /** Lets go of every control */
  readonly release = (): void => {
    this.held.clear();
    this.padHonks = false;
    Object.assign(this.state, {
      throttle: 0,
      brake: 0,
      handbrake: 0,
      steer: 0,
    });
  };

  /**
   * Reads the devices, once per frame
   * @param elapsed - frame time (s)
   * @returns current driver input
   */
  read(elapsed: number): DriverInput {
    const key = (action: KeyAction) => (this.held.has(action) ? 1 : 0);
    const pad = this.readGamepad();
    const { pedalPress, pedalRelease } = this.options;

    // A key is all or nothing: ramp it like a foot moving on the pedal
    const pedal = (value: number, target: number) =>
      approach(
        value,
        target,
        elapsed * (target > value ? pedalPress : pedalRelease),
      );
    this.state.throttle = pedal(
      this.state.throttle,
      Math.max(key("throttle"), pad.throttle),
    );
    this.state.brake = pedal(
      this.state.brake,
      Math.max(key("brake"), pad.brake),
    );
    this.state.handbrake = Math.max(key("handbrake"), pad.handbrake);
    this.state.steer = clamp(key("left") - key("right") + pad.steer, -1, 1);
    return this.state;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled || isTyping(event.target)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const binding = KEYS[event.code];
    if (!binding) return;
    event.preventDefault();
    if (!event.repeat) this.onKey(event.code, true);
    if ("command" in binding) {
      if (!event.repeat) this.onCommand(binding.command);
    } else this.held.add(binding.hold);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    const binding = KEYS[event.code];
    if (!binding) return;
    if (this.enabled) this.onKey(event.code, false);
    if ("hold" in binding) this.held.delete(binding.hold);
  };

  private readGamepad(): DriverInput {
    const pad = navigator
      .getGamepads?.()
      .find((candidate) => candidate?.mapping === "standard");
    this.padHonks =
      this.enabled && pad?.buttons[PAD_BUTTONS.horn]?.pressed === true;
    if (!pad || !this.enabled)
      return { throttle: 0, brake: 0, handbrake: 0, steer: 0 };

    for (const [button, command] of PAD_BUTTONS.commands) {
      const pressed = pad.buttons[button].pressed;
      if (pressed && !this.pressedButtons.has(button)) this.onCommand(command);
      if (pressed) this.pressedButtons.add(button);
      else this.pressedButtons.delete(button);
    }
    const { stickDeadzone, stickCurve } = this.options;
    const stick = pad.axes[0];
    const travel = Math.max(0, Math.abs(stick) - stickDeadzone);
    return {
      throttle: pad.buttons[PAD_BUTTONS.throttle].value,
      brake: pad.buttons[PAD_BUTTONS.brake].value,
      handbrake: pad.buttons[PAD_BUTTONS.handbrake].value,
      // Softer near the center, for small corrections
      steer: -Math.sign(stick) * (travel / (1 - stickDeadzone)) ** stickCurve,
    };
  }
}
