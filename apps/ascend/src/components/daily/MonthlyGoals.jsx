import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarRange, Check, ChevronDown, Info, Minus, Pencil, Pin, Plus, RotateCcw, Search, Undo2 } from "lucide-react";
import { useMonthPlan } from "../../hooks/useMonthPlan";
import { useProgress } from "../../hooks/useLocalStorage";
import { useQuestActions } from "../../hooks/useQuestActions";
import { useToast } from "../feedback/toast-context";
import { groupMonth, monthLabel } from "../../data/plan";
import { DEADLINE_DATE } from "../../data/tasks";
import Panel, { PanelTitle } from "../ui/Panel";
import PathIcon from "../ui/PathIcon";
import CheckMark from "../ui/CheckMark";
import Modal from "../ui/Modal";
import ConfirmModal from "../ConfirmModal";
import { ProgressBar } from "../ui/Progress";

const perWeek = (n, days) => (days > 0 ? n / (days / 7) : n);
const DEADLINE = new Date(DEADLINE_DATE).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const fmt = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);
const short = (key) => monthLabel(key, { month: "short" });
const long = (key) => monthLabel(key, { month: "long" });

// Month picker shown on each goal while editing: "Auto" (the plan places it)
// or a month of your choice, which then stays put until you change it.
function MonthSelect({ value, current, months, onChange, label }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="shrink-0 h-9 max-w-[7.5rem] rounded-xl border-2 border-edge bg-panel px-2 font-display text-[13px] font-bold text-ink shadow-[2px_2px_0_#07051a] focus:outline-none focus:border-[#ffbe0b] cursor-pointer"
    >
      <option value="">Auto · {short(current)}</option>
      {months.map((m) => (
        <option key={m.key} value={m.key}>
          {monthLabel(m.key, { month: "short", year: "2-digit" })}
        </option>
      ))}
    </select>
  );
}

function PickTag({ unit }) {
  if (unit.carriedFrom) {
    return (
      <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-md bg-[#ff5a5f]/20 text-[#ff9a9d] text-[11px] font-bold">
        <Undo2 className="w-3 h-3" aria-hidden="true" />
        from {short(unit.carriedFrom)}
      </span>
    );
  }
  if (!unit.picked) return null;
  return (
    <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-md bg-[#ffbe0b]/15 text-[#ffd76a] text-[11px] font-bold" title="You put this goal here">
      <Pin className="w-3 h-3 rotate-45" aria-hidden="true" />
      your pick
    </span>
  );
}

// One goal: a single quest or one checklist item. Ticking it here is the same
// as ticking it on its path page. While editing, a month picker moves it.
function GoalRow({ unit, editing, months, onPick }) {
  const [progress] = useProgress();
  const { update } = useQuestActions();
  const ref = useRef(null);
  const { task, item, path, done } = unit;
  const name = unit.kind === "item" ? item.name : task.name;

  const toggle = () => {
    const opts = { anchor: ref.current, accent: path.accent };
    if (unit.kind === "item") {
      const value = progress[task.id];
      update(task, { items: value?.items ?? [], checked: { ...(value?.checked ?? {}), [item.id]: !done } }, opts);
    } else {
      update(task, !done, opts);
    }
  };

  return (
    <li className="flex items-start gap-1.5">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={toggle}
        className={`min-w-0 flex-1 flex items-start gap-3 px-3 py-2.5 rounded-xl text-left border-2 transition-colors ${
          done ? "border-transparent bg-(--accent)/12" : "border-transparent hover:border-edge hover:bg-panel-hi"
        }`}
      >
        <span ref={ref} className="shrink-0 pt-px">
          <CheckMark state={done ? "on" : "off"} size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block text-[15px] font-semibold leading-snug break-words ${
              done ? "text-ink-3 line-through decoration-2 decoration-(--accent)" : "text-ink"
            }`}
          >
            {name}
          </span>
          {(unit.kind === "item" || unit.picked) && (
            <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
              <PickTag unit={unit} />
              {unit.kind === "item" && <span className="truncate">from {task.name}</span>}
            </span>
          )}
        </span>
      </button>
      {editing && (
        <span className="pt-1.5">
          <MonthSelect
            value={unit.picked ? unit.month : ""}
            current={unit.month}
            months={months}
            onChange={(m) => onPick([unit.key], m, name, unit.spotKey)}
            label={`Month for ${name}`}
          />
        </span>
      )}
    </li>
  );
}

// A checklist that still needs items added (e.g. 60 YouTube essays, none
// listed yet): shown as "N × name", with a link to the path.
function SlotRow({ row, editing, months, onPick }) {
  const label = `${row.count} × ${row.task.name}`;
  return (
    <li className="flex items-start gap-1.5">
      <Link
        to={`/${row.path.id}?highlight=${encodeURIComponent(row.task.id)}`}
        className="min-w-0 flex-1 flex items-center gap-3 px-3 py-2.5 rounded-xl border-2 border-dashed border-ink-3/50 hover:border-edge hover:bg-panel-hi transition-colors"
      >
        <span className="shrink-0 grid place-items-center w-[22px] h-[22px] rounded-[8px] border-[2.5px] border-dashed border-ink-3/50 text-ink-3">
          <Plus className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-ink">{label}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
            <PickTag unit={row} />
            Add them to the checklist as you go
          </span>
        </span>
      </Link>
      {editing && (
        <span className="pt-1.5">
          <MonthSelect
            value={row.picked ? row.month : ""}
            current={row.month}
            months={months}
            onChange={(m) => onPick(row.keys, m, label)}
            label={`Month for ${label}`}
          />
        </span>
      )}
    </li>
  );
}

// Pick goals from other months (or the automatic plan) to do in `month`.
function AddGoalsModal({ month, months, onAdd, onClose }) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState({}); // candidate key → count (slots) or 1
  const title = long(month.key);

  // Every open goal that sits in another month; empty checklist spots of one
  // checklist collapse into a single entry with a count.
  const candidates = useMemo(() => {
    const out = [];
    const slots = new Map();
    for (const m of months) {
      if (m.key === month.key) continue;
      for (const u of m.units) {
        if (u.done) continue;
        if (u.kind === "slot") {
          let entry = slots.get(u.task.id);
          if (!entry) {
            entry = { key: `slots:${u.task.id}`, slot: true, task: u.task, path: u.path, keys: [], months: new Set() };
            slots.set(u.task.id, entry);
            out.push(entry);
          }
          entry.keys.push(u.key);
          entry.months.add(m.key);
        } else {
          out.push({ key: u.key, unit: u, task: u.task, path: u.path, keys: [u.key], months: new Set([m.key]) });
        }
      }
    }
    return out;
  }, [months, month.key]);

  const nameOf = (c) => (c.slot ? `${c.task.name} (spots to fill)` : c.unit.kind === "item" ? c.unit.item.name : c.task.name);
  const q = query.trim().toLowerCase();
  const shown = q
    ? candidates.filter((c) => nameOf(c).toLowerCase().includes(q) || c.task.name.toLowerCase().includes(q))
    : candidates;

  const groups = [];
  const byPath = new Map();
  for (const c of shown) {
    if (!byPath.has(c.path.id)) {
      const g = { path: c.path, list: [] };
      byPath.set(c.path.id, g);
      groups.push(g);
    }
    byPath.get(c.path.id).list.push(c);
  }

  const count = Object.values(chosen).reduce((n, k) => n + k, 0);
  const setCount = (c, n) =>
    setChosen((prev) => {
      const next = { ...prev };
      if (n > 0) next[c.key] = Math.min(n, c.keys.length);
      else delete next[c.key];
      return next;
    });

  const submit = () => {
    const keys = [];
    for (const c of candidates) {
      const n = chosen[c.key];
      if (n) keys.push(...c.keys.slice(0, n));
    }
    if (keys.length) onAdd(keys);
  };

  return (
    <Modal
      open
      onClose={onClose}
      accent="#ffbe0b"
      icon={Plus}
      size="lg"
      title={`Add goals to ${title}`}
      description="Pick what you want to get done this month. It moves here and stays until you change it."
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
            type="button"
            disabled={count === 0}
            onClick={submit}
            className="h-11 px-5 rounded-xl font-display text-sm font-bold tracking-wide bg-[#ffbe0b] text-onfill toon-btn hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            {count === 0 ? "Add goals" : `Add ${count} goal${count === 1 ? "" : "s"}`}
          </button>
        </>
      }
    >
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3 pointer-events-none" aria-hidden="true" />
        <input
          data-autofocus
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search books, movies, quests…"
          aria-label="Search goals"
          className="w-full h-11 rounded-xl border-2 border-edge bg-void/70 pl-10 pr-3 text-sm text-ink placeholder:text-ink-3/80 focus:outline-none focus:border-[#ffbe0b]/70"
        />
      </div>

      <div className="mt-3 flex flex-col gap-3 max-h-[min(52vh,520px)] overflow-y-auto overscroll-contain pr-1 -mr-1">
        {groups.length === 0 && (
          <p className="rounded-xl border-2 border-dashed border-ink-3/50 p-4 text-sm text-ink-3 text-center">
            {candidates.length === 0 ? "Every open goal is already in this month." : `Nothing matches “${query}”.`}
          </p>
        )}
        {groups.map(({ path, list }) => (
          <section key={path.id} style={{ "--accent": path.accent }} aria-label={path.category.name}>
            <p className="flex items-center gap-2 px-1 pb-1.5 font-display text-sm font-bold text-ink">
              <span className="grid place-items-center w-6 h-6 rounded-lg bg-(--accent) toon-chip text-onfill">
                <PathIcon id={path.id} className="w-3.5 h-3.5" />
              </span>
              {path.category.name}
            </p>
            <ul className="flex flex-col gap-1">
              {list.map((c) => {
                const n = chosen[c.key] ?? 0;
                const where = [...c.months].map(short).join(", ");
                const sub = c.slot ? `${c.keys.length} open · now ${where}` : `${c.unit.kind === "item" ? `${c.task.name} · ` : ""}now ${where}`;
                if (c.slot) {
                  return (
                    <li key={c.key} className="flex items-center gap-3 rounded-xl border-2 border-dashed border-ink-3/50 px-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink leading-snug">{nameOf(c)}</span>
                        <span className="block text-xs text-ink-3 truncate">{sub}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`One fewer ${c.task.name}`}
                          disabled={n === 0}
                          onClick={() => setCount(c, n - 1)}
                          className="grid place-items-center w-8 h-8 rounded-lg bg-panel toon-btn disabled:opacity-40"
                        >
                          <Minus className="w-4 h-4" strokeWidth={3} />
                        </button>
                        <span className="w-6 text-center font-mono font-bold text-ink tabular" aria-live="polite">
                          {n}
                        </span>
                        <button
                          type="button"
                          aria-label={`One more ${c.task.name}`}
                          disabled={n >= c.keys.length}
                          onClick={() => setCount(c, n + 1)}
                          className="grid place-items-center w-8 h-8 rounded-lg bg-panel toon-btn disabled:opacity-40"
                        >
                          <Plus className="w-4 h-4" strokeWidth={3} />
                        </button>
                      </span>
                    </li>
                  );
                }
                return (
                  <li key={c.key}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={n > 0}
                      onClick={() => setCount(c, n > 0 ? 0 : 1)}
                      className={`w-full flex items-start gap-3 rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                        n > 0 ? "border-edge bg-(--accent)/15" : "border-transparent hover:border-edge hover:bg-panel-hi"
                      }`}
                    >
                      <span className="pt-px">
                        <CheckMark state={n > 0 ? "on" : "off"} size={20} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink leading-snug break-words">{nameOf(c)}</span>
                        <span className="block text-xs text-ink-3 truncate">{sub}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}

function MonthCard({ month, open, onToggle, editing, months, onPick, onAdd }) {
  const groups = groupMonth(month.units);
  const left = month.open;
  const pct = month.total ? month.done / month.total : 0;
  const title = monthLabel(month.key);
  const accent = month.current ? "#ffbe0b" : "#5b6cff";
  const picked = month.units.filter((u) => u.picked).length;

  return (
    <Panel as="article" accent={accent} brackets={month.current && left === 0 && month.total > 0} edge={month.current} className="p-0" aria-label={title}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-center gap-3 sm:gap-4 p-4 sm:p-5 text-left"
      >
        <span className="shrink-0 grid place-items-center w-14 h-14 rounded-2xl bg-(--accent) toon-chip shadow-[3px_3px_0_#07051a] text-onfill">
          <span className="text-center leading-none">
            <span className="block font-brand text-[19px] pt-1">{short(month.key).toUpperCase()}</span>
            <span className="block font-display text-[11px] font-bold">{month.key.slice(0, 4)}</span>
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-display text-lg sm:text-xl font-bold text-ink leading-tight">{title}</span>
            {month.current && (
              <span className="inline-flex items-center h-6 px-2 rounded-full border-2 border-edge bg-[#ff5a5f] text-white font-display text-[11px] font-bold uppercase tracking-wide">
                This month
              </span>
            )}
            {picked > 0 && (
              <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full border-2 border-edge bg-panel-hi text-[#ffd76a] font-display text-[11px] font-bold">
                <Pin className="w-3 h-3 rotate-45" aria-hidden="true" />
                {picked} picked
              </span>
            )}
          </span>
          <span className="block mt-0.5 text-sm text-ink-3">
            {month.total === 0
              ? "Nothing planned"
              : left === 0
                ? `All ${month.total} goals done!`
                : `${left} of ${month.total} goals left · ~${fmt(perWeek(left, month.days))} a week · ${month.days} day${month.days === 1 ? "" : "s"}${month.current ? " left" : ""}`}
          </span>
          <ProgressBar value={pct} height={6} className="mt-2.5" label={`${title}: ${month.done} of ${month.total} done`} />
        </span>
        <ChevronDown
          className={`w-6 h-6 shrink-0 text-ink transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          strokeWidth={2.6}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="px-3 sm:px-5 pb-4 sm:pb-5 flex flex-col gap-3">
          {editing && (
            <button
              type="button"
              onClick={onAdd}
              className="self-start inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ffbe0b] text-onfill font-display text-sm font-bold toon-btn"
            >
              <Plus className="w-4 h-4" strokeWidth={2.75} aria-hidden="true" />
              Add goals to {long(month.key)}
            </button>
          )}
          {groups.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-ink-3/50 p-4 text-sm text-ink-3 text-center">
              Nothing planned for {long(month.key)} yet.{" "}
              {!editing && "Tap Edit plan to add goals."}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 items-start">
              {groups.map(({ path, rows }) => {
                const done = rows.filter((r) => r.done).length;
                const count = rows.reduce((n, r) => n + (r.kind === "slot" ? r.count : 1), 0);
                return (
                  <section
                    key={path.id}
                    style={{ "--accent": path.accent }}
                    className={`min-w-0 rounded-2xl border-[2.5px] border-edge bg-abyss p-2 ${editing ? "md:col-span-2" : ""}`}
                    aria-label={`${path.category.name} goals for ${title}`}
                  >
                    <div className="flex items-center gap-2 px-1.5 pt-1 pb-2">
                      <span className="grid place-items-center w-8 h-8 rounded-xl bg-(--accent) toon-chip text-onfill shrink-0">
                        <PathIcon id={path.id} className="w-4 h-4" />
                      </span>
                      <Link to={`/${path.id}`} className="font-display text-[15px] font-bold text-ink hover:underline decoration-2">
                        {path.category.name}
                      </Link>
                      <span className="ml-auto font-mono text-sm font-semibold text-ink-3 tabular">
                        {done}/{count}
                      </span>
                    </div>
                    <ul className="flex flex-col gap-0.5">
                      {rows.map((r) =>
                        r.kind === "slot" ? (
                          <SlotRow key={r.key} row={r} editing={editing} months={months} onPick={onPick} />
                        ) : (
                          <GoalRow key={r.key} unit={r} editing={editing} months={months} onPick={onPick} />
                        )
                      )}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

// Goals for each month until the deadline. You choose what goes where (Edit
// plan); whatever you haven't placed is spread automatically so everything
// still open is done by the deadline (see data/plan.js for the math).
export default function MonthlyGoals() {
  const { months, totals, pick, clearPicks } = useMonthPlan();
  const toast = useToast();
  const [openKey, setOpenKey] = useState(() => months[0]?.key);
  const [showHow, setShowHow] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(null); // month key
  const [confirmClear, setConfirmClear] = useState(false);
  const totalDays = months.reduce((n, m) => n + m.days, 0);
  const pickedCount = months.reduce((n, m) => n + m.units.filter((u) => u.picked).length, 0);

  // `spotKey`: the filled checklist spot this goal took its month from; any
  // new choice replaces that one.
  const onPick = (keys, month, name, spotKey) => {
    pick(keys, month);
    if (spotKey) pick([spotKey], "");
    toast({
      message: month ? `${name} → ${long(month)}` : `${name} is back on the automatic plan`,
      icon: month ? Pin : RotateCcw,
      accent: "#ffbe0b",
    });
  };

  const addMonth = months.find((m) => m.key === adding);

  return (
    <section aria-labelledby="monthly-title" className="flex flex-col gap-4">
      <Panel accent="#9b5cff" className="p-4 sm:p-6">
        <PanelTitle
          id="monthly-title"
          icon={CalendarRange}
          right={
            <button
              type="button"
              onClick={() => {
                setEditing((v) => !v);
                if (!editing && !openKey) setOpenKey(months[0]?.key);
              }}
              aria-pressed={editing}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl font-display text-sm font-bold toon-btn ${
                editing ? "bg-[#2ec27e] text-onfill" : "bg-panel text-ink"
              }`}
            >
              {editing ? <Check className="w-4 h-4" strokeWidth={3} aria-hidden="true" /> : <Pencil className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />}
              {editing ? "Done" : "Edit plan"}
            </button>
          }
        >
          Monthly goals
        </PanelTitle>

        <p className="mt-3 font-display text-xl sm:text-2xl font-bold text-ink leading-snug">
          {totals.open} goals left · {months.length} months · done by {DEADLINE}
        </p>
        <p className="mt-1 text-sm text-ink-2">
          About <span className="font-bold text-ink">{fmt(perWeek(totals.open, totalDays))} goals a week</span>.{" "}
          {pickedCount > 0
            ? `${pickedCount} placed by you, the rest spread automatically.`
            : "Spread automatically for now: tap Edit plan to choose your own."}
        </p>

        {editing && (
          <div className="mt-4 rounded-2xl border-2 border-edge bg-[#ffbe0b]/10 p-3.5 text-sm text-ink-2 leading-relaxed">
            <p>
              <span className="font-bold text-ink">You're planning.</span> Open a month and use{" "}
              <span className="font-bold text-ink">Add goals</span> to pull in what you want to finish then, or change
              the month next to any goal. Your picks are saved and synced, and they stay put until you change them.
              &ldquo;Auto&rdquo; hands a goal back to the automatic plan.
            </p>
            {pickedCount > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="mt-2.5 inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-panel text-ink font-display text-sm font-bold toon-btn"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                Clear all my picks
              </button>
            )}
          </div>
        )}

        <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar pb-1.5 pr-1">
          {months.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setOpenKey(m.key);
                document.getElementById(`month-${m.key}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className={`shrink-0 w-[76px] rounded-2xl px-2 py-2 text-center toon-btn ${
                m.current ? "bg-[#ffbe0b] [&_span]:!text-onfill" : openKey === m.key ? "bg-panel-hi" : "bg-panel"
              }`}
            >
              <span className="block font-display text-sm font-bold text-ink">{short(m.key)}</span>
              <span className="block font-mono text-xs font-semibold text-ink-2 tabular">
                {m.done}/{m.total}
              </span>
              <span className="mt-1 block h-2 rounded-full border-[1.5px] border-edge bg-abyss overflow-hidden">
                <span className="block h-full bg-[#2ec27e]" style={{ width: `${m.total ? (m.done / m.total) * 100 : 0}%` }} />
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowHow((v) => !v)}
          aria-expanded={showHow}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"
        >
          <Info className="w-4 h-4" aria-hidden="true" />
          How is this worked out?
          <ChevronDown className={`w-4 h-4 transition-transform ${showHow ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        {showHow && (
          <ul className="mt-2 flex flex-col gap-1.5 rounded-2xl border-2 border-dashed border-ink-3/50 bg-abyss p-3.5 text-sm text-ink-2 leading-relaxed list-disc pl-8">
            <li>
              You decide first: goals you put in a month (Edit plan) stay there until you move them. If one is still
              open when its month ends, it carries into the current month.
            </li>
            <li>
              Every other open one-time goal is spread automatically: single quests, each item of a checklist (each
              book, movie, game…) and checklist spots still waiting for an item. Daily habits live in the list above.
            </li>
            <li>
              Each month gets a share of that work equal to its share of the {totalDays} days left, and each list is
              spread evenly and in order: 20 movies over 7 months is about 3 a month, and the 1st book comes before the
              2nd. Items that name a month (&ldquo;January - 3600€&rdquo;) go in that month.
            </li>
            <li>
              Milestones that can only be ticked at the end (finishing university, the full-time job, the physique
              goal…) and the car sit in the final month.
            </li>
            <li>
              The automatic part stays fixed for the month, so ticking goals off never shuffles the rest. When a new
              month starts, whatever is still open and not placed by you is spread again.
            </li>
          </ul>
        )}
      </Panel>

      {months.map((m) => (
        <div key={m.key} id={`month-${m.key}`} className="scroll-mt-20 lg:scroll-mt-8">
          <MonthCard
            month={m}
            open={openKey === m.key}
            onToggle={() => setOpenKey((k) => (k === m.key ? null : m.key))}
            editing={editing}
            months={months}
            onPick={onPick}
            onAdd={() => setAdding(m.key)}
          />
        </div>
      ))}

      {addMonth && (
        <AddGoalsModal
          month={addMonth}
          months={months}
          onClose={() => setAdding(null)}
          onAdd={(keys) => {
            pick(keys, addMonth.key);
            setAdding(null);
            setOpenKey(addMonth.key);
            toast({
              title: `Added to ${long(addMonth.key)}`,
              message: `${keys.length} goal${keys.length === 1 ? "" : "s"} · stays until you change it`,
              icon: Pin,
              accent: "#ffbe0b",
            });
          }}
        />
      )}

      <ConfirmModal
        open={confirmClear}
        title="Clear all your picks?"
        confirmLabel="Clear picks"
        message={`The ${pickedCount} goal${pickedCount === 1 ? "" : "s"} you placed go back to the automatic plan.`}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          clearPicks();
          toast({ message: "All goals are back on the automatic plan", icon: RotateCcw, accent: "#9b5cff" });
        }}
      />
    </section>
  );
}
