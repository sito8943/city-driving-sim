import { Button, Dialog } from "@sito/ui";
import { useTranslation } from "react-i18next";

import { ChoiceGroup } from "@/features/driving/components/ChoiceGroup";
import { CONTROL_HINTS } from "@/features/driving/input";
import type { Sky } from "@/features/driving/setup";
import {
  DayTime,
  hourOf,
  PlaceId,
  timeAt,
  WeatherChoice,
  type WeatherOptions,
} from "@/features/driving/sim";
import { Language } from "@/lang/constants";

import "./styles.css";

type PauseDialogProps = {
  open: boolean;
  /** True before the first drive: it is a welcome, not a pause */
  first: boolean;
  place: PlaceId;
  onPlaceChange: (place: PlaceId) => void;
  sky: Sky;
  onSkyChange: (sky: Sky) => void;
  /** Says at what hour each part of the day is */
  clock: Readonly<WeatherOptions>;
  onResume: () => void;
  /** Ends the drive, and shows how it went */
  onFinish: () => void;
};

/** Welcome and pause screen with the controls */
function PauseDialog({
  open,
  first,
  place,
  onPlaceChange,
  sky,
  onSkyChange,
  clock,
  onResume,
  onFinish,
}: PauseDialogProps) {
  const { t, i18n } = useTranslation();

  return (
    <Dialog
      open={open}
      onClose={onResume}
      title={t(first ? "_pages:pause.welcome" : "_pages:pause.title")}
      closeLabel={t("_accessibility:resume")}
    >
      <div className="pause">
        {first ? <p>{t("_pages:pause.intro")}</p> : null}
        <ChoiceGroup
          label={t("_pages:pause.place")}
          value={place}
          options={Object.values(PlaceId).map((value) => ({
            value,
            label: t(`_pages:pause.places.${value}`),
          }))}
          onChange={onPlaceChange}
        />
        <ChoiceGroup
          label={t("_pages:pause.time")}
          value={timeAt(sky.hour, clock)}
          options={Object.values(DayTime).map((value) => ({
            value,
            label: t(`_pages:pause.times.${value}`),
          }))}
          onChange={(time) =>
            onSkyChange({ ...sky, hour: hourOf(time, clock) })
          }
        />
        <ChoiceGroup
          label={t("_pages:pause.weather")}
          value={sky.weather}
          options={Object.values(WeatherChoice).map((value) => ({
            value,
            label: t(`_pages:pause.weathers.${value}`),
          }))}
          onChange={(weather) => onSkyChange({ ...sky, weather })}
        />
        <dl className="pause-controls">
          {CONTROL_HINTS.map(([action, keys]) => (
            <div key={action}>
              <dt>{t(`_pages:controls.${action}`)}</dt>
              <dd>
                <kbd>{keys}</kbd>
              </dd>
            </div>
          ))}
        </dl>
        <p className="pause-note">{t("_pages:pause.gearbox")}</p>
        <div className="pause-actions">
          <div
            className="pause-languages"
            role="group"
            aria-label={t("_accessibility:language")}
          >
            {Object.values(Language).map((language) => (
              <Button
                key={language}
                size="sm"
                variant={
                  i18n.resolvedLanguage === language ? "outlined" : "text"
                }
                aria-pressed={i18n.resolvedLanguage === language}
                onClick={() => void i18n.changeLanguage(language)}
              >
                {language.toUpperCase()}
              </Button>
            ))}
          </div>
          <div className="pause-choices">
            {first ? null : (
              <Button variant="outlined" onClick={onFinish}>
                {t("_pages:pause.finish")}
              </Button>
            )}
            <Button color="primary" variant="submit" onClick={onResume}>
              {t(first ? "_pages:pause.drive" : "_pages:pause.resume")}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

export default PauseDialog;
