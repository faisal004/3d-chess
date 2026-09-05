import React from "react";
import { Routes, Route } from "react-router-dom";

const HomePage = React.lazy(() => import("../pages/HomePage"));
const GamePage = React.lazy(() => import("../pages/GamePage"));

const AppRoutes: React.FC = () => (
  <React.Suspense
    fallback={
      <div className="flex h-svh flex-col items-center justify-center gap-4 bg-ink">
        <span className="grid size-8 grid-cols-2 overflow-hidden rounded-md ring-1 ring-ivory/12">
          <span className="bg-maple" />
          <span className="bg-forest" />
          <span className="bg-forest" />
          <span className="bg-maple" />
        </span>
        <div className="size-5 rounded-full border-2 border-ivory/15 border-t-forest spin-fast" />
        <span className="sr-only">Loading</span>
      </div>
    }
  >
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/game" element={<GamePage />} />
    </Routes>
  </React.Suspense>
);

export default AppRoutes;
