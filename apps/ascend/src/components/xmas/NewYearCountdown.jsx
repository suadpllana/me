import { useToday } from "../../hooks/useClock";
import { daysBetween } from "../../data/game";

// Festive chip: "5 days till New Year" → "New Year's Eve!" → "Happy New
// Year!" on 1 January, then on to the next one (Kosovo days, like the daily
// reset).
function newYearLabel(today) {
  if (today.endsWith("-01-01")) return "Happy New Year! 🎆";
  const days = daysBetween(today, `${Number(today.slice(0, 4)) + 1}-01-01`);
  return days === 1 ? "New Year's Eve! 🥂" : `${days} days till New Year 🎆`;
}

export default function NewYearCountdown({ className = "" }) {
  const today = useToday();
  return (
    <span
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border-2 border-edge bg-[#ff4d5a] text-white font-display text-sm font-bold shadow-[2px_2px_0_#07051a] ${className}`}
    >
      {newYearLabel(today)}
    </span>
  );
}
