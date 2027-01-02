import type { AIDS } from "@/features/driving/setup";
import type {
  CarSetup,
  VehicleFeatures,
  VehicleTuning,
} from "@/features/driving/sim";

/** On/off switches. A driver aid that is off here cannot be turned on */
export type CarFeatures = VehicleFeatures &
  Record<(typeof AIDS)[number], boolean> & {
    /** The brake pedal reverses an automatic once stopped */
    reverseOnBrake: boolean;
    /** Advised speed on the dashboard, blinking when it is exceeded */
    signAlert: boolean;
    /** Mirrors that show the road behind in the driver's seat view */
    mirrors: boolean;
    /** Turn signals and hazard lights */
    turnSignals: boolean;
    /** Horn of the car, and of other drivers */
    horn: boolean;
    /** Other cars in the city */
    traffic: boolean;
    /** Police cars that go after who breaks the rules */
    police: boolean;
    /** People on the sidewalks */
    pedestrians: boolean;
    /** Rain, fog and clouds. Off: always clear and dry */
    weather: boolean;
    /** The clock goes on, from day to night. Off: always midday */
    dayNight: boolean;
    /** Headlights go on and off by themselves */
    autoLights: boolean;
    /** Everything that is heard */
    sound: boolean;
  };

/** What `public/car-flags.json` controls while the simulator runs */
export type CarFlags = {
  features: CarFeatures;
  tuning: VehicleTuning;
  /** Setup values forced on the player */
  setup: Partial<CarSetup>;
};
