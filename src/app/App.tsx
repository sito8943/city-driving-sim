import { Spinner } from "@sito/ui";
import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { AppRoute } from "@/shared/routes";

import { NotFoundPage } from "./pages/NotFoundPage";

// Three.js and the physics engine are heavy: load them after the shell
const DrivePage = lazy(
  () => import("@/features/driving/pages/DrivePage/DrivePage"),
);

function App() {
  const { t } = useTranslation();

  return (
    <BrowserRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Suspense fallback={<Spinner label={t("_pages:status.loading")} />}>
        <Routes>
          <Route path={AppRoute.Drive} element={<DrivePage />} />
          <Route path={AppRoute.NotFound} element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
