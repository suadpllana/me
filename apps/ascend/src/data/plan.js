// ── MONTHLY PLAN ──
// Spreads every one-time goal that is still open (single quests, each item of
// a checklist, and the slots of a checklist that still needs items added)
// across the months left before the deadline, so everything is done by then.
//
// How the months are filled (nothing is random):
//   1. Each month gets a share of the work equal to its share of the days that
//      are left. The current month only counts from today, the last month runs
//      up to the deadline.
//   2. Work is split into groups: each checklist is a group (books, movies…),
//      and the single quests of a path form one group. Inside a group the
//      order is kept: the 1st book comes before the 2nd.
//   3. The i-th of a group's n open units is placed at the point (i + ½) / n of
//      the remaining time, and lands in the month that covers that point. So
//      20 movies over 7 months become about 3 a month, 8 books about 1 a month,
//      and every month gets a mix of every path.
//   4. A checklist item that names a month ("January - 3600€", "Side Hustle
//      December") goes in that month; one whose month has already passed
//      is due now, so it goes in the current month.
//   5. A few quests are milestones that can only be ticked at the very end
//      (finishing university, landing the job…), and the car is the biggest
//      buy; they sit in the last month.
//
// The plan is frozen for the month it was made in (stored in localStorage), so
// clearing a goal never reshuffles the rest. When a new month starts, whatever
// is still open is spread again over the months that remain.
//
// You choose: any goal can be put in a month by hand ("picks"). A pick never
// changes on its own; it holds until you move it again or set it back to
// automatic. Picks are synced (see readPicks), and only the goals you haven't
// placed are spread automatically. A picked goal whose month has passed while
// still open is carried into the current month.
import { DEADLINE_DATE, checklistGoal, dayKey, isTaskComplete } from "./tasks.js";

export const PLAN_VERSION = 2;

// Picks live in the synced notes map under "__month::<unitKey>" → "YYYY-MM"
// ("" = back to automatic). The notes map syncs key by key and both Ascend
// sites keep keys they don't know, so picks survive every sync.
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

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_RE = new RegExp(`\\b(${MONTH_NAMES.join("|")})\\b`);

// The plan month a checklist item belongs to when its name mentions a month
// (the next such month from now; the current month if it has passed), else null.
function namedMonth(unit, months) {
  if (unit.kind !== "item") return null;
  const match = unit.item.name.match(MONTH_RE);
  if (!match) return null;
  const m = String(MONTH_NAMES.indexOf(match[1]) + 1).padStart(2, "0");
  return months.find((x) => x.key.endsWith(`-${m}`))?.key ?? months[0].key;
}

// Quests that are only "done" at the finish line, plus the biggest buy.
const FINAL_MONTH = new Set(["min_university", "mon_frontend_job", "bod_physique", "rel_church", "rel_fast", "wish_car"]);

export const monthKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

export function monthLabel(key, opts = { month: "long", year: "numeric" }) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", opts);
}

// The months from today's month up to the one before the deadline, each with
// the number of days of it that are left (its weight).
export function planMonths(today = dayKey()) {
  const [ty, tm, td] = today.split("-").map(Number);
  const start = new Date(ty, tm - 1, td);
  const end = new Date(DEADLINE_DATE); // exclusive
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
// added; the highest number sits in the earliest month (see makePlan), so a
// new item takes that early spot.
export function collectUnits(paths, progress) {
  const units = [];
  for (const path of paths) {
    const singles = `${path.id}:singles`;
    for (const task of path.category.tasks) {
      if (task.daily) continue;
      const value = progress[task.id];
      if (task.type === "checklist") {
        const items = value?.items ?? [];
        const checked = value?.checked ?? {};
        for (const item of items) {
          units.push({ key: `${task.id}::${item.id}`, kind: "item", task, item, path, group: task.id, done: !!checked[item.id] });
        }
        const missing = checklistGoal(task, value) - items.length;
        for (let k = missing - 1; k >= 0; k--) {
          units.push({ key: `${task.id}::#${k}`, kind: "slot", task, path, group: task.id, done: false });
        }
      } else if (task.type === "check") {
        units.push({
          key: task.id,
          kind: "task",
          task,
          path,
          group: FINAL_MONTH.has(task.id) ? "final" : singles,
          done: isTaskComplete(task, value),
        });
      }
    }
  }
  return units;
}

// A fresh plan: { v, month, assign: { unitKey: monthKey } } for the open units.
export function makePlan(units, months) {
  const total = months.reduce((n, m) => n + m.days, 0);
  const bounds = [];
  let acc = 0;
  for (const m of months) {
    acc += m.days;
    bounds.push(acc / total);
  }
  const monthAt = (t) => months[Math.min(months.length - 1, bounds.findIndex((b) => t < b))].key;
  const last = months[months.length - 1].key;

  const assign = {};
  const groups = new Map();
  for (const u of units) {
    if (u.done) continue;
    const named = namedMonth(u, months);
    if (named) {
      assign[u.key] = named;
      continue;
    }
    if (!groups.has(u.group)) groups.set(u.group, []);
    groups.get(u.group).push(u);
  }

  for (const [group, list] of groups) {
    list.forEach((u, i) => {
      assign[u.key] = group === "final" ? last : monthAt((i + 0.5) / list.length);
    });
  }
  return { v: PLAN_VERSION, month: months[0].key, assign };
}

export const planIsFresh = (plan, months) =>
  !!plan && plan.v === PLAN_VERSION && plan.month === months[0].key && plan.assign;

// Lay the live units onto the stored plan. Your picks come first (an open
// goal picked for a month that has passed is carried into this month; one
// picked past the last month goes in the last). Other units added after the
// plan was made take the month of a slot of the same checklist that has since
// been used up, else the month that is lightest for its length. Units that
// were already done before the plan was made are left out.
// Each unit comes back with `month`, `picked`, `order` (its place in path /
// task / item order) and, when carried, `carriedFrom`.
export function buildPlan(units, plan, months, picks = {}) {
  const byKey = Object.fromEntries(months.map((m) => [m.key, { ...m, units: [] }]));
  const liveKeys = new Set(units.map((u) => u.key));
  const first = months[0].key;
  const last = months[months.length - 1].key;
  // An empty checklist spot you placed that has since been filled with a real
  // item hands its month to that item (the newest open items of the list).
  const spotPicks = {};
  for (const [key, month] of Object.entries(picks)) {
    if (!key.includes("::#") || liveKeys.has(key)) continue;
    (spotPicks[key.split("::")[0]] ??= []).push({ key, month });
  }
  const inherited = {}; // item key → { key: spot key, month }
  for (const [taskId, list] of Object.entries(spotPicks)) {
    const open = units.filter((u) => u.kind === "item" && u.task.id === taskId && !u.done && !picks[u.key]);
    list.sort((a, b) => a.month.localeCompare(b.month));
    open.slice(-list.length).forEach((u, i) => {
      inherited[u.key] = list[i];
    });
  }

  const auto = [];
  for (const u of units) {
    const spot = picks[u.key] ? null : inherited[u.key];
    const pick = picks[u.key] ?? spot?.month;
    if (!pick) {
      auto.push(u);
      continue;
    }
    const tag = spot ? { picked: true, spotKey: spot.key } : { picked: true };
    if (pick < first) {
      if (!u.done) byKey[first].units.push({ ...u, ...tag, carriedFrom: pick });
      continue;
    }
    const month = byKey[pick] ? pick : last;
    byKey[month].units.push({ ...u, ...tag });
  }

  // Months freed by slots that turned into real items, per checklist.
  const freed = {};
  for (const [key, month] of Object.entries(plan.assign)) {
    if (!key.includes("::#") || liveKeys.has(key) || !byKey[month]) continue;
    const taskId = key.split("::")[0];
    (freed[taskId] ??= []).push(month);
  }
  for (const list of Object.values(freed)) list.sort();

  const extra = [];
  for (const u of auto) {
    const month = plan.assign[u.key];
    if (month && byKey[month]) byKey[month].units.push(u);
    else if (!u.done || !month) extra.push(u);
  }

  for (const u of extra) {
    if (u.done) continue;
    let month = namedMonth(u, months) ?? freed[u.task.id]?.shift();
    if (!month) {
      month = months.reduce((best, m) =>
        byKey[m.key].units.length / m.days < byKey[best.key].units.length / best.days ? m : best
      ).key;
    }
    byKey[month].units.push(u);
  }

  // Keep each month in path / task / item order, however a unit got there.
  const order = new Map(units.map((u, i) => [u.key, i]));
  return months.map((m) => {
    const entry = byKey[m.key];
    entry.units.sort((a, b) => order.get(a.key) - order.get(b.key));
    for (const [i, u] of entry.units.entries()) {
      entry.units[i] = { ...u, month: m.key, picked: !!u.picked, order: order.get(u.key) };
    }
    const done = entry.units.filter((u) => u.done).length;
    return { ...entry, done, total: entry.units.length, open: entry.units.length - done };
  });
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
