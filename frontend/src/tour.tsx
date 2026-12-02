import { useEffect, useLayoutEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "./components";
import { cn } from "./lib";
import { useFinishTourMutation, useMeQuery } from "./api/hooks";

/** Each step lights up the first visible element with data-tour="<target>". */
const STEPS = ["myTasks", "newTask", "tabs", "projects", "calendar", "account"] as const;
const PAD = 6;
const CARD_W = 300;

function findTarget(name: string): DOMRect | null {
  for (const el of document.querySelectorAll(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return r;
  }
  return null; // e.g. sidebar hidden on phones: the card shows centred instead
}

/** Card beside the target when it fits, else below or above it, always inside the screen. */
function cardPosition(r: DOMRect | null) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = (x: number) => Math.max(12, Math.min(x, vw - CARD_W - 12));
  if (!r) return { left: clampX((vw - CARD_W) / 2), top: vh / 2 - 90 };
  if (r.right + PAD + 16 + CARD_W < vw) return { left: r.right + PAD + 16, top: Math.max(12, Math.min(r.top - 8, vh - 220)) };
  if (r.bottom + 230 < vh) return { left: clampX(r.left), top: r.bottom + PAD + 12 };
  return { left: clampX(r.left), top: Math.max(12, r.top - PAD - 12 - 200) };
}

export function OnboardingTour() {
  const { t } = useTranslation();
  const me = useMeQuery();
  const finish = useFinishTourMutation();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [measured, setMeasured] = useState(false); // avoids a flash of the centred card before the target is found
  const active = me.data?.status === "Approved" && me.data.onboardingDoneAt === null && !finish.isPending;
  const name = STEPS[step];

  // Steps point at the "My tasks" page, so start there.
  useEffect(() => {
    if (active && location.pathname !== "/tasks") navigate("/tasks");
  }, [active, location.pathname, navigate]);

  useLayoutEffect(() => {
    if (!active) return;
    const update = () => {
      const r = findTarget(name);
      setRect(r);
      if (r) setMeasured(true);
    };
    update();
    const timer = window.setTimeout(() => {
      update();
      setMeasured(true);
    }, 250); // page enter animation moves things a bit
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [active, name, location.pathname]);

  const done = () => {
    finish.mutate();
    setStep(0);
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && done();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!active) return null;
  const last = step === STEPS.length - 1;
  const pos = cardPosition(rect);

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Blocks clicks on the app; dims it itself when there is no target to cut out (phone layout). */}
      <div className={cn("absolute inset-0 transition-colors", !rect && "bg-stone-950/60")} />
      <motion.div
        className="pointer-events-none absolute rounded-xl ring-2 ring-white/80"
        initial={false}
        animate={
          rect
            ? { left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2, opacity: 1 }
            : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0, opacity: 0 }
        }
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
        style={{ boxShadow: "0 0 0 9999px rgba(12, 10, 9, 0.62)" }}
      />
      <AnimatePresence mode="wait">
        {measured && (
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
          className="absolute rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl dark:border-neutral-700 dark:bg-neutral-900"
          style={{ left: pos.left, top: pos.top, width: CARD_W }}
        >
          <p className="text-xs text-stone-400 dark:text-neutral-500">
            {t("tour.step", { n: step + 1, total: STEPS.length })}
          </p>
          <h2 id="tour-title" className="mt-1 font-semibold tracking-tight">
            {t(`tour.${name}.title`)}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-neutral-300">{t(`tour.${name}.text`)}</p>
          <div className="mt-4 flex items-center gap-2">
            {!last && (
              <Button variant="ghost" onClick={done} className="-ml-2">
                {t("tour.skip")}
              </Button>
            )}
            <span className="flex-1" />
            {step > 0 && (
              <Button variant="secondary" onClick={() => setStep(step - 1)}>
                {t("tour.back")}
              </Button>
            )}
            <Button autoFocus onClick={() => (last ? done() : setStep(step + 1))}>
              {last ? t("tour.finish") : t("tour.next")}
            </Button>
          </div>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
