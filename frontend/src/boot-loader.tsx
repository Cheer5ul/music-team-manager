import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const COLUMNS = 16;
const GAP = 24;
const AMP = 40;
const LINE = 12; // staff line spacing
const W = GAP * (COLUMNS - 1) + 40;
const H = AMP * 2 + 50;

/** Two strands of notes winding along a staff like a helix; front notes grow stems. */
function NoteHelix() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    const speed = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.8 : 2.6;
    const cy = H / 2;
    let frame = 0;

    const draw = (now: number) => {
      const t = now / 1000;
      const ink = getComputedStyle(canvas).color; // follows the theme class
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = ctx.fillStyle = ink;
      ctx.globalAlpha = 0.15;
      ctx.lineWidth = 1;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(6, cy + i * LINE);
        ctx.lineTo(W - 6, cy + i * LINE);
        ctx.stroke();
      }
      ctx.lineWidth = 1.5;
      for (let i = 0; i < COLUMNS; i++) {
        const a = t * speed - (i * 2 * Math.PI) / COLUMNS;
        for (const phase of [0, Math.PI]) {
          const x = 20 + i * GAP;
          const y = cy + AMP * Math.cos(a + phase);
          const z = (Math.sin(a + phase) + 1) / 2; // 0 = far side, 1 = front
          const s = 0.45 + 0.55 * z;
          const stem = Math.max(0, (z - 0.6) / 0.4);
          ctx.globalAlpha = 0.2 + 0.8 * z;
          ctx.beginPath();
          ctx.ellipse(x, y, 6 * s, 4.3 * s, -0.35, 0, Math.PI * 2);
          ctx.fill();
          if (stem > 0) {
            ctx.beginPath();
            ctx.moveTo(x + 5.4 * s, y - 1);
            ctx.lineTo(x + 5.4 * s, y - 1 - 26 * s * stem);
            ctx.stroke();
          }
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={ref} aria-hidden className="max-w-full text-stone-800 dark:text-neutral-200" style={{ width: W }} />;
}

/** Full-screen wait while the API wakes up: the note helix plus honest status text. */
export function BootLoader() {
  const { t } = useTranslation();
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const message = seconds >= 25 ? t("boot.almost") : seconds >= 6 ? t("boot.waking") : t("boot.connecting");

  return (
    <main role="status" aria-live="polite" className="boot grid min-h-screen place-items-center px-6">
      <div className="flex flex-col items-center text-center">
        <NoteHelix />
        {/* Text appears only when the wait is noticeable, so fast loads stay calm. */}
        <p
          key={message}
          className={`boot-text mt-8 max-w-xs text-sm leading-relaxed text-stone-500 dark:text-neutral-400 ${seconds >= 2 ? "" : "invisible"}`}
        >
          {message}
        </p>
        <p className={`mt-3 font-mono text-xs tabular-nums text-stone-400 dark:text-neutral-600 ${seconds >= 6 ? "" : "invisible"}`}>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </p>
      </div>
    </main>
  );
}
