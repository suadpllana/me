// Server-side backups of the two sync documents (netlify/functions/sync-backup.mjs).

const ENDPOINT = '/.netlify/functions/sync-backup'
const q = (app, code, id) =>
  `${ENDPOINT}?app=${app}&key=${encodeURIComponent(code)}${id ? `&id=${encodeURIComponent(id)}` : ''}`

export async function listBackups(app, code) {
  const res = await fetch(q(app, code))
  if (!res.ok) throw new Error('Could not load backups')
  return (await res.json()).backups
}

export async function downloadBackup(app, code, id) {
  const res = await fetch(q(app, code, id))
  if (!res.ok) throw new Error('Could not download that backup')
  const entry = await res.json()
  const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${app === 'vault' ? 'entertainment' : 'self-improvement'}-backup-${(entry.savedAt ?? '').slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export async function restoreBackup(app, code, id) {
  const res = await fetch(q(app, code, id), { method: 'POST' })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? 'Restore failed')
  return body
}

export function describe(app, summary) {
  if (!summary) return ''
  if (summary.empty) return 'empty'
  const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`
  if (app === 'vault') return n(summary.items, 'item')
  return `${n(summary.tasks, 'task')} · ${n(summary.days, 'day')} · ${n(summary.notes, 'note')}`
}
