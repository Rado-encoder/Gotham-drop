type AdminSection = "overview" | "runs" | "audits" | "events" | "users";

type SidebarGroup = {
  heading: string;
  items: Array<{
    id: AdminSection;
    label: string;
    description: string;
  }>;
};

type AdminSidebarProps = {
  section: AdminSection;
  onSectionChange: (section: AdminSection) => void;
};

const sidebarGroups: SidebarGroup[] = [
  {
    heading: "Operations",
    items: [
      {
        id: "overview",
        label: "Overview",
        description: "Live KPIs, spend, and latest governance outcomes."
      },
      {
        id: "runs",
        label: "Runs",
        description: "Recent request activity with quick inspection access."
      },
      {
        id: "audits",
        label: "Audits",
        description: "Newest-first audit history across completed processing runs."
      },
      {
        id: "events",
        label: "Events",
        description: "Blocked governance and security events."
      }
    ]
  },
  {
    heading: "Directory",
    items: [
      {
        id: "users",
        label: "Users",
        description: "Usage by user with drill-down into requests and blocks."
      }
    ]
  },
];

export function AdminSidebar({ section, onSectionChange }: AdminSidebarProps) {
  return (
    <aside className="rounded-[2rem] border border-black/10 bg-[#fffdf6] p-4 shadow-[0_24px_80px_rgba(17,17,17,0.06)]">
      <div className="rounded-[1.6rem] bg-[linear-gradient(180deg,rgba(194,232,18,0.18),rgba(255,255,255,0.75))] px-4 py-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-steel">Admin Console</p>
        <h2 className="mt-3 text-xl font-semibold text-ink">Operations Workspace</h2>
        <p className="mt-2 text-sm leading-6 text-steel">
          Navigate by domain instead of one long page. Each area keeps the inspection flow focused.
        </p>
      </div>

      <nav className="mt-5 flex flex-col gap-5">
        {sidebarGroups.map((group) => (
          <div key={group.heading}>
            <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.3em] text-steel">
              {group.heading}
            </p>
            <div className="mt-2 flex flex-col gap-1">
              {group.items.map((item) => {
                const active = section === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSectionChange(item.id)}
                    className={`rounded-[1.2rem] border px-4 py-3 text-left transition ${
                      active
                        ? "border-[#c7e08d] bg-[#f5ffe3] shadow-[0_14px_30px_rgba(68,97,15,0.08)]"
                        : "border-transparent bg-transparent hover:border-black/10 hover:bg-white"
                    }`}
                  >
                    <p className="text-sm font-semibold text-ink">{item.label}</p>
                    <p className="mt-1 text-xs leading-5 text-steel">{item.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}

export type { AdminSection };
