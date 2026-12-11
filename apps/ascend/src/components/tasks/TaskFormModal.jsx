import { useState } from "react";
import { ListChecks, Pencil, Plus, Square } from "lucide-react";
import Modal from "../ui/Modal";
import PathIcon from "../ui/PathIcon";

function TypeOption({ active, onSelect, icon, label, hint }) {
  const Icon = icon;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={`flex-1 flex items-start gap-3 rounded-xl border-2 p-3 text-left transition-colors ${
        active ? "border-(--accent)/70 bg-(--accent)/10" : "border-edge hover:border-edge-hi bg-abyss/40"
      }`}
    >
      <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${active ? "text-(--accent-ink)" : "text-ink-3"}`} aria-hidden="true" />
      <span className="min-w-0">
        <span className={`block text-sm font-semibold ${active ? "text-(--accent-ink)" : "text-ink"}`}>{label}</span>
        <span className="block text-xs text-ink-3 mt-0.5 leading-snug">{hint}</span>
      </span>
    </button>
  );
}

// Create or edit a quest: name and type (single / checklist). Daily tasks
// (`daily`) also pick the category they belong to from `categories`
// ([{ id, name, accent }]); `categoryId` is the current / default one.
// Mounted only while open (so the form starts fresh). In edit mode, calls
// onSubmit({ name, type, categoryId? }) only when something changed.
export default function TaskFormModal({
  mode = "add",
  task,
  accent,
  pathName,
  daily = false,
  categories,
  categoryId,
  onSubmit,
  onClose,
}) {
  const editing = mode === "edit";
  const [name, setName] = useState(task?.name ?? "");
  const [type, setType] = useState(task?.type ?? "check");
  const [category, setCategory] = useState(categoryId ?? categories?.[0]?.id);
  const picking = !!categories?.length;
  const tint = picking ? (categories.find((c) => c.id === category)?.accent ?? accent) : accent;
  const noun = daily ? "daily task" : "quest";

  const trimmed = name.trim();
  const dirty = editing
    ? !!trimmed && (trimmed !== task.name || type !== task.type || (picking && category !== categoryId))
    : !!trimmed && (!picking || !!category);

  const submit = (e) => {
    e?.preventDefault();
    if (!dirty) return;
    onSubmit(picking ? { name: trimmed, type, categoryId: category } : { name: trimmed, type });
  };

  return (
    <Modal
      open
      onClose={onClose}
      accent={tint}
      icon={editing ? Pencil : Plus}
      title={editing ? `Edit ${noun}` : `New ${noun}`}
      description={
        editing
          ? undefined
          : daily
            ? "Resets at 12 AM Kosovo time. Pick the category it counts towards."
            : pathName
              ? `Add a quest to the ${pathName} path.`
              : undefined
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-xl text-sm font-semibold text-ink-2 hover:text-ink hover:bg-ink/[0.06] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="task-form"
            disabled={!dirty}
            className="h-11 px-5 rounded-xl font-display text-sm font-bold tracking-wide bg-(--accent) text-onfill toon-btn hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            {editing ? "Save changes" : `Add ${noun}`}
          </button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="task-name" className="sys-title text-[11px] block mb-2">
            Name
          </label>
          <input
            id="task-name"
            data-autofocus
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={daily ? "e.g. Drink 2L water" : "e.g. Read 20 pages"}
            autoComplete="off"
            className="w-full h-12 rounded-xl border-2 border-edge bg-void/70 px-3.5 text-[15px] text-ink placeholder:text-ink-3/70 focus:outline-none focus:border-(--accent)/70 transition-colors"
          />
        </div>

        <div role="radiogroup" aria-label="Quest type">
          <p className="sys-title text-[11px] mb-2">Type</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <TypeOption
              active={type === "check"}
              onSelect={() => setType("check")}
              icon={Square}
              label={daily ? "Single task" : "Single quest"}
              hint="Done or not done"
            />
            <TypeOption
              active={type === "checklist"}
              onSelect={() => setType("checklist")}
              icon={ListChecks}
              label="Checklist"
              hint="Tick off sub-items one by one"
            />
          </div>
        </div>

        {picking && (
          <div role="radiogroup" aria-label="Category">
            <p className="sys-title text-[11px] mb-2">Category</p>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const active = c.id === category;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCategory(c.id)}
                    style={{ "--accent": c.accent }}
                    className={`inline-flex items-center gap-2 h-10 px-3 rounded-xl border-2 text-sm font-semibold transition-colors ${
                      active
                        ? "border-edge bg-(--accent) text-onfill toon-chip"
                        : "border-edge bg-abyss/40 text-ink-2 hover:text-ink hover:border-edge-hi"
                    }`}
                  >
                    <PathIcon id={c.id} className="w-4 h-4" />
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {editing && type !== task.type && (
          <p className="text-xs text-amber-400/90 leading-snug -mt-1">
            Changing the type resets this {noun}&apos;s progress.
          </p>
        )}
      </form>
    </Modal>
  );
}
