import { useState } from "react";
import { Check, X } from "lucide-react";

// Rename a checklist item or subtask in place: Enter saves, Escape cancels.
export default function InlineEdit({ name, label, onSave, onCancel }) {
  const [draft, setDraft] = useState(name);
  const trimmed = draft.trim();
  const save = () => trimmed && onSave(trimmed);

  return (
    <>
      <input
        type="text"
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") onCancel();
        }}
        aria-label={`${label} name`}
        className="flex-1 min-w-0 h-10 rounded-lg border-2 border-(--accent)/70 bg-void/70 px-3 text-sm text-ink focus:outline-none"
      />
      <button
        type="button"
        aria-label={`Save ${label.toLowerCase()}`}
        onClick={save}
        disabled={!trimmed}
        className="grid place-items-center w-10 h-10 rounded-lg text-emerald-400 hover:bg-ink/[0.06] disabled:opacity-40 transition-colors"
      >
        <Check className="w-4 h-4" />
      </button>
      <button
        type="button"
        aria-label="Cancel edit"
        onClick={onCancel}
        className="grid place-items-center w-10 h-10 rounded-lg text-ink-3 hover:text-ink hover:bg-ink/[0.06] transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </>
  );
}
