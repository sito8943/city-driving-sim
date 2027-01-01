import { useTranslation } from "react-i18next";

import "./styles.css";

type PedalsProps = { throttle: number; brake: number };

/** How far each pedal is pressed */
function Pedals({ throttle, brake }: PedalsProps) {
  const { t } = useTranslation();
  const pedals = [
    { key: "brake", value: brake },
    { key: "throttle", value: throttle },
  ] as const;

  return (
    <div className="pedals">
      {pedals.map(({ key, value }) => (
        <div
          key={key}
          className={`pedal ${key}`}
          role="meter"
          aria-label={t(`_pages:controls.${key}`)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(value * 100)}
        >
          <div
            className="pedal-level"
            style={{ transform: `scaleY(${value})` }}
          />
        </div>
      ))}
    </div>
  );
}

export default Pedals;
