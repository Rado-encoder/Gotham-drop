type JsonPanelProps = {
  title: string;
  value: unknown;
  emptyMessage: string;
};

export function JsonPanel({ title, value, emptyMessage }: JsonPanelProps) {
  const isEmptyObject =
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value as Record<string, unknown>).length === 0;

  return (
    <section className="rounded-[1.5rem] border border-black/10 bg-white p-5 shadow-[0_20px_70px_rgba(17,17,17,0.06)]">
      <h3 className="text-sm font-semibold uppercase tracking-[0.24em] text-steel">{title}</h3>
      {value === null || value === undefined || isEmptyObject ? (
        <p className="mt-4 text-sm text-steel">{emptyMessage}</p>
      ) : (
        <pre className="mt-4 overflow-x-auto rounded-2xl bg-ink px-4 py-4 text-xs leading-6 text-white">
          {JSON.stringify(value, null, 2)}
        </pre>
      )}
    </section>
  );
}
