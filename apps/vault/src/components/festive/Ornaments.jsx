import { useId } from 'react'

// Glass baubles hanging on threads from each end of the fairy lights. They sit
// in the empty side margin of the page (never over content) and swing gently.
// Phones get one per side; wide screens, with room beside the page, get a
// small cluster.
const BAUBLES = {
  red: ['#ff7a80', '#d62839', '#7d0f1c'],
  gold: ['#ffe39a', '#e0a92e', '#7a5410'],
  green: ['#7fe3a6', '#1f9d5a', '#0c4a2a'],
  blue: ['#9ad2ff', '#2f7fd8', '#123d70'],
}

function Bauble({ color, drop, size, delay, className = '' }) {
  const [light, mid, dark] = BAUBLES[color]
  // Each bauble needs its own gradient id: a shared one would resolve to the
  // first copy, which may be hidden at this screen size and so not paint.
  const id = `bauble-${useId().replace(/:/g, '')}`
  return (
    <span
      className={`festive-ornament absolute top-0 ${className}`}
      style={{ animationDelay: `${delay}s`, '--drop': `${drop}px`, '--size': `${size}px` }}
    >
      <span className="festive-thread" />
      <svg viewBox="0 0 20 24" className="festive-ball">
        <defs>
          <radialGradient id={id} cx=".35" cy=".45" r=".75">
            <stop offset="0" stopColor={light} />
            <stop offset=".55" stopColor={mid} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
        </defs>
        <rect x="7" y="0.5" width="6" height="4" rx="1" fill="#d8b25a" />
        <circle cx="10" cy="14" r="9.5" fill={`url(#${id})`} />
        <path d="M2.2 12.5 Q10 16 17.8 12.5" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" />
        <ellipse cx="6.6" cy="10" rx="2.2" ry="3.2" fill="#fff" opacity=".55" transform="rotate(25 6.6 10)" />
      </svg>
    </span>
  )
}

export default function Ornaments() {
  return (
    <>
      {/* In the page's own side padding: one bauble per side. */}
      <span className="absolute inset-y-0 left-0 w-4 md:w-8">
        <Bauble color="red" drop={18} size={11} delay={0} className="left-1/2 md:hidden" />
        <Bauble color="red" drop={26} size={15} delay={0} className="left-1/2 max-md:hidden" />
      </span>
      <span className="absolute inset-y-0 right-0 w-4 md:w-8">
        <Bauble color="gold" drop={14} size={11} delay={0.8} className="left-1/2 md:hidden" />
        <Bauble color="gold" drop={20} size={15} delay={0.8} className="left-1/2 max-md:hidden" />
      </span>
      {/* Wide screens: a few more beside the page. */}
      <span className="festive-cluster absolute right-full top-0 w-24">
        <Bauble color="green" drop={48} size={17} delay={0.4} className="left-[70%]" />
        <Bauble color="gold" drop={16} size={12} delay={1.3} className="left-[38%]" />
        <Bauble color="blue" drop={34} size={14} delay={2.1} className="left-[10%]" />
      </span>
      <span className="festive-cluster absolute left-full top-0 w-24">
        <Bauble color="blue" drop={40} size={16} delay={1.7} className="left-[30%]" />
        <Bauble color="red" drop={18} size={12} delay={0.2} className="left-[62%]" />
        <Bauble color="green" drop={56} size={14} delay={2.6} className="left-[90%]" />
      </span>
    </>
  )
}
