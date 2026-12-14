// Once a day, back up every remembered sync document (see netlify/lib/backup.mjs),
// so there is a fresh copy even on days nobody opens the site.
import { backup, backupStore } from '../lib/backup.mjs'
import { upstreamGet } from '../lib/upstreams.mjs'

export default async () => {
  const store = backupStore()
  const { blobs } = await store.list({ prefix: 'codes/' })
  for (const { key } of blobs) {
    try {
      const { app, code } = await store.get(key, { type: 'json' })
      const doc = await upstreamGet(app, code)
      await backup(app, code, doc)
    } catch (err) {
      console.error(`daily backup of ${key} failed:`, err)
    }
  }
}

export const config = { schedule: '@daily' }
