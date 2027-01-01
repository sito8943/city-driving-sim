import type { CanvasTexture } from "three";

import { draw } from "../scene/textures";

/** Meters of wall covered by one repeat of each picture */
export const FACADE_TILE = { width: 6.4, height: 6.2 };
export const SHOP_TILE = 8;

type Style = {
  wall: string;
  trim: string;
  shutters?: string;
  balcony: boolean;
};

/** One per building style */
export const STYLES: readonly Style[] = [
  { wall: "#cdbd9c", trim: "#e9dfc8", shutters: "#5d6f5a", balcony: true },
  { wall: "#b5785a", trim: "#d9b79c", balcony: false },
  { wall: "#c9c7c0", trim: "#eceae4", shutters: "#7a5a43", balcony: true },
  { wall: "#8d9299", trim: "#b9bec4", balcony: false },
  { wall: "#d5a862", trim: "#efdcb4", shutters: "#39586b", balcony: true },
];

/** Two floors of two windows */
export const facadeTexture = ({
  wall,
  trim,
  shutters,
  balcony,
}: Style): CanvasTexture =>
  draw(512, (context) => {
    context.fillStyle = wall;
    context.fillRect(0, 0, 512, 512);
    for (let speck = 0; speck < 2600; speck += 1) {
      context.fillStyle = `rgba(${speck % 2 ? "255,255,255" : "0,0,0"},0.035)`;
      context.fillRect(Math.random() * 512, Math.random() * 512, 5, 5);
    }
    for (const floor of [0, 256]) {
      context.fillStyle = trim;
      context.fillRect(0, floor + 244, 512, 12);
      for (const bay of [0, 256]) {
        const [x, y] = [bay + 82, floor + 54];
        context.fillStyle = trim;
        context.fillRect(x - 9, y - 9, 110, 168);
        const glass = context.createLinearGradient(x, y, x + 92, y + 150);
        glass.addColorStop(0, "#5f7686");
        glass.addColorStop(0.5, "#27343f");
        glass.addColorStop(1, "#3c4d5a");
        context.fillStyle = glass;
        context.fillRect(x, y, 92, 150);
        context.fillStyle = trim;
        context.fillRect(x + 43, y, 6, 150);
        context.fillRect(x, y + 42, 92, 5);
        if (shutters) {
          context.fillStyle = shutters;
          context.fillRect(x - 46, y - 4, 36, 158);
          context.fillRect(x + 102, y - 4, 36, 158);
          context.fillStyle = "rgba(0,0,0,0.18)";
          for (let slat = 4; slat < 150; slat += 12) {
            context.fillRect(x - 42, y + slat, 28, 4);
            context.fillRect(x + 106, y + slat, 28, 4);
          }
        }
        if (!balcony) continue;
        context.fillStyle = "rgba(0,0,0,0.28)";
        context.fillRect(x - 40, y + 156, 172, 10);
        context.fillStyle = "#22262a";
        context.fillRect(x - 40, y + 92, 172, 5);
        for (let bar = 0; bar <= 172; bar += 11)
          context.fillRect(x - 40 + bar, y + 92, 3, 62);
      }
    }
  });

/** Ground floor: a shop window with its awning and a front door */
export const shopTexture = (): CanvasTexture =>
  draw(512, (context) => {
    context.fillStyle = "#6b6660";
    context.fillRect(0, 0, 512, 512);
    context.fillStyle = "#4f4b47";
    context.fillRect(0, 440, 512, 72);
    const glass = context.createLinearGradient(0, 130, 330, 440);
    glass.addColorStop(0, "#8fa3ae");
    glass.addColorStop(0.45, "#33424c");
    glass.addColorStop(1, "#54666f");
    context.fillStyle = "#1d1f22";
    context.fillRect(24, 110, 316, 330);
    context.fillStyle = glass;
    context.fillRect(34, 130, 142, 300);
    context.fillRect(188, 130, 142, 300);
    context.fillStyle = "#e8dfcb";
    context.fillRect(24, 40, 316, 52);
    for (let stripe = 0; stripe < 8; stripe += 1) {
      context.fillStyle = stripe % 2 ? "#efeae0" : "#2f6b5b";
      context.fillRect(16 + stripe * 41.5, 92, 41.5, 46);
    }
    context.fillStyle = "#3c2a1e";
    context.fillRect(382, 120, 96, 392);
    context.fillStyle = "#54402f";
    context.fillRect(392, 180, 34, 300);
    context.fillRect(434, 180, 34, 300);
    context.fillStyle = "#6d808c";
    context.fillRect(392, 130, 76, 40);
  });

/** Square paving of a sidewalk */
export const pavingTexture = (): CanvasTexture =>
  draw(256, (context) => {
    context.fillStyle = "#a7a49c";
    context.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 64)
      for (let z = 0; z < 256; z += 64) {
        context.fillStyle = `rgba(0,0,0,${Math.random() * 0.09})`;
        context.fillRect(x, z, 64, 64);
        context.strokeStyle = "rgba(60,58,54,0.5)";
        context.lineWidth = 2;
        context.strokeRect(x, z, 64, 64);
      }
  });

/** R-2 sign. Transparent outside the octagon */
export const stopTexture = (): CanvasTexture =>
  draw(256, (context) => {
    const octagon = (radius: number, color: string) => {
      context.fillStyle = color;
      context.beginPath();
      for (let corner = 0; corner < 8; corner += 1) {
        const angle = ((corner + 0.5) * Math.PI) / 4;
        context.lineTo(
          128 + Math.cos(angle) * radius,
          128 + Math.sin(angle) * radius,
        );
      }
      context.fill();
    };
    octagon(136, "#f6f6f2");
    octagon(124, "#c4161c");
    context.fillStyle = "#f6f6f2";
    context.font = "bold 82px Arial, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("STOP", 128, 134);
  });

/** R-301 sign: speed limit */
export const limitTexture = (kmh: number): CanvasTexture =>
  draw(256, (context) => {
    const disc = (radius: number, color: string) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(128, 128, radius, 0, Math.PI * 2);
      context.fill();
    };
    disc(127, "#c4161c");
    disc(94, "#f6f6f2");
    context.fillStyle = "#111111";
    context.font = "bold 112px Arial, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(String(kmh), 128, 136);
  });
