// Backups of a sync document (see netlify/lib/backup.mjs). The sync code is the
// auth, exactly as for syncing itself: whoever has the code already has the data.
//   GET  ?app=vault&key=CODE              → { backups: [{ id, kind, savedAt, rev, summary }] }
//   GET  ?app=vault&key=CODE&id=day/…     → one backup (to download)
//   POST ?app=vault&key=CODE&id=day/…     → restore it: the current document is
//                                           kept as a backup first, then replaced
import { backup, backupStore, keepCopy, prefixFor } from '../lib/backup.mjs'
import { CODE_RE, UPSTREAMS, upstreamGet, upstreamPut } from '../lib/upstreams.mjs'

const ID_RE = /^(latest|day\/\d{4}-\d{2}-\d{2}|keep\/[A-Za-z0-9-]+)$/

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

export default async (req) => {
  const url = new URL(req.url)
  const app = url.searchParams.get('app')
  const code = (url.searchParams.get('key') ?? '').toLowerCase()
  const id = url.searchParams.get('id')
  if (!UPSTREAMS[app]) return json({ error: 'unknown app' }, 400)
  if (!CODE_RE.test(code)) return json({ error: 'invalid sync code' }, 400)
  if (id != null && !ID_RE.test(id)) return json({ error: 'invalid backup id' }, 400)

  const store = backupStore()
  const prefix = await prefixFor(app, code)

  if (req.method === 'GET' && !id) {
    const { blobs } = await store.list({ prefix: `${prefix}/` })
    const keys = blobs.map((b) => b.key).filter((k) => !k.endsWith('/meta'))
    const backups = []
    for (const key of keys) {
      const meta = (await store.getMetadata(key))?.metadata ?? {}
      const bid = key.slice(prefix.length + 1)
      backups.push({
        id: bid,
        kind: bid.split('/')[0],
        savedAt: meta.savedAt ?? null,
        rev: meta.rev ?? null,
        summary: meta.summary ? JSON.parse(meta.summary) : null,
      })
    }
    backups.sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
    return json({ backups })
  }

  const entry = id ? await store.get(`${prefix}/${id}`, { type: 'json' }) : null
  if (!entry) return json({ error: 'backup not found' }, 404)

  if (req.method === 'GET') return json(entry)

  if (req.method === 'POST') {
    for (let attempt = 0; attempt < 3; attempt++) {
      const current = await upstreamGet(app, code)
      await keepCopy(app, code, current, 'before-restore')
      const { status, body } = await upstreamPut(app, code, { rev: current.rev ?? 0, data: entry.data })
      if (status === 200) {
        await backup(app, code, { rev: body.rev, data: entry.data })
        return json({ ok: true, rev: body.rev })
      }
      if (status !== 409) return json({ error: `sync answered ${status}` }, 502)
    }
    return json({ error: 'the document kept changing; try again' }, 409)
  }

  return json({ error: 'method not allowed' }, 405)
}
