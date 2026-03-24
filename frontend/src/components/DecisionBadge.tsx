type DecisionBadgeProps = {
  decision: "allowed" | "blocked" | null;
};

export function DecisionBadge({ decision }: DecisionBadgeProps) {
  if (!decision) {
    return (
      <span className="inline-flex rounded-full bg-black/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-steel">
        Pending
      </span>
    );
  }

  const classes =
    decision === "allowed"
      ? "bg-signal/10 text-signal ring-1 ring-signal/20"
      : "bg-red-600/10 text-red-700 ring-1 ring-red-600/15";

  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] ${classes}`}>
      {decision}
    </span>
  );
}
