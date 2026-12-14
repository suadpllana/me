// The original sites' sync functions. The hosted apps keep their data there,
// so a code works on both the original site and this one.
export const UPSTREAMS = {
  ascend: 'https://ascendpath.netlify.app/.netlify/functions/sync',
  vault: 'https://all-in-one-media.netlify.app/.netlify/functions/sync',
}

export const CODE_RE = /^[a-z0-9][a-z0-9-]{7,63}$/

export async function upstreamGet(app, code) {
  const res = await fetch(`${UPSTREAMS[app]}?key=${encodeURIComponent(code)}`)
  if (!res.ok) throw new Error(`upstream GET ${res.status}`)
  return res.json()
}

// Returns { status, body } so callers can handle 409 (someone wrote first).
export async function upstreamPut(app, code, doc) {
  const res = await fetch(`${UPSTREAMS[app]}?key=${encodeURIComponent(code)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(doc),
  })
  return { status: res.status, body: await res.json().catch(() => null) }
}
