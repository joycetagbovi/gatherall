import Link from "next/link";
import { Armchair, ArrowRight, Plus } from "lucide-react";
import { Card, Empty, MetricStrip, PageHeading, buttonVariants } from "@/components/ui";
import { EventList } from "@/components/event-list";
import { isLeadership, requireTenant } from "@/features/access";
import { dashboard, eventList, upcomingEvents, workspaceOccupancy } from "@/features/events";
import { formatDate } from "@/lib/dates";

export default async function Dashboard({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const tenant = await requireTenant(orgSlug);
  const lead = isLeadership(tenant.member.role);
  const [{ event, guest, recent }, upcoming, seats] = await Promise.all([
    dashboard(tenant), upcomingEvents(tenant), lead ? workspaceOccupancy(tenant) : null,
  ]);
  const displayedEvents = !upcoming.length && event.total ? (await eventList(tenant, 1, {}, 5)).items : upcoming;
  const firstEvent = displayedEvents[0];
  const base = `/dashboard/${orgSlug}/events`;
  const outcomes = [
    { label: "Confirmed", value: guest.confirmed, color: "bg-brand" },
    { label: "Pending", value: guest.pending, color: "bg-sage" },
    { label: "Declined", value: guest.declined, color: "bg-amber-600" },
    { label: "Cancelled", value: guest.cancelled, color: "bg-stone-400" },
  ];
  return <>
    <PageHeading title="Overview" description={tenant.org.name}>
      {lead && <Link className={buttonVariants()} href={base + "/new"}><Plus size={16}/> New event</Link>}
    </PageHeading>
    <MetricStrip items={[
      { label: "Events", value: event.total, detail: `${event.upcoming} upcoming` },
      { label: "Invited guests", value: guest.total }, { label: "Confirmed attendees", value: guest.confirmed },
      { label: "Pending responses", value: guest.pending },
    ]}/>
    <div className="mt-7 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_290px]">
      <div className="min-w-0 space-y-6">
        <section><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{upcoming.length || !event.total ? "Upcoming events" : "Events"}</h2>
          <Link href={base} className="flex items-center gap-2 text-sm font-medium text-brand">All events <ArrowRight size={15}/></Link></div>
          {displayedEvents.length ? <EventList items={displayedEvents} base={base}/> : <Empty>Upcoming events appear here when they are published.</Empty>}
        </section>
        <div className="grid gap-4 md:grid-cols-2"><Card><h2 className="font-semibold">RSVP responses</h2>
          <div className="my-4 flex h-2 overflow-hidden rounded-full bg-tint" aria-hidden="true">{outcomes.map(row => <span className={row.color} key={row.label} style={{ flexGrow: row.value }}/>)}</div>
          <dl className="grid grid-cols-2 gap-2">{outcomes.map(row => <div className="flex items-center gap-2 text-xs" key={row.label}><i className={`size-2 rounded-sm ${row.color}`}/><dt>{row.label}</dt><dd className="font-semibold">{row.value}</dd></div>)}</dl>
        </Card>{seats && <Card><h2 className="flex items-center gap-2 font-semibold"><Armchair size={17}/> Table occupancy</h2>
          <p className="my-3 text-sm text-muted"><strong className="text-2xl text-ink">{seats.reserved}</strong> of {seats.capacity} seats reserved</p>
          <progress aria-label="Seats reserved" max={seats.capacity || 1} value={seats.reserved} className="h-2 w-full"/>
        </Card>}</div>
      </div>
      <Card><h2 className="mb-4 font-semibold">Recent activity</h2>{recent.length ? <ul>{recent.map(entry => <li key={entry.id} className="relative ml-1 border-l border-line pb-4 pl-4 last:border-transparent last:pb-0">
        <span className="absolute -left-[4px] top-1.5 size-[7px] rounded-full bg-sage"/><p className="text-sm font-medium">{entry.action}</p><p className="mt-1 text-xs text-muted">{entry.event && entry.event + " · "}{formatDate(entry.at, tenant.settings?.timezone || "UTC")}</p>
      </li>)}</ul> : <p className="text-sm text-muted">Event and invitation updates will appear here.</p>}</Card>
    </div>
    {lead && firstEvent && <div className="mt-5 flex flex-wrap items-center gap-2 text-sm"><span className="mr-1 text-muted">{firstEvent.name}</span>
      <Link className={buttonVariants({variant:"outline"})} href={base + "/" + firstEvent.id + "/guests#import"}>Import guests</Link>
      <Link className={buttonVariants({variant:"outline"})} href={base + "/" + firstEvent.id + "/tables"}>View seating</Link></div>}
  </>;
}
