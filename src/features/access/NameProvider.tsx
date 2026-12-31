import { useCallback, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { nameStore } from "./nameStore";

import { NameContext, type NameContextValue } from "./nameContext";

export function NameProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { me, recent } = useSyncExternalStore(nameStore.subscribe, nameStore.getSnapshot, nameStore.getServerSnapshot);
  const setMe = useCallback(
    (name: string) => {
      nameStore.setMe(name);
      // Secret-round detail depends on who is asking.
      void qc.invalidateQueries({ queryKey: ["rounds"] });
    },
    [qc],
  );
  const forget = useCallback(() => {
    nameStore.forget();
    qc.clear();
  }, [qc]);
  const value = useMemo<NameContextValue>(() => ({ me, recent, setMe, forget }), [me, recent, setMe, forget]);
  return <NameContext.Provider value={value}>{children}</NameContext.Provider>;
}
