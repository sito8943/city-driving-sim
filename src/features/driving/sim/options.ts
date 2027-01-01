import { LIGHT_OPTIONS, STOCK_LIGHTS, type LightOptions } from "./city";
import {
  STOCK_SURFACES,
  SURFACE_OPTIONS,
  type SurfaceOptions,
} from "./surface";
import {
  HIGHWAY_OPTIONS,
  LEVEL_OPTIONS,
  STOCK_HIGHWAY,
  PEOPLE_OPTIONS,
  STOCK_LEVELS,
  STOCK_PEOPLE,
  STOCK_TRAFFIC,
  TRAFFIC_OPTIONS,
  type DriverLevels,
  type HighwayOptions,
  type PeopleOptions,
  type TrafficOptions,
} from "./traffic";
import {
  SIGNAL_OPTIONS,
  STOCK_SIGNALS,
  type SignalOptions,
} from "./turnSignals";
import { CAR_OPTIONS, STOCK_CAR, type CarOptions } from "./vehicle";

/** Everything that can be configured in the simulation */
export const SIM_OPTIONS = {
  car: CAR_OPTIONS,
  surfaces: SURFACE_OPTIONS,
  turnSignals: SIGNAL_OPTIONS,
  trafficLights: LIGHT_OPTIONS,
  traffic: TRAFFIC_OPTIONS,
  highway: HIGHWAY_OPTIONS,
  ...LEVEL_OPTIONS,
  pedestrians: PEOPLE_OPTIONS,
} as const;

export type SimOptions = DriverLevels & {
  car: CarOptions;
  surfaces: SurfaceOptions;
  turnSignals: SignalOptions;
  trafficLights: LightOptions;
  traffic: TrafficOptions;
  highway: HighwayOptions;
  pedestrians: PeopleOptions;
};

export const STOCK_SIM: Readonly<SimOptions> = {
  car: STOCK_CAR,
  surfaces: STOCK_SURFACES,
  turnSignals: STOCK_SIGNALS,
  trafficLights: STOCK_LIGHTS,
  traffic: STOCK_TRAFFIC,
  highway: STOCK_HIGHWAY,
  ...STOCK_LEVELS,
  pedestrians: STOCK_PEOPLE,
};

/** An empty city, to try the car on its own */
export const QUIET_SIM: Readonly<SimOptions> = {
  ...STOCK_SIM,
  traffic: { ...STOCK_TRAFFIC, cars: 0 },
  highway: { ...STOCK_HIGHWAY, cars: 0 },
  pedestrians: { ...STOCK_PEOPLE, people: 0 },
};
