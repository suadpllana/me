// A cartoon Christmas tree: thick ink outlines like the rest of the UI, a
// twinkling star, blinking baubles, a garland, snow on the boughs and a couple
// of presents underneath. Pure SVG; size it with className (w-*).
const BAUBLES = [
  [60, 58, "#ff4d5a"],
  [44, 76, "#ffcf3a"],
  [74, 82, "#4ab3ff"],
  [36, 104, "#ff7ad9"],
  [62, 108, "#ff4d5a"],
  [86, 112, "#ffcf3a"],
  [50, 128, "#4ab3ff"],
  [28, 130, "#ffcf3a"],
  [78, 134, "#ff4d5a"],
];

export default function ChristmasTree({ className = "", gifts = true, title }) {
  return (
    <svg
      viewBox="0 0 120 170"
      className={`xmas-tree overflow-visible ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* trunk */}
      <rect x="51" y="140" width="18" height="18" rx="3" fill="#8a5a3b" stroke="#07051a" strokeWidth="3" />
      {/* boughs, bottom to top */}
      <path d="M60 86 L104 144 Q60 152 16 144 Z" fill="#1f9d55" stroke="#07051a" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M60 56 L94 110 Q60 118 26 110 Z" fill="#25b562" stroke="#07051a" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M60 24 L84 74 Q60 81 36 74 Z" fill="#2ec27e" stroke="#07051a" strokeWidth="3.5" strokeLinejoin="round" />
      {/* snow on the bough edges */}
      <path d="M22 141 Q34 136 44 142 Q52 137 60 142 Q70 136 78 142 Q88 136 99 141" fill="none" stroke="#f3f6ff" strokeWidth="4" strokeLinecap="round" />
      <path d="M31 107 Q40 103 48 108 Q56 103 64 108 Q72 103 89 107" fill="none" stroke="#f3f6ff" strokeWidth="4" strokeLinecap="round" />
      <path d="M41 71 Q49 67 56 72 Q64 67 79 71" fill="none" stroke="#f3f6ff" strokeWidth="3.5" strokeLinecap="round" />
      {/* garland */}
      <path d="M38 66 Q58 78 80 62" fill="none" stroke="#ffcf3a" strokeWidth="2.5" strokeDasharray="1 5" strokeLinecap="round" />
      <path d="M30 98 Q56 114 90 96" fill="none" stroke="#ffcf3a" strokeWidth="2.5" strokeDasharray="1 5" strokeLinecap="round" />
      <path d="M22 130 Q60 146 98 128" fill="none" stroke="#ffcf3a" strokeWidth="2.5" strokeDasharray="1 5" strokeLinecap="round" />
      {/* baubles */}
      {BAUBLES.map(([cx, cy, fill], i) => (
        <g key={i} className="xmas-bauble" style={{ animationDelay: `${(i * 0.45) % 2.2}s` }}>
          <circle cx={cx} cy={cy} r="5.2" fill={fill} stroke="#07051a" strokeWidth="2.2" />
          <circle cx={cx - 1.6} cy={cy - 1.8} r="1.4" fill="#fff" opacity="0.8" />
        </g>
      ))}
      {/* star */}
      <g className="xmas-star" style={{ transformOrigin: "60px 20px" }}>
        <path
          d="M60 4 L64.7 14.2 L75.8 15.4 L67.5 22.9 L69.8 33.8 L60 28.3 L50.2 33.8 L52.5 22.9 L44.2 15.4 L55.3 14.2 Z"
          fill="#ffcf3a"
          stroke="#07051a"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </g>
      {gifts && (
        <>
          {/* presents */}
          <rect x="14" y="142" width="26" height="22" rx="3" fill="#ff4d5a" stroke="#07051a" strokeWidth="3" />
          <path d="M27 142 V164 M14 152 H40" stroke="#ffcf3a" strokeWidth="3.5" />
          <path d="M27 142 Q20 133 16 138 Q15 143 27 142 Q34 133 38 138 Q39 143 27 142" fill="#ffcf3a" stroke="#07051a" strokeWidth="2" />
          <rect x="78" y="148" width="30" height="16" rx="3" fill="#4ab3ff" stroke="#07051a" strokeWidth="3" />
          <path d="M93 148 V164" stroke="#f3f6ff" strokeWidth="3.5" />
          <rect x="62" y="154" width="16" height="10" rx="2" fill="#9b5cff" stroke="#07051a" strokeWidth="2.5" />
          {/* snow on the ground */}
          <path d="M2 166 Q30 159 60 164 Q90 159 118 166" fill="none" stroke="#f3f6ff" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
