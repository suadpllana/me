// A little Santa hat that sits on the "A!" brand badge.
export default function SantaHat({ className = "" }) {
  return (
    <svg viewBox="0 0 40 32" className={className} aria-hidden="true">
      <path d="M6 24 Q10 6 26 4 Q34 4 36 14 Q30 10 26 13 Q22 18 30 24 Z" fill="#ff4d5a" stroke="#07051a" strokeWidth="2.6" strokeLinejoin="round" />
      <rect x="3" y="21" width="30" height="8" rx="4" fill="#f3f6ff" stroke="#07051a" strokeWidth="2.6" />
      <circle cx="35" cy="15" r="4.2" fill="#f3f6ff" stroke="#07051a" strokeWidth="2.4" />
    </svg>
  );
}
