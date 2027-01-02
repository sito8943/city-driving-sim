import {
  BoxGeometry,
  Group,
  MeshStandardMaterial,
  PlaneGeometry,
  type CanvasTexture,
} from "three";

import type { Highway, HighwaySign } from "@/features/driving/sim";

import { createPlates, repeat, steel } from "../city/furniture";
import { limitTexture } from "../city/textures";
import { draw } from "../scene/textures";

/** Blue signs over the edge of the road (m) */
const PANEL = { width: 4.4, height: 2.2, bottom: 2 };

type Panel = Extract<HighwaySign, { kind: "panel" }>;
type Limit = Extract<HighwaySign, { kind: "limit" }>;

const panelTexture = ({ text, arrow }: Panel): CanvasTexture =>
  draw(512, (context) => {
    const stretch = PANEL.width / PANEL.height;
    context.scale(1, stretch);
    const height = 512 / stretch;
    context.fillStyle = "#f4f4f0";
    context.fillRect(0, 0, 512, height);
    context.fillStyle = "#0a4ba0";
    context.fillRect(7, 7, 498, height - 14);
    context.fillStyle = "#f4f4f0";
    context.textBaseline = "middle";
    context.textAlign = arrow ? "left" : "center";
    context.font = "bold 58px Arial, sans-serif";
    const room = arrow ? 350 : 460;
    text.forEach((line, index) =>
      context.fillText(
        line,
        arrow ? 34 : 256,
        height / 2 + (index - (text.length - 1) / 2) * 84,
        room,
      ),
    );
    if (!arrow) return;
    context.translate(446, height / 2);
    context.rotate(arrow === "right" ? Math.PI / 4 : 0);
    context.beginPath();
    for (const [x, y] of [
      [0, -62],
      [38, -14],
      [12, -14],
      [12, 60],
      [-12, 60],
      [-12, -14],
      [-38, -14],
    ])
      context.lineTo(x, y);
    context.fill();
  });

export const createHighwaySigns = ({ signs }: Highway): Group => {
  const group = new Group();
  const limits = signs.filter((sign): sign is Limit => sign.kind === "limit");
  for (const kmh of new Set(limits.map((sign) => sign.kmh)))
    group.add(
      createPlates(
        limits.filter((sign) => sign.kmh === kmh),
        limitTexture(kmh),
        1.2,
        2.5,
      ),
    );

  const panels = signs.filter((sign): sign is Panel => sign.kind === "panel");
  const { width, height, bottom } = PANEL;
  const metal = steel();
  const top = bottom + height;
  for (const side of [-1, 1])
    group.add(
      repeat(
        new BoxGeometry(0.12, top, 0.12).translate(
          side * width * 0.32,
          top / 2,
          -0.1,
        ),
        metal,
        panels,
      ),
    );
  group.add(
    repeat(
      new BoxGeometry(width, height, 0.05).translate(0, bottom + height / 2, 0),
      metal,
      panels,
    ),
  );
  const faces = new Map<string, Panel[]>();
  for (const panel of panels) {
    const key = [...panel.text, panel.arrow].join();
    faces.set(key, [...(faces.get(key) ?? []), panel]);
  }
  for (const places of faces.values())
    group.add(
      repeat(
        new PlaneGeometry(width, height).translate(
          0,
          bottom + height / 2,
          0.03,
        ),
        new MeshStandardMaterial({
          map: panelTexture(places[0]),
          roughness: 0.5,
        }),
        places,
        { castShadow: false },
      ),
    );
  return group;
};
