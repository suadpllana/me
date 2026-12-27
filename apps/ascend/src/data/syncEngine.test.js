// Runs the real engine on several simulated devices against a server that
// behaves like the real one, including its flaw: the check of the revision and
// the write are two steps, so saves at the same moment are all answered "saved"
// and one is kept.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { addStep, removeItem, removeStep, toggleStep } from "./subtasks.js";
import { createSyncEngine, normalizeDoc, withoutLog } from "./syncEngine.js";
import { CATEGORIES, shiftDay, trackToday } from "./tasks.js";

const HUNT = "mon_hunt_sidehustles";
const tasks = CATEGORIES.flatMap((c) => c.tasks);
const hunt = tasks.find((t) => t.id === HUNT);
const LIST = tasks.find((t) => t.type === "checklist" && !t.daily).id;
const clone = (v) => JSON.parse(JSON.stringify(v));

function random(seed) {
  let s = (seed * 7919 + 1) % 2147483647;
  return (n) => (s = (s * 48271) % 2147483647) % n;
}
const steps = async (n) => {
  for (let i = 0; i < n; i++) await null;
};

function createServer(rnd, faults) {
  let stored = { rev: 0, data: null };
  let writes = 0;
  return {
    get doc() {
      return stored;
    },
    get writes() {
      return writes;
    },
    set(data) {
      stored = { rev: stored.rev + 1, data: clone(data) };
    },
    async request(method, _key, body) {
      const fails = () => faults.on && rnd(100) < faults.network;
      await steps(rnd(8));
      if (fails()) throw new Error("offline"); // never arrived
      let reply;
      if (method === "GET") reply = { status: 200, body: clone(stored) };
      else {
        const sent = clone(body);
        const seen = stored;
        if (faults.on && faults.races) await steps(rnd(6));
        if (sent.rev !== seen.rev) reply = { status: 409, body: clone(seen) };
        else {
          stored = { rev: seen.rev + 1, data: sent.data };
          writes++;
          reply = { status: 200, body: { rev: stored.rev } };
        }
      }
      await steps(rnd(8));
      if (fails()) throw new Error("reply lost");
      return reply;
    },
  };
}

let ids = 0;
function createDevice(server, start) {
  const disk = { doc: clone(start), record: null };
  const device = { disk, alive: 0 };
  device.open = () => {
    const life = ++device.alive; // a crashed page can't touch the disk anymore
    const check = () => {
      if (life !== device.alive) throw new Error("page closed");
    };
    device.engine = createSyncEngine({
      request: async (...args) => {
        check();
        const reply = await server.request(...args);
        check();
        return reply;
      },
      getKey: () => "k",
      getDoc: () => disk.doc,
      applyDoc: (d) => void (disk.doc = clone(d)),
      getRecord: () => disk.record,
      setRecord: (r) => void (disk.record = clone(r)),
      newId: () => `p${ids++}`,
    });
  };
  device.sync = (options) => device.engine(options).then((r) => r.pushed, () => null);
  device.edit = (field, change) => {
    disk.doc = { ...disk.doc, [field]: change(disk.doc[field]) };
  };
  device.list = (id, change) => device.edit("progress", (p) => ({ ...p, [id]: change(p[id]) }));
  device.open();
  return device;
}

const start = () =>
  normalizeDoc({
    progress: {
      [HUNT]: { items: [{ id: "g", name: "Game", steps: [{ id: "s0", name: "Idea" }] }], checked: {}, today: {} },
      [LIST]: { items: [0, 1, 2, 3, 4].map((d) => ({ id: `own${d}`, name: `own${d}` })), checked: {} },
    },
  });

// Everything has to end up on every device, whatever happened on the way.
async function scenario(seed, { count = 3, network = 15, races = true, newDays = false, crashes = true, exact = true }) {
  const rnd = random(seed);
  const faults = { on: false, network, races };
  const server = createServer(rnd, faults);
  server.set(start());
  const devices = Array.from({ length: count }, () => createDevice(server, start()));
  for (const d of devices) await d.sync(); // all were in sync once
  faults.on = true;
  const added = new Map(); // id → the item it belongs to
  const deleted = new Set();
  const last = devices.map(() => ({})); // what only that device ever changes
  let n = 0;

  const act = (d, who) => {
    const device = devices[who];
    const value = device.disk.doc.progress[HUNT];
    const item = value.items[rnd(value.items.length || 1)];
    const set = (change) => device.list(HUNT, (v) => trackToday(hunt, v, change(v)));
    switch (d) {
      case 0: {
        const id = `i${n++}`;
        added.set(id, id);
        return set((v) => ({ ...v, items: [...v.items, { id, name: id }] }));
      }
      case 1:
        if (!item) return;
        set((v) => addStep(hunt, v, item.id, "step"));
        return added.set(device.disk.doc.progress[HUNT].items.find((x) => x.id === item.id).steps.at(-1).id, item.id);
      case 2:
        if (!item || rnd(3)) return;
        deleted.add(item.id);
        return set((v) => removeItem(v, item.id));
      case 3:
        if (!item?.steps?.length || rnd(2)) return;
        deleted.add(item.steps[0].id);
        return set((v) => removeStep(v, item.id, item.steps[0].id));
      case 4:
        if (item?.steps?.length) set((v) => toggleStep(v, item.id, item.steps[0].id));
        return;
      case 5:
        last[who].note = `note ${n++}`;
        return device.edit("notes", (v) => ({ ...v, [`note${who}`]: last[who].note }));
      case 6:
        last[who].pin = !device.disk.doc.pinned[`pin${who}`];
        return device.edit("pinned", ({ [`pin${who}`]: old, ...rest }) => (old ? rest : { ...rest, [`pin${who}`]: true }));
      case 7:
        last[who].tick = !device.disk.doc.progress[LIST].checked[`own${who}`];
        return device.list(LIST, (v) => ({ ...v, checked: { ...v.checked, [`own${who}`]: last[who].tick } }));
      case 8: {
        const id = `q${n++}`;
        (last[who].quests ??= []).push(id);
        return device.edit("customTasks", (v) => ({ ...v, money: [...(v.money ?? []), { id, type: "check", name: id }] }));
      }
      default: {
        const day = `2026-11-${10 + rnd(15)}`;
        (last[who].days ??= []).push([day, `t${who}`]);
        return device.edit("completions", (v) => ({ ...v, [day]: { ...v[day], [`t${who}`]: { name: "t" } } }));
      }
    }
  };

  await Promise.all(
    devices.map(async (device, who) => {
      for (let i = 0; i < 14; i++) {
        await steps(rnd(12));
        const roll = rnd(20);
        if (roll < 11) act(rnd(10), who);
        else if (roll < 18) {
          const syncing = device.sync();
          if (rnd(3)) await syncing;
          else await steps(rnd(20)), act(rnd(10), who), await syncing;
        } else if (roll === 18 && crashes) {
          const syncing = device.sync();
          await steps(rnd(25));
          device.open();
          await syncing;
        } else if (newDays && who === 0) mock.timers.tick(86400000);
      }
    })
  );

  // Calm again: everyone syncs a few times.
  faults.on = false;
  for (let i = 0; i < 5; i++) for (const d of devices) await d.sync();
  const writes = server.writes;
  for (const d of devices) assert.equal(await d.sync(), false, "keeps saving");
  assert.equal(server.writes, writes);

  const final = withoutLog(server.doc.data);
  for (const d of devices) assert.deepEqual(d.disk.doc, final, "devices differ");
  const present = new Set(final.progress[HUNT].items.flatMap((it) => [it.id, ...(it.steps ?? []).map((s) => s.id)]));
  for (const [id, owner] of added) {
    if (!deleted.has(id) && !deleted.has(owner)) assert.ok(present.has(id), `lost ${id}`);
  }
  for (const id of deleted) assert.ok(!present.has(id), `${id} came back`);
  last.forEach((mine, who) => {
    for (const id of mine.quests ?? []) assert.ok(final.customTasks.money.some((t) => t.id === id), "quest");
    for (const [day, t] of mine.days ?? []) assert.ok(final.completions[day]?.[t], "history");
    if ("note" in mine) assert.ok(final.notes[`note${who}`].includes(mine.note), "note text lost");
    if (!exact) return;
    if ("note" in mine) assert.equal(final.notes[`note${who}`], mine.note, "note");
    if ("pin" in mine) assert.equal(!!final.pinned[`pin${who}`], mine.pin, "pin");
    if ("tick" in mine) assert.equal(final.progress[LIST].checked[`own${who}`], mine.tick, "tick");
  });
}

async function many(rounds, options) {
  const failures = [];
  for (let seed = 1; seed <= rounds; seed++) {
    try {
      await scenario(seed, options);
    } catch (err) {
      failures.push(`seed ${seed}: ${err.message.split("\n")[0]}`);
    }
  }
  assert.deepEqual(failures.slice(0, 8), [], `${failures.length} of ${rounds} failed`);
}

const ROUNDS = Number(globalThis.process.env.ROUNDS ?? 150);
test("good network", () => many(ROUNDS, { network: 0, races: false, crashes: false }));
test("bad network: lost requests, lost replies, closed pages", () => many(ROUNDS, { network: 35, races: false }));
test("two devices, everything going wrong", () => many(ROUNDS, { count: 2, network: 25 }));
test("two devices over several days", () => overDays({ count: 2, network: 20 }));
// With three or more devices saving in the same instant again and again, a pin,
// tick or note can end up as it was a moment before. Nothing gets lost.
test("five devices, everything going wrong", () => many(ROUNDS, { count: 5, network: 25, exact: false }));
test("five devices over several days", () => overDays({ count: 5, network: 20, exact: false }));

// ── single cases ──
const calm = () => createServer(random(1), { on: false });
const names = (doc) => doc.progress[HUNT].items.flatMap((i) => [i.name, ...(i.steps ?? []).map((s) => s.name)]);
const addItem = (device, name) =>
  device.list(HUNT, (v) => ({ ...v, items: [...v.items, { id: name, name }] }));

test("a save whose reply got lost isn't mistaken for a new edit", async () => {
  const server = calm();
  server.set(start());
  const [a, b] = [createDevice(server, start()), createDevice(server, start())];
  await a.sync();
  await b.sync();
  a.edit("pinned", () => ({ x: true }));
  const real = server.request;
  server.request = async (...args) => {
    const reply = await real(...args);
    if (args[0] === "PUT") throw new Error("reply lost");
    return reply;
  };
  assert.equal(await a.sync(), null);
  server.request = real;
  await b.sync();
  b.edit("pinned", () => ({}));
  await b.sync();
  await a.sync();
  assert.deepEqual(a.disk.doc.pinned, {});
});

test("the old site writing its old copy loses nothing", async () => {
  const server = calm();
  server.set(start());
  const a = createDevice(server, start());
  await a.sync();
  addItem(a, "New");
  a.list(HUNT, (v) => trackToday(hunt, v, toggleStep(v, "g", "s0")));
  a.edit("notes", () => ({ [HUNT]: "my note" }));
  await a.sync();
  const { notes: _notes, ...old } = start(); // knows neither notes nor the log
  old.progress[HUNT] = { items: old.progress[HUNT].items, checked: {} };
  server.set(old);
  await a.sync();
  const final = server.doc.data;
  assert.deepEqual(names(final), ["Game", "Idea", "New"]);
  assert.equal(final.progress[HUNT].items[0].steps[0].done, true);
  assert.equal(final.notes[HUNT], "my note");
  assert.deepEqual(a.disk.doc, withoutLog(final));
});

test("a restored backup wins, and stays", async () => {
  const server = calm();
  server.set(start());
  const devices = [createDevice(server, start()), createDevice(server, start())];
  for (const d of devices) await d.sync();
  const backup = clone(server.doc.data);
  devices[0].list(HUNT, (v) => removeItem(v, "g"));
  devices[0].edit("pinned", () => ({ later: true }));
  for (const d of devices) await d.sync();
  assert.deepEqual(names(devices[1].disk.doc), []);
  server.set({ ...backup, log: [...server.doc.data.log, "restore"] }); // as sync-backup.mjs does
  for (let i = 0; i < 2; i++) for (const d of devices) await d.sync();
  for (const d of devices) {
    assert.deepEqual(names(d.disk.doc), ["Game", "Idea"]);
    assert.deepEqual(d.disk.doc.pinned, {});
  }
});

test("an older copy from the server is ignored unless it stays", async () => {
  const server = calm();
  server.set(start());
  const a = createDevice(server, start());
  await a.sync();
  const old = clone(server.doc);
  a.edit("pinned", () => ({ x: true }));
  addItem(a, "New");
  await a.sync();
  const real = server.request;
  server.request = async (method, ...rest) => (method === "GET" ? { status: 200, body: clone(old) } : real(method, ...rest));
  assert.equal(await a.sync(), null);
  assert.deepEqual(a.disk.doc.pinned, { x: true });
  await a.sync();
  await a.sync();
  assert.deepEqual(a.disk.doc.pinned, { x: true });
  assert.deepEqual(names(a.disk.doc), ["Game", "Idea", "New"]);
});

test("a clock that is a day off doesn't clear today's ticks", async () => {
  const doc = normalizeDoc({ ...start(), lastDailyReset: null });
  const ahead = { ...doc, lastDailyReset: shiftDay(doc.lastDailyReset, 1) };
  ahead.progress = { ...ahead.progress, [HUNT]: { ...ahead.progress[HUNT], today: { g: true } } };
  assert.deepEqual(normalizeDoc(ahead), ahead);
});

test("data saved by the previous version is picked up", async () => {
  const server = calm();
  server.set(start());
  const a = createDevice(server, start());
  a.disk.record = { key: "k", doc: start() }; // no revision, no log
  a.edit("pinned", () => ({ x: true }));
  addItem(a, "New");
  await a.sync();
  assert.deepEqual(server.doc.data.pinned, { x: true });
  assert.deepEqual(names(server.doc.data), ["Game", "Idea", "New"]);
});

async function overDays(options) {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    await many(ROUNDS, { ...options, newDays: true });
  } finally {
    mock.timers.reset();
  }
}
