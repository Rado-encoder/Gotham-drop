import type { ReactNode } from "react";

type AppShellProps = {
  route: "/" | "/admin";
  children: ReactNode;
};

const navItems = [
  { href: "/", label: "User Console" },
  { href: "/admin", label: "Admin Console" }
] as const;

export function AppShell({ route, children }: AppShellProps) {
  return (
    <main className="min-h-screen bg-mist px-4 py-6 text-ink sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="overflow-hidden rounded-[2rem] border border-black/10 bg-white shadow-[0_24px_80px_rgba(17,17,17,0.08)]">
          <div className="bg-[linear-gradient(135deg,rgba(125,211,252,0.28),rgba(14,116,144,0.08)_52%,rgba(15,23,42,0.04))] px-6 py-8 sm:px-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.35em] text-steel">GOTHAM DROP</p>
                <h1 className="mt-3 font-display text-4xl tracking-tight sm:text-5xl">
                  Local HR Governance Workbench
                </h1>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-steel sm:text-base">
                  Submit personnel requests, review deterministic policy outcomes, and inspect audit
                  activity through the live backend contracts.
                </p>
              </div>

              <nav className="flex flex-wrap gap-2">
                {navItems.map((item) => {
                  const active = route === item.href;

                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                        active
                          ? "bg-ink text-white"
                          : "bg-white/70 text-steel hover:bg-white hover:text-ink"
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </nav>
            </div>
          </div>
        </header>

        {children}
      </div>
    </main>
  );
}
