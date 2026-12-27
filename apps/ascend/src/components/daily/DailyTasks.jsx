import { useEffect, useState } from "react";
import { ChevronDown, Plus, Repeat, ShieldCheck, Timer } from "lucide-react";
import { useGame } from "../../hooks/game-context";
import { useCustomTasks, useLocalStorage, usePinned, useProgress } from "../../hooks/useLocalStorage";
import { useToast } from "../feedback/toast-context";
import Panel, { PanelTitle } from "../ui/Panel";
import PathIcon from "../ui/PathIcon";
import { ProgressRing } from "../ui/Progress";
import Segmented from "../ui/Segmented";
import { ResetTimer } from "../Countdown";
import TaskItem from "../tasks/TaskItem";
import TaskFormModal from "../tasks/TaskFormModal";
import { isOngoing, isTaskComplete, newTaskId } from "../../data/tasks";

// Every daily habit in one list, and the only place they're managed: add,
// edit (name, type, category) and delete happen here. Daily tasks are still
// stored under a category (custom tasks / edit overrides, so they sync like
// every other quest), and each row carries a chip naming that category; the
// filter narrows the list to one of them.
export default function DailyTasks() {
  const { daily, habitStreaks, paths } = useGame();
  const [progress] = useProgress();
  const [pinned, togglePin] = usePinned();
  const { customTasks, addCustomTask, deleteTask, editTask } = useCustomTasks();
  const toast = useToast();
  const [filterChoice, setFilter] = useState("all");
  const [adding, setAdding] = useState(false);
  const [highlight, setHighlight] = useState(null);
  // The list folds away like an accordion; the choice is remembered.
  const [open, setOpen] = useLocalStorage("ascend-daily-open", true);
  const allDone = daily.total > 0 && daily.done >= daily.total;

  const categories = paths.map((p) => ({ id: p.id, name: p.category.name, accent: p.accent }));
  const isCustom = (categoryId, taskId) => (customTasks[categoryId] ?? []).some((t) => t.id === taskId);

  const withDaily = paths.filter((p) => p.daily.total > 0);
  // A filtered path can lose its last daily (deleted / moved): fall back to All.
  const filter = withDaily.some((p) => p.id === filterChoice) ? filterChoice : "all";
  const rows = daily.tasks
    .filter(({ category }) => filter === "all" || category.id === filter)
    .map(({ task, category }) => ({ task, path: paths.find((p) => p.id === category.id) }));
  // Open habits first, cleared ones sink to the bottom (stable within each).
  // An ongoing checklist stays put: one tick clears it while you're still in it.
  const sinks = ({ task }) => isTaskComplete(task, progress[task.id]) && !isOngoing(task);
  const sorted = [...rows.filter((r) => !sinks(r)), ...rows.filter(sinks)];

  const options = [
    { value: "all", label: "All", count: daily.total },
    ...withDaily.map((p) => ({ value: p.id, label: p.category.name, count: p.daily.total })),
  ];

  // Scroll a just-added / just-moved row into view and pulse it.
  useEffect(() => {
    if (!highlight) return;
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(`task-${highlight.id}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.style.setProperty("--hl", highlight.accent);
        el.classList.add("task-highlight");
        setTimeout(() => el.classList.remove("task-highlight"), 2600);
      }
      setHighlight(null);
    });
    return () => cancelAnimationFrame(raf);
  }, [highlight]);

  const accentOf = (categoryId) => categories.find((c) => c.id === categoryId)?.accent;
  const nameOf = (categoryId) => categories.find((c) => c.id === categoryId)?.name;

  const addDaily = ({ name, type, categoryId }) => {
    const id = newTaskId();
    const base = type === "checklist" ? { id, type, name, target: 1 } : { id, type: "check", name };
    addCustomTask(categoryId, { ...base, daily: true });
    setAdding(false);
    setOpen(true);
    if (filter !== "all" && filter !== categoryId) setFilter("all");
    toast({ title: "New daily task", message: `${name} · ${nameOf(categoryId)}`, accent: accentOf(categoryId) });
    setHighlight({ id, accent: accentOf(categoryId) });
  };

  const newButton = (
    <button
      type="button"
      onClick={() => setAdding(true)}
      className="shrink-0 inline-flex items-center gap-2 h-11 px-4 rounded-xl font-display text-sm font-bold tracking-wide bg-[#ffbe0b] text-onfill toon-btn hover:brightness-110 transition"
    >
      <Plus className="w-4 h-4" strokeWidth={2.75} aria-hidden="true" />
      New daily task
    </button>
  );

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
        <div className="mt-4 flex flex-col items-start gap-3">
          <p className="text-sm text-ink-3 leading-relaxed">
            No daily tasks yet. Add one: it resets at 12 AM Kosovo time every day.
          </p>
          {newButton}
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="daily-list"
            className="mt-4 w-full flex items-center gap-4 rounded-2xl -mx-1 px-1 py-1 text-left hover:bg-panel-hi/60 transition-colors"
          >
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
                  ? "Every daily task cleared. See you tomorrow."
                  : `From ${withDaily.length} path${withDaily.length === 1 ? "" : "s"} · resets at 12 AM Kosovo time.`}
              </p>
            </div>
            <span className="ml-auto shrink-0 flex items-center gap-2">
              <span className="hidden sm:inline text-sm font-semibold text-ink-3">{open ? "Hide" : "Show"} tasks</span>
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-panel toon-btn">
                <ChevronDown
                  className={`w-5 h-5 text-ink transition-transform duration-300 ${open ? "rotate-180" : ""}`}
                  strokeWidth={2.75}
                  aria-hidden="true"
                />
              </span>
            </span>
          </button>

          {open && (
            <div id="daily-list" className="animate-fade">
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {withDaily.length > 1 && (
                  <Segmented
                    className="max-w-full"
                    value={filter}
                    onChange={setFilter}
                    options={options}
                    label="Filter daily tasks by category"
                  />
                )}
                <span className="sm:ml-auto">{newButton}</span>
              </div>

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
                      categories={categories}
                      onEdit={(changes) => {
                        editTask(path.id, task.id, isCustom(path.id, task.id), changes, changes.type !== task.type);
                        const moved = changes.categoryId && changes.categoryId !== path.id;
                        toast(moved ? `Moved to ${nameOf(changes.categoryId)}` : "Daily task updated");
                        if (moved) {
                          setOpen(true);
                          if (filter !== "all") setFilter("all");
                          setHighlight({ id: task.id, accent: accentOf(changes.categoryId) });
                        }
                      }}
                      onDelete={() => {
                        deleteTask(path.id, task.id, isCustom(path.id, task.id));
                        toast({ message: `Deleted “${task.name}”`, accent: "#8b86a8" });
                      }}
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
            </div>
          )}
        </>
      )}

      {adding && (
        <TaskFormModal
          mode="add"
          daily
          accent="#ffbe0b"
          categories={categories}
          categoryId={filter !== "all" ? filter : (withDaily[0]?.id ?? categories[0]?.id)}
          onClose={() => setAdding(false)}
          onSubmit={addDaily}
        />
      )}
    </Panel>
  );
}
