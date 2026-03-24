import type { ReactNode } from "react";

type SectionCardProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
};

export function SectionCard({ title, description, actions, children }: SectionCardProps) {
  return (
    <section className="rounded-[1.75rem] border border-black/10 bg-white p-5 shadow-[0_20px_70px_rgba(17,17,17,0.06)] sm:p-6">
      <div className="flex flex-col gap-4 border-b border-black/5 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {description ? <p className="mt-1 text-sm text-steel">{description}</p> : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      <div className="pt-5">{children}</div>
    </section>
  );
}
