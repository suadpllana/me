import test from "node:test";
import assert from "node:assert/strict";
import { buildPlan, clearablePicks, collectUnits, finishedPicks, planMonths } from "./plan.js";

const JAN = "2027-01-01";
const tasks = [
  { id: "a", type: "check", name: "A" },
  { id: "b", type: "check", name: "B" },
  { id: "c", type: "check", name: "C" },
  { id: "list", type: "checklist", name: "Essays", target: 4 },
];
const item = (id) => ({ id, name: id });
const list = (ids, done = []) => ({ items: ids.map(item), checked: Object.fromEntries(done.map((id) => [id, true])) });
const plan = (progress, picks, today = JAN) =>
  buildPlan(collectUnits([{ id: "p", category: { tasks } }], progress), planMonths(today), picks);
const keys = (month) => month?.units.map((u) => u.key);

test("a month that is over keeps the goals finished in it", () => {
  const progress = { a: true, c: true, list: list(["x", "y"], ["x"]) };
  const picks = { a: "2026-12", b: "2026-12", "list::x": "2026-12", "list::y": "2026-12", c: "2027-01" };
  const { past, months } = plan(progress, picks);
  assert.deepEqual(past.map((m) => [m.key, m.done, m.total, m.moved]), [["2026-12", 2, 2, 2]]);
  assert.deepEqual(keys(past[0]), ["a", "list::x"]);
  // the open ones carry on, nothing is shown twice
  assert.deepEqual(keys(months[0]), ["b", "c", "list::y"]);
  assert.equal(months[0].units[0].carriedFrom, "2026-12");
  // still there months later, in order
  const may = plan(progress, picks, "2027-05-03");
  assert.deepEqual(may.past.map((m) => [m.key, keys(m)]), [["2026-12", ["a", "list::x"]], ["2027-01", ["c"]]]);
});

test("during the month itself nothing is past", () => {
  const { past, months } = plan({ a: true }, { a: "2026-12" }, "2026-12-31");
  assert.deepEqual(past, []);
  assert.deepEqual(keys(months[0]), ["a"]);
});

test("items added to a placed spot stay in its month once ticked", () => {
  const picks = { "list::#3": "2026-12", "list::#2": "2026-12" };
  const { past, months } = plan({ list: list(["old", "x", "y"], ["x"]) }, { ...picks, "list::old": "2027-02" });
  assert.deepEqual(keys(past[0]), ["list::x"]);
  assert.deepEqual(keys(months[0]), ["list::y"]);
});

test("a goal carried over counts for the month it is finished in", () => {
  const picks = { a: "2026-12", b: "2026-12", c: "2027-01", "list::#3": "2026-12" };
  const before = { a: true, list: list(["x"]) };
  const after = { a: true, b: true, c: true, list: list(["x"], ["x"]) };
  const moved = finishedPicks(tasks, before, after, picks, JAN);
  assert.deepEqual(moved, { b: "2027-01", "list::x": "2027-01", "list::#3": "" });
  const next = Object.fromEntries(Object.entries({ ...picks, ...moved }).filter(([, month]) => month));
  const { past, months } = plan(after, next);
  assert.deepEqual(keys(past[0]), ["a"]);
  assert.deepEqual(keys(months[0]), ["b", "c", "list::x"]);
  // unticking moves nothing
  assert.deepEqual(finishedPicks(tasks, after, before, next, JAN), {});
});

test("emptying the months keeps the finished ones", () => {
  const picks = { a: "2026-12", b: "2026-12", c: "2027-03", "list::#3": "2026-12" };
  const { past } = plan({ a: true, list: list(["x"], ["x"]) }, picks);
  assert.deepEqual(clearablePicks(picks, past), ["b", "c"]);
});
