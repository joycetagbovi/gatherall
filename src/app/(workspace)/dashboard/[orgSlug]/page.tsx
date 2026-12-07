import Link from "next/link";
import { ArrowDownToLine, ArrowRight, CalendarDays, Check, Clock3, Plus, UsersRound } from "lucide-react";
import { Card, Empty, PageHeading, buttonVariants } from "@/components/ui";
import { EventList } from "@/components/event-list";
import { isLeadership, requireTenant } from "@/features/access";
import { dashboard, eventList } from "@/features/events";
import { formatDate } from "@/lib/dates";

export default async function Dashboard({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const tenant = await requireTenant(orgSlug);
  const [{ event, guest, recent }, { items }] = await Promise.all([dashboard(tenant), eventList(tenant, 1, {}, 5)]);
  const percent = guest.total ? Math.round(100 * (guest.total - guest.pending) / guest.total) : 0;
  const base = `/dashboard/${orgSlug}/events`;
  const stats = [
    { label: "Total events", value: event.total, detail: `${event.upcoming} upcoming · ${event.completed} completed`, Icon: CalendarDays, bg: "bg-[#eaf0e3] text-brand" },
    { label: "Invited guests", value: guest.total, detail: `${guest.declined} declined · ${guest.cancelled} cancelled`, Icon: UsersRound, bg: "bg-[#efece5] text-[#665c47]" },
    { label: "Confirmed attendees", value: guest.confirmed, detail: `${percent}% response rate`, Icon: Check, bg: "bg-[#eaf0e3] text-brand" },
    { label: "Pending responses", value: guest.pending, detail: "Awaiting guest replies", Icon: Clock3, bg: "bg-[#f8eedb] text-[#74544a]" },
  ];
  return <>
    <PageHeading title="Overview" description={`See what’s happening across ${tenant.org.name}.`}>
      {isLeadership(tenant.member.role) && <Link className={buttonVariants()} href={base + "/new"}><Plus size={17} /> New event</Link>}
    </PageHeading>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, detail, Icon, bg }) => <Card key={label} className="relative">
      <span className={`absolute top-5 right-5 grid size-9 place-items-center rounded-lg ${bg}`}><Icon size={17} /></span>
      <p className="pr-10 text-sm text-muted">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value.toLocaleString("en")}</p><p className="mt-2 text-xs text-muted">{detail}</p>
    </Card>)}</div>
    <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Events</h2><Link href={base} className="flex items-center gap-2 text-sm font-semibold text-brand">View all events <ArrowRight size={15} /></Link></div><EventList items={items} base={base} /></section>
      <Card><h2 className="mb-4 text-lg font-semibold">Recent activity</h2>
        {!recent.length ? <Empty>Activity will appear here as you manage events.</Empty> : <ul className="space-y-4">{recent.map((entry) => <li key={entry.id} className="flex gap-3">
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-sage" /><div><p className="text-sm font-medium">{entry.action}</p><p className="mt-1 text-xs text-muted">{entry.event && `${entry.event} · `}{formatDate(entry.at, tenant.settings?.timezone || "UTC")}</p></div>
        </li>)}</ul>}
      </Card>
    </div>
    {isLeadership(tenant.member.role) && items[0] && <div className="mt-5 flex flex-wrap gap-2"><Link className={buttonVariants({ variant: "outline" })} href={`${base}/${items[0].id}/guests#import`}><ArrowDownToLine size={16} /> Import guests</Link><Link className={buttonVariants({ variant: "outline" })} href={`${base}/${items[0].id}/tables`}>View seating</Link></div>}
  </>;
}
