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
    else if (tick === false) checked[itemId] = false;
    return { ...it, steps };
  });
  return { ...value, items: next, checked };
}

// Deletions are recorded (see data/merge.js), and undoing one takes the record
// back. Undo puts back just that entry, so nothing changed since is lost.
const without = (map, id) => Object.fromEntries(Object.entries(map ?? {}).filter(([key]) => key !== id));

const insertAt = (list, entry, index) =>
  list.some((e) => e.id === entry.id) ? list : [...list.slice(0, index), entry, ...list.slice(index)];

export function removeItem(value, itemId) {
  return {
    ...value,
    items: value.items.filter((it) => it.id !== itemId),
    checked: without(value.checked, itemId),
    removed: { ...value.removed, [itemId]: true },
  };
}

export function restoreItem(value, before, itemId) {
  const index = before.items.findIndex((it) => it.id === itemId);
  const checked = before.checked?.[itemId] ? { ...value.checked, [itemId]: true } : value.checked;
  return {
    ...value,
    items: insertAt(value.items, before.items[index], index),
    checked,
    removed: without(value.removed, itemId),
  };
}

// A new subtask reopens a finished item. Only in a daily checklist that resets
// does the item stay ticked: there it says you did it today.
export function addStep(task, value, itemId, name) {
  const id = newId("s");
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
  const next = withSteps(value, itemId, (steps) => steps.filter((s) => s.id !== stepId));
  return { ...next, removed: { ...value.removed, [stepId]: true } };
}

export function restoreStep(value, before, itemId, stepId) {
  const old = itemSteps(before.items.find((it) => it.id === itemId));
  const index = old.findIndex((s) => s.id === stepId);
  const next = withSteps(value, itemId, (steps) => insertAt(steps, old[index], index));
  return { ...next, removed: without(value.removed, stepId) };
}

const newId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

// Several lines pasted at once: each line is an item, an indented one is a
// subtask of the item above it. Bullets are dropped.
export function addLines(value, text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  const indentOf = (line) => line.match(/^\s*/)[0].replace(/\t/g, "    ").length;
  const outer = Math.min(...lines.map(indentOf));
  const items = [];
  for (const line of lines) {
    const name = line.trim().replace(/^[-*•]\s+/, "");
    if (!name) continue;
    const parent = items.at(-1);
    if (indentOf(line) > outer && parent) (parent.steps ??= []).push({ id: newId("s"), name });
    else items.push({ id: newId("i"), name });
  }
  return { ...value, items: [...(value?.items ?? []), ...items], checked: value?.checked ?? {} };
}
