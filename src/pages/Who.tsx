import { RequireName } from "@/components/RequireName";
import { YouPanel } from "@/features/access/YouPanel";

export function WhoPage() {
  return (
    <RequireName>
      <YouPanel />
    </RequireName>
  );
}
