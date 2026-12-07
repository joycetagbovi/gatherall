import Link from "next/link";
import { Plus } from "lucide-react";
import { Button, PageHeading, buttonVariants } from "@/components/ui";
import { EventList } from "@/components/event-list";
import { Pagination, pageNumber } from "@/components/pagination";
import { isLeadership, requireTenant } from "@/features/access";
import { eventList, statusLabel } from "@/features/events";

export default async function EventsPage({ params, searchParams }: { params: Promise<{ orgSlug: string }>; searchParams: Promise<Record<string, string>> }) {
  const { orgSlug } = await params;
  const query = await searchParams;
  const page = pageNumber(query.page);
  const search = typeof query.search === "string" ? query.search : "";
  const status = typeof query.status === "string" ? query.status : "";
  const views = {
    guests: { title: "Guests", description: "Choose an event to manage its guest list.", permission: "guests" },
    responses: { title: "RSVP responses", description: "Choose an event to see guest replies.", permission: "guests" },
    tables: { title: "Dinner tables", description: "Choose an event to arrange its dinner seating.", permission: "tables" },
  } as const;
  const task = query.task === "guests" || query.task === "responses" || query.task === "tables" ? query.task : undefined;
  const view = task ? views[task] : undefined;
  const tenant = await requireTenant(orgSlug);
  const { items, total } = await eventList(tenant, page, { search, status, permission: view?.permission });
  const base = `/dashboard/${orgSlug}/events`;
  return <><PageHeading title={view?.title || "Events"} description={view?.description || "Manage event details, invitations and seating."}>{isLeadership(tenant.member.role) && <Link className={buttonVariants()} href={base + "/new"}><Plus size={17} /> New event</Link>}</PageHeading>
    <form className="mb-4 flex flex-wrap gap-2">{task && <input type="hidden" name="task" value={task}/>}<input className="field w-full sm:w-60" aria-label="Search events" name="search" placeholder="Search events" maxLength={100} defaultValue={search} />
      <select className="field w-full sm:w-40" aria-label="Event status" name="status" defaultValue={status}><option value="">All statuses</option>{Object.entries(statusLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
      <Button variant="outline">Filter</Button></form>
    <EventList items={items} base={base} suffix={task ? "/" + task : ""} /><Pagination page={page} total={total} size={20} filters={{ search, status, task }} /></>;
}
