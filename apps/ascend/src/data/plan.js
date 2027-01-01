// ── MONTHLY PLAN ──
// You choose what goes in each month. Every month starts empty; a goal is in a
// month only once you put it there ("picks"), and it stays there until you
// take it out again. Goals that are in no month are "unassigned" and are the
// ones you can add to a month.
//
// A unit of work is a single quest, one item of a checklist, or a spot of a
// checklist that still needs an item added (see collectUnits).
//
// Picks are synced (see readPicks). A picked goal whose month has passed while
// still open is carried into the current month; one picked past the last month
// sits in the last month. When you fill an empty checklist spot you had placed
// with a real item, that item takes the spot's month.
//
// Months that are over stay as history: each keeps the goals you finished in it.
import { DEADLINE_DATE, checklistGoal, dayKey, isTaskComplete } from "./tasks.js";

// Picks live in the synced notes map under "__month::<unitKey>" → "YYYY-MM"
// ("" = in no month). The notes map syncs key by key and both Ascend sites
// keep keys they don't know, so picks survive every sync.
export const PICK_PREFIX = "__month::";
export const pickKey = (unitKey) => `${PICK_PREFIX}${unitKey}`;

export function readPicks(notes = {}) {
  const picks = {};
  for (const [key, value] of Object.entries(notes)) {
    if (key.startsWith(PICK_PREFIX) && /^\d{4}-\d{2}$/.test(value ?? "")) {
      picks[key.slice(PICK_PREFIX.length)] = value;
    }
  }
  return picks;
}

export const monthKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

export function monthLabel(key, opts = { month: "long", year: "numeric" }) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", opts);
}

// The months from today's month up to the deadline's month, each with the
// number of days of it that are left. The deadline day itself counts, so the
// last month is just 1 July 2027 (for things planned on that day).
export function planMonths(today = dayKey()) {
  const [ty, tm, td] = today.split("-").map(Number);
  const start = new Date(ty, tm - 1, td);
  const deadline = new Date(DEADLINE_DATE);
  const end = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate() + 1); // exclusive
  const months = [];
  let cursor = new Date(ty, tm - 1, 1);
  while (cursor < end || months.length === 0) {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    const from = cursor < start ? start : cursor;
    const to = next < end ? next : end;
    const days = Math.max(1, Math.round((to - from) / 86400000));
    months.push({ key: monthKey(cursor), days, current: months.length === 0 });
    cursor = next;
    if (months.length > 36) break;
  }
  return months;
}

// Every one-time unit of work, open or done, in path / task / item order.
//   kind "task" → a single quest      key = taskId
//   kind "item" → one checklist item  key = taskId::itemId
//   kind "slot" → an item a checklist still needs added (e.g. 60 YouTube
//                 essays with none listed yet)  key = taskId::#k
// Slots are numbered so the highest number is used up first when an item is
// added (its month, if you placed it, passes to that item: see buildPlan).
export function collectUnits(paths, progress) {
  const units = [];
  for (const path of paths) {
    for (const task of path.category.tasks) {
      if (task.daily) continue;
      const value = progress[task.id];
      if (task.type === "checklist") {
        const items = value?.items ?? [];
        const checked = value?.checked ?? {};
        for (const item of items) {
          units.push({ key: `${task.id}::${item.id}`, kind: "item", task, item, path, done: !!checked[item.id] });
        }
        const missing = checklistGoal(task, value) - items.length;
        for (let k = missing - 1; k >= 0; k--) {
          units.push({ key: `${task.id}::#${k}`, kind: "slot", task, path, done: false });
        }
      } else if (task.type === "check") {
        units.push({
          key: task.id,
          kind: "task",
          task,
          path,
          done: isTaskComplete(task, value),
        });
      }
    }
  }
  return units;
}

// Lay the live units onto the months using your picks only. An open goal
// picked for a month that has passed is carried into this month; one picked
// past the last month goes in the last. A done goal stays in the month you
// put it in (so you see what you got done there), also when that month is over;
// done goals you never placed are left out.
// Returns { past, months, unassigned }: the months that are over (oldest first)
// with their done units and `moved`, how many open goals left them; each month with its units (each tagged with
// `month`, `picked`, `order` (its place in path / task / item order) and, when
// carried, `carriedFrom`), and the open units that are in no month.
export function buildPlan(units, months, picks = {}) {
  const byKey = Object.fromEntries(months.map((m) => [m.key, { ...m, units: [] }]));
  const liveKeys = new Set(units.map((u) => u.key));
  const first = months[0].key;
  const last = months[months.length - 1].key;
  const order = new Map(units.map((u, i) => [u.key, i]));

  // An empty checklist spot you placed that has since been filled with a real
  // item hands its month to that item (the newest items of the list, done or not).
  const spotPicks = {};
  for (const [key, month] of Object.entries(picks)) {
    if (!key.includes("::#") || liveKeys.has(key)) continue;
    (spotPicks[key.split("::")[0]] ??= []).push({ key, month });
  }
  const inherited = {}; // item key → { key: spot key, month }
  for (const [taskId, list] of Object.entries(spotPicks)) {
    const items = units.filter((u) => u.kind === "item" && u.task.id === taskId && !picks[u.key]);
    list.sort((a, b) => a.month.localeCompare(b.month));
    items.slice(-list.length).forEach((u, i) => {
      inherited[u.key] = list[i];
    });
  }

  const over = {}; // month that has passed → its entry
  const unassigned = [];
  for (const u of units) {
    const spot = picks[u.key] ? null : inherited[u.key];
    const pick = picks[u.key] ?? spot?.month;
    const tagged = { ...u, order: order.get(u.key) };
    if (!pick) {
      if (!u.done) unassigned.push({ ...tagged, month: null, picked: false });
      continue;
    }
    const tag = spot ? { picked: true, spotKey: spot.key } : { picked: true };
    if (pick < first) {
      const entry = (over[pick] ??= { key: pick, days: 0, current: false, past: true, moved: 0, units: [] });
      if (u.done) {
        entry.units.push({ ...tagged, ...tag, month: pick });
      } else {
        entry.moved++;
        byKey[first].units.push({ ...tagged, ...tag, month: first, carriedFrom: pick });
      }
      continue;
    }
    const month = byKey[pick] ? pick : last;
    byKey[month].units.push({ ...tagged, ...tag, month });
  }

  // Keep each month in path / task / item order.
  const count = (entry) => {
    entry.units.sort((a, b) => a.order - b.order);
    const done = entry.units.filter((u) => u.done).length;
    return { ...entry, done, total: entry.units.length, open: entry.units.length - done };
  };
  const past = Object.values(over)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(count);
  return { past, months: months.map((m) => count(byKey[m.key])), unassigned };
}

// A goal carried over from a month that has passed counts for the month you
// finish it in. Returns the picks to save for the goals that were open in
// `before` and are done in `after`: { [unitKey]: month }, "" = no month.
export function finishedPicks(tasks, before, after, picks, today = dayKey()) {
  const now = today.slice(0, 7);
  if (!Object.values(picks).some((month) => month < now)) return {};
  const paths = [{ category: { tasks } }];
  const done = new Set(collectUnits(paths, after).filter((u) => u.done).map((u) => u.key));
  const moved = {};
  for (const u of buildPlan(collectUnits(paths, before), planMonths(today), picks).months[0].units) {
    if (!u.carriedFrom || !done.has(u.key)) continue;
    moved[u.key] = now;
    if (u.spotKey) moved[u.spotKey] = "";
  }
  return moved;
}

// The picks "Empty this month and later" takes out: all but those of finished months.
export function clearablePicks(picks, past) {
  const kept = new Set(past.flatMap((m) => m.units.flatMap((u) => [u.key, u.spotKey])));
  return Object.keys(picks).filter((key) => !kept.has(key));
}

// Group a month's units by path, then by task, for display. Slots of the same
// checklist collapse into one row with a count.
export function groupMonth(units) {
  const paths = [];
  const byPath = new Map();
  for (const u of units) {
    if (!byPath.has(u.path.id)) {
      const entry = { path: u.path, rows: [], slots: new Map() };
      byPath.set(u.path.id, entry);
      paths.push(entry);
    }
    const entry = byPath.get(u.path.id);
    if (u.kind === "slot") {
      const s = entry.slots.get(u.task.id);
      if (s) {
        s.count++;
        s.keys.push(u.key);
        s.picked = s.picked && !!u.picked;
      } else {
        const row = {
          kind: "slot",
          key: `slots:${u.task.id}`,
          task: u.task,
          path: u.path,
          count: 1,
          keys: [u.key],
          month: u.month,
          picked: !!u.picked,
        };
        entry.slots.set(u.task.id, row);
        entry.rows.push(row);
      }
    } else {
      entry.rows.push(u);
    }
  }
  return paths.map(({ path, rows }) => ({ path, rows }));
}
