// Backups of both apps' sync documents in this site's own Netlify Blobs store,
// independent of the original sites. Nothing here can stop a sync: every
// failure is logged and swallowed.
//
// Layout of the "sync-backups" store, per app + code (the code itself is never
// part of a key; keys use a hash of it):
//   <app>/<hash>/latest        the newest copy seen
//   <app>/<hash>/day/<date>    the first copy seen each day (kept KEEP_DAYS)
//   <app>/<hash>/keep/<time>-<why>  kept forever: the copy before a big drop
//                              in size, or before a restore
//   <app>/<hash>/keep/<time>-before-loss  the copy before something you added
//                              to Ascend went missing (last KEEP_LOSSES)
//   <app>/<hash>/meta          { rev, day, weight } of the newest copy
//   codes/<app>/<hash>         { app, code }: the codes backed up every day by
//                              the scheduled function (private to the site)
import { getStore } from '@netlify/blobs'
import { lostSomething } from './lost.mjs'

const KEEP_DAYS = 180
const MIN_DAYS = 30
const KEEP_LOSSES = 40
const MAX_CODES_PER_APP = 10

export const backupStore = () => getStore({ name: 'sync-backups', consistency: 'strong' })

async function sha(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const prefixFor = async (app, code) => `${app}/${(await sha(`${app}:${code}`)).slice(0, 40)}`

export function summarize(app, data) {
  if (!data) return { empty: true }
  if (app === 'vault') {
    return { items: data.items?.length ?? 0, deleted: Object.keys(data.tombstones ?? {}).length }
  }
  return {
    tasks: Object.keys(data.progress ?? {}).length,
    days: Object.keys(data.completions ?? {}).length,
    notes: Object.keys(data.notes ?? {}).length,
    custom: Object.values(data.customTasks ?? {}).reduce((n, list) => n + (list?.length ?? 0), 0),
  }
}

// One number for "how much is in it", to spot a document that suddenly shrank.
function weight(app, data) {
  const s = summarize(app, data)
  return app === 'vault' ? s.items : s.tasks + s.days + s.notes + s.custom
}

async function pruneLosses(store, prefix) {
  const { blobs } = await store.list({ prefix: `${prefix}/keep/` })
  const keys = blobs.map((b) => b.key).filter((k) => k.endsWith('-before-loss')).sort()
  await Promise.all(keys.slice(0, -KEEP_LOSSES).map((k) => store.delete(k)))
}

function entryFor(app, doc, now = new Date()) {
  return { app, rev: doc.rev, savedAt: now.toISOString(), summary: summarize(app, doc.data), data: doc.data }
}

const metaOf = (entry) => ({ savedAt: entry.savedAt, rev: entry.rev, summary: JSON.stringify(entry.summary) })

// Keep a copy forever (before a restore, or before a big drop).
export async function keepCopy(app, code, doc, why) {
  if (!doc?.data) return
  const store = backupStore()
  const prefix = await prefixFor(app, code)
  const entry = entryFor(app, doc)
  await store.setJSON(`${prefix}/keep/${entry.savedAt.replace(/[:.]/g, '-')}-${why}`, entry, { metadata: metaOf(entry) })
}

// Remember a code for the daily backup (only codes that hold data).
async function rememberCode(store, app, code, prefix) {
  const key = `codes/${prefix}`
  if (await store.getMetadata(key)) return
  const { blobs } = await store.list({ prefix: `codes/${app}/` })
  if (blobs.length >= MAX_CODES_PER_APP) return
  await store.setJSON(key, { app, code, since: new Date().toISOString() })
}

async function pruneDays(store, prefix) {
  const { blobs } = await store.list({ prefix: `${prefix}/day/` })
  const keys = blobs.map((b) => b.key).sort()
  const cutoff = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString().slice(0, 10)
  const old = keys.slice(0, Math.max(0, keys.length - MIN_DAYS)).filter((k) => k.slice(-10) < cutoff)
  await Promise.all(old.map((k) => store.delete(k)))
}

// Back up a document the relay just saw ({ rev, data }). Cheap when nothing
// changed: one small read.
export async function backup(app, code, doc) {
  if (!doc?.data || typeof doc.rev !== 'number') return
  try {
    const store = backupStore()
    const prefix = await prefixFor(app, code)
    const meta = (await store.get(`${prefix}/meta`, { type: 'json' })) ?? {}
    if (meta.rev === doc.rev) return

    const now = new Date()
    const day = now.toISOString().slice(0, 10)
    const entry = entryFor(app, doc, now)
    const w = weight(app, doc.data)

    // The document lost more than half of what it held: keep the previous
    // copy forever, so it can't age out before anyone notices.
    if (meta.weight > 10 && w < meta.weight * 0.5) {
      const prev = await store.get(`${prefix}/latest`, { type: 'json' })
      if (prev) await store.setJSON(`${prefix}/keep/${entry.savedAt.replace(/[:.]/g, '-')}-before-drop`, prev, { metadata: metaOf(prev) })
    }

    // Smaller losses in Ascend, down to a single subtask.
    if (app === 'ascend') {
      const prev = await store.get(`${prefix}/latest`, { type: 'json' })
      if (prev && lostSomething(prev.data, doc.data)) {
        await store.setJSON(`${prefix}/keep/${entry.savedAt.replace(/[:.]/g, '-')}-before-loss`, prev, { metadata: metaOf(prev) })
        await pruneLosses(store, prefix)
      }
    }

    await store.setJSON(`${prefix}/latest`, entry, { metadata: metaOf(entry) })
    if (meta.day !== day) {
      await store.setJSON(`${prefix}/day/${day}`, entry, { metadata: metaOf(entry) })
      await pruneDays(store, prefix)
      await rememberCode(store, app, code, prefix)
    }
    await store.setJSON(`${prefix}/meta`, { rev: doc.rev, day, weight: w })
  } catch (err) {
    console.error(`backup ${app} failed:`, err)
  }
}
