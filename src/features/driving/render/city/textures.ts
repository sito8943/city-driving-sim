import type { CanvasTexture } from "three";

import { seededRandom } from "@/features/driving/sim";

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

/** Facade pictures covered by one picture of lit windows, each way */
export const LIT_TILES = 8;

/** Windows of a town at night: behind some of them there is somebody */
export const litWindowsTexture = (): CanvasTexture => {
  const texture = draw(1024, (context) => {
    context.fillStyle = "#000000";
    context.fillRect(0, 0, 1024, 1024);
    const random = seededRandom(5150);
    const bays = LIT_TILES * 2;
    const scale = 1024 / (bays * 256);
    for (let floor = 0; floor < bays; floor += 1)
      for (let bay = 0; bay < bays; bay += 1) {
        if (random() > 0.3) continue;
        const shade = 0.35 + random() * 0.65;
        const cool = random() < 0.2;
        const [red, green, blue] = (
          cool ? [190, 215, 255] : [255, 196, 118]
        ).map((channel) => Math.round(channel * shade));
        context.fillStyle = `rgb(${red},${green},${blue})`;
        const [x, y] = [bay * 256 + 82, floor * 256 + 54];
        for (const pane of [0, 49])
          context.fillRect(
            (x + pane) * scale,
            y * scale,
            43 * scale,
            150 * scale,
          );
      }
  });
  texture.repeat.setScalar(1 / LIT_TILES);
  return texture;
};

/** What shines in `shopTexture` at night: warm, with goods in front */
export const litShopTexture = (): CanvasTexture =>
  draw(256, (context) => {
    context.fillStyle = "#000000";
    context.fillRect(0, 0, 256, 256);
    const random = seededRandom(88);
    for (const left of [17, 94]) {
      const light = context.createLinearGradient(0, 69, 0, 215);
      light.addColorStop(0, "#ffe2b4");
      light.addColorStop(0.35, "#c9985c");
      light.addColorStop(1, "#5a3d22");
      context.fillStyle = light;
      context.fillRect(left, 69, 71, 146);
      for (const shelf of [128, 166, 204]) {
        context.fillStyle = "#2a1c10";
        context.fillRect(left, shelf, 71, 3);
        for (let x = left + 3; x < left + 62; x += 9) {
          const height = 8 + random() * 16;
          const hue = Math.round(random() * 360);
          context.fillStyle = `hsl(${hue} 16% ${14 + random() * 22}%)`;
          context.fillRect(x, shelf - height, 6, height);
        }
      }
    }
    context.fillStyle = "#6b4f31";
    context.fillRect(196, 65, 38, 20);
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

/** S-13 sign: pedestrian crossing */
export const crossingTexture = (): CanvasTexture =>
  draw(256, (context) => {
    context.fillStyle = "#f6f6f2";
    context.fillRect(0, 0, 256, 256);
    context.fillStyle = "#0b4ea2";
    context.fillRect(8, 8, 240, 240);
    context.fillStyle = "#f6f6f2";
    context.beginPath();
    context.moveTo(128, 28);
    context.lineTo(232, 216);
    context.lineTo(24, 216);
    context.fill();
    context.fillStyle = "#111111";
    for (let stripe = 0; stripe < 5; stripe += 1)
      context.fillRect(54 + stripe * 32, 190, 18, 16);
    context.beginPath();
    context.arc(130, 84, 11, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#111111";
    context.lineCap = "round";
    const limb = (width: number, ...points: Array<[number, number]>) => {
      context.lineWidth = width;
      context.beginPath();
      for (const [x, y] of points) context.lineTo(x, y);
      context.stroke();
    };
    limb(18, [128, 108], [126, 140]);
    limb(10, [126, 142], [142, 162], [148, 184]);
    limb(10, [126, 142], [114, 164], [98, 182]);
    limb(8, [130, 106], [148, 124], [160, 128]);
    limb(8, [126, 106], [108, 120], [102, 136]);
  });

/** Width divided by height of a street name plate */
export const PLATE_SHAPE = 2.8;

/** Blue enamel plate. The kind of street goes small above the name */
export const plateTexture = (street: string): CanvasTexture =>
  draw(512, (context) => {
    const [kind, ...name] = street.split(" ");
    const height = 512 / PLATE_SHAPE;
    context.scale(1, PLATE_SHAPE);
    context.fillStyle = "#f2f1ea";
    context.fillRect(0, 0, 512, height);
    context.fillStyle = "#12397d";
    context.fillRect(8, 8, 496, height - 16);
    context.fillStyle = "#f2f1ea";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "36px Georgia, serif";
    context.fillText(kind.toUpperCase(), 256, 48);
    context.font = "bold 62px Georgia, serif";
    context.fillText(name.join(" "), 256, 118, 470);
  });

const ROAD_PAINT = "#dededa";

/** Letters are stretched by the decal, so drivers read them from low down */
export const stopPaintTexture = (): CanvasTexture =>
  draw(256, (context) => {
    context.fillStyle = ROAD_PAINT;
    context.font = "bold 92px Arial, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.scale(1, 2.2);
    context.fillText("STOP", 128, 60, 236);
  });

export type LaneArrow = { left: boolean; ahead: boolean; right: boolean };

/** Arrow of a lane. Up is the way the cars go */
export const arrowTexture = ({
  left,
  ahead,
  right,
}: LaneArrow): CanvasTexture =>
  draw(256, (context) => {
    context.fillStyle = ROAD_PAINT;
    const shape = (...points: Array<[number, number]>) => {
      context.beginPath();
      for (const [x, y] of points) context.lineTo(x, y);
      context.fill();
    };
    context.fillRect(114, ahead ? 70 : 118, 28, ahead ? 178 : 130);
    if (ahead) shape([128, 6], [176, 80], [80, 80]);
    for (const side of [left && -1, right && 1]) {
      if (!side) continue;
      const at = (x: number) => 128 + side * x;
      shape(
        [at(-14), 140],
        [at(60), 104],
        [at(60), 82],
        [at(120), 118],
        [at(60), 156],
        [at(60), 132],
        [at(-14), 168],
      );
    }
  });
