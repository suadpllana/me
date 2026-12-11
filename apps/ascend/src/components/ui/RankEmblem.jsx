// Cartoon shield badge with the rank letter (E … S) in the center.
const SHIELD = "50,5 90,20 86,62 50,95 14,62 10,20";

export default function RankEmblem({ rank, size = 64, className = "" }) {
  return (
    <div
      className={`relative shrink-0 grid place-items-center animate-bob ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${rank.id}-Rank`}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
        <polygon points={SHIELD} transform="translate(5 5)" fill="#2a2250" strokeLinejoin="round" />
        <polygon points={SHIELD} fill={rank.color} stroke="#2a2250" strokeWidth="6" strokeLinejoin="round" />
        <path d="M24 26 L50 16 L76 26" fill="none" stroke="white" strokeOpacity="0.6" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span
        className="relative font-brand leading-none text-white"
        style={{
          fontSize: size * 0.44,
          WebkitTextStroke: `${Math.max(1.5, size * 0.035)}px #2a2250`,
          paintOrder: "stroke fill",
          textShadow: `${size * 0.03}px ${size * 0.03}px 0 #2a2250`,
          transform: "translateY(4%)",
        }}
      >
        {rank.id}
      </span>
    </div>
  );
}
