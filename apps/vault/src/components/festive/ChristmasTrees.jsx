// Two small Christmas trees in the bottom corners of the screen, behind the
// content (with the ambient backdrop), so they never cover anything or catch
// clicks. Flat and clean to match Vault's look; the lights on them twinkle.
const LIGHTS = [
  [52, 50, '#ffd25a'],
  [68, 62, '#ff5a66'],
  [40, 74, '#5ab8ff'],
  [62, 86, '#ffd25a'],
  [80, 96, '#4fe08f'],
  [34, 102, '#ff8ad8'],
  [54, 112, '#ff5a66'],
  [74, 124, '#5ab8ff'],
  [28, 128, '#ffd25a'],
  [46, 134, '#4fe08f'],
  [92, 132, '#ff8ad8'],
]

function Tree({ className = '' }) {
  return (
    <svg viewBox="0 0 120 170" className={className}>
      <rect x="53" y="142" width="14" height="18" rx="2" fill="#6b4a33" />
      <path d="M60 84 L106 146 Q60 154 14 146 Z" fill="#17784a" />
      <path d="M60 54 L96 112 Q60 120 24 112 Z" fill="#1d8f57" />
      <path d="M60 22 L86 76 Q60 83 34 76 Z" fill="#24a565" />
      {/* a dusting of snow on each layer */}
      <path d="M18 145 Q40 140 60 146 Q80 140 102 145" fill="none" stroke="#f1f5ff" strokeOpacity=".85" strokeWidth="3" strokeLinecap="round" />
      <path d="M28 111 Q44 106 60 112 Q76 106 92 111" fill="none" stroke="#f1f5ff" strokeOpacity=".85" strokeWidth="3" strokeLinecap="round" />
      <path d="M38 75 Q49 71 60 76 Q71 71 82 75" fill="none" stroke="#f1f5ff" strokeOpacity=".85" strokeWidth="2.5" strokeLinecap="round" />
      {/* garland */}
      <path d="M36 68 Q58 80 82 64" fill="none" stroke="#ffd25a" strokeOpacity=".7" strokeWidth="1.5" strokeDasharray="1 4" strokeLinecap="round" />
      <path d="M28 102 Q58 118 92 98" fill="none" stroke="#ffd25a" strokeOpacity=".7" strokeWidth="1.5" strokeDasharray="1 4" strokeLinecap="round" />
      {LIGHTS.map(([cx, cy, fill], i) => (
        <circle
          key={i}
          className="festive-tree-light"
          cx={cx}
          cy={cy}
          r="3"
          fill={fill}
          style={{ animationDelay: `${(i * 0.53) % 2.6}s` }}
        />
      ))}
      <path
        className="festive-star"
        d="M60 4 L64.2 13.4 L74.4 14.5 L66.8 21.4 L68.9 31.5 L60 26.4 L51.1 31.5 L53.2 21.4 L45.6 14.5 L55.8 13.4 Z"
        fill="#ffd25a"
      />
    </svg>
  )
}

export default function ChristmasTrees() {
  return (
    <div aria-hidden="true" className="festive-trees pointer-events-none fixed inset-x-0 z-[-1] select-none">
      <Tree className="festive-tree absolute bottom-0 left-1 md:left-2" />
      <Tree className="festive-tree absolute bottom-0 right-1 -scale-x-100 md:right-2" />
    </div>
  )
}
