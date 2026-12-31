import test from "node:test";
import assert from "node:assert/strict";
import { buildGame } from "./game.js";
import { CATEGORIES, checklistGoal, isDueOn, isTaskComplete, shiftDay } from "./tasks.js";

const GYM = "bod_gym";
const gym = CATEGORIES.flatMap((c) => c.tasks).find((t) => t.id === GYM);
const SAT = "2027-01-02"; // a Saturday
const day = (n) => shiftDay(SAT, n);
const log = (id, ...days) => Object.fromEntries(days.map((n) => [day(n), { [id]: { name: id, daily: true } }]));
const game = (today, completions, progress = {}) => buildGame({ progress, completions, lastDailyReset: day(today) }, day(today));
const shown = (g, id = GYM) => g.daily.tasks.some(({ task }) => task.id === id);

test("gym is due on Saturday, Sunday and Monday only", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => isDueOn(gym, day(n))), [true, true, true, false, false, false, false]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => shown(game(n, {}))), [true, true, true, false, false, false, false]);
  assert.equal(game(0, {}).daily.total, game(3, {}).daily.total + 1);
});

test("its streak goes on over the days in between", () => {
  const week = log(GYM, 0, 1, 2);
  assert.equal(game(7, week).habitStreaks[GYM], 3); // next Saturday, not done yet
  assert.equal(game(7, week, { [GYM]: true }).habitStreaks[GYM], 4);
  assert.equal(game(14, log(GYM, 0, 1, 2, 7, 8, 9)).habitStreaks[GYM], 6);
});

test("missing one of its days resets the streak", () => {
  assert.equal(game(2, log(GYM, 0)).habitStreaks[GYM], 0); // Sunday missed
  assert.equal(game(7, log(GYM, 0, 1)).habitStreaks[GYM], 0); // Monday missed
  assert.equal(game(9, log(GYM, 0, 1, 2, 8), { [GYM]: true }).habitStreaks[GYM], 2); // Saturday missed
});

test("training on another day counts too, and other habits still need every day", () => {
  assert.equal(game(7, log(GYM, 0, 1, 2, 4)).habitStreaks[GYM], 4);
  assert.equal(game(7, log("bod_water", 0, 1, 2)).habitStreaks.bod_water, 0);
  assert.equal(game(3, log("bod_water", 0, 1, 2)).habitStreaks.bod_water, 3);
});

test("a list that ships with its items counts the ones you kept", () => {
  const looks = CATEGORIES.flatMap((c) => c.tasks).find((t) => t.id === "bod_skincare");
  const items = looks.defaultItems.map((name, i) => ({ id: `i${i}`, name }));
  const kept = items.slice(0, 9);
  const ticked = (n) => Object.fromEntries(kept.slice(0, n).map((it) => [it.id, true]));
  assert.equal(checklistGoal(looks, { items }), 11);
  assert.equal(checklistGoal(looks, { items: kept }), 9);
  assert.equal(isTaskComplete(looks, { items: kept, checked: ticked(8) }), false);
  assert.equal(isTaskComplete(looks, { items: kept, checked: ticked(9) }), true);
  assert.equal(isTaskComplete(looks, { items: [], checked: {} }), false);
  assert.equal(checklistGoal(looks, undefined), 11); // not set up yet
});

test("a list you still have to fill keeps its goal", () => {
  const videos = CATEGORIES.flatMap((c) => c.tasks).find((t) => t.id === "min_yt");
  assert.equal(checklistGoal(videos, { items: [{ id: "a", name: "A" }] }), 60);
});
