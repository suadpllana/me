// A small Santa hat that sits tilted on the Vault logo in the top bar. The tip
// flops over to the right, with a fur brim and a pom-pom.
export default function SantaHat({ className = '' }) {
  return (
    <svg viewBox="0 0 44 34" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="vault-hat-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5a5f" />
          <stop offset="1" stopColor="#c81e32" />
        </linearGradient>
        <radialGradient id="vault-hat-fur" cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe5f2" />
        </radialGradient>
      </defs>
      {/* body, flopping over to the right */}
      <path
        d="M6 25 C8 12 16 4 27 4 C34 4 38 9 39 17 C35 13 31 13 28 16 C25 19 26 22 29 26 Z"
        fill="url(#vault-hat-red)"
        stroke="rgba(0,0,0,.35)"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* a soft fold */}
      <path d="M14 22 C16 14 21 9 28 8" fill="none" stroke="#8f1423" strokeOpacity=".45" strokeWidth="1.6" strokeLinecap="round" />
      {/* fur brim */}
      <rect x="3" y="22" width="30" height="8.5" rx="4.25" fill="url(#vault-hat-fur)" stroke="rgba(0,0,0,.25)" strokeWidth="1" />
      {/* pom-pom */}
      <circle cx="39" cy="18.5" r="4.4" fill="url(#vault-hat-fur)" stroke="rgba(0,0,0,.25)" strokeWidth="1" />
    </svg>
  )
}
