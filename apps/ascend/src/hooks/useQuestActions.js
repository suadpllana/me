import { replay } from "../data/merge";
import { useCallback } from "react";
import { Ban, Trophy } from "lucide-react";
import { isTaskComplete, taskUnitCount, trackToday } from "../data/tasks";
import { useProgress } from "./useLocalStorage";
import { useFx } from "../components/feedback/fx-context";
import { useToast } from "../components/feedback/toast-context";

// Every change to a task's progress from the UI goes through update(), which
// saves it and plays the matching feedback at the element that was clicked:
//   • a particle burst when a step is ticked (a quieter grey one when un-ticked)
//   • a "Quest cleared" toast with Undo when a one-time quest is completed
//   • a light haptic tick on phones that support it
// The Daily Quest banner is detected globally by <FxProvider>.

// How far a task is: its ticked steps, plus one once it is fully cleared.
const stepsDone = (task, state) => taskUnitCount(task, state).done + (isTaskComplete(task, state) ? 1 : 0);

export function useQuestActions() {
  const [progress, setTask] = useProgress();
  const { burst } = useFx();
  const toast = useToast();

  const update = useCallback(
    (task, value, { anchor, accent = "#5b6cff" } = {}) => {
      const prev = progress[task.id];
      const next = trackToday(task, prev, value);
      setTask(task.id, next);

      const delta = stepsDone(task, next) - stepsDone(task, prev);
      if (anchor && delta > 0) burst(anchor, { color: accent });
      else if (anchor && delta < 0) burst(anchor, { color: "#8b86a8" });
      if (delta > 0) navigator.vibrate?.(12);

      const undo = { label: "Undo", onClick: () => setTask(task.id, (now) => replay(now, next, prev)) };
      const wasDone = isTaskComplete(task, prev);
      const nowDone = isTaskComplete(task, next);
      if (!task.daily && nowDone && !wasDone) {
        toast({ title: "Quest cleared", message: task.name, icon: Trophy, accent, action: undo });
      } else if (next === "no-profit") {
        toast({
          title: "Marked no profit",
          message: `${task.name} stays cleared, earned nothing`,
          icon: Ban,
          accent: "#8b86a8",
          action: undo,
        });
      }
    },
    [progress, setTask, burst, toast]
  );

  return { update };
}
