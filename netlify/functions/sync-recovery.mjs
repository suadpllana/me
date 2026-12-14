// Recovery password: the browser encrypts both sync codes with a key derived
// from your password (PBKDF2 + AES-GCM, see src/lib/recovery.js) and stores the
// ciphertext here under an id also derived from the password. The server never
// sees the password or the codes; the same password on any browser gets them back.
//   GET ?id=<64 hex>   → { v, iv, ct, savedAt } or 404
//   PUT ?id=<64 hex>   body { v, iv, ct }
import { getStore } from '@netlify/blobs'

const ID_RE = /^[a-f0-9]{64}$/
const B64_RE = /^[A-Za-z0-9+/=]+$/
const MAX_BYTES = 8 * 1024

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

export default async (req) => {
  const id = new URL(req.url).searchParams.get('id') ?? ''
  if (!ID_RE.test(id)) return json({ error: 'invalid id' }, 400)
  const store = getStore({ name: 'sync-recovery', consistency: 'strong' })

  if (req.method === 'GET') {
    const entry = await store.get(id, { type: 'json' })
    return entry ? json(entry) : json({ error: 'not found' }, 404)
  }

  if (req.method === 'PUT') {
    const raw = await req.text()
    if (raw.length > MAX_BYTES) return json({ error: 'too large' }, 413)
    let body
    try {
      body = JSON.parse(raw)
    } catch {
      return json({ error: 'invalid JSON' }, 400)
    }
    if (body?.v !== 1 || !B64_RE.test(body.iv ?? '') || !B64_RE.test(body.ct ?? '')) {
      return json({ error: 'expected { v: 1, iv, ct }' }, 400)
    }
    const entry = { v: 1, iv: body.iv, ct: body.ct, savedAt: new Date().toISOString() }
    // Keep the previous entry too, in case a change of codes was a mistake.
    const previous = await store.get(id, { type: 'json' })
    if (previous) await store.setJSON(`${id}.previous`, previous)
    await store.setJSON(id, entry)
    return json({ ok: true, savedAt: entry.savedAt })
  }

  return json({ error: 'method not allowed' }, 405)
}
