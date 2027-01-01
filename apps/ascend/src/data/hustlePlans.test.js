import test from "node:test";
import assert from "node:assert/strict";
import { HUSTLE_PLANS, HUSTLE_ROUNDS, HUSTLE_TASK_ID as ID } from "./hustlePlans.js";
import { mergeDocs } from "./merge.js";
import { addPlans, removeItem, removeStep, renameStep, toggleStep } from "./subtasks.js";

const PLAN_MARKER = HUSTLE_ROUNDS[0].marker;
const run = (progress, seeded = {}, round = 0) => addPlans(progress, seeded, { taskId: ID, ...HUSTLE_ROUNDS[round] });
const idsOf = (progress, itemId) => progress[ID].items.find((it) => it.id === itemId).steps.map((s) => s.id);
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

test("the second round goes between the steps it belongs to", () => {
  const first = run(list());
  const before = idsOf(first.progress, "g");
  const { progress, seeded } = run(first.progress, first.seeded, 1);
  const ids = idsOf(progress, "g");
  assert.deepEqual(ids.filter((id) => !id.startsWith("plan2_")), before);
  const at = ids.indexOf("plan_game_18");
  assert.deepEqual(ids.slice(at, at + 7), ["plan_game_18", ...[1, 2, 3, 4, 5].map((n) => `plan2_game_${n}`), "plan_game_19"]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(run(progress, seeded, 1).progress, progress);
});

test("the second round finds its place when steps were deleted", () => {
  const first = run(list());
  let value = first.progress[ID];
  for (const n of [18, 17]) value = removeStep(value, "g", `plan_game_${n}`);
  const ids = idsOf(run({ [ID]: value }, first.seeded, 1).progress, "g");
  assert.equal(ids[ids.indexOf("plan_game_16") + 1], "plan2_game_1");
  assert.equal(ids.length, HUSTLE_PLANS[1].steps.length - 2 + HUSTLE_ROUNDS[1].plans[1].steps.length);
});

test("both rounds: at most 100 subtasks, each with one check before the first money", () => {
  for (const [i, plan] of HUSTLE_ROUNDS[1].plans.entries()) {
    const names = [...HUSTLE_PLANS[i].steps, ...plan.steps.map(([, name]) => name)];
    assert.equal(plan.id, HUSTLE_PLANS[i].id);
    assert.ok(names.length <= 100, plan.item);
    assert.equal(new Set(names).size, names.length, plan.item);
    assert.equal(names.filter((name) => name.startsWith("READY TO EARN")).length, 1, plan.item);
  }
});

test("the second round reaches a device that ticked something meanwhile", () => {
  const first = run(list());
  const doc = (progress, seeded) => ({ progress, seeded, customTasks: {}, hiddenTasks: {}, taskEdits: {}, completions: {}, notes: {}, pinned: {} });
  const second = run(first.progress, first.seeded, 1);
  const ticked = { [ID]: toggleStep(first.progress[ID], "g", "plan_game_1") };
  const merged = mergeDocs(doc(second.progress, second.seeded), doc(ticked, first.seeded), doc(first.progress, first.seeded));
  assert.deepEqual(idsOf(merged.progress, "g"), idsOf(second.progress, "g"));
  assert.equal(merged.progress[ID].items[1].steps.find((s) => s.id === "plan_game_1").done, true);
  assert.equal(merged.seeded.hustle_plans_2, true);
});

test("every step of the second round is in the planned order, also at the top", () => {
  const items = HUSTLE_PLANS.map(({ id, item }) => ({ id, name: item, steps: [{ id: `own_${id}`, name: "Mine" }] }));
  const first = run({ [ID]: { items, checked: {} } });
  const { progress } = run(first.progress, first.seeded, 1);
  for (const [i, plan] of HUSTLE_ROUNDS[1].plans.entries()) {
    const expected = [`own_${plan.id}`];
    for (let n = 0; n <= HUSTLE_PLANS[i].steps.length; n++) {
      if (n > 0) expected.push(`plan_${plan.id}_${n}`);
      plan.steps.forEach(([after], k) => after === n && expected.push(`plan2_${plan.id}_${k + 1}`));
    }
    assert.deepEqual(idsOf(progress, plan.id), expected);
  }
});

const all = (progress, seeded = {}) => [0, 1, 2].reduce((r, round) => run(r.progress, r.seeded, round), { progress, seeded });
const game = (progress) => progress[ID].items.find((it) => it.id === "g").steps;
const planned = HUSTLE_ROUNDS[2].plans[0].steps;

test("the new game takes the place of the old one", () => {
  assert.ok(planned.length >= 30 && planned.length <= 98);
  assert.equal(new Set(planned).size, planned.length);
  assert.equal(planned.filter((name) => name.startsWith("READY TO EARN")).length, 1);
  const start = list();
  start[ID].items[1].steps = [{ id: "mine", name: "My own step" }];
  const two = [0, 1].reduce((r, round) => run(r.progress, r.seeded, round), { progress: start, seeded: {} });
  const { progress, seeded } = run(two.progress, two.seeded, 2);
  assert.deepEqual(game(progress).map((s) => s.name), ["My own step", ...planned]);
  assert.deepEqual(progress[ID].items[0], two.progress[ID].items[0]); // other projects as they were
  assert.equal(run(progress, seeded, 2).progress, progress);
});

test("what you ticked or renamed in the old game stays", () => {
  const two = [0, 1].reduce((r, round) => run(r.progress, r.seeded, round), { progress: list(), seeded: {} });
  let value = toggleStep(two.progress[ID], "g", "plan_game_2");
  value = renameStep(value, "g", "plan2_game_1", "My words");
  const steps = game(run({ [ID]: value }, two.seeded, 2).progress);
  assert.deepEqual(steps.slice(0, 2).map((s) => s.id), ["plan_game_2", "plan2_game_1"]);
  assert.equal(steps.length, 2 + planned.length);
});

test("the old game doesn't come back from a device that still had it", () => {
  const doc = (progress, seeded) => ({ progress, seeded, customTasks: {}, hiddenTasks: {}, taskEdits: {}, completions: {}, notes: {}, pinned: {} });
  const two = [0, 1].reduce((r, round) => run(r.progress, r.seeded, round), { progress: list(), seeded: {} });
  const three = run(two.progress, two.seeded, 2);
  const other = { [ID]: toggleStep(two.progress[ID], "a", "plan_app_1") };
  for (const known of [doc(two.progress, two.seeded), undefined]) {
    for (const [r, l] of [
      [doc(three.progress, three.seeded), doc(other, two.seeded)],
      [doc(other, two.seeded), doc(three.progress, three.seeded)],
      [doc(three.progress, three.seeded), doc(three.progress, three.seeded)],
    ]) {
      const merged = mergeDocs(r, l, known);
      assert.deepEqual(game(merged.progress).map((s) => s.id), game(three.progress).map((s) => s.id));
    }
  }
  assert.deepEqual(game(all(list()).progress), game(three.progress)); // a new device gets the same
});

test("Broke Teacher is added once, behind your other projects", () => {
  const plan = HUSTLE_ROUNDS[3].plans[0];
  assert.ok(plan.steps.length >= 30 && plan.steps.length <= 100);
  assert.equal(new Set(plan.steps).size, plan.steps.length);
  assert.equal(plan.steps.filter((name) => name.startsWith("READY TO EARN")).length, 1);
  const before = all(list());
  const { progress, seeded } = run(before.progress, before.seeded, 3);
  const items = progress[ID].items;
  assert.deepEqual(items.map((it) => it.name), ["Application", "Game", "Social Media: Reddit: r/slavelabour, r/forhire", "Broke Teacher", "Gamer things"]);
  assert.deepEqual(items[3].steps.map((s) => s.name), plan.steps);
  assert.deepEqual(items.filter((_, i) => i !== 3), before.progress[ID].items);
  // deleted, it stays deleted
  const gone = { [ID]: removeItem(progress[ID], "plan4_teacher") };
  assert.equal(run(gone, seeded, 3).progress, gone);
  assert.equal(run(gone, {}, 3).progress, gone);
  // one you made yourself is filled and not doubled
  const mine = list();
  mine[ID].items.push({ id: "t", name: "broke teacher" });
  const filled = run(mine, {}, 3).progress[ID].items;
  assert.equal(filled.length, 5);
  assert.equal(filled[4].steps.length, plan.steps.length);
  // a list without any of the projects stays as it is
  const other = { [ID]: { items: [{ id: "z", name: "Reddit" }], checked: {} } };
  assert.equal(run(other, {}, 3).progress, other);
});

test("two devices adding Broke Teacher at once have it once", () => {
  const doc = (progress, seeded) => ({ progress, seeded, customTasks: {}, hiddenTasks: {}, taskEdits: {}, completions: {}, notes: {}, pinned: {} });
  const base = all(list());
  const one = run(base.progress, base.seeded, 3);
  const ticked = { [ID]: toggleStep(one.progress[ID], "plan4_teacher", "plan4_teacher_1") };
  const old = { [ID]: toggleStep(base.progress[ID], "a", "plan_app_1") };
  for (const [r, l] of [
    [doc(ticked, one.seeded), doc(one.progress, one.seeded)],
    [doc(one.progress, one.seeded), doc(ticked, one.seeded)],
    [doc(ticked, one.seeded), doc(old, base.seeded)],
    [doc(old, base.seeded), doc(ticked, one.seeded)],
  ]) {
    const found = mergeDocs(r, l, doc(base.progress, base.seeded)).progress[ID].items.filter((it) => it.name === "Broke Teacher");
    assert.equal(found.length, 1);
    assert.equal(found[0].steps.length, HUSTLE_ROUNDS[3].plans[0].steps.length);
    assert.equal(found[0].steps[0].done, true);
  }
});

test("Long Live the Cook is added once, behind Broke Teacher", () => {
  const plan = HUSTLE_ROUNDS[4].plans[0];
  assert.ok(plan.steps.length >= 30 && plan.steps.length <= 100);
  assert.equal(new Set(plan.steps).size, plan.steps.length);
  assert.equal(plan.steps.filter((name) => name.startsWith("READY TO EARN")).length, 1);
  const first = all(list());
  const before = run(first.progress, first.seeded, 3);
  const { progress, seeded } = run(before.progress, before.seeded, 4);
  const items = progress[ID].items;
  assert.deepEqual(items.slice(3).map((it) => it.name), ["Broke Teacher", "Long Live the Cook", "Gamer things"]);
  assert.deepEqual(items[4].steps.map((s) => s.name), plan.steps);
  assert.deepEqual(items.filter((_, i) => i !== 4), before.progress[ID].items);
  const gone = { [ID]: removeItem(progress[ID], "plan5_cook") };
  assert.equal(run(gone, seeded, 4).progress, gone);
  assert.equal(run(gone, {}, 4).progress, gone);
});
