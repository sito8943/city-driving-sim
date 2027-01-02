import type { CityPlan } from "./types";

/** City of the simulator. `public/cities/center.json` is the same */
export const STOCK_CITY: CityPlan = {
  name: "Center",
  seeds: { houses: 2027, trees: 31 },
  spawn: { line: 4, character: 5, heading: "down", meters: 26 },
  legend: { "=": "street", "#": "avenue", H: "houses", P: "park" },
  // Uneven blocks look less like a chessboard
  columns: [
    { kind: "street", name: "Calle del Olmo" },
    { size: 72 },
    { kind: "street", name: "Calle de la Luna" },
    { size: 80.75 },
    { kind: "avenue", name: "Avenida del Puerto" },
    { size: 66.75 },
    { kind: "street", name: "Calle del Molino" },
    { size: 78 },
    { kind: "street", name: "Calle de los Pinos" },
  ],
  rows: [
    { kind: "street", name: "Calle del Río" },
    { size: 69 },
    { kind: "street", name: "Calle Mayor" },
    { size: 76.75 },
    { kind: "avenue", name: "Avenida de la Estación" },
    { size: 80.75 },
    { kind: "street", name: "Calle del Sol" },
    { size: 70 },
    { kind: "street", name: "Calle Nueva" },
  ],
  map: [
    "====#====",
    "=H=H#H=P=",
    "====#====",
    "=H=H#H=H=",
    "#########",
    "=H=P#H=H=",
    "====#====",
    "=H=H#H=H=",
    "====#====",
  ],
};
