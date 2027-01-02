import { Button, Dialog } from "@sito/ui";
import { useTranslation } from "react-i18next";

import {
  fineFor,
  LICENCE_POINTS,
  Offense,
  type Deed,
  type DriveSummary,
} from "@/features/driving/sim";
import { speedClassOf } from "@/features/driving/speed";

import "./styles.css";
import { clock } from "./utils";

type DriveReportProps = {
  /** Of the drive that has ended. Nothing is shown without it */
  summary: DriveSummary | undefined;
  onNewDrive: () => void;
};

/** End of a drive: how it went, and what the police caught the driver for */
function DriveReport({ summary, onNewDrive }: DriveReportProps) {
  const { t, i18n } = useTranslation();
  const format = (value: number, options?: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(i18n.resolvedLanguage, options).format(value);
  const euros = (value: number) =>
    format(value, {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    });
  const nameOf = ({ kind, limitKmh = 0, topKmh = 0 }: Deed) =>
    t(`_pages:report.offenses.${kind}`, {
      speed: Math.round(topKmh),
      limit: kind === Offense.Speeding ? limitKmh : undefined,
    });

  const fines = (summary?.deeds ?? []).map((deed) => ({
    name: nameOf(deed),
    ...fineFor(deed),
  }));
  const total = fines.reduce((sum, fine) => sum + fine.euros, 0);
  const points = fines.reduce((sum, fine) => sum + fine.points, 0);
  const left = Math.max(0, LICENCE_POINTS - points);

  return (
    <Dialog
      open={summary !== undefined}
      onClose={onNewDrive}
      title={t("_pages:report.title")}
      closeLabel={t("_accessibility:newDrive")}
    >
      {summary ? (
        <div className="report">
          <dl className="report-facts">
            <div>
              <dt>{t("_pages:report.time")}</dt>
              <dd>{clock(summary.seconds)}</dd>
            </div>
            <div>
              <dt>{t("_pages:report.distance")}</dt>
              <dd>
                {format(summary.meters / 1000, { maximumFractionDigits: 1 })} km
              </dd>
            </div>
            <div>
              <dt>{t("_pages:report.topSpeed")}</dt>
              <dd>{Math.round(summary.topKmh)} km/h</dd>
              <dd className="report-class">
                {t(`_pages:speeds.${speedClassOf(summary.topKmh)}`)}
              </dd>
            </div>
          </dl>
          {fines.length > 0 ? (
            <table className="report-fines">
              <thead>
                <tr>
                  <th scope="col">{t("_pages:report.caughtFor")}</th>
                  <th scope="col">{t("_pages:report.points")}</th>
                  <th scope="col">{t("_pages:report.fine")}</th>
                </tr>
              </thead>
              <tbody>
                {fines.map((fine, index) => (
                  <tr key={index}>
                    <td>{fine.name}</td>
                    <td>{fine.points > 0 ? `−${fine.points}` : "0"}</td>
                    <td>{euros(fine.euros)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{t("_pages:report.total")}</th>
                  <td>{points > 0 ? `−${points}` : "0"}</td>
                  <td>{euros(total)}</td>
                </tr>
              </tfoot>
            </table>
          ) : (
            <p>{t("_pages:report.clean")}</p>
          )}
          {points > 0 ? (
            <p
              className={left === 0 ? "report-licence lost" : "report-licence"}
            >
              {left === 0
                ? t("_pages:report.licenceLost")
                : t("_pages:report.licence", { left, all: LICENCE_POINTS })}
            </p>
          ) : null}
          {summary.unseen > 0 ? (
            <p className="report-unseen">
              {t("_pages:report.unseen", { count: summary.unseen })}
            </p>
          ) : null}
          <div className="report-actions">
            <Button color="primary" variant="submit" onClick={onNewDrive}>
              {t("_pages:report.again")}
            </Button>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}

export default DriveReport;
