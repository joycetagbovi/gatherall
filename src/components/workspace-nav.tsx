"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, ChartNoAxesCombined, ChevronDown, ChevronsUpDown, LayoutDashboard, LogOut, PanelLeft, Plus, Settings, UsersRound } from "lucide-react";
import { Brand, cn } from "./ui";

export function WorkspaceNav({ slug, orgs, user, signout, reports, children }: {
  slug: string; orgs: { slug: string; name: string; suspended: Date | null }[]; user: { name: string; email: string };
  reports: boolean; signout: () => Promise<void>; children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const base = `/dashboard/${slug}`;
  const links = [
    { label: "Overview", path: base, Icon: LayoutDashboard },
    { label: "Events", path: base + "/events", Icon: CalendarDays },
    ...(reports ? [{ label: "Reports", path: base + "/reports", Icon: ChartNoAxesCombined }] : []),
    { label: "Team members", path: base + "/members", Icon: UsersRound },
    { label: "Settings", path: base + "/settings", Icon: Settings },
  ];
  const org = orgs.find((item) => item.slug === slug);
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return <div className="min-h-screen lg:flex">
    <header className="print-hide flex items-center justify-between border-b border-line bg-white px-5 py-3 lg:hidden">
      <Brand href={base} /><button aria-expanded={mobile} aria-label="Workspace navigation" onClick={() => setMobile(!mobile)} className="rounded-lg border border-line p-2"><PanelLeft size={20} /></button>
    </header>
    <aside className={cn("print-hide flex-col border-b border-line bg-white p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:border-r lg:border-b-0", mobile ? "flex" : "hidden", collapsed ? "lg:w-20" : "lg:w-64")}>
      <div className={cn("mb-8 hidden items-center gap-3 px-1 lg:flex", collapsed ? "justify-center" : "justify-between")}>
        {!collapsed && <Brand href={base} />}
        <button className="rounded-lg p-2 text-muted hover:bg-paper" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}><PanelLeft size={18} /></button>
      </div>
      <div className={cn("relative mb-7 flex items-center gap-2.5 rounded-xl border border-line p-2.5", collapsed && "lg:justify-center lg:p-1.5")}>
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-[#e8ecdf] text-sm font-bold text-brand">{org?.name[0]?.toUpperCase() || "G"}</span>
        <span className={cn("min-w-0 flex-1 truncate text-sm font-semibold", collapsed && "lg:sr-only")}>{org?.name}</span>
        <ChevronsUpDown size={15} className={cn("shrink-0 text-muted", collapsed && "lg:hidden")} />
        <select className="absolute inset-0 w-full opacity-0 focus:opacity-100" aria-label="Switch organisation" value={slug} onChange={(event) => { router.push(event.target.value === "_new" ? "/onboarding" : `/dashboard/${event.target.value}`); setMobile(false); }}>
          {orgs.map((item) => <option key={item.slug} value={item.slug} disabled={!!item.suspended}>{item.name}{item.suspended ? " (suspended)" : ""}</option>)}
          <option value="_new">Create workspace</option>
        </select>
      </div>
      <nav aria-label="Workspace" className="space-y-1">
        {links.map(({ label, path: href, Icon }) => {
          const selected = href === base ? path === base : path.startsWith(href);
          return <Link key={href} href={href} title={label} aria-current={selected ? "page" : undefined} onClick={() => setMobile(false)}
            className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium", selected ? "bg-[#eaf0e3] text-brand" : "text-muted hover:bg-paper", collapsed && "lg:justify-center lg:px-1")}>
            <Icon size={18} className="shrink-0" /><span className={cn(collapsed && "lg:sr-only")}>{label}</span>
          </Link>;
        })}
        <Link href="/onboarding" className={cn("mt-4 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-paper", collapsed && "lg:justify-center lg:px-1")}><Plus size={18} /><span className={cn(collapsed && "lg:sr-only")}>New workspace</span></Link>
      </nav>
      <div className="mt-6 border-t border-line pt-4 lg:mt-auto">
        <div className={cn("flex items-center gap-2.5", collapsed && "lg:flex-col")}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e8ecdf] text-xs font-bold text-brand">{initials}</span>
          <div className={cn("min-w-0 flex-1", collapsed && "lg:sr-only")}><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-xs text-muted">{user.email}</p></div>
          <form action={signout}><button title="Sign out" aria-label="Sign out" className="grid size-10 place-items-center rounded-lg text-muted hover:bg-paper"><LogOut size={16} /></button></form>
        </div>
      </div>
    </aside>
    <div className="min-w-0 flex-1">
      <div className="print-hide hidden h-16 items-center gap-2 border-b border-line bg-white px-8 text-sm text-muted lg:flex"><span>Workspace</span><ChevronDown size={13} className="-rotate-90" /><span className="font-medium text-ink">{org?.name}</span></div>
      <main id="main" className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:py-10">{children}</main>
    </div>
  </div>;
}
