import { useCallback, useEffect, useMemo } from "react";
import { buildPlan, collectUnits, pickKey, planMonths, readPicks } from "../data/plan";
import { useGame } from "./game-context";
import { useNotes, useProgress } from "./useLocalStorage";

// The monthly plan (see data/plan.js). Months hold only the goals you put in
// them ("picks", synced through the notes map); everything else is unassigned
// until you add it to a month.
export function useMonthPlan() {
  const { paths, today } = useGame();
  const [progress] = useProgress();
  const [notes, setNote] = useNotes();

  // The old automatic plan is gone; drop what it left in this browser.
  useEffect(() => {
    try {
      localStorage.removeItem("ascend-month-plan");
    } catch {
      /* storage unavailable */
    }
  }, []);

  const months = useMemo(() => planMonths(today), [today]);
  const units = useMemo(() => collectUnits(paths, progress), [paths, progress]);
  const picks = useMemo(() => readPicks(notes), [notes]);

  // Put goals in a month, or take them out of every month with month = "".
  const pick = useCallback(
    (unitKeys, month) => {
      for (const key of unitKeys) setNote(pickKey(key), month);
    },
    [setNote]
  );
  const clearPicks = useCallback(() => pick(Object.keys(picks), ""), [pick, picks]);

  const { months: built, unassigned } = useMemo(() => buildPlan(units, months, picks), [units, months, picks]);
  const totals = useMemo(() => {
    const open = units.filter((u) => !u.done).length;
    const planned = built.reduce((n, m) => n + m.total, 0);
    return { open, unassigned: unassigned.length, planned, assigned: open - unassigned.length };
  }, [units, built, unassigned]);

  return { months: built, unassigned, totals, pick, clearPicks };
}
