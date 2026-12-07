import Link from "next/link";
import { Brand, buttonVariants } from "@/components/ui";
import { requirePlatform } from "@/features/access";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePlatform();
  return <>
    <header className="border-b border-line bg-surface"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8"><Brand href="/admin" />
      <nav className="flex flex-wrap items-center gap-2" aria-label="Platform"><Link className={buttonVariants({ variant: "ghost" })} href="/admin">Overview</Link>
        <Link className={buttonVariants({ variant: "ghost" })} href="/admin/organizations">Organisations</Link>
        <Link className={buttonVariants({ variant: "ghost" })} href="/admin/users">Users</Link><Link className={buttonVariants({ variant: "outline" })} href="/dashboard">Workspaces</Link></nav>
    </div></header><main id="main" className="mx-auto max-w-7xl px-5 py-8 sm:px-8">{children}</main>
  </>;
}
