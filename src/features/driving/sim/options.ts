import { LIGHT_OPTIONS, STOCK_LIGHTS, type LightOptions } from "./city";
import { POLICE_OPTIONS, STOCK_POLICE, type PoliceOptions } from "./police";
import { RULE_OPTIONS, STOCK_RULES, type RuleOptions } from "./rules";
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
import { STOCK_WEATHER, WEATHER_OPTIONS, type WeatherOptions } from "./weather";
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
  rules: RULE_OPTIONS,
  police: POLICE_OPTIONS,
  weather: WEATHER_OPTIONS,
} as const;

export type SimOptions = DriverLevels & {
  car: CarOptions;
  surfaces: SurfaceOptions;
  turnSignals: SignalOptions;
  trafficLights: LightOptions;
  traffic: TrafficOptions;
  highway: HighwayOptions;
  pedestrians: PeopleOptions;
  rules: RuleOptions;
  police: PoliceOptions;
  weather: WeatherOptions;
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
  rules: STOCK_RULES,
  police: STOCK_POLICE,
  weather: STOCK_WEATHER,
};

/** An empty city, to try the car on its own */
export const QUIET_SIM: Readonly<SimOptions> = {
  ...STOCK_SIM,
  traffic: { ...STOCK_TRAFFIC, cars: 0 },
  highway: { ...STOCK_HIGHWAY, cars: 0 },
  pedestrians: { ...STOCK_PEOPLE, people: 0 },
};
