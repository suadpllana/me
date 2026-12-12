// ── GAME LAYER ──
// Progress, today's daily tasks and streaks. Everything here is DERIVED from
// the existing synced app state (progress, completion history, task
// definitions) — nothing new is stored or synced, so every device computes
// the exact same numbers and they can never drift apart.
import { CATEGORIES, dayKey, isTaskComplete, mergeCategoryTasks, shiftDay, taskUnitCount } from "./tasks.js";

// Completion percent with one decimal, so every single step moves it (one
// item out of 137 is 0.7%, which a whole number would hide). Floored so it
// never reads 100% before everything is done; multiplying before dividing
// avoids float slips like 29 / 100 * 100 = 28.999…
export function percent(done, total) {
  if (!total) return 0;
  if (done >= total) return 100;
  return Math.floor((done * 1000) / total) / 10;
}

// ── DATES ──
export function parseDayKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export { shiftDay };

// Whole days from key `a` to key `b` (b - a).
export function daysBetween(a, b) {
  return Math.round((parseDayKey(b) - parseDayKey(a)) / 86400000);
}

// Length of the run of consecutive days ending on `fromKey` where has(day).
function runBack(fromKey, has) {
  let n = 0;
  let key = fromKey;
  while (has(key)) {
    n++;
    key = shiftDay(key, -1);
  }
  return n;
}

// A streak survives until the end of today: if today isn't done yet, the
// streak is still the run that ended yesterday ("at risk" rather than lost).
function streakFrom(today, doneToday, has) {
  const past = runBack(shiftDay(today, -1), has);
  return doneToday ? past + 1 : past;
}

function hasEntries(day) {
  return !!day && Object.keys(day).length > 0;
}

// ── MAIN DERIVATION ──
// One pass over the task definitions + history that produces everything the
// UI needs: per-path progress, today's daily tasks and streaks.
export function buildGame(
  { progress = {}, pinned = {}, customTasks, hiddenTasks, taskEdits, completions = {}, lastDailyReset },
  today = dayKey()
) {
  const opts = { customTasks, hiddenTasks, taskEdits };
  // Until the day's reset has run, daily progress still holds yesterday's
  // checks (already counted from the log) — treat dailies as not done yet.
  const dailyFresh = lastDailyReset == null || lastDailyReset === today;
  let dailyClears = 0;
  let oneTimeClears = 0;

  // Every clear ever logged, daily or one-time.
  for (const day of Object.values(completions)) {
    for (const entry of Object.values(day ?? {})) {
      if (entry?.daily) dailyClears++;
      else oneTimeClears++;
    }
  }

  const journey = { done: 0, total: 0 };
  const todayQuest = { done: 0, total: 0, tasks: [] };

  const paths = CATEGORIES.map((base) => {
    const category = mergeCategoryTasks(base, opts);
    const pathJourney = { done: 0, total: 0 };
    const pathDaily = { done: 0, total: 0 };
    let quests = 0;
    let cleared = 0;
    let nextUp = null;
    let pinnedNext = null;

    for (const task of category.tasks) {
      const state = task.daily && !dailyFresh ? undefined : progress[task.id];
      const complete = isTaskComplete(task, state);

      if (task.daily) {
        pathDaily.total++;
        if (complete) pathDaily.done++;
        todayQuest.tasks.push({ task, category });
        continue;
      }

      const units = taskUnitCount(task, state);
      pathJourney.done += units.done;
      pathJourney.total += units.total;
      quests++;
      if (complete) cleared++;
      else {
        if (!nextUp) nextUp = task;
        if (!pinnedNext && pinned[task.id]) pinnedNext = task;
      }
    }

    journey.done += pathJourney.done;
    journey.total += pathJourney.total;
    todayQuest.done += pathDaily.done;
    todayQuest.total += pathDaily.total;

    return {
      id: base.id,
      category,
      accent: base.accent,
      journey: { ...pathJourney, pct: percent(pathJourney.done, pathJourney.total) },
      daily: pathDaily,
      quests,
      cleared,
      nextUp: pinnedNext ?? nextUp,
    };
  });

  // Streaks: any clear on a day keeps the activity streak alive.
  const doneToday = todayQuest.done > 0 || hasEntries(completions[today]);
  const activeDay = (key) => hasEntries(completions[key]);
  const currentStreak = streakFrom(today, doneToday, activeDay);

  let bestStreak = currentStreak;
  let run = 0;
  let prev = null;
  for (const key of Object.keys(completions).filter(activeDay).sort()) {
    run = prev && shiftDay(prev, 1) === key ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    prev = key;
  }

  // Per-habit streaks for every daily task (today judged from live progress).
  const habitStreaks = {};
  for (const { task } of todayQuest.tasks) {
    const done = dailyFresh && isTaskComplete(task, progress[task.id]);
    habitStreaks[task.id] = streakFrom(today, done, (key) => !!completions[key]?.[task.id]);
  }

  return {
    today,
    paths,
    journey: { ...journey, pct: percent(journey.done, journey.total) },
    daily: { ...todayQuest, pct: percent(todayQuest.done, todayQuest.total) },
    streak: { current: currentStreak, best: bestStreak, doneToday },
    habitStreaks,
    clears: { daily: dailyClears, oneTime: oneTimeClears, total: dailyClears + oneTimeClears },
  };
}
