import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { ActionForm } from "@/components/forms";
import { Badge, Card, PageHeading, buttonVariants } from "@/components/ui";
import { isLeadership, requireEvent } from "@/features/access";
import { duplicateEvent, eventLifecycle } from "@/features/event-actions";
import { statusLabel, statusTone } from "@/features/events";
import { formatDate } from "@/lib/dates";

export default async function EventPage({ params }: { params: Promise<{ orgSlug: string; eventId: string }> }) {
  const { orgSlug, eventId } = await params;
  const { event, grants, member } = await requireEvent(orgSlug, eventId);
  const base = `/dashboard/${orgSlug}/events/${eventId}`;
  const publicPath = `/rsvp/${orgSlug}/${event.slug}`;
  return <><PageHeading title={event.name} description={`${event.type} · ${formatDate(event.startsAt, event.timezone)} · ${event.venue}`}>
    <div className="flex flex-wrap items-center gap-2"><Badge tone={statusTone[event.status]}>{event.archivedAt ? "Archived" : statusLabel[event.status]}</Badge>
      {grants.includes("event") && <Link href={base + "/preview"} className={buttonVariants({ variant: "outline" })}>Preview</Link>}
      {["published", "closed", "completed"].includes(event.status) && !event.archivedAt && <Link className={buttonVariants({ variant: "outline" })} href={publicPath}>Public event link <ExternalLink size={15} /></Link>}</div>
  </PageHeading>
    <div className="grid gap-4 md:grid-cols-2"><Card><h2 className="mb-3 font-semibold">Event details</h2>
      <p className="whitespace-pre-wrap text-sm text-muted">{event.description || "No description has been added."}</p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-3 text-sm"><dt className="text-muted">RSVP deadline</dt><dd>{formatDate(event.deadline, event.timezone)} ({event.timezone})</dd><dt className="text-muted">Capacity</dt><dd>{event.capacity ?? "Unlimited"}</dd><dt className="text-muted">Dinner seating</dt><dd>{event.seating ? "Enabled" : "Disabled"}</dd></dl>
    </Card>
    {grants.includes("event") && <Card><h2 className="mb-3 font-semibold">Manage event</h2><div className="flex flex-wrap gap-2">
      {!event.archivedAt && <>
        {["draft", "closed"].includes(event.status) && <ActionForm action={eventLifecycle.bind(null, orgSlug, eventId, "publish")} submit={event.status === "draft" ? "Publish event" : "Reopen RSVPs"} />}
        {["published", "closed"].includes(event.status) && <ActionForm action={eventLifecycle.bind(null, orgSlug, eventId, "unpublish")} submit="Unpublish" variant="outline" />}
        {event.status === "published" && <ActionForm action={eventLifecycle.bind(null, orgSlug, eventId, "close")} submit="Close RSVPs" variant="outline" />}
        {["published", "closed"].includes(event.status) && <ActionForm action={eventLifecycle.bind(null, orgSlug, eventId, "complete")} submit="Mark completed" variant="outline" />}
        {["draft", "published", "closed"].includes(event.status) && <ActionForm action={eventLifecycle.bind(null, orgSlug, eventId, "cancel")} submit="Cancel event" variant="danger" />}
        {["completed", "cancelled"].includes(event.status) && <ActionForm action={eventLifecycle.bind(null, orgSlug, eventId, "archive")} submit="Archive event" variant="outline" />}
      </>}
      {isLeadership(member.role) && <ActionForm action={duplicateEvent.bind(null, orgSlug, eventId)} submit="Duplicate as draft" variant="outline" />}
    </div></Card>}</div>
  </>;
}
