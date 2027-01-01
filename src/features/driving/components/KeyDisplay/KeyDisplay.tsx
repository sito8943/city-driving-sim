import { useSyncExternalStore } from "react";

import type { DrivingGame } from "@/features/driving/game";

import { KEY_CAPS } from "./constants";

import "./styles.css";

/** Keys being pressed, to follow a recorded drive. Shown in development only */
function KeyDisplay({ game }: { game: DrivingGame }) {
  const { held } = useSyncExternalStore(game.subscribe, game.getTelemetry);

  return (
    <div className="key-display" aria-hidden="true">
      {KEY_CAPS.map(({ action, label }) => (
        <kbd
          key={action}
          className={`key-cap ${action} ${held.includes(action) ? "down" : ""}`}
        >
          {label}
        </kbd>
      ))}
    </div>
  );
}

export default KeyDisplay;
