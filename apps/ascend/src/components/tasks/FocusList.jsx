import { useGame } from "../../hooks/game-context";
import { useCustomTasks, usePinned, useProgress } from "../../hooks/useLocalStorage";
import { useToast } from "../feedback/toast-context";
import TaskItem, { FocusedItem } from "./TaskItem";
import { collectFocus } from "./focus";

// "Focus" — a path's pinned quests and checklist items. `finished` is the
// page's own snapshot (see doneKeys), so both agree on what's listed.
export default function FocusList({ path, finished }) {
  const { habitStreaks } = useGame();
  const [progress] = useProgress();
  const [pinned, togglePin] = usePinned();
  const { customTasks, editTask, deleteTask } = useCustomTasks();
  const toast = useToast();
  const { quests, items } = collectFocus(path, pinned, progress, finished);

  return (
    <ul className="flex flex-col gap-2">
      {items.map(({ key, parent, item, value }) => (
        <li key={key} id={`task-${key}`}>
          <FocusedItem parentTask={parent} item={item} value={value} accent={path.accent} onUnpin={() => togglePin(key)} />
        </li>
      ))}
      {quests.map((task) => {
        const isCustom = (customTasks[path.id] ?? []).some((t) => t.id === task.id);
        return (
          <li key={task.id} id={`task-${task.id}`}>
            <TaskItem
              task={task}
              value={progress[task.id]}
              accent={path.accent}
              categoryId={path.id}
              pinned
              onTogglePin={() => togglePin(task.id)}
              streak={habitStreaks[task.id] ?? 0}
              onEdit={(changes) => {
                editTask(path.id, task.id, isCustom, changes, changes.type !== task.type);
                toast("Quest updated");
              }}
              onDelete={() => {
                deleteTask(path.id, task.id, isCustom);
                toast({ message: `Deleted “${task.name}”`, accent: "#8b86a8" });
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}
