import { Button } from "@sito/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { AppRoute } from "@/shared/routes";

import "./styles.css";

function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <main className="not-found">
      <h1>{t("_pages:notFound.title")}</h1>
      <Button as={Link} to={AppRoute.Drive} color="primary" variant="submit">
        {t("_pages:notFound.back")}
      </Button>
    </main>
  );
}

export default NotFoundPage;
