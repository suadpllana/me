import test from "node:test";
import assert from "node:assert/strict";
import { HUSTLE_PLANS, HUSTLE_TASK_ID as ID, PLAN_MARKER } from "./hustlePlans.js";
import { mergeDocs } from "./merge.js";
import { addPlans, removeStep, toggleStep } from "./subtasks.js";

const run = (progress, seeded = {}) => addPlans(progress, seeded, { taskId: ID, marker: PLAN_MARKER, plans: HUSTLE_PLANS });
const list = () => ({
  [ID]: {
    items: [
      { id: "a", name: "Application", steps: [{ id: "s1", name: "Find application idea", done: true }] },
      { id: "g", name: "Game" },
      { id: "m", name: "Social Media: Reddit: r/slavelabour, r/forhire" },
      { id: "x", name: "Gamer things" },
    ],
    checked: {},
    today: { s1: true },
  },
});

test("every plan has 30 to 100 different subtasks", () => {
  assert.equal(HUSTLE_PLANS.length, 9);
  for (const { steps, item } of HUSTLE_PLANS) {
    assert.ok(steps.length >= 30 && steps.length <= 100, item);
    assert.equal(new Set(steps).size, steps.length, item);
  }
});

test("adds the plans behind your own subtasks and keeps their ticks", () => {
  const { progress, seeded } = run(list());
  const [a, g, m, x] = progress[ID].items;
  assert.deepEqual(a.steps[0], { id: "s1", name: "Find application idea", done: true });
  assert.equal(a.steps.length, 1 + HUSTLE_PLANS[0].steps.length);
  assert.ok(g.steps.length > 30 && m.steps.length > 30);
  assert.equal(x.steps, undefined);
  assert.deepEqual(progress[ID].today, { s1: true });
  assert.equal(seeded[PLAN_MARKER], true);
});

test("runs once, and does nothing without these items", () => {
  const first = run(list());
  const trimmed = { [ID]: removeStep(first.progress[ID], "g", "plan_game_1") };
  assert.equal(run(trimmed, first.seeded).progress, trimmed);
  const other = { [ID]: { items: [{ id: "z", name: "Reddit" }], checked: {} } };
  assert.equal(run(other).progress, other);
  assert.equal(run({}).seeded[PLAN_MARKER], undefined);
});

test("leaves finished items alone", () => {
  const start = list();
  start[ID].checked = { g: true };
  assert.equal(run(start).progress[ID].items[1].steps, undefined);
});

test("two devices adding them at once don't add double or lose ticks", () => {
  const doc = (progress, seeded = {}) => ({ progress, seeded, customTasks: {}, hiddenTasks: {}, taskEdits: {}, completions: {}, notes: {}, pinned: {} });
  const base = doc(list());
  const one = run(list());
  const two = run(list());
  const ticked = { [ID]: toggleStep(removeStep(one.progress[ID], "g", "plan_game_2"), "g", "plan_game_1") };
  for (const [r, l] of [
    [doc(ticked, one.seeded), doc(two.progress, two.seeded)],
    [doc(two.progress, two.seeded), doc(ticked, one.seeded)],
  ]) {
    const steps = mergeDocs(r, l, base).progress[ID].items.find((it) => it.id === "g").steps;
    assert.equal(steps.length, HUSTLE_PLANS[1].steps.length - 1);
    assert.equal(new Set(steps.map((s) => s.id)).size, steps.length);
    assert.equal(steps.find((s) => s.id === "plan_game_1").done, true);
  }
});
