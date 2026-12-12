export default function StatusBadge({ status }: { status: string }) {
  if (status === "Approved") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--success-text)]">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--success)]" />
        Approved
      </span>
    );
  }
  if (status === "Needs Revision") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--danger-text)]">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--danger)]" />
        Needs Revision
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--warning-text)]">
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--warning)]" />
      Pending Review
    </span>
  );
}
