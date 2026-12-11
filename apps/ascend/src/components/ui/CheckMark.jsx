// Visual checkbox (the clickable element is its parent button/row).
//   state: "off" | "on" | "muted"   ("muted" = done but greyed, e.g. no-profit)
// The check glyph only mounts while checked, so its pop + draw-in animation
// replays every time the box gets checked.
export default function CheckMark({ state = "off", size = 22, className = "" }) {
  const on = state === "on";
  const muted = state === "muted";
  return (
    <span
      aria-hidden="true"
      className={`relative shrink-0 grid place-items-center rounded-[8px] border-[2.5px] transition-[background-color,border-color,box-shadow] duration-200 ${className}`}
      style={{
        width: size,
        height: size,
        borderColor: muted ? "rgba(255,255,255,0.3)" : "#07051a",
        background: on ? "var(--accent)" : muted ? "rgba(255,255,255,0.12)" : "#f5f1ff",
        boxShadow: on ? "2px 2px 0 #07051a" : "inset 0 -3px 0 rgba(7,5,26,0.18)",
      }}
    >
      {(on || muted) && (
        <svg
          viewBox="0 0 24 24"
          className="w-[70%] h-[70%] check-anim"
          fill="none"
          stroke={muted ? "rgba(255,255,255,0.7)" : "#07051a"}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 13l4 4L19 7" />
        </svg>
      )}
    </span>
  );
}
