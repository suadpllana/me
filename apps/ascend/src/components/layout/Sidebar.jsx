import { NavLink } from "react-router-dom";
import { ArrowUpRight, CalendarCheck, Clapperboard, House, Hourglass } from "lucide-react";
import { useGame } from "../../hooks/game-context";
import PathIcon from "../ui/PathIcon";
import Brand from "./Brand";
import HunterCard from "./HunterCard";
import SyncButton from "./SyncButton";
import { DaysLeft } from "../Countdown";
import { MEDIA_URL } from "./nav";
import ChristmasTree from "../xmas/ChristmasTree";

function MainLink({ to, end, icon, children }) {
  const Icon = icon;
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `group flex items-center gap-3 h-11 px-3 rounded-2xl font-display text-[15px] font-semibold border-2 transition-all ${
          isActive
            ? "bg-[#ffbe0b] text-onfill border-edge shadow-[3px_3px_0_#07051a] -translate-y-px"
            : "text-ink-2 border-transparent hover:text-ink hover:bg-ink/[0.05]"
        }`
      }
    >
      <Icon className="w-5 h-5" strokeWidth={2.4} aria-hidden="true" />
      {children}
    </NavLink>
  );
}

// Desktop navigation rail (lg and up).
export default function Sidebar() {
  const { paths } = useGame();
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-[272px] flex-col border-r-[3px] border-edge bg-abyss pt-[env(safe-area-inset-top,0px)]">
      <div className="px-5 pt-5 pb-4">
        <Brand />
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 flex flex-col gap-6">
        <HunterCard />

        <nav aria-label="Main" className="flex flex-col gap-1">
          <MainLink to="/" end icon={House}>
            Home
          </MainLink>
          <MainLink to="/daily" icon={CalendarCheck}>
            Daily
          </MainLink>
        </nav>

        <nav aria-label="Paths" className="flex flex-col gap-1">
          <p className="sys-title text-[12px] text-ink-3 px-3 mb-1">Paths</p>
          {paths.map((p) => (
            <NavLink
              key={p.id}
              to={`/${p.id}`}
              title={`${p.journey.done}/${p.journey.total} steps · ${p.cleared}/${p.quests} quests`}
              style={{ "--accent": p.accent }}
              className={({ isActive }) =>
                `relative flex items-center gap-3 px-3 py-2 rounded-2xl border-2 transition-all ${
                  isActive
                    ? "bg-(--accent)/20 border-edge shadow-[3px_3px_0_#07051a] -translate-y-px"
                    : "border-transparent hover:bg-ink/[0.05]"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`grid place-items-center w-9 h-9 rounded-xl bg-(--accent) text-onfill toon-chip shrink-0 ${isActive ? "animate-wiggle" : ""}`}>
                    <PathIcon id={p.id} className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className="font-display text-[15px] font-semibold truncate text-ink"
                      >
                        {p.category.name}
                      </span>
                      <span className="font-mono text-[11px] text-ink-3 tabular">{p.journey.pct}%</span>
                    </span>
                    <span className="mt-1.5 block h-2.5 rounded-full border-2 border-edge bg-panel overflow-hidden">
                      <span
                        className="block h-full bg-(--accent) transition-[width] duration-700"
                        style={{ width: `${p.journey.pct}%` }}
                      />
                    </span>
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <a
          href={MEDIA_URL}
          target="_top"
          className="flex items-center gap-3 h-11 px-3 rounded-2xl font-display text-[15px] font-semibold text-ink-2 hover:text-ink hover:bg-ink/[0.05] transition-colors"
        >
          <Clapperboard className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="flex-1">Media tracker</span>
          <ArrowUpRight className="w-4 h-4 text-ink-3" aria-hidden="true" />
        </a>

      </div>

      <div className="border-t-[3px] border-edge px-4 py-3 flex flex-col gap-1">
        <div className="flex items-center gap-3 h-10 px-3 text-sm text-ink-2">
          <Hourglass className="w-[18px] h-[18px] text-system" aria-hidden="true" />
          <DaysLeft />
        </div>
        <div className="flex items-end gap-2">
          <div className="flex-1 min-w-0">
            <SyncButton variant="row" />
          </div>
          <ChristmasTree className="w-[38px] shrink-0 mr-2 mb-1" />
        </div>
      </div>
    </aside>
  );
}
