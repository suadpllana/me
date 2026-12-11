import { useToday } from "../../hooks/useClock";
import { shiftDay } from "../../data/tasks";

// Festive chip: "13 sleeps till Christmas" → "Christmas Eve!" → "Merry
// Christmas!" → "Happy New Year!" (Kosovo days, like the daily reset).
function festiveLabel(today) {
  const [y, m, d] = today.split("-").map(Number);
  if (m === 12 && d === 24) return "Christmas Eve! 🎁";
  if (m === 12 && (d === 25 || d === 26)) return "Merry Christmas! 🎄";
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return "Happy New Year! 🎆";
  const year = m === 12 && d > 26 ? y + 1 : y;
  let days = 0;
  for (let k = today; k !== `${year}-12-25` && days < 400; k = shiftDay(k, 1)) days++;
  return `${days} sleep${days === 1 ? "" : "s"} till Christmas 🎄`;
}

export default function ChristmasCountdown({ className = "" }) {
  const today = useToday();
  return (
    <span
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border-2 border-edge bg-[#ff4d5a] text-white font-display text-sm font-bold shadow-[2px_2px_0_#07051a] ${className}`}
    >
      {festiveLabel(today)}
    </span>
  );
}
