import type { Vector3 } from "three";

import type { Visibility } from "./Visibility";

/** Things to draw. The first `shadows` of them also cast a shadow */
export type VisibleItems = { items: number[]; shadows: number };

/**
 * Chooses what is worth drawing
 * @param count - how many things there are
 * @param visibility - what this frame can show
 * @param centerOf - middle of a thing, by index
 * @param radiusOf - size of a thing, by index (m)
 * @param distance - farther than this it is not drawn (m)
 * @param castShadow - whether these things have shadows
 */
export const sortVisible = (
  count: number,
  visibility: Visibility,
  centerOf: (index: number) => Vector3,
  radiusOf: (index: number) => number,
  distance: number,
  castShadow = true,
): VisibleItems => {
  const items: number[] = [];
  const pictureOnly: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const [center, radius] = [centerOf(index), radiusOf(index)];
    if (castShadow && visibility.castsShadow(center, radius)) items.push(index);
    else if (visibility.sees(center, radius, distance)) pictureOnly.push(index);
  }
  const shadows = items.length;
  items.push(...pictureOnly);
  return { items, shadows };
};
