import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CalendarRange, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CalendarClock, Clock4, List, FolderKanban, Hourglass, Inbox, Lock, Plus, Users } from "lucide-react";
import { Button, Card, EmptyState, Skeleton } from "./components";
import { useMeQuery, useMyTasksQuery, usePersonalQuery } from "./api/hooks";
import { cn, colorFor, hueFor, isSameDay, pageMotion } from "./lib";
import type { Task } from "./types";
import { TaskSection, useTaskDialogs } from "./task-list";

/** Opens the global new-task dialog, optionally on a given day. */
export const newTask = (due?: Date) => window.dispatchEvent(new CustomEvent("open-new-task", { detail: { due } }));

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: ReactNode; badge?: number }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-xl bg-stone-200/60 p-1 text-sm dark:bg-neutral-800">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition",
            value === o.value ? "bg-white font-medium text-stone-900 shadow-sm dark:bg-neutral-700 dark:text-white" : "text-stone-600 hover:text-stone-900 dark:text-neutral-400 dark:hover:text-neutral-100",
          )}
        >
          {o.icon}
          {o.label}
          {!!o.badge && (
            <span className="rounded-full bg-stone-300/70 px-1.5 text-[11px] leading-[18px] font-medium tabular-nums text-stone-600 dark:bg-neutral-600 dark:text-neutral-200">
              {o.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Tasks split into "personal" (private list) and "project" (shared work). */
function useSplitTasks() {
  const me = useMeQuery();
  const personal = usePersonalQuery();
  const query = useMyTasksQuery(false);
  const pid = personal.data?.groupId;
  return useMemo(() => {
    const all = query.data ?? [];
    const isMine = (t: Task) => t.assignees?.some((a) => a.id === me.data?.id);
    return {
      isPending: query.isPending || personal.isPending,
      personal: all.filter((t) => t.groupId === pid),
      projectMine: all.filter((t) => t.groupId !== pid && isMine(t)),
      projectAll: all.filter((t) => t.groupId !== pid),
    };
  }, [query.data, query.isPending, personal.isPending, pid, me.data?.id]);
}

function greetingKey(hour: number) {
  if (hour < 5) return "home.night";
  if (hour < 12) return "home.morning";
  if (hour < 18) return "home.day";
  return "home.evening";
}

type Tab = "all" | "personal" | "projects";

export function MyTasksPage() {
  const { t, i18n } = useTranslation();
  const me = useMeQuery();
  const split = useSplitTasks();
  const [tab, setTab] = useState<Tab>("all");
  const [everyone, setEveryone] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const { open, recreate, dialogs } = useTaskDialogs();
  const now = new Date();
  const todayLabel = new Intl.DateTimeFormat(i18n.language, { weekday: "long", day: "numeric", month: "long" }).format(now);

  const source = tab === "personal" ? split.personal : tab === "projects" ? (everyone ? split.projectAll : split.projectMine) : [...split.personal, ...split.projectMine];
  const buckets = useMemo(() => {
    const active = source.filter((task) => task.status !== "Done").sort((a, b) => Date.parse(a.dueDate) - Date.parse(b.dueDate));
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const endOfWeek = new Date(endOfToday);
    endOfWeek.setDate(endOfWeek.getDate() + 7);
    const due = (task: Task) => new Date(task.dueDate);
    return {
      overdue: active.filter((task) => task.isOverdue),
      today: active.filter((task) => !task.isOverdue && due(task) <= endOfToday),
      week: active.filter((task) => due(task) > endOfToday && due(task) <= endOfWeek),
      later: active.filter((task) => due(task) > endOfWeek),
      // Most recent first: what was just finished is what people look for.
      done: source.filter((task) => task.status === "Done").sort((a, b) => Date.parse(b.dueDate) - Date.parse(a.dueDate)),
    };
  }, [source]);
  const row = { onOpen: open, onRecreate: recreate, showProject: true };
  const activeCount = buckets.overdue.length + buckets.today.length + buckets.week.length + buckets.later.length;
  const othersActive = split.projectAll.filter((task) => task.status !== "Done").length - split.projectMine.filter((task) => task.status !== "Done").length;

  return (
    <motion.div {...pageMotion}>
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-stone-500 dark:text-neutral-400">{todayLabel.charAt(0).toUpperCase() + todayLabel.slice(1)}</p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">{t(greetingKey(now.getHours()), { name: me.data?.username })}</h1>
        </div>
        <Button data-tour="newTask" onClick={() => newTask()} icon={<Plus size={16} />}>
          {t("task.new")}
        </Button>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div data-tour="tabs">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: t("home.tabAll") },
            { value: "personal", label: t("home.tabPersonal"), icon: <Lock size={13} /> },
            { value: "projects", label: t("home.tabProjects"), icon: <FolderKanban size={13} /> },
          ]}
        />
        </div>
        {tab === "projects" && (
          <Segmented<"mine" | "team">
            value={everyone ? "team" : "mine"}
            onChange={(v) => setEveryone(v === "team")}
            options={[
              { value: "mine", label: t("home.scopeMine") },
              { value: "team", label: t("home.scopeTeam"), icon: <Users size={13} />, badge: everyone ? 0 : othersActive },
            ]}
          />
        )}
      </div>

      <p className="mb-6 text-sm text-stone-500 dark:text-neutral-400">
        {t(`home.hint_${tab}`)}
        {" · "}
        <span className="text-stone-700 dark:text-neutral-300">{t("home.activeCount", { count: activeCount })}</span>
        {buckets.overdue.length > 0 && <span className="text-red-600 dark:text-red-400"> · {t("home.overdueCount", { count: buckets.overdue.length })}</span>}
        {/* Says the switch worked even when teammates have nothing open. */}
        {tab === "projects" && everyone && activeCount > 0 && othersActive === 0 && <span> · {t("home.teamNothingMore")}</span>}
      </p>

      {split.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[74px] rounded-xl" />
          ))}
        </div>
      ) : !activeCount ? (
        <EmptyState
          icon={<Inbox size={22} />}
          title={t(`home.empty_${tab}_title`)}
          text={t(`home.empty_${tab}_text`)}
          action={
            <div className="flex flex-col items-center gap-3">
              <Button onClick={() => newTask()} icon={<Plus size={16} />}>
                {t("task.new")}
              </Button>
              {/* Teammates' tasks hide behind "Whole team": say they exist instead of showing a bare "empty". */}
              {tab !== "personal" && !everyone && othersActive > 0 && (
                <button
                  onClick={() => {
                    setTab("projects");
                    setEveryone(true);
                  }}
                  className="text-sm text-stone-500 underline-offset-4 hover:text-stone-900 hover:underline dark:text-neutral-400 dark:hover:text-neutral-100"
                >
                  {t("home.teamHasTasks", { count: othersActive })}
                </button>
              )}
            </div>
          }
        />
      ) : (
        <div className="space-y-8">
          <TaskSection title={t("home.overdue")} icon={<AlertCircle size={15} className="text-red-500" />} tone="red" tasks={buckets.overdue} {...row} />
          <TaskSection title={t("home.today")} icon={<Clock4 size={15} className="text-stone-500" />} tasks={buckets.today} {...row} />
          <TaskSection title={t("home.week")} icon={<CalendarRange size={15} className="text-stone-500" />} tasks={buckets.week} {...row} />
          <TaskSection title={t("home.later")} icon={<Hourglass size={15} className="text-stone-400" />} tasks={buckets.later} {...row} />
        </div>
      )}
      {buckets.done.length > 0 && (
        <div className="mt-8">
          <button
            onClick={() => setShowDone((v) => !v)}
            aria-expanded={showDone}
            className="mx-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-800 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <ChevronDown size={14} className={cn("transition", showDone && "rotate-180")} />
            {showDone ? t("home.hideDone") : t("home.showDone", { count: buckets.done.length })}
          </button>
          <AnimatePresence initial={false}>
            {showDone && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="pt-4">
                  <TaskSection title={t("home.done")} icon={<CheckCircle2 size={15} className="text-emerald-500" />} tasks={buckets.done} {...row} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      {dialogs}
    </motion.div>
  );
}

// ---------- calendar ----------

/** Monday-first grid covering the whole month (5 or 6 weeks). */
function monthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  const start = new Date(first);
  start.setDate(first.getDate() - offset);
  return Array.from({ length: cells }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

const VIEW_KEY = "calendar_day_view";
const HOUR_PX = 44;

/** Overlapping tasks share the width, like a day view in a calendar app. Blocks are drawn one hour long. */
function layoutDay(tasks: Task[]) {
  const start = (t: Task) => { const d = new Date(t.dueDate); return d.getHours() * 60 + d.getMinutes(); };
  const placed: { task: Task; top: number; lane: number; lanes: number }[] = [];
  let cluster: typeof placed = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];
  const close = () => cluster.forEach((p) => (p.lanes = laneEnds.length));
  for (const task of [...tasks].sort((a, b) => start(a) - start(b))) {
    const s = start(task);
    if (s >= clusterEnd) {
      close();
      cluster = [];
      laneEnds = [];
    }
    let lane = laneEnds.findIndex((end) => end <= s);
    if (lane === -1) lane = laneEnds.push(0) - 1;
    laneEnds[lane] = s + 60;
    clusterEnd = Math.max(clusterEnd, s + 60);
    const item = { task, top: s, lane, lanes: 1 };
    cluster.push(item);
    placed.push(item);
  }
  close();
  return placed;
}

function DayTimeline({ day, tasks, onOpen }: { day: Date; tasks: Task[]; onOpen: (t: Task) => void }) {
  const { t, i18n } = useTranslation();
  const scroller = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const isToday = isSameDay(day, now);
  const placed = layoutDay(tasks);
  const fmtTime = (d: Date) => new Intl.DateTimeFormat(i18n.language, { hour: "2-digit", minute: "2-digit" }).format(d);
  // Open at the current hour today, otherwise at the first task (or the morning), with an hour of context above.
  useEffect(() => {
    const anchor = isToday ? now.getHours() * 60 : placed[0]?.top ?? 9 * 60;
    if (scroller.current) scroller.current.scrollTop = Math.max(0, ((anchor - 60) / 60) * HOUR_PX);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day.toDateString()]);
  const createAt = (hour: number) => {
    const due = new Date(day);
    due.setHours(hour, 0, 0, 0);
    newTask(due);
  };
  return (
    <div ref={scroller} className="relative mt-4 max-h-[440px] overflow-y-auto overscroll-contain rounded-lg border border-stone-200/80 dark:border-neutral-800">
      <div className="relative" style={{ height: 24 * HOUR_PX }}>
        {Array.from({ length: 24 }, (_, h) => (
          <button
            key={h}
            onClick={() => createAt(h)}
            title={t("calendar.addAt", { time: `${String(h).padStart(2, "0")}:00` })}
            className="group absolute inset-x-0 flex border-t border-stone-100 text-left first:border-t-0 hover:bg-stone-50 dark:border-neutral-800/80 dark:hover:bg-neutral-800/40"
            style={{ top: h * HOUR_PX, height: HOUR_PX }}
          >
            <span className="w-11 shrink-0 -translate-y-2 pr-2 text-right text-[10px] tabular-nums text-stone-400 group-first:translate-y-0.5">
              {h > 0 && `${String(h).padStart(2, "0")}:00`}
            </span>
            <Plus size={13} className="mt-1 text-stone-300 opacity-0 transition group-hover:opacity-100" />
          </button>
        ))}
        {placed.map(({ task, top, lane, lanes }) => {
          const hue = hueFor(task.groupId ?? "");
          const done = task.status === "Done";
          return (
            <button
              key={task.id}
              onClick={() => onOpen(task)}
              className={cn(
                "absolute overflow-hidden rounded-md border-l-[3px] px-2 py-1 text-left text-xs leading-tight shadow-sm transition hover:brightness-95 dark:hover:brightness-110",
                done && "opacity-50",
              )}
              style={{
                top: (top / 60) * HOUR_PX + 1,
                height: HOUR_PX - 2,
                left: `calc(2.75rem + (100% - 2.75rem - 4px) * ${lane / lanes})`,
                width: `calc((100% - 2.75rem - 4px) / ${lanes} - 2px)`,
                background: `hsl(${hue} 55% 52% / 0.16)`,
                borderColor: `hsl(${hue} 45% 48%)`,
              }}
            >
              <span className={cn("block truncate font-semibold text-stone-800 dark:text-neutral-100", done && "line-through")}>{task.title ?? t("task.noTitle")}</span>
              <span className={cn("block truncate", task.isOverdue ? "text-red-600 dark:text-red-400" : "text-stone-500 dark:text-neutral-400")}>{fmtTime(new Date(task.dueDate))}</span>
            </button>
          );
        })}
        {isToday && (
          <div className="pointer-events-none absolute right-0 left-10 z-10 flex items-center" style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR_PX }}>
            <span className="-ml-1 h-2 w-2 rounded-full bg-red-500" />
            <span className="h-px flex-1 bg-red-500" />
          </div>
        )}
      </div>
    </div>
  );
}

export function CalendarPage() {
  const { t, i18n } = useTranslation();
  const split = useSplitTasks();
  const personalId = usePersonalQuery().data?.groupId;
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const [direction, setDirection] = useState(0);
  const { open, dialogs } = useTaskDialogs();
  // A display preference, so localStorage is fine here.
  const [view, setViewState] = useState<"list" | "day">(() => (localStorage.getItem(VIEW_KEY) === "day" ? "day" : "list"));
  const setView = (v: "list" | "day") => {
    localStorage.setItem(VIEW_KEY, v);
    setViewState(v);
  };

  const tasks = scope === "mine" ? [...split.personal, ...split.projectMine] : [...split.personal, ...split.projectAll];
  const days = monthGrid(month);
  const fmt = (o: Intl.DateTimeFormatOptions, d: Date) => new Intl.DateTimeFormat(i18n.language, o).format(d);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const weekdays = Array.from({ length: 7 }, (_, i) => fmt({ weekday: "short" }, new Date(2024, 0, 1 + i)));
  const tasksOn = (day: Date) => tasks.filter((x) => isSameDay(new Date(x.dueDate), day)).sort((a, b) => Date.parse(a.dueDate) - Date.parse(b.dueDate));
  const go = (delta: number) => {
    setDirection(delta);
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  };
  const goToday = () => {
    setDirection(today < month ? -1 : 1);
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelected(today);
  };
  const onCurrentMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  const dayTasks = tasksOn(selected);
  const newOnSelected = () => {
    const due = new Date(selected);
    due.setHours(18, 0, 0, 0);
    newTask(due);
  };

  return (
    <motion.div {...pageMotion}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1">
          <button onClick={() => go(-1)} aria-label={t("calendar.prev")} className="rounded-lg p-2 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-neutral-800 dark:hover:text-white">
            <ChevronLeft size={20} />
          </button>
          <h1 className="min-w-[210px] text-center text-[26px] font-semibold tracking-tight">{cap(fmt({ month: "long", year: "numeric" }, month))}</h1>
          <button onClick={() => go(1)} aria-label={t("calendar.next")} className="rounded-lg p-2 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-neutral-800 dark:hover:text-white">
            <ChevronRight size={20} />
          </button>
          {!onCurrentMonth && (
            <Button variant="secondary" className="ml-2 px-3 py-1.5" onClick={goToday}>
              {t("calendar.today")}
            </Button>
          )}
        </div>
        <Segmented
          value={scope}
          onChange={setScope}
          options={[
            { value: "mine", label: t("calendar.mine") },
            { value: "all", label: t("calendar.all") },
          ]}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-stone-200/80 text-center text-[11px] font-medium uppercase tracking-wider dark:border-neutral-800">
            {weekdays.map((day, i) => (
              <div key={day} className={cn("py-2.5", i >= 5 ? "text-red-500/80 dark:text-red-400/80" : "text-stone-500 dark:text-neutral-400")}>
                {day}
              </div>
            ))}
          </div>
          <div className="relative overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout" custom={direction}>
              <motion.div
                key={month.toISOString()}
                custom={direction}
                initial={{ opacity: 0, x: direction * 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -40 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="grid grid-cols-7"
              >
                {days.map((day, i) => {
                  const items = tasksOn(day);
                  const inMonth = day.getMonth() === month.getMonth();
                  const isToday = isSameDay(day, today);
                  const isSelected = isSameDay(day, selected);
                  return (
                    <button
                      key={i}
                      onClick={() => setSelected(day)}
                      className={cn(
                        "group relative flex min-h-[78px] flex-col border-b border-r border-stone-100 p-1.5 text-left transition sm:min-h-[104px] dark:border-neutral-800",
                        (i + 1) % 7 === 0 && "border-r-0",
                        isWeekend(day) && "bg-stone-50/80 dark:bg-neutral-950/40",
                        !inMonth && "opacity-45",
                        isSelected ? "bg-stone-100 ring-2 ring-inset ring-stone-900/70 dark:bg-neutral-800/70 dark:ring-white/60" : "hover:bg-stone-50 dark:hover:bg-neutral-800/40",
                      )}
                    >
                      <span
                        className={cn(
                          "mb-1 grid h-6 w-6 place-items-center self-end rounded-full text-xs tabular-nums",
                          isToday
                            ? "bg-stone-900 font-semibold text-white dark:bg-white dark:text-stone-900"
                            : isWeekend(day)
                              ? "text-red-500/90 dark:text-red-400/90"
                              : "text-stone-700 dark:text-neutral-300",
                        )}
                      >
                        {day.getDate()}
                      </span>
                      {/* Phones: colored dots; wider screens: task titles. */}
                      <div className="flex flex-wrap gap-1 sm:hidden">
                        {items.slice(0, 4).map((task) => (
                          <span key={task.id} className="h-1.5 w-1.5 rounded-full" style={{ background: task.isOverdue ? "#ef4444" : colorFor(task.groupId ?? "") }} />
                        ))}
                      </div>
                      <div className="hidden space-y-1 sm:block">
                        {items.slice(0, 2).map((task) => (
                          <span
                            key={task.id}
                            className={cn(
                              "flex items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-[11px] font-medium",
                              task.status === "Done" && "line-through opacity-50",
                              task.isOverdue ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300" : "bg-white text-stone-700 shadow-[0_0_0_1px_rgba(28,25,23,0.06)] dark:bg-neutral-800 dark:text-neutral-200",
                            )}
                          >
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: colorFor(task.groupId ?? "") }} />
                            <span className="truncate">{task.title}</span>
                          </span>
                        ))}
                        {items.length > 2 && <span className="block px-1.5 text-[11px] text-stone-500">{t("calendar.more", { count: items.length - 2 })}</span>}
                      </div>
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>

        <Card className="h-fit p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-stone-400">{isSameDay(selected, today) ? t("calendar.today") : cap(fmt({ weekday: "long" }, selected))}</p>
              <h2 className="mt-0.5 text-lg font-semibold">{fmt({ day: "numeric", month: "long" }, selected)}</h2>
            </div>
            <div className="flex rounded-lg bg-stone-100 p-0.5 dark:bg-neutral-800" role="group" aria-label={t("calendar.view")}>
              {(["list", "day"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  title={t(`calendar.view_${v}`)}
                  aria-label={t(`calendar.view_${v}`)}
                  className={cn(
                    "grid h-7 w-8 place-items-center rounded-md transition",
                    view === v ? "bg-white text-stone-900 shadow-sm dark:bg-neutral-600 dark:text-white" : "text-stone-400 hover:text-stone-700 dark:hover:text-neutral-200",
                  )}
                >
                  {v === "list" ? <List size={15} /> : <CalendarClock size={15} />}
                </button>
              ))}
            </div>
          </div>
          {view === "day" ? (
            <DayTimeline day={selected} tasks={dayTasks} onOpen={open} />
          ) : (
          <div className="mt-4 space-y-2">
            {dayTasks.length ? (
              dayTasks.map((task) => (
                <button
                  key={task.id}
                  onClick={() => open(task)}
                  className="flex w-full items-start gap-2.5 rounded-lg border border-stone-200/80 px-3 py-2 text-left transition hover:border-stone-300 hover:bg-stone-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50"
                >
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: colorFor(task.groupId ?? "") }} />
                  <span className="min-w-0">
                    <span className={cn("block truncate text-sm font-medium", task.status === "Done" && "line-through opacity-50")}>{task.title}</span>
                    <span className={cn("text-xs", task.isOverdue ? "text-red-600" : "text-stone-500 dark:text-neutral-400")}>
                      {fmt({ hour: "2-digit", minute: "2-digit" }, new Date(task.dueDate))}
                      {task.groupName && task.groupId !== personalId ? ` · ${task.groupName}` : ` · ${t("task.personal")}`}
                    </span>
                  </span>
                </button>
              ))
            ) : (
              <p className="py-3 text-sm text-stone-500 dark:text-neutral-400">{t("calendar.free")}</p>
            )}
          </div>
          )}
          <Button variant="secondary" className="mt-4 w-full" onClick={newOnSelected} icon={<Plus size={15} />}>
            {t("calendar.addOnDay")}
          </Button>
        </Card>
      </div>
      {dialogs}
    </motion.div>
  );
}
