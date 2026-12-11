import { useDocumentTitle } from "../hooks/useDocumentTitle";
import DailyTasks from "../components/daily/DailyTasks";
import MonthlyGoals from "../components/daily/MonthlyGoals";
import ChristmasTree from "../components/xmas/ChristmasTree";
import ChristmasCountdown from "../components/xmas/ChristmasCountdown";

// Daily: today's daily tasks from every path, then the month-by-month plan
// that gets every one-time goal done before the deadline.
export default function DailyPage() {
  useDocumentTitle("Daily");
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <header className="animate-rise flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <p className="sys-title text-ink-3">Daily</p>
          <h1 className="mt-1 font-brand text-4xl sm:text-5xl text-ink leading-none [text-shadow:3px_3px_0_#ff4d5a]">
            Your game plan
          </h1>
          <p className="mt-2 text-[15px] text-ink-2 max-w-2xl">
            Today's habits from every path, and a month-by-month list of goals that gets everything done in time.
          </p>
          <ChristmasCountdown className="mt-3" />
        </div>
        <ChristmasTree className="w-20 sm:w-28 shrink-0 -mb-1" />
      </header>

      <div className="animate-rise [animation-delay:60ms]">
        <DailyTasks />
      </div>

      <div className="animate-rise [animation-delay:120ms]">
        <MonthlyGoals />
      </div>
    </div>
  );
}
