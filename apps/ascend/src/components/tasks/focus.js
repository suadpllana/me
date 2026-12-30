import { isTaskComplete } from "../../data/tasks";

// Pinned quest ids / item keys that are already done — pinned work that was
// finished before this view opened doesn't belong in Focus.
export function doneKeys(pinned, progress, path) {
  const keys = new Set();
  for (const t of path.category.tasks) {
    if (pinned[t.id] && isTaskComplete(t, progress[t.id])) keys.add(t.id);
  }
  for (const key of Object.keys(pinned)) {
    const [taskId, itemId] = key.split("::");
    if (itemId && progress[taskId]?.checked?.[itemId]) keys.add(key);
  }
  return keys;
}

// Collect a path's pinned quests and checklist items. Ones finished during
// this visit (not in `finished`) stay listed — checked, one tap from undo —
// instead of vanishing mid-interaction; they drop out next visit.
// Daily tasks live on the Daily page, so they are left out.
export function collectFocus(path, pinned, progress, finished) {
  const tasks = path.category.tasks.filter((t) => !t.daily);
  const quests = tasks.filter((t) => pinned[t.id] && !finished.has(t.id));
  const items = [];
  for (const key of Object.keys(pinned)) {
    if (!pinned[key] || !key.includes("::") || finished.has(key)) continue;
    const [taskId, itemId] = key.split("::");
    const parent = tasks.find((t) => t.id === taskId);
    const value = progress[taskId];
    const item = parent && value?.items?.find((i) => i.id === itemId);
    if (item) items.push({ key, parent, item, value });
  }
  return { quests, items, count: quests.length + items.length };
}
