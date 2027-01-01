import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { EMPTY_TOASTS, useToastStore } from "./toastStore";

export function ToastProvider({ children }: { children: ReactNode }) {
  const toasts = useSyncExternalStore(useToastStore.subscribe, useToastStore.snapshot, () => EMPTY_TOASTS);
  useEffect(() => {
    const first = toasts[0];
    if (!first) return;
    const t = setTimeout(() => useToastStore.getState().dismiss(first.id), first.tone === "ok" ? 2500 : 5000);
    return () => clearTimeout(t);
  }, [toasts]);
  return (
    <>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto card px-4 py-2 text-sm ${
              t.tone === "error" ? "border-danger/40 text-danger" : "border-ok/40 text-fg"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}
