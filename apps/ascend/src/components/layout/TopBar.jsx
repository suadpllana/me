import { Link } from "react-router-dom";
import { Flame } from "lucide-react";
import { useGame } from "../../hooks/game-context";
import Brand from "./Brand";
import SyncButton from "./SyncButton";

// Phone / tablet header: brand, progress chip, sync. Fits a 320px screen.
export default function TopBar() {
  const { journey, streak } = useGame();
  return (
    <header className="lg:hidden sticky top-0 z-40 border-b-[3px] border-edge bg-abyss pt-[env(safe-area-inset-top,0px)]">
      <div className="mx-auto max-w-3xl h-14 px-4 flex items-center justify-between gap-3">
        <Brand />
        <div className="flex items-center gap-2">
          <Link
            to="/daily"
            className="flex items-center gap-2 h-10 pl-2 pr-3 rounded-xl border-2 border-edge bg-panel shadow-[2px_2px_0_#07051a]"
            style={{ "--accent": "#5b6cff" }}
            aria-label={`Journey ${journey.pct}% complete, ${streak.current}-day streak`}
          >
            <Flame className={`w-5 h-5 ${streak.current > 0 ? "text-orange-400" : "text-ink-3"}`} aria-hidden="true" />
            <span className="flex flex-col justify-center gap-1">
              <span className="font-display text-xs font-bold text-ink leading-none tabular">{Math.floor(journey.pct)}%</span>
              <span className="block w-12 h-2 rounded-full border-[1.5px] border-edge bg-panel overflow-hidden">
                <span
                  className="block h-full rounded-full bg-(--accent) transition-[width] duration-700"
                  style={{ width: `${journey.pct}%` }}
                />
              </span>
            </span>
          </Link>
          <SyncButton />
        </div>
      </div>
    </header>
  );
}
