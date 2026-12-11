import { useDocumentTitle } from "../hooks/useDocumentTitle";
import DailyTasks from "../components/planner/DailyTasks";
import MonthlyGoals from "../components/planner/MonthlyGoals";

// Planner: today's daily tasks from every path, then the month-by-month plan
// that gets every one-time goal done before the deadline.
export default function PlannerPage() {
  useDocumentTitle("Planner");
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <header className="animate-rise">
        <p className="sys-title text-ink-3">Planner</p>
        <h1 className="mt-1 font-brand text-4xl sm:text-5xl text-ink leading-none [text-shadow:3px_3px_0_#ffbe0b]">
          Your game plan
        </h1>
        <p className="mt-2 text-[15px] text-ink-2 max-w-2xl">
          Today's habits from every path, and a month-by-month list of goals that gets everything done in time.
        </p>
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
