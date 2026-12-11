import { useState } from "react";
import { Repeat, ShieldCheck, Timer } from "lucide-react";
import { useGame } from "../../hooks/game-context";
import { usePinned, useProgress } from "../../hooks/useLocalStorage";
import { XP_RULES } from "../../data/game";
import Panel, { PanelTitle } from "../ui/Panel";
import PathIcon from "../ui/PathIcon";
import { ProgressRing } from "../ui/Progress";
import Segmented from "../ui/Segmented";
import { ResetTimer } from "../Countdown";
import TaskItem from "../tasks/TaskItem";
import { isTaskComplete } from "../../data/tasks";

// Every daily habit in one list. Each row carries a chip naming the path
// (category) it comes from; the filter narrows the list to one path.
export default function DailyTasks() {
  const { daily, habitStreaks, paths } = useGame();
  const [progress] = useProgress();
  const [pinned, togglePin] = usePinned();
  const [filter, setFilter] = useState("all");
  const allDone = daily.total > 0 && daily.done >= daily.total;

  const withDaily = paths.filter((p) => p.daily.total > 0);
  const rows = daily.tasks
    .filter(({ category }) => filter === "all" || category.id === filter)
    .map(({ task, category }) => ({ task, path: paths.find((p) => p.id === category.id) }));
  // Open habits first, cleared ones sink to the bottom (stable within each).
  const sorted = [
    ...rows.filter(({ task }) => !isTaskComplete(task, progress[task.id])),
    ...rows.filter(({ task }) => isTaskComplete(task, progress[task.id])),
  ];

  const options = [
    { value: "all", label: "All", count: daily.total },
    ...withDaily.map((p) => ({ value: p.id, label: p.category.name, count: p.daily.total })),
  ];

  return (
    <Panel accent={allDone ? "#2ec27e" : "#5b6cff"} brackets={allDone} className="p-4 sm:p-6" aria-labelledby="daily-title">
      <PanelTitle
        id="daily-title"
        icon={allDone ? ShieldCheck : Repeat}
        right={
          daily.total > 0 && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              Resets in <ResetTimer className="font-mono text-ink tabular" />
            </span>
          )
        }
      >
        Daily tasks
      </PanelTitle>

      {daily.total === 0 ? (
        <p className="mt-4 text-sm text-ink-3 leading-relaxed">
          No daily habits yet. Open a path and mark a quest as <span className="text-ink-2">Daily</span> to see it here.
        </p>
      ) : (
        <>
          <div className="mt-4 flex items-center gap-4">
            <ProgressRing value={daily.done / daily.total} size={72} stroke={9} glow label={`${daily.done} of ${daily.total} daily tasks done`}>
              <span className="font-display text-lg font-bold text-ink tabular">
                {daily.done}
                <span className="text-ink-3 text-xs">/{daily.total}</span>
              </span>
            </ProgressRing>
            <div className="min-w-0">
              <p className="font-display text-xl font-bold text-ink leading-tight">
                {allDone ? "All done today! 🎉" : `${daily.total - daily.done} left for today`}
              </p>
              <p className="text-sm text-ink-3 mt-0.5">
                {allDone
                  ? `+${daily.done * XP_RULES.daily} XP banked. See you tomorrow.`
                  : `From ${withDaily.length} paths · +${XP_RULES.daily} XP each.`}
              </p>
            </div>
          </div>

          {withDaily.length > 1 && (
            <Segmented
              className="mt-4"
              value={filter}
              onChange={setFilter}
              options={options}
              label="Filter daily tasks by path"
            />
          )}

          <ul className="mt-4 flex flex-col gap-2.5">
            {sorted.map(({ task, path }) => (
              <li key={task.id} id={`task-${task.id}`}>
                <TaskItem
                  task={task}
                  value={progress[task.id]}
                  accent={path.accent}
                  categoryId={path.id}
                  path={{ id: path.id, name: path.category.name }}
                  streak={habitStreaks[task.id] ?? 0}
                  pinned={!!pinned[task.id]}
                  onTogglePin={() => togglePin(task.id)}
                  openable
                />
              </li>
            ))}
          </ul>

          {filter !== "all" && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-3">
              <PathIcon id={filter} className="w-3.5 h-3.5" />
              Showing {sorted.length} of {daily.total} daily tasks.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
