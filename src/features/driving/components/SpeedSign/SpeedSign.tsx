import { useTranslation } from "react-i18next";

import type { SpeedNotice } from "@/features/driving/sim";

import "./styles.css";

type SpeedSignProps = { notice: SpeedNotice | undefined; over: boolean };

/** Speed sign in force, like the one cars repeat on the dashboard */
function SpeedSign({ notice, over }: SpeedSignProps) {
  const { t } = useTranslation();
  if (!notice) return <div className="speed-sign empty" aria-hidden="true" />;

  return (
    <div
      className={`speed-sign ${notice.kind} ${over ? "over" : ""}`}
      role="img"
      aria-label={t(
        `_accessibility:${over ? "tooFast" : "speedSign"}.${notice.kind}`,
        { speed: notice.kmh },
      )}
    >
      {notice.kmh}
    </div>
  );
}

export default SpeedSign;
