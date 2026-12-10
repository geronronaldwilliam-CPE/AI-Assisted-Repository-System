import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import UiIcon from "./ui-icon";

export default function StatusBadge({ status }: { status: string }) {
  if (status === "Approved") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <UiIcon icon={CheckCircle2} size="xs" /> Approved
      </span>
    );
  }
  if (status === "Needs Revision") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20">
        <UiIcon icon={AlertCircle} size="xs" /> Needs Revision
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
      <UiIcon icon={Clock} size="xs" /> Pending Review
    </span>
  );
}
