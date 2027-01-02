import { Button } from "@sito/ui";
import { useTranslation } from "react-i18next";

import "./styles.css";

type Props = {
  /** What is wrong in the city, for whoever wrote it. None for other reasons */
  problems: readonly string[];
};

/** Instead of the simulator, when it cannot start */
export function StartFailure({ problems }: Props) {
  const { t } = useTranslation();
  const isCity = problems.length > 0;
  return (
    <div className="start-failure" role="alert">
      <h1>{t(isCity ? "_pages:status.badCity" : "_pages:status.failed")}</h1>
      <p>
        {t(isCity ? "_pages:status.badCityHint" : "_pages:status.failedHint")}
      </p>
      {isCity ? (
        <ul>
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      ) : null}
      <Button
        color="primary"
        variant="submit"
        onClick={() => window.location.reload()}
      >
        {t("_pages:status.retry")}
      </Button>
    </div>
  );
}
