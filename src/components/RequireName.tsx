import type { ReactNode } from "react";
import { useName } from "@/features/access/useName";
import { WhoAreYou } from "@/features/access/WhoAreYou";

/** Gate: a name chosen on this device. That is all the "sign in" there is. */
export function RequireName({ children }: { children: ReactNode }) {
  const { me } = useName();
  if (me === null) return <p className="text-muted">One sec…</p>;
  if (!me) return <WhoAreYou />;
  return <>{children}</>;
}
