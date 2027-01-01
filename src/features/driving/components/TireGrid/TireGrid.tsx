import { useTranslation } from "react-i18next";

import type { WheelTelemetry } from "@/features/driving/game";

import { FULL_LOAD } from "./constants";

import "./styles.css";

/** Load (bar height) and grip (color) of each tire, seen from above */
function TireGrid({ wheels }: { wheels: readonly WheelTelemetry[] }) {
  const { t } = useTranslation();

  return (
    <div
      className="tire-grid"
      role="img"
      aria-label={t("_accessibility:tires")}
    >
      {wheels.map(({ load, slide }, index) => (
        <div key={index} className="tire">
          <div
            className={`tire-load ${slide > 1.25 ? "sliding" : slide > 0.85 ? "limit" : ""}`}
            style={{ transform: `scaleY(${Math.min(1, load / FULL_LOAD)})` }}
          />
        </div>
      ))}
    </div>
  );
}

export default TireGrid;
