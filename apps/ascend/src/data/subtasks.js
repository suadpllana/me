// ── SUBTASKS ──
// A checklist item can hold its own subtasks (item "Game" → "Build mission
// one", "Build mission two"). They live on the item itself:
//   item: { id, name, steps?: [{ id, name, done? }] }
// so they sync with the checklist and survive the daily reset, which at most
// clears item checks: a mission built yesterday is still built today.
// Subtasks don't count towards progress; their item does.
//
// Every function takes a checklist's stored value and returns a new one.

import { isOngoing } from "./tasks.js";

export const itemSteps = (item) => item?.steps ?? [];

const allDone = (steps) => steps.length > 0 && steps.every((s) => s.done);

function withSteps(value, itemId, change, itemChecked) {
  const items = value?.items ?? [];
  const checked = { ...value?.checked };
  const next = items.map((it) => {
    if (it.id !== itemId) return it;
    const steps = change(itemSteps(it));
    const tick = itemChecked?.(itemSteps(it), steps);
    if (tick === true) checked[itemId] = true;
    else if (tick === false) delete checked[itemId];
    return { ...it, steps };
  });
  return { items: next, checked };
}

// A new subtask reopens a finished item. Only in a daily checklist that resets
// does the item stay ticked: there it says you did it today.
export function addStep(task, value, itemId, name) {
  const id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return withSteps(
    value,
    itemId,
    (steps) => [...steps, { id, name }],
    () => (task.daily && !isOngoing(task) ? undefined : false)
  );
}

// Ticking the last open subtask ticks the item; reopening one of a finished
// set unticks it again.
export function toggleStep(value, itemId, stepId) {
  return withSteps(
    value,
    itemId,
    (steps) => steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)),
    (before, after) => (allDone(after) ? true : allDone(before) ? false : undefined)
  );
}

export function renameStep(value, itemId, stepId, name) {
  return withSteps(value, itemId, (steps) => steps.map((s) => (s.id === stepId ? { ...s, name } : s)));
}

export function removeStep(value, itemId, stepId) {
  return withSteps(value, itemId, (steps) => steps.filter((s) => s.id !== stepId));
}
