import { useContext } from "react";
import { NameContext, type NameContextValue } from "./nameContext";

export function useName(): NameContextValue {
  const ctx = useContext(NameContext);
  if (!ctx) throw new Error("useName must be used inside <NameProvider>");
  return ctx;
}

/** For hooks that run only behind <RequireName>: the name is known. */
export function useIdentity(): { me: string } {
  const { me } = useName();
  if (!me) throw new Error("useIdentity needs a chosen name");
  return { me };
}
