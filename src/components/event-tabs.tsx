"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./ui";

export function EventTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  return <nav aria-label="Event" className="flex overflow-x-auto border-b border-line">
    {tabs.map(({href,label}) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
      className={cn("shrink-0 border-b-2 border-transparent px-3 py-3 text-sm font-medium text-muted hover:text-ink focus-visible:-outline-offset-3",
        path === href && "border-brand text-brand")}>{label}</Link>)}
  </nav>;
}
