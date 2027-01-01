import { useTranslation } from "react-i18next";

import { LIMITER_RPM } from "@/features/driving/sim";

import { MAX_RPM, RADIUS, SWEEP } from "./constants";
import { arcPath, gearLabel, polar } from "./utils";

import "./styles.css";

type GaugeProps = { rpm: number; speed: number; gear: number };

/** Rev counter with speed and gear in the middle */
function Gauge({ rpm, speed, gear }: GaugeProps) {
  const { t } = useTranslation();
  const share = Math.min(1, rpm / MAX_RPM);
  const limit = LIMITER_RPM / MAX_RPM;

  return (
    <svg
      className="gauge"
      viewBox="0 0 200 200"
      role="img"
      aria-label={t("_accessibility:gauge", {
        speed: Math.round(speed),
        gear: gearLabel(gear),
      })}
    >
      <path className="gauge-track" d={arcPath(0, 1)} />
      <path className="gauge-limit" d={arcPath(limit, 1)} />
      <path
        className={`gauge-fill ${share >= limit - 0.04 ? "high" : ""}`}
        d={arcPath(0, Math.max(0.001, share))}
      />
      {Array.from({ length: MAX_RPM / 1000 + 1 }, (_, index) => {
        const angle = (index * 1000 * SWEEP) / MAX_RPM;
        const [x, y] = polar(angle, RADIUS - 19);
        return (
          <text key={index} className="gauge-mark" x={x} y={y}>
            {index}
          </text>
        );
      })}
      <text className="gauge-speed" x={100} y={104}>
        {Math.round(speed)}
      </text>
      <text className="gauge-unit" x={100} y={122}>
        km/h
      </text>
      <text className="gauge-gear" x={100} y={166}>
        {gearLabel(gear)}
      </text>
    </svg>
  );
}

export default Gauge;
