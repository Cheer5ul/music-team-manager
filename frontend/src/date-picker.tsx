import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { cn, isSameDay } from "./lib";

const QUICK_TIMES = ["09:00", "12:00", "15:00", "18:00", "21:00"];
const pad = (n: number) => String(n).padStart(2, "0");

/** "1930", "19:30", "19.30", "9" -> "19:30" / "09:00"; null if not a time. */
export function parseTime(raw: string): string | null {
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits || digits.length > 4) return null;
  const [h, m] = digits.length <= 2 ? [Number(digits), 0] : [Number(digits.slice(0, -2)), Number(digits.slice(-2))];
  return h < 24 && m < 60 ? `${pad(h)}:${pad(m)}` : null;
}

const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

/** Due date picker: quick presets, a small month view and a time list; replaces the browser widget. */
export function DueDatePicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const { t, i18n } = useTranslation();
  // Only one panel at a time keeps the dialog short.
  const [panel, setPanel] = useState<"date" | "time" | null>(null);
  const open = panel === "date";
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));
  const today = new Date();
  const time = `${pad(value.getHours())}:${pad(value.getMinutes())}`;

  const setDay = (day: Date) => {
    const d = new Date(day);
    d.setHours(value.getHours(), value.getMinutes(), 0, 0);
    onChange(d);
  };
  const preset = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setDay(d);
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  };
  const setTime = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    const d = new Date(value);
    d.setHours(h, m, 0, 0);
    onChange(d);
  };

  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const cells = Math.ceil((offset + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7;
  const days = Array.from({ length: cells }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
  const fmt = (o: Intl.DateTimeFormatOptions, d: Date) => new Intl.DateTimeFormat(i18n.language, o).format(d);
  const label = fmt({ weekday: "short", day: "numeric", month: "long" }, value);
  const presets: [string, number][] = [["date.today", 0], ["date.tomorrow", 1], ["date.in3days", 3], ["date.inWeek", 7]];

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {presets.map(([key, n]) => {
          const d = new Date();
          d.setDate(d.getDate() + n);
          const active = isSameDay(d, value);
          return (
            <button
              key={key}
              type="button"
              onClick={() => preset(n)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition",
                active ? "border-stone-900 bg-stone-900 text-white dark:border-white dark:bg-white dark:text-stone-900" : "border-stone-200 text-stone-600 hover:border-stone-300 dark:border-neutral-700 dark:text-neutral-300",
              )}
            >
              {t(key)}
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={() => setPanel((p) => (p === "date" ? null : "date"))}
          aria-expanded={open}
          className="focus-ring flex flex-1 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-left text-sm first-letter:uppercase hover:border-stone-400 dark:border-neutral-700 dark:bg-neutral-950"
        >
          <CalendarDays size={16} className="text-stone-400" />
          <span className="first-letter:uppercase">{label}</span>
        </button>
        <button
          type="button"
          onClick={() => setPanel((p) => (p === "time" ? null : "time"))}
          aria-expanded={panel === "time"}
          aria-label={t("date.time")}
          className={cn(
            "focus-ring flex items-center gap-2 rounded-xl border bg-white px-3 py-2.5 text-sm tabular-nums transition dark:bg-neutral-950",
            panel === "time" ? "border-stone-900 dark:border-neutral-300" : "border-stone-300 hover:border-stone-400 dark:border-neutral-700",
          )}
        >
          <Clock3 size={16} className="text-stone-400" />
          {time}
        </button>
      </div>
      <AnimatePresence initial={false}>
        {panel === "time" && (
          <motion.div key="time" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <TimePanel value={time} onPick={(v) => { setTime(v); setPanel(null); }} />
          </motion.div>
        )}
        {open && (
          <motion.div key="date" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 rounded-xl border border-stone-200 p-3 dark:border-neutral-800">
              <div className="mb-2 flex items-center justify-between">
                <button type="button" aria-label={t("calendar.prev")} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-md p-1 hover:bg-stone-100 dark:hover:bg-neutral-800">
                  <ChevronLeft size={16} />
                </button>
                <span className="text-sm font-medium first-letter:uppercase">{fmt({ month: "long", year: "numeric" }, month)}</span>
                <button type="button" aria-label={t("calendar.next")} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-md p-1 hover:bg-stone-100 dark:hover:bg-neutral-800">
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
                {Array.from({ length: 7 }, (_, i) => (
                  <span key={i} className={cn("py-1 text-[10px] uppercase", i >= 5 ? "text-red-500/80" : "text-stone-400")}>
                    {fmt({ weekday: "short" }, new Date(2024, 0, 1 + i))}
                  </span>
                ))}
                {days.map((day) => {
                  const past = day < new Date(today.getFullYear(), today.getMonth(), today.getDate());
                  const selected = isSameDay(day, value);
                  return (
                    <button
                      key={day.toISOString()}
                      type="button"
                      disabled={past}
                      onClick={() => {
                        setDay(day);
                        setPanel(null);
                      }}
                      className={cn(
                        "h-8 rounded-lg tabular-nums transition disabled:opacity-25",
                        day.getMonth() !== month.getMonth() && "text-stone-400",
                        selected ? "bg-stone-900 font-semibold text-white dark:bg-white dark:text-stone-900" : "hover:bg-stone-100 dark:hover:bg-neutral-800",
                        !selected && isSameDay(day, today) && "font-semibold underline underline-offset-4",
                      )}
                    >
                      {day.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Quick times, a typed field ("1930" works) and a 30-minute grid scrolled to the current value. */
function TimePanel({ value, onPick }: { value: string; onPick: (hhmm: string) => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);
  const grid = useRef<HTMLDivElement>(null);
  const parsed = parseTime(draft);
  useEffect(() => {
    const el = grid.current?.querySelector<HTMLElement>('[data-near="true"]');
    if (el && grid.current) grid.current.scrollTop = el.offsetTop - grid.current.clientHeight / 2 + el.clientHeight / 2;
  }, []);
  const [h, m] = value.split(":").map(Number);
  const nearest = TIMES[Math.min(47, h * 2 + Math.round(m / 30))];
  const chip = (v: string) =>
    cn(
      "h-8 rounded-lg text-sm tabular-nums transition",
      v === value ? "bg-stone-900 font-semibold text-white dark:bg-white dark:text-stone-900" : "hover:bg-stone-100 dark:hover:bg-neutral-800",
    );
  return (
    <div className="mt-2 rounded-xl border border-stone-200 p-3 dark:border-neutral-800">
      <div className="flex items-center gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (parsed) onPick(parsed);
            }
          }}
          inputMode="numeric"
          aria-label={t("date.typeTime")}
          placeholder="18:30"
          className={cn(
            "focus-ring w-24 rounded-lg border bg-white px-2.5 py-1.5 text-center text-sm tabular-nums dark:bg-neutral-950",
            draft && !parsed ? "border-red-400" : "border-stone-300 dark:border-neutral-700",
          )}
        />
        <button
          type="button"
          disabled={!parsed}
          onClick={() => parsed && onPick(parsed)}
          className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100 disabled:opacity-30 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          {t("date.setTime")}
        </button>
        <span className="ml-auto hidden text-xs text-stone-400 sm:block">{t("date.typeHint")}</span>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1">
        {QUICK_TIMES.map((v) => (
          <button key={v} type="button" onClick={() => onPick(v)} className={cn(chip(v), "border border-stone-200 dark:border-neutral-700")}>
            {v}
          </button>
        ))}
      </div>
      <div ref={grid} className="relative mt-2 grid max-h-44 grid-cols-4 gap-1 overflow-y-auto border-t border-stone-100 pt-2 dark:border-neutral-800">
        {TIMES.map((v) => (
          <button key={v} type="button" data-near={v === nearest} onClick={() => onPick(v)} className={chip(v)}>
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
