import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { Button, Card, Input } from "./components";
import { cn } from "./lib";

export interface ConfirmOptions {
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** The user must type this exact text first: for actions that destroy a lot. */
  typeToConfirm?: string;
}

type Ask = (options: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<Ask>(() => Promise.resolve(false));

/** Nice replacement for window.confirm: `if (await confirm({ title })) ...` */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [typed, setTyped] = useState("");
  const resolver = useRef<(value: boolean) => void>(() => undefined);
  const confirmButton = useRef<HTMLButtonElement>(null);

  const ask = useCallback<Ask>((next) => {
    setTyped("");
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (value: boolean) => {
    resolver.current(value);
    setOptions(null);
  };

  useEffect(() => {
    if (!options) return;
    // Capture + stop: Esc closes only this question, not the dialog underneath.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close(false);
    };
    window.addEventListener("keydown", onKey, true);
    if (!options.typeToConfirm) confirmButton.current?.focus();
    return () => window.removeEventListener("keydown", onKey, true);
  }, [options]);

  const blocked = Boolean(options?.typeToConfirm) && typed.trim() !== options?.typeToConfirm;

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <AnimatePresence>
        {options && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[60] grid place-items-center bg-stone-950/30 p-4 backdrop-blur-[2px]"
            onMouseDown={(event) => event.target === event.currentTarget && close(false)}
          >
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
              initial={{ scale: 0.96, y: 8 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 8 }}
              transition={{ duration: 0.15 }}
              className="w-full max-w-sm"
            >
              <Card className="p-6 shadow-2xl">
                <div className="flex gap-4">
                  {options.danger && (
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-600">
                      <AlertTriangle size={19} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 id="confirm-title" className="font-semibold text-stone-950 dark:text-neutral-100">
                      {options.title}
                    </h2>
                    {options.text && (
                      <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-neutral-400">{options.text}</p>
                    )}
                  </div>
                </div>
                {options.typeToConfirm && (
                  <label className="mt-5 block text-sm">
                    <span className="text-stone-600 dark:text-neutral-400">
                      {t("confirm.typeToConfirm")} <b className="text-stone-900 dark:text-neutral-100">{options.typeToConfirm}</b>
                    </span>
                    <Input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1.5" />
                  </label>
                )}
                <div className="mt-6 flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => close(false)}>
                    {options.cancelLabel ?? t("common.cancel")}
                  </Button>
                  <Button
                    ref={confirmButton}
                    disabled={blocked}
                    onClick={() => close(true)}
                    className={cn(options.danger && "bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:text-white dark:hover:bg-red-700")}
                  >
                    {options.confirmLabel ?? t("confirm.ok")}
                  </Button>
                </div>
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  );
}
