"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Armchair, ContactRound, MailCheck, CalendarDays, ChartNoAxesCombined, ChevronDown, ChevronsUpDown, LayoutDashboard, LogOut, PanelLeft, Settings, UsersRound } from "lucide-react";
import { Brand, cn } from "./ui";

export function WorkspaceNav({ slug, orgs, user, signout, reports, children }: {
  slug: string; orgs: { slug: string; name: string; suspended: Date | null }[]; user: { name: string; email: string };
  reports: boolean; signout: () => Promise<void>; children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const path = usePathname();
  const task = useSearchParams().get("task");
  const router = useRouter();
  const base = `/dashboard/${slug}`;
  const links = [
    { label: "Overview", path: base, Icon: LayoutDashboard },
    { label: "Events", path: base + "/events", Icon: CalendarDays },
    { label: "Guests", path: base + "/events?task=guests", Icon: ContactRound },
    { label: "RSVP responses", path: base + "/events?task=responses", Icon: MailCheck },
    { label: "Dinner tables", path: base + "/events?task=tables", Icon: Armchair },
    ...(reports ? [{ label: "Reports", path: base + "/reports", Icon: ChartNoAxesCombined }] : []),
    { label: "Team members", path: base + "/members", Icon: UsersRound },
    { label: "Organisation settings", path: base + "/settings", Icon: Settings },
  ];
  const org = orgs.find((item) => item.slug === slug);
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return <div className="min-h-screen bg-surface lg:flex">
    <header className="print-hide flex items-center justify-between border-b border-line bg-surface px-5 py-3 lg:hidden">
      <Brand href={base} /><button aria-expanded={mobile} aria-label="Workspace navigation" onClick={() => setMobile(!mobile)} className="rounded-lg border border-line p-2"><PanelLeft size={20} /></button>
    </header>
    <aside className={cn("print-hide flex-col border-b border-line bg-paper p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto lg:shrink-0 lg:border-r lg:border-b-0", mobile ? "flex" : "hidden", collapsed ? "lg:w-20" : "lg:w-60")}>
      <div className={cn("mb-7 hidden items-center gap-3 px-1 lg:flex", collapsed ? "justify-center" : "justify-between")}>
        {!collapsed && <Brand href={base} />}
        <button className="rounded-lg p-2 text-muted hover:bg-paper" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}><PanelLeft size={18} /></button>
      </div>
      <div className={cn("relative mb-5 flex bg-surface items-center gap-2.5 rounded-lg border border-line p-2.5", collapsed && "lg:justify-center lg:p-1.5")}>
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-tint text-sm font-bold text-brand">{org?.name[0]?.toUpperCase() || "G"}</span>
        <span className={cn("min-w-0 flex-1 truncate text-sm font-semibold", collapsed && "lg:sr-only")}>{org?.name}</span>
        <ChevronsUpDown size={15} className={cn("shrink-0 text-muted", collapsed && "lg:hidden")} />
        <select className="absolute inset-0 w-full opacity-0 focus:opacity-100" aria-label="Switch organisation" value={slug} onChange={(event) => { router.push(event.target.value === "_new" ? "/onboarding" : `/dashboard/${event.target.value}`); setMobile(false); }}>
          {orgs.map((item) => <option key={item.slug} value={item.slug} disabled={!!item.suspended}>{item.name}{item.suspended ? " (suspended)" : ""}</option>)}
          <option value="_new">Create workspace</option>
        </select>
      </div>
      <nav aria-label="Workspace" className="space-y-1">
        {links.map(({ label, path: href, Icon }) => {
          const [target, query] = href.split("?");
          const selected = query ? path === target && query === "task=" + task
            : href === base ? path === base : path.startsWith(href) && !(path === base + "/events" && task);
          return <Link key={href} href={href} title={label} aria-label={query ? label + " by event" : label} aria-current={selected ? "page" : undefined} onClick={() => setMobile(false)}
            className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium", selected ? "bg-tint text-brand" : "text-muted hover:bg-paper", collapsed && "lg:justify-center lg:px-1")}>
            <Icon size={18} className="shrink-0" /><span className={cn(collapsed && "lg:sr-only")}>{label}</span>
          </Link>;
        })}
      </nav>
      <details className="group mt-6 border-t border-line pt-3 lg:mt-auto">
        <summary className={cn("flex list-none items-center gap-2.5 rounded-lg p-1 hover:bg-tint", collapsed && "lg:justify-center")} aria-label="User profile">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-tint text-xs font-bold text-brand">{initials}</span>
          <span className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}><span className="block truncate text-sm font-semibold">{user.name}</span><span className="block truncate text-xs text-muted">{user.email}</span></span>
          <ChevronDown size={15} className={cn("group-open:rotate-180", collapsed && "lg:hidden")} />
        </summary>
        <form action={signout} className="mt-1"><button aria-label="Sign out" title="Sign out" className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface text-sm"><LogOut size={15}/><span className={cn(collapsed && "lg:sr-only")}>Sign out</span></button></form>
      </details>
    </aside>
    <div className="min-w-0 flex-1">
      <div className="print-hide hidden h-16 items-center gap-2 border-b border-line bg-surface px-8 text-sm text-muted lg:flex"><span>Workspace</span><ChevronDown size={13} className="-rotate-90" /><span className="font-medium text-ink">{org?.name}</span></div>
      <main id="main" className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:py-8">{children}</main>
    </div>
  </div>;
}
