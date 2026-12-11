// Soft color blob behind a panel (a gentle wash of color in the cartoon theme).
export default function Glow({ color, opacity = 0.2, className = "" }) {
  return (
    <div aria-hidden="true" className={`absolute pointer-events-none ${className}`} style={{ opacity: opacity * 0.8 }}>
      <div className="w-full h-full rounded-full blur-3xl" style={{ background: color }} />
    </div>
  );
}
