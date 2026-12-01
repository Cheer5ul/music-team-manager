import { type ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { AlertCircle, CalendarClock, CalendarRange, ChevronLeft, ChevronRight, Clock4, Hourglass, Inbox, Plus, Sunrise, Timer } from "lucide-react";
import { Button, Card, EmptyState, Skeleton } from "./components";
import { useMeQuery, useMyTasksQuery } from "./api/hooks";
import { cn, colorFor, isSameDay, pageMotion } from "./lib";
import type { Task } from "./types";
import { TaskSection, useTaskDialogs } from "./task-list";

const newTask = () => window.dispatchEvent(new Event("open-new-task"));

function ScopeToggle({ mine, onChange }: { mine: boolean; onChange: (mine: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <div className="inline-flex rounded-xl bg-stone-200/60 p-1 text-sm dark:bg-neutral-800">
      {[true, false].map((value) => (
        <button
          key={String(value)}
          onClick={() => onChange(value)}
          className={cn(
            "rounded-lg px-3 py-1.5 transition",
            mine === value ? "bg-white font-medium shadow-sm dark:bg-neutral-700" : "text-stone-600 dark:text-neutral-400",
          )}
        >
          {value ? t("home.onlyMine") : t("home.allProjects")}
        </button>
      ))}
    </div>
  );
}

function StatCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <span className={cn("grid h-10 w-10 place-items-center rounded-xl", tone)}>{icon}</span>
      <div>
        <p className="text-2xl font-semibold tabular-nums leading-none">{value}</p>
        <p className="mt-1 text-xs text-stone-500 dark:text-neutral-400">{label}</p>
      </div>
    </Card>
  );
}

function greetingKey(hour: number) {
  if (hour < 5) return "home.night";
  if (hour < 12) return "home.morning";
  if (hour < 18) return "home.day";
  return "home.evening";
}

export function MyTasksPage() {
  const { t, i18n } = useTranslation();
  const me = useMeQuery();
  const [mine, setMine] = useState(true);
  const query = useMyTasksQuery(mine);
  const { open, recreate, dialogs } = useTaskDialogs();
  const now = new Date();

  const groups = useMemo(() => {
    const active = (query.data ?? []).filter((task) => task.status !== "Done");
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    const endOfWeek = new Date(endOfToday);
    endOfWeek.setDate(endOfWeek.getDate() + 7);
    const due = (task: Task) => new Date(task.dueDate);
    return {
      overdue: active.filter((task) => task.isOverdue),
      today: active.filter((task) => !task.isOverdue && due(task) <= endOfToday),
      week: active.filter((task) => due(task) > endOfToday && due(task) <= endOfWeek),
      later: active.filter((task) => due(task) > endOfWeek),
      inProgress: active.filter((task) => task.status === "InProgress").length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);
  const row = { onOpen: open, onRecreate: recreate, showProject: true };
  const empty = !groups.overdue.length && !groups.today.length && !groups.week.length && !groups.later.length;

  return (
    <motion.div {...pageMotion}>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-stone-500 dark:text-neutral-400">
            {new Intl.DateTimeFormat(i18n.language, { weekday: "long", day: "numeric", month: "long" }).format(now)}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            {t(greetingKey(now.getHours()), { name: me.data?.username })}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <ScopeToggle mine={mine} onChange={setMine} />
          <Button onClick={newTask} icon={<Plus size={16} />}>
            <span className="hidden sm:inline">{t("task.new")}</span>
          </Button>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-3 gap-3">
        <StatCard icon={<Timer size={18} />} label={t("home.inProgress")} value={groups.inProgress} tone="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" />
        <StatCard icon={<Sunrise size={18} />} label={t("home.dueToday")} value={groups.today.length} tone="bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300" />
        <StatCard icon={<AlertCircle size={18} />} label={t("home.overdue")} value={groups.overdue.length} tone="bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" />
      </div>

      {query.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[74px] rounded-2xl" />
          ))}
        </div>
      ) : empty ? (
        <EmptyState
          icon={<Inbox size={24} />}
          title={mine ? t("home.emptyMineTitle") : t("home.emptyAllTitle")}
          text={mine ? t("home.emptyMineText") : t("home.emptyAllText")}
          action={
            <Button onClick={newTask} icon={<Plus size={16} />}>
              {t("task.new")}
            </Button>
          }
        />
      ) : (
        <div className="space-y-7">
          <TaskSection title={t("home.overdue")} icon={<AlertCircle size={15} className="text-red-500" />} tone="red" tasks={groups.overdue} {...row} />
          <TaskSection title={t("home.today")} icon={<Clock4 size={15} className="text-violet-500" />} tasks={groups.today} {...row} />
          <TaskSection title={t("home.week")} icon={<CalendarRange size={15} className="text-sky-500" />} tasks={groups.week} {...row} />
          <TaskSection title={t("home.later")} icon={<Hourglass size={15} className="text-stone-400" />} tasks={groups.later} {...row} />
        </div>
      )}
      {dialogs}
    </motion.div>
  );
}

// ---------- calendar ----------

/** Monday-first 6x7 grid covering the month. */
function monthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - offset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function CalendarPage() {
  const { t, i18n } = useTranslation();
  const [mine, setMine] = useState(false);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const query = useMyTasksQuery(mine);
  const { open, dialogs } = useTaskDialogs();
  const today = new Date();
  const days = monthGrid(month);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(i18n.language, { weekday: "short" }).format(new Date(2024, 0, 1 + i)),
  );
  // Capitalize only the first letter: CSS capitalize would turn "2026 г." into "2026 Г.".
  const rawTitle = new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric" }).format(month);
  const monthTitle = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);
  const shift = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  const tasksOn = (day: Date) =>
    (query.data ?? [])
      .filter((task) => isSameDay(new Date(task.dueDate), day))
      .sort((a, b) => Date.parse(a.dueDate) - Date.parse(b.dueDate));

  return (
    <motion.div {...pageMotion}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-violet-500 text-white shadow-md shadow-violet-500/20">
            <CalendarClock size={20} />
          </span>
          <h1 className="text-3xl font-semibold tracking-tight">{monthTitle}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ScopeToggle mine={mine} onChange={setMine} />
          <div className="flex items-center rounded-xl border border-stone-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <button onClick={() => shift(-1)} aria-label={t("calendar.prev")} className="rounded-l-xl p-2 hover:bg-stone-100 dark:hover:bg-neutral-800">
              <ChevronLeft size={16} />
            </button>
            <button onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))} className="px-3 py-1.5 text-sm font-medium hover:bg-stone-100 dark:hover:bg-neutral-800">
              {t("calendar.today")}
            </button>
            <button onClick={() => shift(1)} aria-label={t("calendar.next")} className="rounded-r-xl p-2 hover:bg-stone-100 dark:hover:bg-neutral-800">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-stone-100 bg-stone-50/70 text-center text-xs font-medium uppercase tracking-wide text-stone-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
          {weekdays.map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, i) => {
            const items = tasksOn(day);
            const inMonth = day.getMonth() === month.getMonth();
            const isToday = isSameDay(day, today);
            return (
              <div
                key={i}
                className={cn(
                  "min-h-[92px] border-b border-r border-stone-100 p-1.5 dark:border-neutral-800 sm:min-h-[112px]",
                  (i + 1) % 7 === 0 && "border-r-0",
                  !inMonth && "bg-stone-50/60 dark:bg-neutral-950/40",
                )}
              >
                <div className="mb-1 flex justify-end">
                  <span
                    className={cn(
                      "grid h-6 w-6 place-items-center rounded-full text-xs tabular-nums",
                      isToday ? "bg-violet-600 font-semibold text-white" : inMonth ? "text-stone-700 dark:text-neutral-300" : "text-stone-400 dark:text-neutral-600",
                    )}
                  >
                    {day.getDate()}
                  </span>
                </div>
                <div className="space-y-1">
                  {items.slice(0, 3).map((task) => (
                    <button
                      key={task.id}
                      onClick={() => open(task)}
                      title={`${task.title} · ${task.groupName ?? ""}`}
                      className={cn(
                        "flex w-full items-center gap-1.5 truncate rounded-md px-1.5 py-1 text-left text-[11px] font-medium transition hover:brightness-95",
                        task.status === "Done" && "line-through opacity-50",
                        task.isOverdue ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300" : "bg-stone-100 text-stone-700 dark:bg-neutral-800 dark:text-neutral-200",
                      )}
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: task.groupId ? colorFor(task.groupId) : undefined }} />
                      <span className="truncate">{task.title}</span>
                    </button>
                  ))}
                  {items.length > 3 && (
                    <button onClick={() => open(items[3])} className="w-full px-1.5 text-left text-[11px] text-stone-500 hover:text-stone-900 dark:hover:text-neutral-100">
                      {t("calendar.more", { count: items.length - 3 })}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      {dialogs}
    </motion.div>
  );
}
