import { useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ProgressProvider } from "./hooks/useLocalStorage";
import GameProvider from "./components/GameProvider";
import ToastProvider from "./components/feedback/ToastProvider";
import FxProvider from "./components/feedback/FxProvider";
import Sidebar from "./components/layout/Sidebar";
import TopBar from "./components/layout/TopBar";
import BottomNav from "./components/layout/BottomNav";
import HomePage from "./pages/HomePage";
import CategoryPage from "./pages/CategoryPage";
import DailyPage from "./pages/DailyPage";
import Snowfall from "./components/xmas/Snowfall";
import ChristmasLights from "./components/xmas/ChristmasLights";

// Jump back to the top whenever the route changes (the router otherwise keeps
// the previous scroll position).
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function SoloLevel() {
  return (
    <ProgressProvider>
      <GameProvider>
        <ToastProvider>
          <FxProvider>
            <ScrollToTop />
            <Snowfall />
            <Sidebar />
            <div className="min-h-dvh lg:pl-[272px]">
              <TopBar />
              <ChristmasLights className="mx-auto max-w-[1120px] px-2 sm:px-4 lg:px-8 -mb-3 lg:pt-[env(safe-area-inset-top,0px)]" />
              <main className="mx-auto w-full max-w-[1120px] px-4 sm:px-6 lg:px-10 pt-2 lg:pt-4 pb-[calc(var(--nav-h)+var(--safe-bottom)+28px)] lg:pb-16">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/daily" element={<DailyPage />} />
                  <Route path="/planner" element={<Navigate to="/daily" replace />} />
                  <Route path="/stats" element={<Navigate to="/" replace />} />
                  <Route path="/:id" element={<CategoryPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
            </div>
            <BottomNav />
          </FxProvider>
        </ToastProvider>
      </GameProvider>
    </ProgressProvider>
  );
}
