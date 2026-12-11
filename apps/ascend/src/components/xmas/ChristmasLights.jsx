// A string of twinkling fairy lights hanging across the top of the content.
// The wire is one stretched SVG path; bulbs sit at the top of each scallop.
const COLORS = ["#ff4d5a", "#ffcf3a", "#3ddc84", "#4ab3ff", "#ff7ad9"];

function Strand({ count, className }) {
  const span = 100 / (count - 1);
  // one sagging scallop between neighbouring hang points
  const wire = Array.from({ length: count - 1 }, (_, i) => {
    const x0 = i * 100;
    return `Q${x0 + 50} 34 ${x0 + 100} 6`;
  }).join(" ");
  return (
    <div className={`relative h-12 ${className}`}>
      <svg
        className="absolute inset-x-0 top-0 w-full h-9"
        viewBox={`0 0 ${(count - 1) * 100} 40`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={`M0 6 ${wire}`} fill="none" stroke="#07051a" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d={`M0 6 ${wire}`} fill="none" stroke="#2c5a3a" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: count - 1 }, (_, i) => {
        const color = COLORS[i % COLORS.length];
        return (
          <span
            key={i}
            className="xmas-bulb absolute"
            style={{
              left: `${(i + 0.5) * span}%`,
              top: "17px",
              "--bulb": color,
              animationDelay: `${(i * 0.37) % 2.4}s`,
              transform: `translateX(-50%) rotate(${i % 2 ? 8 : -8}deg)`,
            }}
          />
        );
      })}
    </div>
  );
}

export default function ChristmasLights({ className = "" }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
      <Strand count={9} className="sm:hidden" />
      <Strand count={15} className="hidden sm:block xl:hidden" />
      <Strand count={21} className="hidden xl:block" />
    </div>
  );
}
