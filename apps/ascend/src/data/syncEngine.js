// ── SYNC ENGINE ──
// One pass: read the server's document, merge it with this device's, write the
// result back. No React and no timers here (see hooks/useRemoteSync.js), so
// syncEngine.test.js can run many devices against a bad network.
//
// The server can't be trusted to notice two devices saving at the same moment:
// it answers "saved" to both and keeps one. A reply can also get lost after the
// save went through. So revisions alone don't tell whether a save is in there.
// Every save gets an id, and the document carries the latest ones in `log`: what
// a document was built on is in it exactly when that one's last id is.
//
// `record` is what this device remembers of the server, stored with the data:
//   { key, rev, doc, pushRev?, priors }
//   doc     the last document read or sent (pushRev: the revision it would get)
//   priors  the ones before it, newest first: the base to merge from when `doc`
//           turns out not to have survived
import { mergeDocs, same } from "./merge.js";
import { collectDailyTaskIds, dayKey, needsDailyReset, resetDailyProgress } from "./tasks.js";

const LOG_SIZE = 60;
const MAX_ATTEMPTS = 5;
// The store may briefly serve an older copy. Only believe one that stays.
const MAX_OLDER_READS = 3;
const MAX_PRIORS = 5;

// The parts of a document, in the order they are always written.
const EMPTY = {
  progress: {},
  pinned: {},
  customTasks: {},
  hiddenTasks: {},
  taskEdits: {},
  seeded: {},
  completions: {},
  lastDailyReset: null,
  notes: {},
};

// A document in its complete, current shape, brought to today.
export function normalizeDoc(data) {
  const next = Object.fromEntries(Object.entries(EMPTY).map(([field, empty]) => [field, data?.[field] ?? empty]));
  const today = dayKey();
  if (needsDailyReset(next.lastDailyReset, today)) {
    next.progress = resetDailyProgress(next.progress, collectDailyTaskIds(next));
    next.lastDailyReset = today;
  }
  return next;
}

// The server's document without the engine's own part.
export function withoutLog(data) {
  if (!data) return data;
  const { log: _log, ...doc } = data;
  return doc;
}

// An older version of the app drops parts it doesn't know. Missing isn't
// emptied: read such a part as unchanged.
function fillMissing(data, known) {
  const full = { ...data };
  for (const field of Object.keys(EMPTY)) if (full[field] == null && known?.[field] != null) full[field] = known[field];
  return full;
}

// Past days are always united, whatever the base says, and they are most of a
// document: leave them out of the older copies.
function trimmed(doc) {
  const today = dayKey();
  const now = doc.completions?.[today];
  return { ...doc, completions: now ? { [today]: now } : {} };
}

// What to remember once `record.doc` is replaced, with `read` in between.
function before(record, read) {
  const docs = [read, record?.doc, ...(record?.priors ?? [])].filter(Boolean);
  const isRepeat = (doc, i) => i > 0 && !!doc.log && doc.log.at(-1) === docs[i - 1].log?.at(-1);
  return docs.filter((doc, i) => !isRepeat(doc, i)).slice(0, MAX_PRIORS).map(trimmed);
}

// The newest remembered document that `remote` was built on. One that isn't was
// overwritten, but stays remembered: another device may have built on it.
function commonBase(record, remote) {
  if (!record) return null;
  const log = remote.data.log;
  const known = [record.doc, ...(record.priors ?? [])];
  return known.find((doc, i) => {
    const head = doc.log?.at(-1);
    if (log && head) return log.includes(head);
    // written by an older version, which drops the log
    return i > 0 || remote.rev > (record.pushRev ?? record.rev ?? -1) || same(remote.data, doc);
  });
}

// request(method, key, body?, options?) → { status, body }; throws when offline.
// getRecord() returns the record for the current key, or null.
export function createSyncEngine({ request, getKey, getDoc, applyDoc, getRecord, setRecord, newId }) {
  let olderReads = 0;

  // `assume` skips the read and builds on the last known document, for when
  // the page is closing. Returns { pushed }.
  return async function syncOnce({ assume = false } = {}) {
    const key = getKey();
    const known = getRecord();
    let remote = assume ? { rev: known.rev, data: known.doc } : (await request("GET", key)).body;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      if (getKey() !== key) return { pushed: false };
      // Read local state only now, so edits made during the request count.
      const record = getRecord();
      const current = getDoc();
      const local = normalizeDoc(current);
      const rev = remote.rev ?? 0;

      const older = !!record && rev < record.rev;
      olderReads = older ? olderReads + 1 : 0;
      if (older && olderReads < MAX_OLDER_READS) throw new Error("older copy");

      let merged = local;
      if (remote.data != null) {
        const data = normalizeDoc(fillMissing(remote.data, record?.doc ?? local));
        const base = commonBase(record, remote);
        if (older && !base) {
          // The server really went back in time: keep everything from both.
          merged = mergeDocs(local, data, null);
        } else {
          // The base is brought to today as well: yesterday's dailies being
          // cleared must not look like an edit made here.
          const from = base ?? record?.priors?.at(-1) ?? record?.doc;
          merged = mergeDocs(data, local, from ? normalizeDoc(from) : null);
        }
        merged = normalizeDoc(merged);
      }
      if (!same(merged, current)) applyDoc(merged);

      if (remote.data != null && same(merged, withoutLog(remote.data))) {
        if (older || !same(remote.data, record?.doc)) setRecord({ key, rev, doc: remote.data, priors: before(record) });
        return { pushed: false };
      }

      const id = newId();
      // This device's data already held everything `record.doc` was built on.
      const log = new Set([...(record?.doc.log ?? []), ...(remote.data?.log ?? []), id]);
      const data = { ...merged, log: [...log].slice(-LOG_SIZE) };
      const sent = { key, rev, doc: data, pushRev: rev + 1, priors: before(record, remote.data) };
      // Remembered before sending: the save may arrive though the reply doesn't.
      setRecord(sent);
      const { status, body } = await request("PUT", key, { rev, data }, { closing: assume });
      if (status !== 409) {
        if (getKey() === key && getRecord()?.doc.log?.at(-1) === id) setRecord({ ...sent, rev: body.rev });
        return { pushed: true };
      }
      remote = body;
    }
    throw new Error("conflict");
  };
}
