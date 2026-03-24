type StatusMessageProps = {
  tone: "error" | "info" | "warning";
  message: string;
};

export function StatusMessage({ tone, message }: StatusMessageProps) {
  const classes =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-800"
      : tone === "warning"
        ? "border-amber-200 bg-amber-50 text-amber-900"
      : "border-black/10 bg-black/[0.03] text-steel";

  return <div className={`rounded-2xl border px-4 py-3 text-sm ${classes}`}>{message}</div>;
}
