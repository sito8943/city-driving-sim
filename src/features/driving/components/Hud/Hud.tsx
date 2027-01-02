import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { Gauge } from "@/features/driving/components/Gauge";
import { Pedals } from "@/features/driving/components/Pedals";
import { SignalArrows } from "@/features/driving/components/SignalArrows";
import { SpeedSign } from "@/features/driving/components/SpeedSign";
import { TireGrid } from "@/features/driving/components/TireGrid";
import type { DrivingGame } from "@/features/driving/game";
import { Beam } from "@/features/driving/sim";

import "./styles.css";

const formatG = (value: number) => Math.abs(value).toFixed(2);

type HudProps = {
  game: DrivingGame;
  /** Show the advised speed next to the speedometer */
  signAlert: boolean;
};

/** Live dashboard over the 3D view */
function Hud({ game, signAlert }: HudProps) {
  const { t } = useTranslation();
  const telemetry = useSyncExternalStore(game.subscribe, game.getTelemetry);
  if (telemetry.inside) return null;
  const lights = [
    { key: "abs", on: telemetry.abs },
    { key: "tractionControl", on: telemetry.tractionControl },
    { key: "stability", on: telemetry.stability },
    { key: "handbrake", on: telemetry.handbrake },
    {
      key: telemetry.beam === Beam.High ? "highBeam" : "lowBeam",
      on: telemetry.beam !== Beam.Off,
    },
  ] as const;

  return (
    <div className="hud">
      <section className="hud-panel" aria-label={t("_accessibility:tires")}>
        <TireGrid wheels={telemetry.wheels} />
        <dl className="hud-forces">
          <dt>{t("_pages:hud.lateral")}</dt>
          <dd>{formatG(telemetry.lateralG)} g</dd>
          <dt>{t("_pages:hud.forward")}</dt>
          <dd>{formatG(telemetry.forwardG)} g</dd>
        </dl>
      </section>
      <section className="hud-panel" aria-label={t("_accessibility:dashboard")}>
        <div className="hud-side">
          <ul className="hud-lights">
            {lights.map(({ key, on }) => (
              <li key={key} className={`hud-light ${on ? "on" : ""}`}>
                {t(`_pages:hud.${key}`)}
              </li>
            ))}
          </ul>
          <Pedals throttle={telemetry.throttle} brake={telemetry.brake} />
        </div>
        <div className="hud-gauge">
          <Gauge
            rpm={telemetry.rpm}
            limiterRpm={telemetry.limiterRpm}
            speed={telemetry.speed}
            gear={telemetry.gear}
          />
          <SignalArrows signal={telemetry.signal} arrows={telemetry.arrows} />
        </div>
        {signAlert ? (
          <SpeedSign notice={telemetry.notice} over={telemetry.tooFast} />
        ) : null}
      </section>
    </div>
  );
}

export default Hud;
