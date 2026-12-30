import { navigate } from '../lib/router'
import { SECTIONS, START_URL, SYNC_PAGE, startUrl } from '../sections'
import { Icon } from './Icon'

export default function TopBar({ active, lastUrl }) {
  const go = (e, url) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    navigate(url)
  }

  return (
    <header className="topbar">
      <a className="brand" href={START_URL} onClick={(e) => go(e, START_URL)} aria-label="Me: open the Daily page">
        <span className="brand-mark" aria-hidden="true">Me</span>
        <span className="brand-name">Me</span>
      </a>
      <nav className="tabs" aria-label="Sections">
        {SECTIONS.map((s) => (
          <a
            key={s.key}
            href={startUrl(s)}
            className="tab"
            data-section={s.key}
            aria-current={active.key === s.key ? 'page' : undefined}
            // Return to where the tab was left (e.g. /entertainment#/books).
            onClick={(e) => go(e, lastUrl[s.key] ?? startUrl(s))}
          >
            <Icon name={s.key} />
            <span className="tab-label">{s.label}</span>
            <span className="tab-short">{s.short}</span>
          </a>
        ))}
      </nav>
      <a
        className="sync-link"
        href={SYNC_PAGE.path}
        aria-label={SYNC_PAGE.label}
        title={SYNC_PAGE.label}
        aria-current={active.key === SYNC_PAGE.key ? 'page' : undefined}
        onClick={(e) => go(e, SYNC_PAGE.path)}
      >
        <Icon name="shield" />
      </a>
    </header>
  )
}
