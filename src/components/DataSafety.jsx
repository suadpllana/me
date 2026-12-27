import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { getCodes, saveCodes } from '../lib/link'
import { MIN_PASSWORD, recoveryStatus, restoreRecovery, saveRecovery } from '../lib/recovery'
import { describe, downloadBackup, listBackups, restoreBackup } from '../lib/backups'

const LABEL = { ascend: 'Self Improvement', vault: 'Entertainment' }
const SECTION = { ascend: 'self', vault: 'media' }

const when = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—'

function backupLabel(b) {
  if (b.kind === 'latest') return `Latest · ${when(b.savedAt)}`
  if (b.kind === 'day') return `Start of ${new Date(b.id.slice(4)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
  if (b.id.endsWith('before-drop')) return `Before a big drop · ${when(b.savedAt)}`
  if (b.id.endsWith('before-loss')) return `Before something went missing · ${when(b.savedAt)}`
  if (b.id.endsWith('before-restore')) return `Before a restore · ${when(b.savedAt)}`
  return when(b.savedAt)
}

// On a browser that has lost its codes: one password brings both back.
function RestoreCard() {
  const [password, setPassword] = useState('')
  const [state, setState] = useState({})

  const restore = async (e) => {
    e.preventDefault()
    setState({ busy: true })
    try {
      const codes = await restoreRecovery(password)
      saveCodes(codes)
      setState({ ok: 'Codes restored. Loading your data…' })
      setTimeout(() => location.reload(), 900)
    } catch (err) {
      setState({ error: err.message })
    }
  }

  return (
    <form className="step" onSubmit={restore}>
      <div className="step-head">
        <strong>
          <Icon name="key" size={16} /> Restore with recovery password
        </strong>
      </div>
      <p>Lost your codes on this browser? Your recovery password brings both of them back.</p>
      <input
        className="code-input"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Recovery password"
        aria-label="Recovery password"
        autoComplete="current-password"
        autoCapitalize="none"
      />
      {state.error && <p className="check-bad">{state.error}</p>}
      {state.ok && <p className="check-ok">{state.ok}</p>}
      <div className="btn-row">
        <button className="btn" type="submit" disabled={state.busy || !password}>
          {state.busy ? 'Unlocking…' : 'Restore my codes'}
        </button>
      </div>
    </form>
  )
}

// Save (or change) the recovery password for the codes on this browser.
function PasswordCard({ codes }) {
  const [status, setStatus] = useState(recoveryStatus)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [state, setState] = useState({})
  const stale = status && ((codes.ascend && status.ascend !== codes.ascend) || (codes.vault && status.vault !== codes.vault))

  const save = async (e) => {
    e.preventDefault()
    if (password.trim().toLowerCase() !== repeat.trim().toLowerCase()) {
      setState({ error: 'The two passwords don’t match' })
      return
    }
    setState({ busy: true })
    try {
      // Keep a code this browser lacks but the saved recovery has.
      await saveRecovery(password, { ascend: codes.ascend ?? status?.ascend ?? null, vault: codes.vault ?? status?.vault ?? null })
      setStatus(recoveryStatus())
      setPassword('')
      setRepeat('')
      setState({ ok: 'Saved. Keep this password somewhere safe, like your password manager.' })
    } catch (err) {
      setState({ error: err.message })
    }
  }

  return (
    <form className="step" onSubmit={save}>
      <div className="step-head">
        <strong>
          <Icon name="key" size={16} /> Recovery password
        </strong>
        {status && !stale ? (
          <span className="badge badge-ok">
            <Icon name="check" size={14} /> Saved {when(status.savedAt).split(',')[0]}
          </span>
        ) : (
          <span className="badge badge-warn">{stale ? 'Codes changed' : 'Not set'}</span>
        )}
      </div>
      <p>
        {stale
          ? 'Your codes changed since you saved the recovery password. Save it again so it brings back the new ones.'
          : status
            ? 'If a browser ever forgets your codes, this password brings both back. You can change it here.'
            : 'Choose a password that brings both codes back on any browser, even one that was wiped. Not case-sensitive.'}
      </p>
      <input
        className="code-input"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={`New recovery password (${MIN_PASSWORD}+ characters)`}
        aria-label="New recovery password"
        autoComplete="new-password"
        autoCapitalize="none"
      />
      <input
        className="code-input"
        type="password"
        value={repeat}
        onChange={(e) => setRepeat(e.target.value)}
        placeholder="Repeat it"
        aria-label="Repeat the recovery password"
        autoComplete="new-password"
        autoCapitalize="none"
      />
      {state.error && <p className="check-bad">{state.error}</p>}
      {state.ok && <p className="check-ok">{state.ok}</p>}
      <div className="btn-row">
        <button className="btn" type="submit" disabled={state.busy || !password || !repeat}>
          {state.busy ? 'Saving…' : status ? 'Save new recovery password' : 'Save recovery password'}
        </button>
      </div>
    </form>
  )
}

// Backups of one app's document: latest copy, download, and restore.
function BackupsCard({ app, code }) {
  const [backups, setBackups] = useState(null)
  const [error, setError] = useState(null)
  const [pick, setPick] = useState('')
  const [state, setState] = useState({})

  useEffect(() => {
    let live = true
    listBackups(app, code)
      .then((list) => live && setBackups(list))
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [app, code])

  const latest = backups?.find((b) => b.kind === 'latest')
  const older = backups?.filter((b) => b.kind !== 'latest') ?? []
  const days = backups?.filter((b) => b.kind === 'day').length ?? 0

  const restore = async () => {
    const b = older.find((x) => x.id === pick)
    if (!b) return
    if (!confirm(`Replace your ${LABEL[app]} data with “${backupLabel(b)}” (${describe(app, b.summary)})? The current data is kept as a backup first.`)) return
    setState({ busy: true })
    try {
      await restoreBackup(app, code, b.id)
      setState({ ok: 'Restored. Reloading…' })
      setTimeout(() => location.reload(), 1200)
    } catch (err) {
      setState({ error: err.message })
    }
  }

  return (
    <div className="step" data-section={SECTION[app]}>
      <div className="step-head">
        <strong>{LABEL[app]} backups</strong>
        {latest && (
          <span className="badge badge-ok">
            <Icon name="shield" size={14} /> Backed up
          </span>
        )}
      </div>
      {error && <p className="check-bad">{error}</p>}
      {!backups && !error && <p>Loading backups…</p>}
      {backups && !latest && <p>The first backup is made the next time this app syncs.</p>}
      {latest && (
        <p>
          Latest copy {when(latest.savedAt)} · {describe(app, latest.summary)}. {days} daily snapshot{days === 1 ? '' : 's'} kept.
        </p>
      )}
      {latest && (
        <div className="btn-row">
          <button type="button" className="btn btn-small btn-ghost" onClick={() => downloadBackup(app, code, 'latest')}>
            <Icon name="download" size={16} /> Download backup file
          </button>
        </div>
      )}
      {older.length > 0 && (
        <div className="btn-row">
          <select className="code-input restore-select" value={pick} onChange={(e) => setPick(e.target.value)} aria-label={`${LABEL[app]} backup to restore`}>
            <option value="">Restore an older copy…</option>
            {older.map((b) => (
              <option key={b.id} value={b.id}>
                {backupLabel(b)} · {describe(app, b.summary)}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-small" disabled={!pick || state.busy} onClick={restore}>
            {state.busy ? 'Restoring…' : 'Restore'}
          </button>
        </div>
      )}
      {state.error && <p className="check-bad">{state.error}</p>}
      {state.ok && <p className="check-ok">{state.ok}</p>}
    </div>
  )
}

export default function DataSafety() {
  const [codes] = useState(getCodes)
  const linked = codes.ascend || codes.vault

  return (
    <section className="data" aria-labelledby="safety-title">
      <div className="data-intro">
        <h2 id="safety-title">
          <Icon name="shield" size={20} /> Keep my data safe
        </h2>
        <p>Your libraries are protected three ways, so losing a browser or a device never loses your data:</p>
        <ul className="safety-list">
          <li>
            <b>Backed up on this site’s own server</b> on every change and once a day, separate from the original
            sites. Daily copies are kept for 6 months, and a copy from before any sudden big drop is kept forever.
          </li>
          <li>
            <b>A recovery password</b> brings your sync codes back on any browser, even one that was wiped.
          </li>
          <li>
            <b>Download or roll back</b> any backup from here.
          </li>
        </ul>
      </div>
      <div className="steps">
        {(!codes.ascend || !codes.vault) && <RestoreCard />}
        {linked && <PasswordCard codes={codes} />}
        {codes.ascend && <BackupsCard app="ascend" code={codes.ascend} />}
        {codes.vault && <BackupsCard app="vault" code={codes.vault} />}
      </div>
    </section>
  )
}
