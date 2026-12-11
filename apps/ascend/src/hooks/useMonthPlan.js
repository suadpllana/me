import { useCallback, useEffect, useMemo, useRef } from "react";
import { buildPlan, collectUnits, makePlan, planIsFresh, planMonths } from "../data/plan";
import { useGame } from "./game-context";
import { useLocalStorage, useProgress } from "./useLocalStorage";

// The monthly plan (see data/plan.js). The month-to-goal assignment is frozen
// in localStorage for the month it was made in, so ticking goals off never
// reshuffles the rest; a new month (or "Re-plan") spreads what's left again.
export function useMonthPlan() {
  const { paths, today } = useGame();
  const [progress] = useProgress();
  const [stored, setStored] = useLocalStorage("ascend-month-plan", null);

  const months = useMemo(() => planMonths(today), [today]);
  const units = useMemo(() => collectUnits(paths, progress), [paths, progress]);
  const fresh = planIsFresh(stored, months);
  const plan = useMemo(() => (fresh ? stored : makePlan(units, months)), [fresh, stored, units, months]);

  // Save a new plan only once the data has settled: on a first visit the
  // default checklist items are seeded (and synced data may arrive) just after
  // mount, and a plan frozen before that would miss them. Until it is saved,
  // the plan shown is worked out live from the current data.
  const unitsRef = useRef(units);
  useEffect(() => {
    unitsRef.current = units;
  });
  useEffect(() => {
    if (fresh) return;
    const timer = setTimeout(() => setStored(makePlan(unitsRef.current, months)), 1500);
    return () => clearTimeout(timer);
  }, [fresh, months, setStored]);

  const replan = useCallback(() => setStored(makePlan(units, months)), [units, months, setStored]);

  const built = useMemo(() => buildPlan(units, plan, months), [units, plan, months]);
  const totals = useMemo(() => {
    const open = units.filter((u) => !u.done).length;
    const done = units.length - open;
    return { open, done, all: units.length };
  }, [units]);

  return { months: built, totals, replan };
}
