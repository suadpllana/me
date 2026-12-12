import { Link } from "react-router-dom";
import { Flame, Trophy } from "lucide-react";
import { useGame } from "../../hooks/game-context";
import Panel from "../ui/Panel";
import PathIcon from "../ui/PathIcon";
import Glow from "../ui/Glow";
import { ProgressBar, ProgressRing } from "../ui/Progress";
import { DeadlineCountdown } from "../Countdown";

const fmt = new Intl.NumberFormat("en-US");

// The home hero, styled after the Solo Leveling status window: overall
// progress, progress per path, streak and the deadline.
export default function StatusWindow() {
  const { journey, paths, streak, clears, daily } = useGame();
  const quests = paths.reduce((n, p) => n + p.quests, 0);
  const cleared = paths.reduce((n, p) => n + p.cleared, 0);

  return (
    <Panel accent="#5b6cff" brackets className="p-5 sm:p-6" aria-labelledby="status-title">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        <Glow color="#9b5cff" opacity={0.14} className="-top-28 -left-20 w-80 h-80" />
        <Glow color="#5b6cff" opacity={0.12} className="-bottom-32 right-10 w-96 h-72" />
      </div>

      <div className="relative flex items-center justify-between gap-3">
        <h1 id="status-title" className="sys-title flex items-center gap-2">
          <span aria-hidden="true" className="w-1.5 h-1.5 rotate-45 bg-(--accent)" />
          Status
        </h1>
      </div>

      <div className="relative mt-4 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        {/* Overall progress */}
        <div className="flex items-center gap-4 sm:gap-5 min-w-0">
          <ProgressRing value={journey.pct / 100} size={104} stroke={8} color="#5b6cff" label={`Journey ${journey.pct}% complete`}>
            <div className="text-center leading-none">
              <div className="font-display text-2xl font-bold text-ink tabular">{journey.pct}%</div>
              <div className="mt-1 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-3">
                Journey
              </div>
            </div>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl sm:text-3xl font-bold text-ink leading-tight">
              {fmt.format(journey.done)} <span className="text-ink-3 text-lg sm:text-xl">/ {fmt.format(journey.total)} steps</span>
            </p>
            <p className="mt-1 text-sm text-ink-2">
              <span className="font-semibold text-ink tabular">{cleared}</span> of {quests} quests cleared
              {daily.total > 0 && (
                <>
                  {" "}
                  · <span className="font-semibold text-ink tabular">{daily.done}</span>/{daily.total} dailies today
                </>
              )}
            </p>
            <ProgressBar value={journey.pct / 100} height={7} className="mt-3 max-w-md" label="Overall progress" />
          </div>
        </div>

        {/* Countdown */}
        <div className="flex items-center gap-5 md:pl-6 md:border-l md:border-edge/80">
          <DeadlineCountdown />
        </div>
      </div>

      {/* Progress per path */}
      <ul className="relative mt-6 grid grid-cols-5 gap-2" aria-label="Progress per path">
        {paths.map((p) => (
          <li key={p.id} style={{ "--accent": p.accent }}>
            <Link
              to={`/${p.id}`}
              title={`${p.category.name}: ${p.journey.done}/${p.journey.total} steps`}
              className="flex flex-col items-center gap-1 rounded-xl border-2 border-edge/80 bg-abyss/50 px-1 py-2.5 hover:border-(--accent)/50 hover:bg-(--accent)/[0.06] transition-colors"
            >
              <PathIcon id={p.id} className="w-4 h-4 text-(--accent-ink)" />
              <span className="font-display text-lg sm:text-xl font-bold text-ink tabular leading-none">
                {Math.floor(p.journey.pct)}
                <span className="text-xs text-ink-3">%</span>
              </span>
              <span className="w-full truncate text-center font-display text-[10px] sm:text-[11px] font-semibold tracking-[0.08em] text-ink-3">
                {p.category.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {/* Footer stats */}
      <div className="relative mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-2">
        <span className="flex items-center gap-2">
          <Flame
            className={`w-4 h-4 ${streak.current > 0 ? "text-orange-400" : "text-ink-3"} ${
              streak.doneToday && streak.current >= 3 ? "animate-flame" : ""
            }`}
            aria-hidden="true"
          />
          {streak.current > 0 ? (
            <span>
              <span className="font-semibold text-ink tabular">{streak.current}</span>-day streak
              {!streak.doneToday && <span className="text-orange-400/90"> · clear a quest today to keep it</span>}
            </span>
          ) : (
            <span>No streak yet · clear a quest to start one</span>
          )}
        </span>
        {streak.best > 0 && (
          <span className="text-ink-3">
            Best <span className="text-ink-2 tabular">{streak.best}</span>
          </span>
        )}
        <span className="flex items-center gap-2 text-ink-3">
          <Trophy className="w-4 h-4" aria-hidden="true" />
          <span className="text-ink-2 tabular">{fmt.format(clears.total)}</span> clears logged
        </span>
      </div>
    </Panel>
  );
}
