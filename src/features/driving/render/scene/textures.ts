import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

const draw = (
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
 * @param spread - how far each speck strays from the base color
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
