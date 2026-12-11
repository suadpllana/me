import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarRange, ChevronDown, Info, Plus, RefreshCw } from "lucide-react";
import { useMonthPlan } from "../../hooks/useMonthPlan";
import { useProgress } from "../../hooks/useLocalStorage";
import { useQuestActions } from "../../hooks/useQuestActions";
import { useToast } from "../feedback/toast-context";
import { groupMonth, monthLabel } from "../../data/plan";
import { DEADLINE_DATE } from "../../data/tasks";
import Panel, { PanelTitle } from "../ui/Panel";
import PathIcon from "../ui/PathIcon";
import CheckMark from "../ui/CheckMark";
import { ProgressBar } from "../ui/Progress";

const perWeek = (n, days) => (days > 0 ? n / (days / 7) : n);
const DEADLINE = new Date(DEADLINE_DATE).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const fmt = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);

// One goal: a single quest or one checklist item. Ticking it here is the same
// as ticking it on its path page.
function GoalRow({ unit }) {
  const [progress] = useProgress();
  const { update } = useQuestActions();
  const ref = useRef(null);
  const { task, item, path, done } = unit;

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
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={toggle}
        className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left border-2 transition-colors ${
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
            {unit.kind === "item" ? item.name : task.name}
          </span>
          {unit.kind === "item" && <span className="block mt-0.5 text-xs text-ink-3 truncate">from {task.name}</span>}
        </span>
      </button>
    </li>
  );
}

// A checklist that still needs items added (e.g. 60 YouTube essays, none
// listed yet): shown as "N to add & finish", with a link to the path.
function SlotRow({ row }) {
  return (
    <li>
      <Link
        to={`/${row.path.id}?highlight=${encodeURIComponent(row.task.id)}`}
        className="flex items-center gap-3 px-3 py-2.5 rounded-xl border-2 border-dashed border-ink-3/50 hover:border-edge hover:bg-panel-hi transition-colors"
      >
        <span className="shrink-0 grid place-items-center w-[22px] h-[22px] rounded-[8px] border-[2.5px] border-dashed border-ink-3/50 text-ink-3">
          <Plus className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-ink">
            {row.count} × {row.task.name}
          </span>
          <span className="block mt-0.5 text-xs text-ink-3">Add them to the checklist as you go</span>
        </span>
      </Link>
    </li>
  );
}

function MonthCard({ month, open, onToggle }) {
  const groups = groupMonth(month.units);
  const left = month.open;
  const pct = month.total ? month.done / month.total : 0;
  const title = monthLabel(month.key);
  const accent = month.current ? "#ffbe0b" : "#5b6cff";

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
            <span className="block font-brand text-[19px] pt-1">{monthLabel(month.key, { month: "short" }).toUpperCase()}</span>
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
        <div className="px-3 sm:px-5 pb-4 sm:pb-5 grid gap-3 md:grid-cols-2 items-start">
          {groups.map(({ path, rows }) => {
            const done = rows.filter((r) => r.done).length;
            const count = rows.reduce((n, r) => n + (r.kind === "slot" ? r.count : 1), 0);
            return (
              <section
                key={path.id}
                style={{ "--accent": path.accent }}
                className="rounded-2xl border-[2.5px] border-edge bg-abyss p-2"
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
                  {rows.map((r) => (r.kind === "slot" ? <SlotRow key={r.key} row={r} /> : <GoalRow key={r.key} unit={r} />))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

// Suggested goals for each month until the deadline, worked out so that
// everything still open is done by then (see data/plan.js for the math).
export default function MonthlyGoals() {
  const { months, totals, replan } = useMonthPlan();
  const toast = useToast();
  const [openKey, setOpenKey] = useState(() => months[0]?.key);
  const [showHow, setShowHow] = useState(false);
  const totalDays = months.reduce((n, m) => n + m.days, 0);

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
                replan();
                toast({ message: "Plan refreshed from what's still open", icon: RefreshCw, accent: "#9b5cff" });
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-panel text-ink font-display text-sm font-bold toon-btn"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
              Re-plan
            </button>
          }
        >
          Monthly goals
        </PanelTitle>

        <p className="mt-3 font-display text-xl sm:text-2xl font-bold text-ink leading-snug">
          {totals.open} goals left · {months.length} months · done by {DEADLINE}
        </p>
        <p className="mt-1 text-sm text-ink-2">
          About <span className="font-bold text-ink">{fmt(perWeek(totals.open, totalDays))} goals a week</span>, mixed
          from every path, so each month has a bit of everything.
        </p>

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
              <span className="block font-display text-sm font-bold text-ink">
                {monthLabel(m.key, { month: "short" })}
              </span>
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
              Every open one-time goal is counted: single quests, each item of a checklist (each book, movie, game…)
              and checklist spots still waiting for an item. Daily habits live in the list above instead.
            </li>
            <li>
              Each month gets a share of the work equal to its share of the {totalDays} days left. This month only
              counts the days from today; June runs up to the deadline.
            </li>
            <li>
              Each list is spread evenly and in order: 20 movies over 7 months is about 3 a month, 8 books about 1 a
              month, and the 1st book comes before the 2nd.
            </li>
            <li>
              Milestones that can only be ticked at the end (finishing university, the full-time job, the physique
              goal…) and the car sit in the final month.
            </li>
            <li>
              The plan stays fixed for the month, so ticking goals off never shuffles the rest. When a new month
              starts, whatever is still open is spread again over the months left. Re-plan does that now.
            </li>
          </ul>
        )}
      </Panel>

      {months.map((m) => (
        <div key={m.key} id={`month-${m.key}`} className="scroll-mt-20 lg:scroll-mt-8">
          <MonthCard month={m} open={openKey === m.key} onToggle={() => setOpenKey((k) => (k === m.key ? null : m.key))} />
        </div>
      ))}
    </section>
  );
}
