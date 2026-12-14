// Server-side relay to the sync function of one of the original sites. The
// hosted apps keep their data in the original sites' sync stores, so a sync
// code created on ascendpath.netlify.app or all-in-one-media.netlify.app opens
// the same data here, and both sites stay in sync with each other.
// (The original functions send no CORS headers, so the browser cannot call
// them directly from this origin.)
//
// Every document that passes through is also backed up in this site's own
// store (see backup.mjs), so the data survives even if an original site or
// its store is lost, or a device writes a broken copy.
import { backup } from './backup.mjs'
import { CODE_RE, UPSTREAMS } from './upstreams.mjs'

export function relay(app) {
  const upstream = UPSTREAMS[app]
  return async (req) => {
    const url = new URL(req.url)
    const key = (url.searchParams.get('key') ?? '').toLowerCase()
    const target = `${upstream}?key=${encodeURIComponent(key)}`
    if (req.method !== 'GET' && req.method !== 'PUT') {
      return Response.json({ error: 'method not allowed' }, { status: 405 })
    }
    const sent = req.method === 'PUT' ? await req.text() : undefined
    const res = await fetch(target, {
      method: req.method,
      headers: { 'content-type': 'application/json' },
      body: sent,
    })
    const text = await res.text()

    if (CODE_RE.test(key) && (res.ok || res.status === 409)) {
      try {
        const reply = JSON.parse(text)
        if (req.method === 'GET' || res.status === 409) {
          // GET returns the document; a 409 returns the newer one stored.
          await backup(app, key, reply)
        } else {
          // A successful PUT answers { rev }: the data is what was sent.
          await backup(app, key, { rev: reply.rev, data: JSON.parse(sent).data })
        }
      } catch (err) {
        console.error(`relay ${app}: could not back up`, err)
      }
    }

    return new Response(text, {
      status: res.status,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    })
  }
}
