import {
  faCamera,
  faPause,
  faRotateLeft,
  faSliders,
  faVolumeHigh,
  faVolumeXmark,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { IconButton, Spinner } from "@sito/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { chosenCity } from "@/features/driving/cities";
import { DriveReport } from "@/features/driving/components/DriveReport";
import { Hud } from "@/features/driving/components/Hud";
import { KeyDisplay } from "@/features/driving/components/KeyDisplay";
import { PauseDialog } from "@/features/driving/components/PauseDialog";
import { PoliceNotice } from "@/features/driving/components/PoliceNotice";
import { StartFailure } from "@/features/driving/components/StartFailure";
import { TuningPanel } from "@/features/driving/components/TuningPanel";
import { withFlags } from "@/features/driving/flags";
import {
  GameStatus,
  useCarFlags,
  useDrivingGame,
  useGameConfig,
} from "@/features/driving/hooks";
import {
  loadPlace,
  loadSetup,
  loadSky,
  loadSound,
  savePlace,
  saveSetup,
  saveSky,
  saveSound,
} from "@/features/driving/setup";
import type { CarSetup, DriveSummary, PlaceId } from "@/features/driving/sim";

import "./styles.css";

type Action = {
  key: "tuning" | "sound" | "camera" | "reset" | "pause";
  icon: IconDefinition;
  onClick: () => void;
  /** Only for what stays on or off */
  pressed?: boolean;
};

/** The simulator: 3D view, dashboard, tuning and pause */
function DrivePage() {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [setup, setSetup] = useState(loadSetup);
  const [place, setPlace] = useState(loadPlace);
  const [city] = useState(() => chosenCity(window.location.search));
  const flags = useCarFlags();
  const config = useGameConfig();
  const carSetup = useMemo(() => withFlags(setup, flags), [setup, flags]);
  const [paused, setPaused] = useState(true);
  const [hasDriven, setHasDriven] = useState(false);
  const [tuning, setTuning] = useState(false);
  const [sound, setSound] = useState(loadSound);
  const [sky, setSky] = useState(loadSky);
  const [summary, setSummary] = useState<DriveSummary>();

  const pause = useCallback(() => setPaused(true), []);
  const toggleTuning = useCallback(() => setTuning((open) => !open), []);
  const toggleSound = useCallback(() => setSound((on) => !on), []);
  useEffect(() => saveSound(sound), [sound]);
  const keepHour = useCallback(
    (hour: number) =>
      setSky((last) => (last.hour === hour ? last : { ...last, hour })),
    [],
  );
  useEffect(() => saveSky(sky), [sky]);
  const { game, status, problems } = useDrivingGame({
    canvasRef,
    place,
    city,
    setup: carSetup,
    flags,
    config,
    paused,
    sound,
    sky,
    onPause: pause,
    onHour: keepHour,
    onToggleTuning: toggleTuning,
    onToggleSound: toggleSound,
  });

  const changeSetup = (next: CarSetup) => {
    setSetup(next);
    saveSetup(next);
  };

  const changePlace = (next: PlaceId) => {
    setPlace(next);
    savePlace(next);
  };

  const actions: Action[] = [
    { key: "tuning", icon: faSliders, onClick: toggleTuning },
    {
      key: "sound",
      icon: sound ? faVolumeHigh : faVolumeXmark,
      onClick: toggleSound,
      pressed: sound,
    },
    { key: "camera", icon: faCamera, onClick: () => game?.nextCamera() },
    { key: "reset", icon: faRotateLeft, onClick: () => game?.reset() },
    { key: "pause", icon: faPause, onClick: pause },
  ];

  return (
    <main className="drive">
      <canvas
        // A used canvas keeps drawing state that breaks the next renderer
        key={place}
        ref={canvasRef}
        className="drive-canvas"
        aria-label={t("_accessibility:view")}
      />
      {status === GameStatus.Loading ? (
        <div className="drive-message">
          <Spinner label={t("_pages:status.loading")} />
          <p aria-hidden="true">{t("_pages:status.loading")}</p>
        </div>
      ) : null}
      {status === GameStatus.Failed ? (
        <StartFailure problems={problems} />
      ) : null}
      {game ? (
        <>
          <Hud game={game} signAlert={flags.features.signAlert} />
          <PoliceNotice game={game} />
          {import.meta.env.DEV ? <KeyDisplay game={game} /> : null}
          <nav
            className="drive-actions"
            aria-label={t("_accessibility:actions")}
          >
            {actions.map(({ key, icon, onClick, pressed }) => (
              <IconButton
                key={key}
                icon={<FontAwesomeIcon icon={icon} />}
                aria-label={t(`_pages:controls.${key}`)}
                aria-pressed={pressed}
                onClick={(event) => {
                  // Focus would make the handbrake key press this button again
                  event.currentTarget.blur();
                  onClick();
                }}
              />
            ))}
          </nav>
          {tuning ? (
            <TuningPanel
              setup={setup}
              flags={flags}
              onChange={changeSetup}
              onClose={toggleTuning}
            />
          ) : null}
        </>
      ) : null}
      <PauseDialog
        open={paused && !summary && status !== GameStatus.Failed}
        first={!hasDriven}
        place={place}
        onPlaceChange={changePlace}
        sky={sky}
        onSkyChange={setSky}
        clock={config.weather}
        onResume={() => {
          setPaused(false);
          setHasDriven(true);
        }}
        onFinish={() => setSummary(game?.finish())}
      />
      <DriveReport
        summary={summary}
        onNewDrive={() => {
          game?.startOver();
          setSummary(undefined);
          setPaused(false);
        }}
      />
    </main>
  );
}

export default DrivePage;
