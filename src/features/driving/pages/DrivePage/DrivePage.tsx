import {
  faCamera,
  faPause,
  faRotateLeft,
  faSliders,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button, IconButton, Spinner } from "@sito/ui";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Hud } from "@/features/driving/components/Hud";
import { KeyDisplay } from "@/features/driving/components/KeyDisplay";
import { PauseDialog } from "@/features/driving/components/PauseDialog";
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
  savePlace,
  saveSetup,
} from "@/features/driving/setup";
import type { CarSetup, PlaceId } from "@/features/driving/sim";

import "./styles.css";

/** The simulator: 3D view, dashboard, tuning and pause */
function DrivePage() {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [setup, setSetup] = useState(loadSetup);
  const [place, setPlace] = useState(loadPlace);
  const flags = useCarFlags();
  const config = useGameConfig();
  const carSetup = useMemo(() => withFlags(setup, flags), [setup, flags]);
  const [paused, setPaused] = useState(true);
  const [hasDriven, setHasDriven] = useState(false);
  const [tuning, setTuning] = useState(false);

  const pause = useCallback(() => setPaused(true), []);
  const toggleTuning = useCallback(() => setTuning((open) => !open), []);
  const { game, status } = useDrivingGame({
    canvasRef,
    place,
    setup: carSetup,
    flags,
    config,
    paused,
    onPause: pause,
    onToggleTuning: toggleTuning,
  });

  const changeSetup = (next: CarSetup) => {
    setSetup(next);
    saveSetup(next);
  };

  const changePlace = (next: PlaceId) => {
    setPlace(next);
    savePlace(next);
  };

  const actions = [
    { key: "tuning", icon: faSliders, onClick: toggleTuning },
    { key: "camera", icon: faCamera, onClick: () => game?.nextCamera() },
    { key: "reset", icon: faRotateLeft, onClick: () => game?.reset() },
    { key: "pause", icon: faPause, onClick: pause },
  ] as const;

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
        <div className="drive-message" role="alert">
          <h1>{t("_pages:status.failed")}</h1>
          <p>{t("_pages:status.failedHint")}</p>
          <Button
            color="primary"
            variant="submit"
            onClick={() => window.location.reload()}
          >
            {t("_pages:status.retry")}
          </Button>
        </div>
      ) : null}
      {game ? (
        <>
          <Hud game={game} signAlert={flags.features.signAlert} />
          {import.meta.env.DEV ? <KeyDisplay game={game} /> : null}
          <nav
            className="drive-actions"
            aria-label={t("_accessibility:actions")}
          >
            {actions.map(({ key, icon, onClick }) => (
              <IconButton
                key={key}
                icon={<FontAwesomeIcon icon={icon} />}
                aria-label={t(`_pages:controls.${key}`)}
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
        open={paused && status !== GameStatus.Failed}
        first={!hasDriven}
        place={place}
        onPlaceChange={changePlace}
        onResume={() => {
          setPaused(false);
          setHasDriven(true);
        }}
      />
    </main>
  );
}

export default DrivePage;
