import { useCallback, useEffect, useMemo, useRef } from "react";
import { buildPlan, collectUnits, makePlan, pickKey, planIsFresh, planMonths, readPicks } from "../data/plan";
import { useGame } from "./game-context";
import { useLocalStorage, useNotes, useProgress } from "./useLocalStorage";

// The monthly plan (see data/plan.js). Goals you place by hand ("picks") are
// synced and stay where you put them until you move them again. Everything
// else is spread automatically; that part is frozen in localStorage for the
// month it was made in, so ticking goals off never reshuffles the rest, and a
// new month spreads what's left again.
export function useMonthPlan() {
  const { paths, today } = useGame();
  const [progress] = useProgress();
  const [notes, setNote] = useNotes();
  const [stored, setStored] = useLocalStorage("ascend-month-plan", null);

  const months = useMemo(() => planMonths(today), [today]);
  const units = useMemo(() => collectUnits(paths, progress), [paths, progress]);
  const picks = useMemo(() => readPicks(notes), [notes]);
  const fresh = planIsFresh(stored, months);
  const plan = useMemo(
    () => (fresh ? stored : makePlan(units.filter((u) => !picks[u.key]), months)),
    [fresh, stored, units, picks, months]
  );

  // Save a new automatic plan only once the data has settled: on a first visit
  // the default checklist items are seeded (and synced data may arrive) just
  // after mount, and a plan frozen before that would miss them. Until it is
  // saved, the plan shown is worked out live from the current data.
  const latestRef = useRef({ units, picks });
  useEffect(() => {
    latestRef.current = { units, picks };
  });
  useEffect(() => {
    if (fresh) return;
    const timer = setTimeout(() => {
      const { units: u, picks: p } = latestRef.current;
      setStored(makePlan(u.filter((x) => !p[x.key]), months));
    }, 1500);
    return () => clearTimeout(timer);
  }, [fresh, months, setStored]);

  // Put goals in a month by hand, or back to automatic with month = "".
  const pick = useCallback(
    (unitKeys, month) => {
      for (const key of unitKeys) setNote(pickKey(key), month);
    },
    [setNote]
  );
  const clearPicks = useCallback(() => pick(Object.keys(picks), ""), [pick, picks]);

  const built = useMemo(() => buildPlan(units, plan, months, picks), [units, plan, months, picks]);
  const totals = useMemo(() => {
    const open = units.filter((u) => !u.done).length;
    const done = units.length - open;
    return { open, done, all: units.length, picked: Object.keys(picks).length };
  }, [units, picks]);

  return { months: built, totals, pick, clearPicks };
}
