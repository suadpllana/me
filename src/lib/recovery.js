// Recovery password. Both sync codes are encrypted in the browser with a key
// derived from the password (PBKDF2-SHA256, 600k rounds → AES-GCM) and stored
// on this site's server under an id derived from the same password. The server
// never sees the password or the codes. The same password on any browser,
// even one that was wiped, gets both codes back.
//
// The password is not case-sensitive and spaces at the ends don't count, so a
// phone keyboard's auto-capital can't lock you out.

const ENDPOINT = '/.netlify/functions/sync-recovery'
const SALT = 'me-everything/recovery/v1'
const ITERATIONS = 600000
const STATUS_KEY = 'me:recovery'
export const MIN_PASSWORD = 10

const enc = new TextEncoder()
const toB64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
const fromB64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')

export const normalizePassword = (password) =>
  String(password ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()

async function derive(password) {
  const base = await crypto.subtle.importKey('raw', enc.encode(normalizePassword(password)), 'PBKDF2', false, ['deriveBits'])
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(SALT), iterations: ITERATIONS }, base, 512),
  )
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt'])
  const id = toHex(await crypto.subtle.digest('SHA-256', bits.slice(32)))
  return { key, id }
}

export function recoveryStatus() {
  try {
    return JSON.parse(localStorage.getItem(STATUS_KEY)) ?? null
  } catch {
    return null
  }
}

export async function saveRecovery(password, { ascend, vault }) {
  if (normalizePassword(password).length < MIN_PASSWORD) {
    throw new Error(`Use at least ${MIN_PASSWORD} characters`)
  }
  const { key, id } = await derive(password)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = enc.encode(JSON.stringify({ ascend, vault, savedAt: new Date().toISOString() }))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)
  const res = await fetch(`${ENDPOINT}?id=${id}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ v: 1, iv: toB64(iv), ct: toB64(ct) }),
  })
  if (!res.ok) throw new Error('Could not save. Check your connection and try again.')
  const { savedAt } = await res.json()
  localStorage.setItem(STATUS_KEY, JSON.stringify({ savedAt, ascend, vault }))
  return savedAt
}

// Returns { ascend, vault } or throws a message to show.
export async function restoreRecovery(password) {
  const { key, id } = await derive(password)
  const res = await fetch(`${ENDPOINT}?id=${id}`)
  if (res.status === 404) throw new Error('No recovery is saved with this password. Check it and try again.')
  if (!res.ok) throw new Error('Could not reach the server. Try again.')
  const { iv, ct, savedAt } = await res.json()
  let codes
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(ct))
    codes = JSON.parse(new TextDecoder().decode(plain))
  } catch {
    throw new Error('This password could not unlock the saved codes.')
  }
  localStorage.setItem(STATUS_KEY, JSON.stringify({ savedAt, ascend: codes.ascend, vault: codes.vault }))
  return codes
}
