import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { same } from "../data/merge";
import { createSyncEngine, withoutLog } from "../data/syncEngine";

// Cross-device sync against the Netlify Function at /.netlify/functions/ascend-sync,
// which relays to the original Ascend site (see netlify/functions).
//
// The server stores one JSON document per sync code. This hook decides when to
// sync: after an edit, on focus, when back online, every minute, and when the
// page is being left. What a sync does is in data/syncEngine.js, how documents
// are merged in data/merge.js.
const ENDPOINT = "/.netlify/functions/ascend-sync";
const PUSH_DEBOUNCE_MS = 1500;
const POLL_MS = 60_000;
const RETRY_MS = [3_000, 10_000, 30_000];
// Look again shortly after a save, in case another device saved in the same
// moment and only its copy was kept. Spread out so two devices don't collide again.
const verifyDelay = () => 2000 + Math.random() * 2000;
// Give up on a request that hangs (connection dropped halfway), so the next
// attempt isn't blocked behind it.
const TIMEOUT_MS = 20_000;
const LOCK_WAIT_MS = 45_000;
// Browsers refuse bigger requests from a page that is closing.
const MAX_CLOSING_BYTES = 60_000;

// Unambiguous alphabet (no 0/o, 1/l/i) - 12 chars is about 58 bits of entropy.
const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const SYNC_CODE_RE = /^[a-z0-9][a-z0-9-]{7,63}$/;

function randomChars(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export function generateSyncCode() {
  const chars = randomChars(12);
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
}

export function normalizeSyncCode(input) {
  const code = String(input ?? "").trim().toLowerCase();
  return SYNC_CODE_RE.test(code) ? code : null;
}

async function request(method, key, body, { closing = false } = {}) {
  const payload = body && JSON.stringify(body);
  const res = await fetch(`${ENDPOINT}?key=${encodeURIComponent(key)}`, {
    method,
    ...(payload && { headers: { "content-type": "application/json" }, body: payload }),
    keepalive: closing && new Blob([payload]).size < MAX_CLOSING_BYTES,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok && res.status !== 409) throw new Error(`${method} ${res.status}`);
  const reply = await res.json();
  if (typeof reply?.rev !== "number") throw new Error("unexpected reply");
  return { status: res.status, body: reply };
}

// Tabs of one browser share their storage, so only one syncs at a time. A tab
// that was put to sleep holding the lock doesn't block the others for good.
async function oneTabAtATime(run) {
  if (!navigator.locks) return run();
  let started = false;
  try {
    return await navigator.locks.request("ascend-sync", { signal: AbortSignal.timeout(LOCK_WAIT_MS) }, () => {
      started = true;
      return run();
    });
  } catch (err) {
    if (started) throw err;
    return run();
  }
}

// `doc` is the full serializable app state; `applyRemote(doc)` writes a doc
// back into React state. `syncKey` is null when sync is off. `savedRecord` /
// `saveRecord` persist what the engine remembers of the server. `adoptStored`
// takes over what another tab stored.
export function useRemoteSync({ syncKey, doc, applyRemote, savedRecord, saveRecord, adoptStored }) {
  // network status of the engine; "off" is derived from syncKey on return
  const [status, setStatus] = useState("syncing");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const docRef = useRef(doc);
  const keyRef = useRef(syncKey);
  const recordRef = useRef(savedRecord);
  const applyRef = useRef(applyRemote);
  const adoptRef = useRef(adoptStored);
  useEffect(() => {
    docRef.current = doc;
    keyRef.current = syncKey;
    applyRef.current = applyRemote;
    adoptRef.current = adoptStored;
  });
  useEffect(() => {
    recordRef.current = savedRecord;
  }, [savedRecord]);

  const syncRef = useRef(null); // the latest `sync`, for the timer
  const inflightRef = useRef(false);
  const queuedRef = useRef(false);
  const failuresRef = useRef(0);
  const timerRef = useRef(null); // the next retry or verification

  const engineRef = useRef(null);
  const engine = useCallback(
    (options) => {
      engineRef.current ??= createSyncEngine({
        request,
        getKey: () => keyRef.current,
        getDoc: () => docRef.current,
        applyDoc: (next) => {
          docRef.current = next;
          applyRef.current(next);
        },
        getRecord: () => (recordRef.current?.key === keyRef.current ? recordRef.current : null),
        setRecord: (record) => {
          recordRef.current = record;
          saveRecord(record);
        },
        newId: () => randomChars(8),
      });
      return engineRef.current(options);
    },
    [saveRecord]
  );

  const sync = useCallback(async () => {
    if (!keyRef.current) return;
    if (inflightRef.current) {
      // A sync is already running; run one more pass when it finishes.
      queuedRef.current = true;
      return;
    }
    inflightRef.current = true;
    clearTimeout(timerRef.current);
    setStatus("syncing");

    let next = null;
    do {
      queuedRef.current = false;
      if (!keyRef.current) break;
      try {
        const { pushed } = await oneTabAtATime(() => {
          flushSync(() => adoptRef.current());
          return engine();
        });
        failuresRef.current = 0;
        next = pushed ? verifyDelay() : null;
        setStatus("synced");
        setLastSyncedAt(Date.now());
      } catch {
        // Network down / not running under Netlify - stay offline, retry later.
        next = RETRY_MS[failuresRef.current++] ?? null;
        setStatus("error");
      }
    } while (queuedRef.current);

    inflightRef.current = false;
    if (next != null) timerRef.current = setTimeout(() => syncRef.current(), next);
  }, [engine]);

  useEffect(() => {
    syncRef.current = sync;
  }, [sync]);

  // Key changes (connect / disconnect / switch code). The first sync is
  // deferred a tick so the effect body itself doesn't set state (and
  // StrictMode's double mount collapses into one run).
  useEffect(() => {
    failuresRef.current = 0;
    if (!syncKey) return;
    const timer = setTimeout(sync, 0);
    return () => {
      clearTimeout(timer);
      clearTimeout(timerRef.current);
    };
  }, [syncKey, sync]);

  // Debounced push whenever local state changes.
  useEffect(() => {
    if (!syncKey) return;
    if (recordRef.current?.key === syncKey && same(doc, withoutLog(recordRef.current.doc))) return;
    const timer = setTimeout(sync, PUSH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [doc, syncKey, sync]);

  // Pull when the tab regains focus / connectivity, and on a slow poll so a
  // device left open picks up the other device's changes. When the page is
  // left, send what is still waiting: a phone may not run it again for days.
  useEffect(() => {
    if (!syncKey) return;
    const onWake = () => {
      if (document.visibilityState === "visible") sync();
    };
    const onLeave = () => {
      const record = recordRef.current;
      if (inflightRef.current || record?.key !== syncKey || record.rev == null) return;
      const arrived = record.pushRev == null || record.rev >= record.pushRev;
      if (arrived && same(docRef.current, withoutLog(record.doc))) return;
      inflightRef.current = true;
      let sending;
      // flushSync: the record must be stored before the page is gone
      flushSync(() => {
        sending = engine({ assume: true });
      });
      sending
        .catch(() => {})
        .finally(() => {
          inflightRef.current = false;
          onWake();
        });
    };
    const onVisibility = () => (document.visibilityState === "visible" ? onWake() : onLeave());
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
    window.addEventListener("pagehide", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    const interval = setInterval(onWake, POLL_MS);
    return () => {
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
      window.removeEventListener("pagehide", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(interval);
    };
  }, [syncKey, sync, engine]);

  return {
    status: syncKey ? status : "off",
    lastSyncedAt: syncKey ? lastSyncedAt : null,
    syncNow: sync,
  };
}
