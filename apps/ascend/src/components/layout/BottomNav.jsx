import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { CalendarCheck, ChartColumn, Compass, House } from "lucide-react";
import { CATEGORY_MAP } from "../../data/tasks";
import PathsSheet from "./PathsSheet";

const itemClass = (active) =>
  `relative flex-1 flex flex-col items-center justify-center gap-0.5 h-full font-display text-[12px] font-semibold tracking-wide transition-colors ${
    active ? "text-ink" : "text-ink-3 hover:text-ink-2"
  }`;

// The icon sits in a cartoon bubble that pops up when its tab is active.
function Bubble({ icon, active }) {
  const Icon = icon;
  return (
    <span
      className={`grid place-items-center w-11 h-8 rounded-full border-2 transition-all duration-200 ${
        active ? "bg-[#ffbe0b] text-onfill border-edge shadow-[2px_2px_0_#07051a] -translate-y-0.5" : "border-transparent"
      }`}
    >
      <Icon className="w-[21px] h-[21px]" strokeWidth={2.4} aria-hidden="true" />
    </span>
  );
}

// Phone / tablet tab bar: Home · Planner · Paths (sheet) · Stats. Thumb-reachable
// and safe-area aware for iPhones.
export default function BottomNav() {
  const { pathname } = useLocation();
  const [pathsOpen, setPathsOpen] = useState(false);
  const onPath = !!CATEGORY_MAP[pathname.slice(1)];

  return (
    <>
      <nav
        aria-label="Primary"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-edge bg-abyss pb-[var(--safe-bottom)]"
      >
        <div className="mx-auto max-w-md h-[var(--nav-h)] flex items-stretch">
          <NavLink to="/" end className={({ isActive }) => itemClass(isActive)}>
            {({ isActive }) => (
              <>
                <Bubble icon={House} active={isActive} />
                Home
              </>
            )}
          </NavLink>
          <NavLink to="/planner" className={({ isActive }) => itemClass(isActive)}>
            {({ isActive }) => (
              <>
                <Bubble icon={CalendarCheck} active={isActive} />
                Planner
              </>
            )}
          </NavLink>
          <button
            type="button"
            onClick={() => setPathsOpen(true)}
            className={itemClass(onPath)}
            aria-haspopup="dialog"
          >
            <Bubble icon={Compass} active={onPath} />
            Paths
          </button>
          <NavLink to="/stats" className={({ isActive }) => itemClass(isActive)}>
            {({ isActive }) => (
              <>
                <Bubble icon={ChartColumn} active={isActive} />
                Stats
              </>
            )}
          </NavLink>
        </div>
      </nav>
      <PathsSheet open={pathsOpen} onClose={() => setPathsOpen(false)} />
    </>
  );
}
