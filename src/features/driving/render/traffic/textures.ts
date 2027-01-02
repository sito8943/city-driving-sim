import type { CanvasTexture } from "three";

import { draw } from "../scene/textures";

/** Side of a police car: blue squares, and the name below */
export const policeTexture = (): CanvasTexture =>
  draw(256, (context) => {
    context.fillStyle = "#f2f4f5";
    context.fillRect(0, 0, 256, 256);
    context.fillStyle = "#123a8c";
    for (let column = 0; column < 12; column += 1)
      for (let row = 0; row < 2; row += 1)
        if ((column + row) % 2 === 0)
          context.fillRect(column * 21.34, row * 46, 21.34, 46);
    // Drawn tall, because the band on the car is long and low
    context.setTransform(0.34, 0, 0, 1, 128, 180);
    context.font = "bold 150px Poppins, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("POLICÍA", 0, 0);
  });

/** Spanish sign of new drivers: a white L on green */
export const learnerTexture = (): CanvasTexture =>
  draw(128, (context) => {
    context.fillStyle = "#00864b";
    context.fillRect(0, 0, 128, 128);
    context.fillStyle = "#f4f4ef";
    context.fillRect(38, 20, 20, 88);
    context.fillRect(38, 90, 56, 18);
  });

/** Light of two headlights on a road: it starts below and opens upwards */
export const beamTexture = (): CanvasTexture =>
  draw(128, (context) => {
    const image = context.createImageData(128, 128);
    for (let row = 0; row < 128; row += 1)
      for (let column = 0; column < 128; column += 1) {
        const ahead = 1 - row / 127;
        const half = 0.2 + 0.3 * Math.sqrt(ahead);
        const side = Math.abs(column / 127 - 0.5) / half;
        const across = Math.max(0, 1 - side * side) ** 1.5;
        const along = Math.min(1, ahead * 7) * (1 - ahead) ** 1.4;
        const at = (row * 128 + column) * 4;
        image.data.fill(255 * across * along, at, at + 3);
        image.data[at + 3] = 255;
      }
    context.putImageData(image, 0, 0);
  });
