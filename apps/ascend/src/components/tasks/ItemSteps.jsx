import { useState } from "react";
import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { addStep, itemSteps, removeStep, renameStep, restoreStep, toggleStep } from "../../data/subtasks";
import { useProgress } from "../../hooks/useLocalStorage";
import { useQuestActions } from "../../hooks/useQuestActions";
import { useToast } from "../feedback/toast-context";
import CheckMark from "../ui/CheckMark";
import Menu from "../ui/Menu";
import InlineEdit from "./InlineEdit";

// "1/3 ⌄" on an item's row: how many subtasks are done, and folds them away.
export function StepsToggle({ item, open, onToggle }) {
  const steps = itemSteps(item);
  if (steps.length === 0) return null;
  const done = steps.filter((s) => s.done).length;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={`Subtasks of ${item.name}: ${done} of ${steps.length} done`}
      className="shrink-0 flex items-center gap-0.5 h-8 pl-2 pr-1 rounded-full border-2 border-edge bg-panel hover:bg-panel-hi transition-colors"
    >
      <span className="font-mono text-xs font-bold tabular text-ink">
        {done}
        <span className="text-ink-3">/{steps.length}</span>
      </span>
      <ChevronDown
        className={`w-3.5 h-3.5 text-ink-2 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        aria-hidden="true"
      />
    </button>
  );
}

// The subtasks of one checklist item: tick, rename, remove, add.
//   onDismiss — called when an item without subtasks is left without adding one
export default function ItemSteps({ task, item, value, accent, onDismiss }) {
  const { update } = useQuestActions();
  const [, setTask] = useProgress();
  const toast = useToast();
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState(null);
  const steps = itemSteps(item);
  const empty = steps.length === 0;

  const add = (e) => {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    update(task, addStep(task, value, item.id, name), { accent });
    setDraft("");
  };

  const remove = (step) => {
    const before = value;
    update(task, removeStep(value, item.id, step.id), { accent });
    toast({
      message: `Removed “${step.name}”`,
      icon: Trash2,
      accent: "#8b86a8",
      action: { label: "Undo", onClick: () => setTask(task.id, (now) => restoreStep(now, before, item.id, step.id)) },
    });
  };

  return (
    <div className="ml-[17px] mr-1.5 mb-2 pl-3 border-l-2 border-ink-3/40">
      <ul aria-label={`Subtasks of ${item.name}`} className="flex flex-col">
        {steps.map((s) =>
          editingId === s.id ? (
            <li key={s.id} className="flex items-center gap-1.5 py-1">
              <InlineEdit
                name={s.name}
                label="Subtask"
                onCancel={() => setEditingId(null)}
                onSave={(name) => {
                  update(task, renameStep(value, item.id, s.id, name), { accent });
                  setEditingId(null);
                }}
              />
            </li>
          ) : (
            <li key={s.id} className="flex items-center gap-1">
              <button
                type="button"
                role="checkbox"
                aria-checked={!!s.done}
                onClick={(e) =>
                  update(task, toggleStep(value, item.id, s.id), { anchor: e.currentTarget.firstElementChild, accent })
                }
                className="flex-1 min-w-0 flex items-start gap-2.5 py-2 text-left"
              >
                <span className="shrink-0 pt-px">
                  <CheckMark state={s.done ? "on" : "off"} size={18} />
                </span>
                <span
                  className={`flex-1 min-w-0 text-[13px] leading-snug break-words ${
                    s.done ? "text-ink-3 line-through decoration-ink-3/50" : "text-ink-2"
                  }`}
                >
                  {s.name}
                </span>
              </button>
              <Menu
                label={`Actions for ${s.name}`}
                items={[
                  { label: "Rename", icon: Pencil, onSelect: () => setEditingId(s.id) },
                  { label: "Remove", icon: Trash2, danger: true, onSelect: () => remove(s) },
                ]}
              />
            </li>
          )
        )}
      </ul>
      <form onSubmit={add} className="mt-1 flex items-center gap-1.5">
        <input
          type="text"
          autoFocus={empty}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => empty && !draft.trim() && onDismiss?.()}
          onKeyDown={(e) => e.key === "Escape" && empty && onDismiss?.()}
          placeholder="Add a subtask…"
          aria-label={`Add a subtask to ${item.name}`}
          className="flex-1 min-w-0 h-9 rounded-lg border-2 border-edge bg-void/60 px-2.5 text-[13px] text-ink placeholder:text-ink-3/70 focus:outline-none focus:border-(--accent)/60 transition-colors"
        />
        <button
          type="submit"
          aria-label="Add subtask"
          disabled={!draft.trim()}
          className="shrink-0 grid place-items-center w-9 h-9 rounded-lg text-(--accent-ink) hover:bg-ink/[0.06] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
        >
          <Plus className="w-4 h-4" strokeWidth={2.75} />
        </button>
      </form>
    </div>
  );
}
