import { useEffect, useRef, useState, type RefObject } from "react";

import { DrivingGame } from "@/features/driving/game";
import type { GameConfig } from "@/features/driving/config";
import type { CarFlags } from "@/features/driving/flags";
import type { Sky } from "@/features/driving/setup";
import type { CarSetup, PlaceId } from "@/features/driving/sim";

export const GameStatus = {
  Loading: "loading",
  Ready: "ready",
  Failed: "failed",
} as const;

export type GameStatus = (typeof GameStatus)[keyof typeof GameStatus];

type Options = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  place: PlaceId;
  setup: CarSetup;
  flags: CarFlags;
  config: Readonly<GameConfig>;
  paused: boolean;
  sound: boolean;
  sky: Sky;
  onPause: () => void;
  onToggleTuning: () => void;
  onToggleSound: () => void;
};

/**
 * Starts the game on a canvas and keeps setup, flags, config, sky, sound and pause in sync
 * @param options - canvas, place, setup, flags, config, sky, sound, pause state and command handlers
 * @returns the running game, or null while loading or after a failure
 */
export const useDrivingGame = ({
  canvasRef,
  place,
  setup,
  flags,
  config,
  paused,
  sound,
  sky,
  onPause,
  onToggleTuning,
  onToggleSound,
}: Options): { game: DrivingGame | null; status: GameStatus } => {
  const [game, setGame] = useState<DrivingGame | null>(null);
  const [status, setStatus] = useState<GameStatus>(GameStatus.Loading);
  const latest = useRef({
    setup,
    config,
    onPause,
    onToggleTuning,
    onToggleSound,
  });

  useEffect(() => {
    latest.current = { setup, config, onPause, onToggleTuning, onToggleSound };
  }, [setup, config, onPause, onToggleTuning, onToggleSound]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let cancelled = false;
    let running: DrivingGame | undefined;
    DrivingGame.start({
      canvas,
      place,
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
        if (!cancelled) setStatus(GameStatus.Failed);
      });
    return () => {
      cancelled = true;
      running?.dispose();
      // Another place is another game
      setGame(null);
      setStatus(GameStatus.Loading);
    };
  }, [canvasRef, place]);

  useEffect(() => game?.applySetup(setup), [game, setup]);
  useEffect(() => game?.configure(config), [game, config]);
  useEffect(() => game?.applyFlags(flags), [game, flags]);
  useEffect(() => game?.setPaused(paused), [game, paused]);
  useEffect(() => game?.setSky(sky), [game, sky]);
  useEffect(() => game?.setSound(sound), [game, sound]);

  return { game, status };
};
