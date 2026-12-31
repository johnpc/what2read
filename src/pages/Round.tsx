import { useParams } from "react-router";
import { RequireName } from "@/components/RequireName";
import { RoundView } from "@/features/rounds/RoundView";

export function RoundPage() {
  const { id = "" } = useParams();
  return (
    <RequireName>
      <RoundView roundId={id} />
    </RequireName>
  );
}
