import { Link } from "react-router-dom";
import { Flame } from "lucide-react";
import { useGame } from "../../hooks/game-context";
import { ProgressBar, ProgressRing } from "../ui/Progress";

// Compact progress card: overall progress, streak + today's daily tasks.
export default function HunterCard() {
  const { journey, streak, daily } = useGame();
  return (
    <Link
      to="/daily"
      className="block rounded-2xl border-2 border-edge bg-panel p-3.5 toon-card"
      style={{ "--accent": "#5b6cff" }}
      aria-label={`Journey ${journey.pct}% complete`}
    >
      <div className="flex items-center gap-3">
        <ProgressRing value={journey.pct / 100} size={46} stroke={6} color="#5b6cff" label={`Journey ${journey.pct}% complete`}>
          <Flame className={`w-4 h-4 ${streak.current > 0 ? "text-orange-400" : "text-ink-3"}`} aria-hidden="true" />
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-2xl font-bold text-ink tabular leading-none">{journey.pct}</span>
            <span className="font-display text-sm font-bold text-ink-3">%</span>
          </div>
          <p className="text-[13px] font-medium text-(--accent-ink) truncate mt-0.5">Journey</p>
        </div>
      </div>
      <ProgressBar value={journey.pct / 100} height={5} className="mt-3" label="Overall progress" />
      <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-ink-3 tabular">
        <span>
          {journey.done}/{journey.total} steps
        </span>
        <span className="flex items-center gap-2.5">
          <span className="flex items-center gap-1" title="Day streak">
            <Flame
              className={`w-3.5 h-3.5 ${streak.current > 0 ? "text-orange-400" : "text-ink-3"}`}
              aria-hidden="true"
            />
            {streak.current}
          </span>
          {daily.total > 0 && (
            <span title="Daily tasks done today">
              {daily.done}/{daily.total}
            </span>
          )}
        </span>
      </div>
    </Link>
  );
}
