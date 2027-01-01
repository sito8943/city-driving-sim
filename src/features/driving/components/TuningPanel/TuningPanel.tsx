import { faRotateLeft, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button, IconButton } from "@sito/ui";
import { useTranslation } from "react-i18next";

import { SetupSlider } from "@/features/driving/components/SetupSlider";
import { SETTING_RANGES } from "@/features/driving/setup";
import {
  DriveLayout,
  GearboxMode,
  STOCK_SETUP,
  type CarSetup,
} from "@/features/driving/sim";

import { ChoiceGroup } from "./ChoiceGroup";
import { SECTIONS } from "./constants";

import "./styles.css";

type TuningPanelProps = {
  setup: CarSetup;
  onChange: (setup: CarSetup) => void;
  onClose: () => void;
};

/** Changes the car while it drives */
function TuningPanel({ setup, onChange, onClose }: TuningPanelProps) {
  const { t } = useTranslation();

  return (
    <aside className="tuning-panel" aria-label={t("_pages:tuning.title")}>
      <header className="tuning-header">
        <h2>{t("_pages:tuning.title")}</h2>
        <IconButton
          icon={<FontAwesomeIcon icon={faXmark} />}
          aria-label={t("_accessibility:closeTuning")}
          onClick={onClose}
        />
      </header>
      <div className="tuning-body">
        <ChoiceGroup
          label={t("_pages:tuning.layout")}
          value={setup.layout}
          options={Object.values(DriveLayout).map((value) => ({
            value,
            label: t(`_pages:tuning.layouts.${value}`),
          }))}
          onChange={(layout) => onChange({ ...setup, layout })}
        />
        <ChoiceGroup
          label={t("_pages:tuning.gearbox")}
          value={setup.gearbox}
          options={Object.values(GearboxMode).map((value) => ({
            value,
            label: t(`_pages:tuning.gearboxes.${value}`),
          }))}
          onChange={(gearbox) => onChange({ ...setup, gearbox })}
        />
        <fieldset className="tuning-aids">
          <legend>{t("_pages:tuning.aids")}</legend>
          {(["abs", "tractionControl"] as const).map((aid) => (
            <label key={aid}>
              <input
                type="checkbox"
                checked={setup[aid]}
                onChange={(event) =>
                  onChange({ ...setup, [aid]: event.target.checked })
                }
              />
              {t(`_pages:tuning.${aid}`)}
            </label>
          ))}
        </fieldset>
        {SECTIONS.map(({ key, settings }) => (
          <section key={key} className="tuning-section">
            <h3>{t(`_pages:tuning.sections.${key}`)}</h3>
            {settings.map((setting) => (
              <SetupSlider
                key={setting}
                label={t(`_pages:tuning.settings.${setting}.label`)}
                hint={t(`_pages:tuning.settings.${setting}.hint`)}
                value={setup[setting]}
                {...SETTING_RANGES[setting]}
                onChange={(value) => onChange({ ...setup, [setting]: value })}
              />
            ))}
          </section>
        ))}
      </div>
      <footer className="tuning-footer">
        <Button
          variant="outlined"
          color="primary"
          onClick={() => onChange({ ...STOCK_SETUP })}
        >
          <FontAwesomeIcon icon={faRotateLeft} />
          {t("_pages:tuning.stock")}
        </Button>
      </footer>
    </aside>
  );
}

export default TuningPanel;
