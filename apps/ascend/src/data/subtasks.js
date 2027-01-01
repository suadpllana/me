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

// Fill items with the subtasks planned for them, once: `marker` in the synced
// `seeded` map says it was done, so what you delete later stays deleted. Your
// own subtasks, ticks and notes stay; finished items are left alone. The ids are
// the same on every device, so two of them doing this at once don't add double.
// Returns the same objects when there is nothing to do, e.g. in a list without
// any of these items.
//   plan.steps — names, added at the end, or [n, name] to add behind step n of
//                the first round (see data/hustlePlans.js)
//   plan.addTo — add the item itself when it's missing, behind the last one
//                with any of these names
//   replaces   — { [id]: name } of planned subtasks these take the place of;
//                one that you ticked or renamed stays
export function addPlans(progress, seeded, { taskId, marker, prefix, plans, replaces = {} }) {
  const value = progress[taskId];
  if (seeded[marker] || !Array.isArray(value?.items)) return { progress, seeded };
  const plain = (name) => name.trim().toLowerCase();
  let found = false;
  let items = value.items;
  let removed = value.removed;
  for (const plan of plans) {
    const named = (title) => (it) => plain(it.name) === plain(title) || plain(it.name).startsWith(`${plain(title)}:`);
    let item = items.find(named(plan.item));
    if (!item && plan.addTo) {
      const last = items.findLastIndex((it) => plan.addTo.some((title) => named(title)(it)));
      const id = `${prefix}_${plan.id}`;
      if (last < 0 || value.removed?.[id]) continue;
      item = { id, name: plan.item };
      items = [...items.slice(0, last + 1), item, ...items.slice(last + 1)];
    }
    if (!item) continue;
    found = true;
    if (value.checked?.[item.id]) continue;
    const old = itemSteps(item).filter((s) => !s.done && replaces[s.id] === s.name);
    const steps = itemSteps(item).filter((s) => !old.includes(s));
    const end = steps.length;
    if (old.length > 0) removed = { ...removed, ...Object.fromEntries(old.map((s) => [s.id, true])) };
    const known = new Set(steps.map((s) => plain(s.name)));
    const taken = new Set(steps.map((s) => s.id));
    // from the last one to the first, so those behind the same step keep their order
    for (const [i, entry] of [...plan.steps.entries()].reverse()) {
      const [after, name] = Array.isArray(entry) ? entry : [null, entry];
      const id = `${prefix}_${plan.id}_${i + 1}`;
      if (known.has(plain(name)) || taken.has(id) || value.removed?.[id]) continue;
      const at = after == null ? end : placeAfter(steps, plan.id, prefix, after);
      steps.splice(at, 0, { id, name });
    }
    items = items.map((it) => (it === item ? { ...it, steps } : it));
  }
  if (!found) return { progress, seeded };
  const next = { ...value, items, ...(removed ? { removed } : {}) };
  return { progress: { ...progress, [taskId]: next }, seeded: { ...seeded, [marker]: true } };
}

// Where to insert behind step `n`: when that one was deleted, behind the closest
// one before it that is left. With none left, before every planned step.
function placeAfter(steps, planId, prefix, n) {
  const first = `plan_${planId}_`;
  let at = -1;
  let closest = 0;
  steps.forEach(({ id }, i) => {
    const number = id.startsWith(first) ? Number(id.slice(first.length)) : 0;
    if (number > closest && number <= n) [at, closest] = [i, number];
  });
  if (at >= 0) return at + 1;
  const planned = steps.findIndex(({ id }) => id.startsWith(first) || id.startsWith(`${prefix}_${planId}_`));
  return planned < 0 ? steps.length : planned;
}
