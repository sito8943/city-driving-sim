import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/**
 * Square picture that can repeat
 * @param size - pixels per side
 * @param paint - draws it
 */
export const draw = (
  size: number,
  paint: (context: CanvasRenderingContext2D) => void,
): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is not available");
  paint(context);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/**
 * Speckled ground texture
 * @param base - RGB of the surface
 * @param spread - how far each speck strays from the base color. Keep it low
 *   on roads: at speed, specks turn into noise that boils
 * @returns a texture that repeats
 */
export const speckledTexture = (
  base: readonly [number, number, number],
  spread: number,
): CanvasTexture =>
  draw(256, (context) => {
    const image = context.createImageData(256, 256);
    for (let index = 0; index < image.data.length; index += 4) {
      const shade = (Math.random() - 0.5) * spread;
      base.forEach((channel, offset) => {
        image.data[index + offset] = channel + shade;
      });
      image.data[index + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  });

/** Red and white stripes, one pair per repeat */
export const kerbTexture = (): CanvasTexture =>
  draw(16, (context) => {
    context.fillStyle = "#d9d9d6";
    context.fillRect(0, 0, 16, 16);
    context.fillStyle = "#b3262b";
    context.fillRect(0, 0, 16, 8);
  });

/** Spanish P-13 sign: bend ahead, red triangle on white */
export const bendTexture = (toLeft: boolean): CanvasTexture =>
  draw(256, (context) => {
    const triangle = (margin: number, color: string) => {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(128, margin * 2);
      context.lineTo(256 - margin * 1.73, 256 - margin);
      context.lineTo(margin * 1.73, 256 - margin);
      context.fill();
    };
    triangle(0, "#c4161c");
    triangle(24, "#f6f6f2");
    if (toLeft) {
      context.translate(256, 0);
      context.scale(-1, 1);
    }
    context.strokeStyle = "#111111";
    context.lineWidth = 17;
    context.beginPath();
    context.moveTo(112, 218);
    context.quadraticCurveTo(108, 160, 140, 136);
    context.stroke();
    context.fillStyle = "#111111";
    context.beginPath();
    context.moveTo(163, 117);
    context.lineTo(153, 158);
    context.lineTo(122, 120);
    context.fill();
  });

/** Spanish S-7 sign: advised speed, white on blue */
export const advisedSpeedTexture = (speed: number): CanvasTexture =>
  draw(256, (context) => {
    context.fillStyle = "#f6f6f2";
    context.fillRect(0, 0, 256, 256);
    context.fillStyle = "#0b4ea2";
    context.fillRect(10, 10, 236, 236);
    context.fillStyle = "#f6f6f2";
    context.font = "bold 168px Arial, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(String(speed), 128, 138);
  });
