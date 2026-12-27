import { useCallback, useEffect, useRef, useState } from "react";
import { mergeDocs, same } from "../data/merge";

// Client half of the cross-device sync. The server (netlify/functions/sync.mjs)
// stores one JSON document per sync code with a monotonically increasing `rev`.
// localStorage stays the source of truth for instant/offline use; this engine
// reconciles it with the server:
//
//   pull  - on mount, tab focus, coming back online, and every POLL_MS
//   push  - debounced after any local change
//
// Conflicts are merged item by item (see data/merge.js). `base` is the last
// server document this device took in, kept in localStorage so it survives
// reloads: it tells this device's own changes from an old copy.
// Relayed (see netlify/functions/ascend-sync.mjs) to the original Ascend site so the same sync
// code shares one document between ascendpath.netlify.app and this app.
const ENDPOINT = "/.netlify/functions/ascend-sync";
const PUSH_DEBOUNCE_MS = 1500;
// Give up on a request that hangs (connection dropped halfway), so the next
// attempt isn't blocked behind it.
const TIMEOUT_MS = 20_000;
const POLL_MS = 60_000;

// Unambiguous alphabet (no 0/o, 1/l/i) - 12 chars is about 58 bits of entropy.
const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const SYNC_CODE_RE = /^[a-z0-9][a-z0-9-]{7,63}$/;

export function generateSyncCode() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]);
  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8).join("")}`;
}

export function normalizeSyncCode(input) {
  const code = String(input ?? "").trim().toLowerCase();
  return SYNC_CODE_RE.test(code) ? code : null;
}

// `doc` is the full serializable app state; `applyRemote(doc)` writes a doc
// back into React state. `syncKey` is null when sync is off. `savedBase` is the
// persisted { key, doc } last synced; `saveBase` stores a new one.
export function useRemoteSync({ syncKey, doc, applyRemote, normalizeDoc = (value) => value, savedBase, saveBase }) {
  // network status of the engine; "off" is derived from syncKey on return
  const [status, setStatus] = useState("syncing");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const docRef = useRef(doc);
  const applyRef = useRef(applyRemote);
  const normalizeRef = useRef(normalizeDoc);
  const savedBaseRef = useRef(savedBase);
  useEffect(() => {
    docRef.current = doc;
    applyRef.current = applyRemote;
    normalizeRef.current = normalizeDoc;
    savedBaseRef.current = savedBase;
  });

  const keyRef = useRef(syncKey);
  const revRef = useRef(0); // server rev this device last saw
  const baseRef = useRef(null); // last server doc this device took in (null = never)
  const inflightRef = useRef(false);
  const queuedRef = useRef(false);

  const sync = useCallback(async () => {
    if (!keyRef.current) return;
    if (inflightRef.current) {
      // A sync is already running; run one more pass when it finishes.
      queuedRef.current = true;
      return;
    }
    inflightRef.current = true;
    setStatus("syncing");

    do {
      queuedRef.current = false;
      const key = keyRef.current;
      if (!key) break;
      const setBase = (data) => {
        baseRef.current = data;
        saveBase({ key, doc: data });
      };
      try {
        const normalize = normalizeRef.current;

        const getRes = await fetch(`${ENDPOINT}?key=${encodeURIComponent(key)}`, {
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!getRes.ok) throw new Error(`GET ${getRes.status}`);
        const remote = await getRes.json(); // { rev, data }
        if (keyRef.current !== key) continue; // code changed meanwhile

        // Read local state only now, so edits made during the request count.
        // Everything is normalized to today, base included: yesterday's
        // dailies being cleared must not look like an edit on this device.
        const localDoc = normalize(docRef.current);
        const base = baseRef.current && normalize(baseRef.current);

        let toPush = null;

        if (remote.data == null) {
          // Nothing stored under this code: upload what we have.
          revRef.current = remote.rev ?? 0;
          toPush = localDoc;
        } else {
          const remoteData = normalize(remote.data);
          const remoteNeedsWrite = !same(remoteData, remote.data);
          if (remote.rev !== revRef.current || remoteNeedsWrite) {
            // Server has something newer, or it needs normalized data written back.
            const merged = normalize(mergeDocs(remoteData, localDoc, base));
            revRef.current = remote.rev;
            applyRef.current(merged);
            docRef.current = merged;
            setBase(remoteData);
            if (!same(merged, remote.data)) toPush = merged;
          } else if (!same(localDoc, base)) {
            toPush = localDoc;
          }
        }

        if (toPush) {
          // One retry on rev conflict (another device wrote between GET and PUT).
          let pushed = false;
          for (let attempt = 0; attempt < 2; attempt++) {
            const putRes = await fetch(`${ENDPOINT}?key=${encodeURIComponent(key)}`, {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ rev: revRef.current, data: toPush }),
              signal: AbortSignal.timeout(TIMEOUT_MS),
            });
            if (putRes.status === 409) {
              const current = await putRes.json();
              if (keyRef.current !== key) break;
              revRef.current = current.rev;
              const mine = normalize(docRef.current);
              if (current.data == null) {
                toPush = mine;
              } else {
                const currentData = normalize(current.data);
                toPush = normalize(mergeDocs(currentData, mine, baseRef.current && normalize(baseRef.current)));
                applyRef.current(toPush);
                docRef.current = toPush;
                setBase(currentData);
              }
              continue;
            }
            if (!putRes.ok) throw new Error(`PUT ${putRes.status}`);
            const { rev } = await putRes.json();
            if (keyRef.current !== key) break;
            revRef.current = rev;
            setBase(toPush);
            pushed = true;
            break;
          }
          if (keyRef.current !== key) continue;
          if (!pushed) throw new Error("PUT conflict");
        }

        setStatus("synced");
        setLastSyncedAt(Date.now());
      } catch {
        // Network down / not running under Netlify - stay offline, retry later.
        setStatus("error");
      }
    } while (queuedRef.current);

    inflightRef.current = false;
  }, [saveBase]);

  // Key changes (connect / disconnect / switch code): reset sync bookkeeping.
  // The first sync is deferred a tick so the effect body itself doesn't set
  // state (and StrictMode's double mount collapses into one run).
  useEffect(() => {
    keyRef.current = syncKey;
    revRef.current = 0;
    const saved = savedBaseRef.current;
    baseRef.current = syncKey && saved?.key === syncKey ? saved.doc : null;
    if (!syncKey) return;
    const timer = setTimeout(sync, 0);
    return () => clearTimeout(timer);
  }, [syncKey, sync]);

  // Debounced push whenever local state changes.
  useEffect(() => {
    if (!syncKey) return;
    if (same(doc, baseRef.current)) return;
    const timer = setTimeout(sync, PUSH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [doc, syncKey, sync]);

  // Pull when the tab regains focus / connectivity, and on a slow poll so a
  // device left open picks up the other device's changes.
  useEffect(() => {
    if (!syncKey) return;
    const onWake = () => {
      if (document.visibilityState === "visible") sync();
    };
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
    document.addEventListener("visibilitychange", onWake);
    const interval = setInterval(onWake, POLL_MS);
    return () => {
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
      document.removeEventListener("visibilitychange", onWake);
      clearInterval(interval);
    };
  }, [syncKey, sync]);

  return {
    status: syncKey ? status : "off",
    lastSyncedAt: syncKey ? lastSyncedAt : null,
    syncNow: sync,
  };
}
