import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { EMPTY_TOASTS, useToastStore } from "./toastStore";

export function ToastProvider({ children }: { children: ReactNode }) {
  const toasts = useSyncExternalStore(useToastStore.subscribe, useToastStore.snapshot, () => EMPTY_TOASTS);
  useEffect(() => {
    const first = toasts[0];
    if (!first) return;
    const t = setTimeout(() => useToastStore.getState().dismiss(first.id), 5000);
    return () => clearTimeout(t);
  }, [toasts]);
  return (
    <>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="alert"
            className="pointer-events-auto card border-danger/40 px-4 py-2 text-sm text-danger"
          >
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}
