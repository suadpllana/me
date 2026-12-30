import { DEADLINE_DATE, nextResetAt } from "../data/tasks";
import { useNowMinute } from "../hooks/useClock";

const TARGET = new Date(DEADLINE_DATE).getTime();
const SHORT_LABEL = new Date(DEADLINE_DATE).toLocaleDateString("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function split(now) {
  const ms = Math.max(0, TARGET - now);
  return {
    days: Math.floor(ms / 86400000),
    done: ms === 0,
  };
}

const pad = (n) => String(n).padStart(2, "0");

// One-line "277 days left" label (updates once a minute).
export function DaysLeft({ className = "" }) {
  const t = split(useNowMinute());
  return (
    <span className={className}>
      {t.done ? "Deadline reached" : `${t.days} days to ${SHORT_LABEL}`}
    </span>
  );
}

// Time left until the daily reset at 12 AM Kosovo time, "5h 12m" (updates
// each minute).
export function ResetTimer({ className = "" }) {
  const now = useNowMinute();
  const midnight = nextResetAt(now);
  const mins = Math.max(0, Math.ceil((midnight - now) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return <span className={className}>{h > 0 ? `${h}h ${pad(m)}m` : `${m}m`}</span>;
}
