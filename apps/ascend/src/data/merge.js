// ── SYNC MERGE ──
// Merges the server's document with this device's. `base` is the last version
// both had in common (null on the first sync under a code).
//
// The rule that keeps data safe: something you added is only ever gone because
// it was DELETED, never because one side doesn't have it. A device that was
// offline, runs an old version or holds an old copy lacks things too, so
// deletions are recorded:
//   checklist items, subtasks → value.removed: { [id]: true }
//   quests, with their notes  → hiddenTasks:   { [taskId]: true }
// Everything else is three-way per key: what this device changed since `base`
// wins, the rest follows the server.
//
// Results start from the server's copy and keep its order of items, so a merge
// that brings nothing new equals it and isn't saved again.
import { CATEGORIES, collectDailyTaskIds, dayKey, isOngoingId, mergeAllTasks } from "./tasks.js";

// Equal as JSON, whatever order the keys are in: two devices that build the same
// document in a different order must not keep saving it to each other.
export function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = (o) => Object.keys(o).filter((key) => o[key] !== undefined);
  const [ka, kb] = [keys(a), keys(b)];
  return ka.length === kb.length && ka.every((key) => has(b, key) && same(a[key], b[key]));
}

const has = (map, key) => !!map && Object.hasOwn(map, key);

// Replay on `remote` what this device added, changed or removed since `base`.
function mergeMap(remote = {}, local = {}, base = {}, mergeValue) {
  const merged = { ...remote };
  for (const key of new Set([...Object.keys(base), ...Object.keys(local)])) {
    if (same(local[key], base[key])) continue;
    if (!has(local, key)) delete merged[key];
    else merged[key] = mergeValue && has(remote, key) ? mergeValue(remote[key], local[key], base[key]) : local[key];
  }
  return merged;
}

// Like mergeMap, but a key one side lacks counts as unknown, not as removed.
function mergeKeeping(remote = {}, local = {}, base = {}) {
  const merged = { ...remote };
  for (const key of Object.keys(local)) {
    if (!has(remote, key) || !same(local[key], base[key])) merged[key] = local[key];
  }
  return merged;
}

// Put back what either side still has and nobody deleted.
function keepUnless(gone, merged, remote = {}, local = {}) {
  for (const key of Object.keys({ ...remote, ...local })) {
    if (!has(merged, key) && !gone(key)) merged[key] = has(remote, key) ? remote[key] : local[key];
  }
  return merged;
}

// The same note edited on two devices: keep both texts.
function mergeText(remote, local, base) {
  if (remote === base) return local;
  if (!local || remote.includes(local)) return remote;
  if (!remote || local.includes(remote)) return local;
  return `${remote}\n\n${local}`;
}

// Items a checklist ships with. They can be older than recorded deletions and a
// new device brings its own copies, so for these a missing one is a removal.
// One you renamed or gave subtasks is yours, and kept like the rest.
const DEFAULT_NAMES = new Set(CATEGORIES.flatMap((c) => c.tasks.flatMap((t) => t.defaultItems ?? [])));
const isDefault = ({ id, name, steps }) =>
  String(id).startsWith("seed_") && DEFAULT_NAMES.has(name) && !steps?.length;

// Merge two lists of { id } by id, in the server's order with this device's
// own additions after the entry they follow here.
function mergeList(remote, local, base, removed, mergeEntry) {
  const byId = (list) => new Map((list ?? []).map((entry) => [entry.id, entry]));
  const [r, l, b] = [byId(remote), byId(local), byId(base)];
  const out = [];
  for (const [id, entry] of r) {
    if (removed[id] || (isDefault(entry) && b.has(id) && !l.has(id))) continue;
    out.push(l.has(id) ? mergeEntry(entry, l.get(id), b.get(id)) : entry);
  }
  let previous = null;
  for (const [id, entry] of l) {
    if (!r.has(id)) {
      if (removed[id] || (isDefault(entry) && (!base || b.has(id)))) continue;
      const after = out.findIndex((e) => e.id === previous);
      out.splice(previous == null ? 0 : after < 0 ? out.length : after + 1, 0, entry);
    }
    previous = id;
  }
  return out;
}

// Fields of one item / subtask / quest (name, done, …), its subtasks by id.
function mergeEntry(removed) {
  return (remote, local, base) => {
    const { steps: rs, ...r } = remote;
    const { steps: ls, ...l } = local;
    const { steps: bs, ...b } = base ?? {};
    // a field is never removed (unticking stores false), an old copy lacks it
    const merged = base ? keepUnless(() => false, mergeMap(r, l, b), r, l) : { ...l, ...r };
    if (rs || ls) merged.steps = mergeList(rs, ls, bs, removed, mergeEntry(removed));
    return merged;
  };
}

const isChecklist = (value) => Array.isArray(value?.items);

function mergeChecklist(remote, local, base, resetsDaily) {
  const known = isChecklist(base) ? base : null;
  // Older versions drop this record. It only stops counting when the entry is
  // back on the server: undone, or restored from a backup.
  const back = new Set(remote.items.flatMap((it) => [it.id, ...(it.steps ?? []).map((s) => s.id)]));
  const removed = known
    ? keepUnless((id) => back.has(id) || !has(local.removed, id), mergeMap(remote.removed, local.removed, known.removed), {}, local.removed)
    : { ...local.removed, ...remote.removed };
  const items = mergeList(remote.items, local.items, known?.items, removed, mergeEntry(removed));

  // Unticking stores false, so a missing tick is an old copy, except in a list
  // that starts over every day. (Older versions also untick an ongoing list
  // every night, and drop `today`.)
  const mergeChecks = resetsDaily && known ? mergeMap : mergeKeeping;
  const ids = new Set(items.map((it) => it.id));
  const checks = mergeChecks(remote.checked, local.checked, known?.checked);
  const merged = { ...remote, items, checked: Object.fromEntries(Object.entries(checks).filter(([id]) => ids.has(id))) };
  if (remote.today || local.today) {
    merged.today = remote.today && known ? mergeMap(remote.today, local.today, known.today) : { ...local.today, ...remote.today };
  }
  if (Object.keys(removed).length > 0) merged.removed = removed;
  else delete merged.removed;
  return merged;
}

// The change from `from` to `to`, applied to a value that may have changed since.
export function replay(now, from, to) {
  if (![now, from, to].every(isChecklist)) return to;
  const unticked = Object.fromEntries(Object.keys(from.checked ?? {}).map((id) => [id, false]));
  return mergeChecklist(now, { ...to, checked: { ...unticked, ...to.checked } }, from, false);
}

function mergeProgress(remote = {}, local = {}, base, tasks) {
  const daily = collectDailyTaskIds(tasks);
  const merged = base ? mergeMap(remote, local, base) : { ...local, ...remote };
  for (const id of Object.keys(merged)) {
    if (isChecklist(remote[id]) && isChecklist(local[id])) {
      merged[id] = mergeChecklist(remote[id], local[id], base?.[id], daily.has(id) && !isOngoingId(id));
    }
  }
  // A list with items in it goes only with its quest (or its type).
  const lists = new Set(mergeAllTasks(tasks).filter((t) => t.type === "checklist").map((t) => t.id));
  const lost = (id) => !lists.has(id) || !(remote[id] ?? local[id])?.items?.length;
  return keepUnless(lost, merged, remote, local);
}

// { [categoryId]: [quest] }, merged by quest id across categories (a quest can
// have been moved to another one).
function mergeCustomTasks(remote = {}, local = {}, base, hidden) {
  const flat = (map) => Object.entries(map ?? {}).flatMap(([home, list]) => (list ?? []).map((task) => ({ id: task.id, home, task })));
  const list = mergeList(flat(remote), flat(local), base && flat(base), hidden, (r, l, b) => ({
    id: r.id,
    home: b && l.home !== b.home ? l.home : r.home,
    task: mergeEntry({})(r.task, l.task, b?.task),
  }));
  const merged = Object.fromEntries(Object.keys({ ...remote, ...local }).map((home) => [home, []]));
  for (const { home, task } of list) (merged[home] ??= []).push(task);
  return merged;
}

// Past days are history: always united. Today can still be taken back by
// unticking, so it is merged like everything else.
function mergeCompletions(remote = {}, local = {}, base) {
  const merged = { ...remote };
  const today = dayKey();
  for (const [day, tasks] of Object.entries(local)) {
    if (day !== today) merged[day] = { ...tasks, ...remote[day] };
  }
  const now = base ? mergeMap(remote[today], local[today], base[today]) : { ...local[today], ...remote[today] };
  if (Object.keys(now).length > 0) merged[today] = now;
  else delete merged[today];
  return merged;
}

export function mergeDocs(remote, local, base) {
  const laterDay = (a, b) => ((String(a ?? "") > String(b ?? "") ? a : b) ?? null);
  const map = (field, mergeValue) =>
    base ? mergeMap(remote[field], local[field], base[field], mergeValue) : { ...local[field], ...remote[field] };
  const hiddenTasks = map("hiddenTasks");
  const customTasks = mergeCustomTasks(remote.customTasks, local.customTasks, base?.customTasks, hiddenTasks);
  const taskEdits = keepUnless(() => false, map("taskEdits", (r, l, b) => mergeMap(r, l, b)), remote.taskEdits, local.taskEdits);
  const deleted = (key) => has(hiddenTasks, key.split("::")[0]);
  return {
    progress: mergeProgress(remote.progress, local.progress, base?.progress, { customTasks, hiddenTasks, taskEdits }),
    pinned: base ? map("pinned") : { ...remote.pinned },
    customTasks,
    hiddenTasks,
    taskEdits,
    seeded: { ...remote.seeded, ...local.seeded },
    completions: mergeCompletions(remote.completions, local.completions, base?.completions),
    // YYYY-MM-DD strings compare correctly; take the most recent reset so the
    // pulling device doesn't re-reset a day the other device already handled.
    lastDailyReset: laterDay(remote.lastDailyReset, local.lastDailyReset),
    notes: keepUnless(deleted, map("notes", mergeText), remote.notes, local.notes),
  };
}
