import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  adoptOngoing,
  collectDailyTaskIds,
  dayKey,
  isTaskComplete,
  nextResetAt,
  mergeAllTasks,
  needsDailyReset,
  resetDailyProgress,
  seedDefaultItems,
} from "../data/tasks";
import { HUSTLE_ROUNDS, HUSTLE_TASK_ID } from "../data/hustlePlans";
import { finishedPicks, pickKey, readPicks } from "../data/plan";
import { addPlans } from "../data/subtasks";
import { normalizeDoc } from "../data/syncEngine";
import { useRemoteSync } from "./useRemoteSync";

function readStored(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? null : { raw, value: JSON.parse(raw) };
  } catch {
    return null;
  }
}

// Persist a piece of state to localStorage under `key`.
// Returns [value, setValue] just like useState, plus `adopt`: take over what
// another tab stored since (returns it, or undefined when nothing changed).
export function useLocalStorage(key, initialValue) {
  const [stored] = useState(() => readStored(key));
  const [value, setValue] = useState(stored ? stored.value : initialValue);
  const rawRef = useRef(stored?.raw); // what this tab last read or wrote

  useEffect(() => {
    const raw = JSON.stringify(value);
    if (raw === rawRef.current) return;
    try {
      localStorage.setItem(key, raw);
      rawRef.current = raw;
    } catch {
      // storage full / unavailable — fail silently, app still works in-memory
    }
  }, [key, value]);

  const adopt = useCallback(() => {
    const now = readStored(key);
    if (!now || now.raw === rawRef.current) return undefined;
    rawRef.current = now.raw;
    setValue(now.value);
    return now.value;
  }, [key]);

  return [value, setValue, adopt];
}

// If one part of the stored data is missing or damaged, start from the last
// synced copy: starting empty would look like everything was removed here.
function lastSynced(field, empty) {
  const base = readStored("solo-sync-base")?.value;
  const key = readStored("solo-sync-key")?.value;
  return (key && base?.key === key && base.doc?.[field]) || empty;
}

// Shared app state. A single Provider holds progress + pins so every consumer
// (Header, CategoryPage, Dashboard) stays in sync — without this, each hook
// call had its own isolated copy and the nav percentages only updated on a
// full page reload.
const ProgressContext = createContext(null);

export function ProgressProvider({ children }) {
  // progress map: { [taskId]: boolean | number }
  const [progress, setProgress, adoptProgress] = useLocalStorage("solo-progress", lastSynced("progress", {}));
  // pinned map:   { [taskId]: true }  — "focus now" tasks
  const [pinned, setPinned, adoptPinned] = useLocalStorage("solo-pinned", lastSynced("pinned", {}));
  // user-added tasks, grouped by category id:
  //   { [categoryId]: [{ id, type, name, target? }] }
  const [customTasks, setCustomTasks, adoptCustomTasks] = useLocalStorage("solo-custom-tasks", lastSynced("customTasks", {}));
  // built-in tasks the user has deleted (can't be removed from the static
  // CATEGORIES array, so we hide them): { [taskId]: true }
  const [hiddenTasks, setHiddenTasks, adoptHiddenTasks] = useLocalStorage("solo-hidden-tasks", lastSynced("hiddenTasks", {}));
  // edits to built-in tasks (name/type/daily overrides), merged at render time:
  //   { [taskId]: { name?, type?, daily? } }
  const [taskEdits, setTaskEdits, adoptTaskEdits] = useLocalStorage("solo-task-edits", lastSynced("taskEdits", {}));
  // the local calendar day we last reset daily tasks on (YYYY-MM-DD)
  const [lastDailyReset, setLastDailyReset, adoptLastDailyReset] = useLocalStorage("solo-last-daily-reset", lastSynced("lastDailyReset", null));
  // completion history, keyed by local day → taskId → snapshot:
  //   { "YYYY-MM-DD": { [taskId]: { name, daily, categoryId } } }
  // Powers the Stats page. Recorded the moment a task becomes complete; if it's
  // un-completed on the SAME day it's removed again. Past days are immutable.
  const [completions, setCompletions, adoptCompletions] = useLocalStorage("solo-completions", lastSynced("completions", {}));
  // which checklist tasks have had their default items seeded (one-shot):
  //   { [taskId]: true }
  const [seeded, setSeeded, adoptSeeded] = useLocalStorage("solo-seeded", lastSynced("seeded", {}));
  // free-text notes on quests and checklist items, keyed like pins:
  //   { [taskId | "taskId::itemId"]: string }  ("" = cleared)
  const [notes, setNotes, adoptNotes] = useLocalStorage("solo-notes", lastSynced("notes", {}));
  // cross-device sync code (null = sync off). The code is the secret that
  // identifies this user's document on the server.
  const [syncKey, setSyncKey, adoptSyncKey] = useLocalStorage("solo-sync-key", null);
  // what sync remembers of the server (see data/syncEngine.js): it tells this
  // device's own changes from an old copy.
  // State like the rest, so it's stored together with the data it describes.
  const [syncBase, setSyncBase, adoptSyncBase] = useLocalStorage("solo-sync-base", null);

  // Keep the latest task-definition state in a ref so the long-lived effects
  // below (which we don't want to re-subscribe on every keystroke) can read
  // current values without listing them as dependencies. Updated in an effect,
  // never during render.
  const taskDefsRef = useRef({ customTasks, hiddenTasks, taskEdits });
  const progressRef = useRef(progress);
  const prevProgressRef = useRef(progress); // what the completion logger saw last
  const seededRef = useRef(seeded);
  const notesRef = useRef(notes);
  useEffect(() => {
    taskDefsRef.current = { customTasks, hiddenTasks, taskEdits };
    progressRef.current = progress;
    seededRef.current = seeded;
    notesRef.current = notes;
  });

  // Another tab changed the data: take it over, or this tab's next edit would
  // write its old copy over it. Everything at once, so the parts match.
  const lastDailyResetRef = useRef(lastDailyReset);
  useEffect(() => {
    lastDailyResetRef.current = lastDailyReset;
  }, [lastDailyReset]);
  const adoptStored = useCallback(() => {
    // the other tab has logged its completions itself
    const stored = adoptProgress();
    if (stored) prevProgressRef.current = progressRef.current = stored;
    lastDailyResetRef.current = adoptLastDailyReset() ?? lastDailyResetRef.current;
    for (const adopt of [
      adoptPinned, adoptCustomTasks, adoptHiddenTasks, adoptTaskEdits,
      adoptCompletions, adoptSeeded, adoptNotes, adoptSyncKey, adoptSyncBase,
    ]) adopt();
  }, [
    adoptProgress, adoptLastDailyReset, adoptPinned, adoptCustomTasks, adoptHiddenTasks, adoptTaskEdits,
    adoptCompletions, adoptSeeded, adoptNotes, adoptSyncKey, adoptSyncBase,
  ]);
  useEffect(() => {
    // One event per key: wait until the other tab has written all of them.
    let timer;
    const onStorage = (e) => {
      if (e.key && !e.key.startsWith("solo-")) return;
      clearTimeout(timer);
      timer = setTimeout(adoptStored, 30);
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", adoptStored);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", adoptStored);
    };
  }, [adoptStored]);

  // Seed checklist tasks that ship with `defaultItems` (e.g. the daily hunt
  // sources) the first time we see them — one-shot, tracked by the `seeded`
  // marker so we NEVER overwrite the user's later edits/deletions on reload.
  // Existing users whose items predate the marker are simply adopted (marked
  // seeded without touching their items). Mount-only; the setters are stable.
  useEffect(() => {
    const result = seedDefaultItems(
      progressRef.current,
      seededRef.current,
      taskDefsRef.current
    );
    if (result.progress !== progressRef.current) setProgress(result.progress);
    if (result.seeded !== seededRef.current) setSeeded(result.seeded);
  }, [setProgress, setSeeded]);

  // Clear daily tasks' progress whenever the day rolls over (Kosovo time). Runs on
  // mount and again at the next midnight (and on tab focus, in case the device
  // slept past midnight). Uses the live customTasks/taskEdits so custom and
  // edited daily tasks are included.
  useEffect(() => {
    const runReset = () => {
      // A tab that slept may hold an old copy, and the day may be reset already.
      adoptStored();
      const today = dayKey();
      if (!needsDailyReset(lastDailyResetRef.current, today)) {
        setProgress(adoptOngoing);
        return;
      }
      const dailyIds = collectDailyTaskIds(taskDefsRef.current);
      setProgress((prev) => resetDailyProgress(prev, dailyIds));
      setLastDailyReset(today);
    };

    runReset();

    // Schedule a reset just after the next midnight in Kosovo (5s past, to
    // avoid edge timing).
    const timer = setTimeout(runReset, nextResetAt() - Date.now() + 5000);

    // Phones often skip "focus" when an app comes back from the background.
    const onFocus = () => runReset();
    const onVisible = () => document.visibilityState === "visible" && runReset();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [lastDailyReset, adoptStored, setProgress, setLastDailyReset]);

  // ── COMPLETION LOGGER ──
  // Watch `progress` and, whenever a task's completion state flips, record it
  // into today's completion log (or un-record it if it flips back off the same
  // day). We diff against the previous progress snapshot so any code path that
  // changes progress — checkbox, checklist, focused view — is captured.
  useEffect(() => {
    const prev = prevProgressRef.current;
    prevProgressRef.current = progress;
    if (prev === progress) return;

    const tasks = mergeAllTasks(taskDefsRef.current);
    const today = dayKey();

    // A goal left over from an earlier month belongs to the month it's done in.
    const moved = Object.entries(finishedPicks(tasks, prev, progress, readPicks(notesRef.current), today));
    if (moved.length > 0) {
      setNotes((all) => ({ ...all, ...Object.fromEntries(moved.map(([key, month]) => [pickKey(key), month])) }));
    }

    const turnedOn = [];
    const turnedOff = [];

    for (const task of tasks) {
      const wasDone = isTaskComplete(task, prev[task.id]);
      const nowDone = isTaskComplete(task, progress[task.id]);
      if (wasDone === nowDone) continue;
      if (nowDone) turnedOn.push(task);
      else turnedOff.push(task);
    }

    if (turnedOn.length === 0 && turnedOff.length === 0) return;

    setCompletions((log) => {
      const day = { ...(log[today] ?? {}) };
      let changed = false;
      for (const t of turnedOn) {
        day[t.id] = { name: t.name, daily: !!t.daily, categoryId: t.categoryId };
        changed = true;
      }
      for (const t of turnedOff) {
        // Only un-record if it was completed today; never touch past days.
        if (t.id in day) {
          delete day[t.id];
          changed = true;
        }
      }
      if (!changed) return log;
      const next = { ...log };
      if (Object.keys(day).length === 0) delete next[today];
      else next[today] = day;
      return next;
    });
  }, [progress, setCompletions, setNotes]);

  const setTask = useCallback(
    (taskId, next) => {
      setProgress((prev) => ({ ...prev, [taskId]: typeof next === "function" ? next(prev[taskId]) : next }));
    },
    [setProgress]
  );

  const addCustomTask = useCallback(
    (categoryId, task) => {
      setCustomTasks((prev) => ({
        ...prev,
        [categoryId]: [...(prev[categoryId] ?? []), task],
      }));
    },
    [setCustomTasks]
  );

  // Delete any task. Custom tasks are removed outright; built-in tasks are
  // hidden (the static list can't be mutated). Either way the id is noted in
  // hiddenTasks, and we clean up the
  // task's stored progress and any pins (whole-task or per-item).
  const deleteTask = useCallback(
    (categoryId, taskId, isCustom) => {
      if (isCustom) {
        setCustomTasks((prev) => ({
          ...prev,
          [categoryId]: (prev[categoryId] ?? []).filter((t) => t.id !== taskId),
        }));
      }
      // Also for custom tasks: it records the deletion for syncing.
      setHiddenTasks((prev) => ({ ...prev, [taskId]: true }));
      setProgress((prev) => {
        if (!(taskId in prev)) return prev;
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
      setPinned((prev) => {
        // drop the whole-task pin and any "taskId::itemId" item pins
        const next = {};
        let changed = false;
        for (const key of Object.keys(prev)) {
          if (key === taskId || key.startsWith(`${taskId}::`)) {
            changed = true;
            continue;
          }
          next[key] = prev[key];
        }
        return changed ? next : prev;
      });
      setNotes((prev) => {
        // same keys as pins: the task's own note and its items' notes
        const next = {};
        let changed = false;
        for (const key of Object.keys(prev)) {
          if (key === taskId || key.startsWith(`${taskId}::`)) {
            changed = true;
            continue;
          }
          next[key] = prev[key];
        }
        return changed ? next : prev;
      });
    },
    [setCustomTasks, setHiddenTasks, setProgress, setPinned, setNotes]
  );

  // Edit a task's name, type and/or category. `changes` = { name?, type?,
  // categoryId? }. Custom tasks are updated in place (or moved to the new
  // category's list); built-in tasks get an override, and a category change is
  // stored there too (mergeCategoryTasks files the task under it).
  // When the type changes we clear stored progress (the value shape differs
  // between a check boolean and a checklist object).
  const editTask = useCallback(
    (categoryId, taskId, isCustom, changes, typeChanged) => {
      const { categoryId: target, ...rest } = changes;
      const moving = !!target && target !== categoryId;
      if (isCustom) {
        setCustomTasks((prev) => {
          const list = prev[categoryId] ?? [];
          const current = list.find((t) => t.id === taskId);
          if (!current) return prev;
          const updated = {
            ...current,
            ...rest,
            // a checklist needs a target; keep existing or default to 1
            ...(rest.type === "checklist" && current.type !== "checklist" ? { target: current.target ?? 1 } : {}),
          };
          if (!moving) return { ...prev, [categoryId]: list.map((t) => (t.id === taskId ? updated : t)) };
          return {
            ...prev,
            [categoryId]: list.filter((t) => t.id !== taskId),
            [target]: [...(prev[target] ?? []), updated],
          };
        });
      } else {
        setTaskEdits((prev) => ({
          ...prev,
          [taskId]: { ...prev[taskId], ...rest, ...(moving ? { categoryId: target } : {}) },
        }));
      }
      if (typeChanged) {
        setProgress((prev) => {
          if (!(taskId in prev)) return prev;
          const next = { ...prev };
          delete next[taskId];
          return next;
        });
      }
    },
    [setCustomTasks, setTaskEdits, setProgress]
  );

  // CROSS-DEVICE SYNC
  // The full serializable app state, as one document (its parts are listed in
  // data/syncEngine.js as well).
  const doc = useMemo(
    () => ({
      progress,
      pinned,
      customTasks,
      hiddenTasks,
      taskEdits,
      seeded,
      completions,
      lastDailyReset,
      notes,
    }),
    [progress, pinned, customTasks, hiddenTasks, taskEdits, seeded, completions, lastDailyReset, notes]
  );

  // Write a server document back into local state (all setters batch into one
  // render). Missing fields fall back to empty so an older document shape
  // can't wipe state with `undefined`.
  const applyRemote = useCallback(
    (data) => {
      const next = normalizeDoc(data);

      // Remote progress is history arriving from another device, not a fresh
      // local completion event. Keep the completion logger from re-recording it
      // as completed today.
      prevProgressRef.current = next.progress;
      progressRef.current = next.progress;
      taskDefsRef.current = {
        customTasks: next.customTasks,
        hiddenTasks: next.hiddenTasks,
        taskEdits: next.taskEdits,
      };
      seededRef.current = next.seeded;

      setProgress(next.progress);
      setPinned(next.pinned);
      setCustomTasks(next.customTasks);
      setHiddenTasks(next.hiddenTasks);
      setTaskEdits(next.taskEdits);
      setSeeded(next.seeded);
      setCompletions(next.completions);
      setLastDailyReset(next.lastDailyReset);
      setNotes(next.notes);
    },
    [setProgress, setPinned, setCustomTasks, setHiddenTasks, setTaskEdits, setSeeded, setCompletions, setLastDailyReset, setNotes]
  );

  const { status: syncStatus, lastSyncedAt, syncNow } = useRemoteSync({
    syncKey,
    doc,
    applyRemote,
    savedRecord: syncBase,
    saveRecord: setSyncBase,
    adoptStored,
  });

  // Add the planned subtasks to the side hustles, once. With sync on, wait for
  // the first sync, so they go into the current list and not into an old copy.
  const upToDate = !syncKey || syncStatus === "synced";
  useEffect(() => {
    if (!upToDate) return;
    let result = { progress, seeded };
    for (const round of HUSTLE_ROUNDS) {
      result = addPlans(result.progress, result.seeded, { taskId: HUSTLE_TASK_ID, ...round });
    }
    if (result.seeded === seeded) return;
    setProgress(result.progress);
    setSeeded(result.seeded);
  }, [upToDate, progress, seeded, setProgress, setSeeded]);

  const togglePin = useCallback(
    (taskId) => {
      setPinned((prev) => {
        const next = { ...prev };
        if (next[taskId]) delete next[taskId];
        else next[taskId] = true;
        return next;
      });
    },
    [setPinned]
  );

  // Clearing stores "" rather than deleting the key, so a first sync (which
  // keeps entries only one side has) can't bring an older copy back.
  const setNote = useCallback(
    (key, text) => {
      setNotes((prev) => ({ ...prev, [key]: text }));
    },
    [setNotes]
  );

  return createElement(
    ProgressContext.Provider,
    {
      value: {
        progress,
        setTask,
        setProgress,
        pinned,
        togglePin,
        customTasks,
        hiddenTasks,
        taskEdits,
        addCustomTask,
        deleteTask,
        editTask,
        completions,
        lastDailyReset,
        notes,
        setNote,
        sync: { key: syncKey, setKey: setSyncKey, status: syncStatus, lastSyncedAt, syncNow },
      },
    },
    children
  );
}

function useAppState() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("hook must be used within a ProgressProvider");
  return ctx;
}

// Backwards-compatible tuple API: [progress, setTask, setProgress]
export function useProgress() {
  const { progress, setTask, setProgress } = useAppState();
  return [progress, setTask, setProgress];
}

// Pins API: [pinned, togglePin]
export function usePinned() {
  const { pinned, togglePin } = useAppState();
  return [pinned, togglePin];
}

// Completion history: { "YYYY-MM-DD": { [taskId]: { name, daily, categoryId } } }
export function useCompletions() {
  return useAppState().completions;
}

// The local day (YYYY-MM-DD) daily tasks were last reset on. Until it equals
// today, daily progress still belongs to a previous day.
export function useLastDailyReset() {
  return useAppState().lastDailyReset;
}

// Notes API: [notes, setNote]. Keys are a task id or "taskId::itemId".
export function useNotes() {
  const { notes, setNote } = useAppState();
  return [notes, setNote];
}

// Cross-device sync: { key, setKey, status, lastSyncedAt, syncNow }.
// status: "off" | "syncing" | "synced" | "error".
export function useSync() {
  return useAppState().sync;
}

// Tasks the user has customized: added (customTasks), deleted/hidden
// (hiddenTasks), edited (taskEdits), plus the actions to add/delete/edit.
export function useCustomTasks() {
  const { customTasks, hiddenTasks, taskEdits, addCustomTask, deleteTask, editTask } =
    useAppState();
  return { customTasks, hiddenTasks, taskEdits, addCustomTask, deleteTask, editTask };
}
