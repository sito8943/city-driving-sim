import { faLeftLong, faRightLong } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";

import type { LitSides, TurnSignal } from "@/features/driving/sim";

import "./styles.css";

type SignalArrowsProps = {
  signal: TurnSignal;
  /** Bright now: they blink */
  arrows: LitSides;
};

/** Green dashboard arrows of the turn signals */
export function SignalArrows({ signal, arrows }: SignalArrowsProps) {
  const { t } = useTranslation();

  return (
    <div
      className="signal-arrows"
      role="img"
      aria-label={t(`_accessibility:signal.${signal}`)}
    >
      <FontAwesomeIcon icon={faLeftLong} className={arrows.left ? "on" : ""} />
      <FontAwesomeIcon
        icon={faRightLong}
        className={arrows.right ? "on" : ""}
      />
    </div>
  );
}
