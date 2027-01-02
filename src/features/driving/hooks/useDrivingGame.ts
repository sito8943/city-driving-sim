import { useEffect, useRef, useState, type RefObject } from "react";

import { DrivingGame } from "@/features/driving/game";
import type { GameConfig } from "@/features/driving/config";
import type { CarFlags } from "@/features/driving/flags";
import type { Sky } from "@/features/driving/setup";
import {
  CityPlanError,
  type CarSetup,
  type PlaceId,
} from "@/features/driving/sim";

export const GameStatus = {
  Loading: "loading",
  Ready: "ready",
  Failed: "failed",
} as const;

export type GameStatus = (typeof GameStatus)[keyof typeof GameStatus];

type Options = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  place: PlaceId;
  /** File of the city, in `public/cities` */
  city: string;
  setup: CarSetup;
  flags: CarFlags;
  config: Readonly<GameConfig>;
  paused: boolean;
  sound: boolean;
  sky: Sky;
  onPause: () => void;
  /** Told the hour of the day when the game stops */
  onHour: (hour: number) => void;
  onToggleTuning: () => void;
  onToggleSound: () => void;
};

/**
 * Starts the game on a canvas and keeps setup, flags, config, sky, sound and pause in sync
 * @param options - canvas, place, city, setup, flags, config, sky, sound, pause state and command handlers
 * @returns the running game, or null while loading or after a failure, and what
 *   is wrong in the city if that is the reason
 */
export const useDrivingGame = ({
  canvasRef,
  place,
  city,
  setup,
  flags,
  config,
  paused,
  sound,
  sky,
  onPause,
  onHour,
  onToggleTuning,
  onToggleSound,
}: Options): {
  game: DrivingGame | null;
  status: GameStatus;
  problems: readonly string[];
} => {
  const [game, setGame] = useState<DrivingGame | null>(null);
  const [status, setStatus] = useState<GameStatus>(GameStatus.Loading);
  const [problems, setProblems] = useState<readonly string[]>([]);
  const latest = useRef({
    setup,
    config,
    onPause,
    onHour,
    onToggleTuning,
    onToggleSound,
  });

  useEffect(() => {
    latest.current = {
      setup,
      config,
      onPause,
      onHour,
      onToggleTuning,
      onToggleSound,
    };
  }, [setup, config, onPause, onHour, onToggleTuning, onToggleSound]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let cancelled = false;
    let running: DrivingGame | undefined;
    DrivingGame.start({
      canvas,
      place,
      city,
      setup: latest.current.setup,
      config: latest.current.config,
      onPause: () => latest.current.onPause(),
      onToggleTuning: () => latest.current.onToggleTuning(),
      onToggleSound: () => latest.current.onToggleSound(),
    })
      .then((started) => {
        if (cancelled) {
          started.dispose();
          return;
        }
        running = started;
        setGame(started);
        setStatus(GameStatus.Ready);
      })
      .catch((error: unknown) => {
        console.error("The simulator could not start", error);
        if (cancelled) return;
        setProblems(error instanceof CityPlanError ? error.problems : []);
        setStatus(GameStatus.Failed);
      });
    return () => {
      cancelled = true;
      running?.dispose();
      // Another place is another game
      setGame(null);
      setStatus(GameStatus.Loading);
    };
  }, [canvasRef, place, city]);

  useEffect(() => game?.applySetup(setup), [game, setup]);
  useEffect(() => game?.configure(config), [game, config]);
  useEffect(() => game?.applyFlags(flags), [game, flags]);
  useEffect(() => game?.setSky(sky), [game, sky]);
  useEffect(() => {
    if (!game) return;
    game.setPaused(paused);
    // The clock went on while driving
    if (paused) latest.current.onHour(game.hour);
  }, [game, paused]);
  useEffect(() => game?.setSound(sound), [game, sound]);

  return { game, status, problems };
};
