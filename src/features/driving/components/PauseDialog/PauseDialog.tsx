import { Button, Dialog } from "@sito/ui";
import { useTranslation } from "react-i18next";

import { CONTROL_HINTS } from "@/features/driving/input";
import { Language } from "@/lang/constants";

import "./styles.css";

type PauseDialogProps = {
  open: boolean;
  /** True before the first drive: it is a welcome, not a pause */
  first: boolean;
  onResume: () => void;
};

/** Welcome and pause screen with the controls */
function PauseDialog({ open, first, onResume }: PauseDialogProps) {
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
          <Button color="primary" variant="submit" onClick={onResume}>
            {t(first ? "_pages:pause.drive" : "_pages:pause.resume")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export default PauseDialog;
