import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { DrivingGame } from "@/features/driving/game";
import { PoliceStatus } from "@/features/driving/sim";

import "./styles.css";

type PoliceNoticeProps = {
  game: Pick<DrivingGame, "subscribe" | "getTelemetry">;
};

/** Tells that the police are behind, and how it ended */
function PoliceNotice({ game }: PoliceNoticeProps) {
  const { t } = useTranslation();
  const { police } = useSyncExternalStore(game.subscribe, game.getTelemetry);
  const isChased = police?.status === PoliceStatus.Chase;
  const outcome = isChased ? undefined : police?.outcome;

  return (
    <div className="police-notice" role="status">
      {isChased ? (
        <div className="police-notice-box chase">
          <strong>{t("_pages:police.chase")}</strong>
          <span>
            {t(`_pages:police.${police.lost > 0 ? "losing" : "pullOver"}`)}
          </span>
          <span className="police-notice-lost" aria-hidden="true">
            <span style={{ transform: `scaleX(${1 - police.lost})` }} />
          </span>
        </div>
      ) : null}
      {outcome ? (
        <div className={`police-notice-box ${outcome.kind}`}>
          <strong>{t(`_pages:police.${outcome.kind}`)}</strong>
          <span>
            {t(`_pages:police.${outcome.kind}Hint`, { count: outcome.count })}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export default PoliceNotice;
