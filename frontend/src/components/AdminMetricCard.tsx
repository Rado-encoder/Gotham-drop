type AdminMetricCardProps = {
  eyebrow: string;
  value: string;
  caption: string;
  tone?: "default" | "success" | "warning" | "danger";
};

const toneClasses: Record<NonNullable<AdminMetricCardProps["tone"]>, string> = {
  default: "from-white to-black/[0.02] border-black/10",
  success: "from-[#f5ffe3] to-[#eff9dd] border-[#c7e08d]",
  warning: "from-[#fff4de] to-[#fff1cf] border-[#f1cd73]",
  danger: "from-[#fff0eb] to-[#ffe5dc] border-[#efb39a]"
};

export function AdminMetricCard({
  eyebrow,
  value,
  caption,
  tone = "default"
}: AdminMetricCardProps) {
  return (
    <div
      className={`rounded-[1.6rem] border bg-gradient-to-br p-5 shadow-[0_18px_45px_rgba(17,17,17,0.05)] ${toneClasses[tone]}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-steel">{eyebrow}</p>
      <p className="mt-4 text-3xl font-semibold text-ink">{value}</p>
      <p className="mt-2 text-sm leading-6 text-steel">{caption}</p>
    </div>
  );
}
