import { useTranslation } from "react-i18next";

import "./styles.css";

type SpeedSignProps = { advised: number | undefined; over: boolean };

/** Last advised speed sign, like the one cars repeat on the dashboard */
function SpeedSign({ advised, over }: SpeedSignProps) {
  const { t } = useTranslation();
  if (advised === undefined)
    return <div className="speed-sign empty" aria-hidden="true" />;

  return (
    <div
      className={`speed-sign ${over ? "over" : ""}`}
      role="img"
      aria-label={t(
        over ? "_accessibility:tooFast" : "_accessibility:advisedSpeed",
        { speed: advised },
      )}
    >
      {advised}
    </div>
  );
}

export default SpeedSign;
