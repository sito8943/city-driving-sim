import type { CanvasTexture } from "three";

import { draw } from "../scene/textures";

/** Spanish sign of new drivers: a white L on green */
export const learnerTexture = (): CanvasTexture =>
  draw(128, (context) => {
    context.fillStyle = "#00864b";
    context.fillRect(0, 0, 128, 128);
    context.fillStyle = "#f4f4ef";
    context.fillRect(38, 20, 20, 88);
    context.fillRect(38, 90, 56, 18);
  });
