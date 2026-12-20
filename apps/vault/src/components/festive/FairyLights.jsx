// A thin string of twinkling fairy lights hanging under the lowest sticky bar
// (the top bar, or a world's own bar on its pages). It is positioned absolutely
// below its parent, so it takes no space in the layout. Baubles hang from
// both ends.
import Ornaments from './Ornaments'

const COLORS = ['#ff5a66', '#ffd25a', '#4fe08f', '#5ab8ff', '#ff8ad8']

function Strand({ count, className }) {
  const span = 100 / (count - 1)
  const wire = Array.from({ length: count - 1 }, (_, i) => {
    const x0 = i * 100
    return `Q${x0 + 50} 26 ${x0 + 100} 2`
  }).join(' ')
  return (
    <div className={`relative h-5 ${className}`}>
      <svg
        className="absolute inset-x-0 top-0 h-4 w-full"
        viewBox={`0 0 ${(count - 1) * 100} 30`}
        preserveAspectRatio="none"
      >
        <path
          d={`M0 2 ${wire}`}
          fill="none"
          stroke="var(--muted)"
          strokeOpacity="0.55"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {Array.from({ length: count - 1 }, (_, i) => (
        <span
          key={i}
          className="festive-bulb absolute"
          style={{
            left: `${(i + 0.5) * span}%`,
            top: '7px',
            '--bulb': COLORS[i % COLORS.length],
            animationDelay: `${(i * 0.41) % 2.8}s`,
            transform: `translateX(-50%) rotate(${i % 2 ? 10 : -10}deg)`,
          }}
        />
      ))}
    </div>
  )
}

export default function FairyLights({ className = '' }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-full select-none ${className}`}>
      <div className="shell relative">
        <Ornaments />
        <Strand count={11} className="sm:hidden" />
        <Strand count={19} className="hidden sm:block xl:hidden" />
        <Strand count={27} className="hidden xl:block" />
      </div>
    </div>
  )
}
