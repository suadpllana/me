import assert from "node:assert/strict";
import test from "node:test";
import { mergeDocs, replay, same } from "./merge.js";
import { addLines, addStep, removeItem, removeStep, restoreItem, restoreStep, toggleStep } from "./subtasks.js";
import { CATEGORIES, adoptOngoing, dayKey, resetDailyProgress, seedDefaultItems, trackToday } from "./tasks.js";
import { lostSomething } from "../../../../netlify/lib/lost.mjs";

const HUNT = "mon_hunt_sidehustles";
const task = CATEGORIES.flatMap((c) => c.tasks).find((t) => t.id === HUNT);
const today = dayKey();
const doc = (hunt, more = {}) => ({
  progress: hunt ? { [HUNT]: hunt } : {},
  pinned: {}, customTasks: {}, hiddenTasks: {}, taskEdits: {}, seeded: {}, completions: {}, lastDailyReset: today, notes: {},
  ...more,
});
const names = (d, id = HUNT) =>
  d.progress[id].items.flatMap((i) => [i.name, ...(i.steps ?? []).map((s) => `${i.name}/${s.name}`)]);
const list = (...items) => ({ items, checked: {} });
const A = { id: "a", name: "A" };
const GAME = { id: "g", name: "Game", steps: [{ id: "s1", name: "Idea", done: true }, { id: "s2", name: "Build" }] };

test("opening a device with an old copy changes nothing", () => {
  const server = doc({ ...list(A, GAME), today: {} });
  const old = doc(list(A));
  const opened = { ...old, progress: adoptOngoing(old.progress) };
  assert.deepEqual(names(mergeDocs(server, opened, old)), ["A", "Game", "Game/Idea", "Game/Build"]);
});

test("an old version overwriting the server doesn't lose anything", () => {
  const mine = doc({ ...list(A, GAME), checked: { a: true }, today: { a: true } });
  const wiped = doc(list(A)); // old copy, ticks cleared by its nightly reset
  const merged = mergeDocs(wiped, mine, mine);
  assert.deepEqual(names(merged), ["A", "Game", "Game/Idea", "Game/Build"]);
  assert.equal(merged.progress[HUNT].checked.a, true);
  assert.deepEqual(merged.progress[HUNT].today, { a: true });
});

test("additions on two devices are both kept", () => {
  const base = doc(list(A, GAME));
  const one = doc(addStep(task, list(A, GAME), "g", "Monetize"));
  const two = doc({ ...list(A, { ...GAME, name: "The game" }, { id: "n", name: "New" }) });
  assert.deepEqual(names(mergeDocs(one, two, base)), [
    "A", "The game", "The game/Idea", "The game/Build", "The game/Monetize", "New",
  ]);
});

test("deletions stick, on old copies too, and undo brings back", () => {
  const start = list(A, GAME);
  const base = doc(start);
  const gone = removeStep(removeItem(start, "a"), "g", "s1");
  assert.deepEqual(names(mergeDocs(doc(gone), base, base)), ["Game", "Game/Build"]);
  assert.deepEqual(names(mergeDocs(base, doc(gone), base)), ["Game", "Game/Build"]);
  const back = restoreItem(restoreStep(gone, start, "g", "s1"), start, "a");
  assert.deepEqual(names(mergeDocs(doc(gone), doc(back), doc(gone))), ["A", "Game", "Game/Idea", "Game/Build"]);
});

test("ticks and unticks sync", () => {
  const base = doc({ ...list(A, GAME), checked: { a: true }, today: { a: true } });
  const off = doc(trackToday(task, base.progress[HUNT], { ...base.progress[HUNT], checked: { a: false } }));
  const step = doc(trackToday(task, base.progress[HUNT], toggleStep(base.progress[HUNT], "g", "s2")));
  const v = mergeDocs(off, step, base).progress[HUNT];
  assert.equal(v.checked.a, false);
  assert.equal(v.checked.g, true);
  assert.equal(v.items[1].steps[1].done, true);
  assert.deepEqual(v.today, { s2: true, g: true });
});

test("a new device doesn't bring the built-in items back", () => {
  const fresh = seedDefaultItems({}, {});
  const merged = mergeDocs(doc(list(A)), doc(null, fresh), null);
  assert.deepEqual(names(merged), ["A"]);
});

test("restoring a backup brings deleted things back", () => {
  const backup = doc(list(A, GAME));
  const now = doc(removeItem(list(A, GAME), "g"));
  assert.deepEqual(names(mergeDocs(backup, now, now)), ["A", "Game", "Game/Idea", "Game/Build"]);
});

test("a list that vanished with its device's data is kept, one of a deleted quest isn't", () => {
  const base = doc(list(A));
  assert.deepEqual(names(mergeDocs(base, doc(null), base)), ["A"]);
  assert.deepEqual(names(mergeDocs(doc(null), base, base)), ["A"]);
  assert.deepEqual(mergeDocs(base, doc(null, { hiddenTasks: { [HUNT]: true } }), base).progress, {});
});

test("the record of a deletion survives an old version, so a third device can't undo it", () => {
  const base = doc(removeItem(list(A, GAME), "g"));
  const { removed: _removed, ...old } = base.progress[HUNT];
  const merged = mergeDocs(doc(old), base, base);
  assert.deepEqual(names(mergeDocs(merged, doc(list(A, GAME)), doc(list(A, GAME)))), ["A"]);
});

test("a note changed on two devices keeps both texts", () => {
  const d = (text) => doc(null, { notes: { x: text } });
  assert.equal(mergeDocs(d("one"), d("two"), d("")).notes.x, "one\n\ntwo");
  assert.equal(mergeDocs(d("one"), d("one more"), d("one")).notes.x, "one more");
  assert.equal(mergeDocs(d(""), d("one"), d("one")).notes.x, "");
});

test("undo takes back one tick, not what arrived since", () => {
  const before = { ...list(A, { id: "b", name: "B" }), checked: { b: true } };
  const after = { ...before, checked: { a: true, b: true } };
  const now = { ...after, items: [...after.items, { id: "n", name: "New" }], checked: { a: true, b: false } };
  const v = replay(now, after, before);
  assert.deepEqual(v.items.map((i) => i.id), ["a", "b", "n"]);
  assert.deepEqual(v.checked, { b: false, a: false });
});

test("custom quests merge by quest", () => {
  const q = (id, name = id) => ({ id, type: "check", name });
  const d = (customTasks, hiddenTasks = {}) => doc(null, { customTasks, hiddenTasks });
  const base = d({ money: [q("1"), q("2")] });
  assert.deepEqual(
    mergeDocs(d({ money: [q("1"), q("2"), q("3")] }), d({ money: [q("1", "renamed"), q("4")] }, { 2: true }), base).customTasks,
    { money: [q("1", "renamed"), q("4"), q("3")] }
  );
  const moved = mergeDocs(base, d({ money: [q("2")], mind: [q("1")] }), base).customTasks;
  assert.deepEqual(moved, { money: [q("2")], mind: [q("1")] });
});

test("normal daily lists still reset, and keep their deletions", () => {
  const p = resetDailyProgress({ x: { ...list(A), checked: { a: true }, removed: { z: true } } }, ["x"]);
  assert.deepEqual(p.x, { items: [A], checked: {}, removed: { z: true } });
});

test("a pasted list becomes items with subtasks", () => {
  const v = addLines(list(A), "* Game\n   * Find the idea\n   * Build it\n* AI training\n");
  assert.deepEqual(names(doc(v)), ["A", "Game", "Game/Find the idea", "Game/Build it", "AI training"]);
});

test("the server notices lost items but not deleted ones", () => {
  const full = doc(list(A, GAME));
  assert.equal(lostSomething(full, doc(list(A))), true);
  assert.equal(lostSomething(full, doc(removeItem(list(A, GAME), "g"))), false);
  assert.equal(lostSomething(full, doc(removeStep(list(A, GAME), "g", "s1"))), false);
  assert.equal(lostSomething(full, full), false);
});

// Three devices edit at random, go offline and sync in any order. Nothing may
// vanish unless some device deleted it, and all must end up identical.
test("random edits on three devices never lose anything and converge", () => {
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 1500; round++) {
    let server = doc(list(A, GAME));
    const devices = [0, 1, 2].map(() => ({ local: server, base: server }));
    const added = new Set(["a", "g", "s1", "s2"]);
    const deleted = new Set();
    const owner = { s1: "g", s2: "g" };
    let n = 0;
    const sync = (d) => {
      const merged = mergeDocs(server, d.local, d.base);
      const pushes = !same(merged, server);
      server = d.local = d.base = merged;
      return pushes;
    };
    for (let i = 0; i < 14; i++) {
      const d = devices[rnd(3)];
      const v = d.local.progress[HUNT];
      const item = v.items[rnd(v.items.length || 1)];
      let next = v;
      const kind = rnd(7);
      if (kind === 0) {
        const id = `i${round}_${n++}`;
        added.add(id);
        next = { ...v, items: [...v.items, { id, name: id }] };
      } else if (item && kind === 1) {
        next = addStep(task, v, item.id, "step");
        const id = next.items.find((x) => x.id === item.id).steps.at(-1).id;
        added.add(id);
        owner[id] = item.id;
      } else if (item && kind === 2) {
        next = removeItem(v, item.id);
        deleted.add(item.id);
      } else if (item?.steps?.length && kind === 3) {
        next = removeStep(v, item.id, item.steps[0].id);
        deleted.add(item.steps[0].id);
      } else if (item?.steps?.length && kind === 4) next = toggleStep(v, item.id, item.steps[0].id);
      else if (item && kind === 5) next = { ...v, checked: { ...v.checked, [item.id]: !v.checked[item.id] } };
      else sync(d);
      if (next !== v) d.local = { ...d.local, progress: { [HUNT]: trackToday(task, v, next) } };
    }
    for (let i = 0; i < 2; i++) devices.forEach(sync);
    assert.ok(devices.every((d) => !sync(d)), "devices keep pushing");
    assert.ok(devices.every((d) => same(d.local, server)));
    const present = new Map(server.progress[HUNT].items.flatMap((it) => [[it.id, it], ...(it.steps ?? []).map((s) => [s.id, it])]));
    for (const id of added) {
      // a subtask goes with its item
      if (!deleted.has(id) && !deleted.has(owner[id])) assert.ok(present.has(id), `lost ${id}`);
    }
    for (const id of deleted) assert.ok(!present.has(id), `${id} came back`);
  }
});
