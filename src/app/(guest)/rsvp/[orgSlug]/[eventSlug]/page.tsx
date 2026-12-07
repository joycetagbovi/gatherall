import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { EventInvitation } from "@/components/event-invitation";
import { InvitationEntry } from "@/components/invitation-entry";
import { RsvpForm } from "@/components/rsvp-form";
import { ActionForm } from "@/components/forms";
import { Badge, Card } from "@/components/ui";
import { attendanceLimitReached, publicEventPresentation, publicGuest, rsvpOpen } from "@/features/public-rsvp";
import { seating } from "@/features/reservations";
import { guestResponse } from "@/features/rsvp-actions";
import { rsvpCookie } from "@/features/tokens";
import { formatDate } from "@/lib/dates";

export const metadata = { title: "Event invitation", robots: { index: false, follow: false } };
export default async function PublicPage({ params, searchParams }: { params: Promise<{ orgSlug: string; eventSlug: string }>; searchParams: Promise<{ invitation?: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const current = await publicEventPresentation(orgSlug, eventSlug);
  if (!current) notFound();
  const { event, org } = current;
  const scope = { organizationId: org.id, eventId: event.id };
  const token = (await cookies()).get(rsvpCookie(event.id))?.value;
  const guest = token ? await publicGuest(scope, token) : null;
  const open = rsvpOpen(event);
  const [tables, fullyBooked] = await Promise.all([
    guest && open && event.seating ? seating(scope) : [],
    guest && open && guest.status !== "confirmed" ? attendanceLimitReached(scope, event.capacity) : false,
  ]);
  const closedMessage = event.status === "published" && event.deadline <= new Date()
    ? "The RSVP deadline has passed. Contact the organiser to request a change." : "RSVP submissions are closed.";
  const query = await searchParams;
  const action = guestResponse.bind(null, orgSlug, eventSlug);
  const form = guest && open && <RsvpForm key={`${guest.id}-${guest.status}-${guest.tableId}`} action={action} name={guest.name}
    status={guest.status} tableId={guest.tableId} tables={tables} seating={event.seating} fullyBooked={fullyBooked}/>;
  return <main id="main"><EventInvitation {...current}>
    <InvitationEntry orgSlug={orgSlug} eventSlug={eventSlug} />
    {query.invitation === "invalid" && <p className="mt-4 text-sm text-red-800" role="alert">This invitation link is invalid or expired.</p>}
    <div className="mt-4"><Card>
      {event.status === "cancelled" && <p className="mb-3 font-semibold text-red-800">This event has been cancelled.</p>}
      {guest ? <>
        {guest.status && guest.status !== "pending" && <div className="mb-4 rounded-xl border border-line bg-paper p-4" role="status">
          <h2 className="font-display text-2xl tracking-tight">Response received</h2><p className="mt-1 text-sm">RSVP for {guest.name}</p><p className="my-2"><Badge tone={guest.status === "confirmed" ? "green" : "neutral"}>{guest.status[0].toUpperCase() + guest.status.slice(1)}</Badge></p>
          <p className="text-sm text-muted">{event.name} · {formatDate(event.startsAt, event.timezone)} · {event.venue}</p>
          {guest.table && <p className="mt-2 text-sm font-medium">Dinner table: {guest.table}</p>}
        </div>}
        {open ? <>{guest.status && guest.status !== "pending" ? <details><summary className="py-2 text-sm font-semibold text-brand">Update your response</summary><div className="mt-4">{form}</div></details> : form}
          {guest.status === "confirmed" && <ActionForm className="mt-4" action={action} submit="Cancel my RSVP" variant="outline"><input name="status" value="cancelled" type="hidden" /></ActionForm>}</>
          : <p className="text-sm text-muted">{closedMessage}</p>}
      </> : <p className="text-sm text-muted">{open ? "Open the personal link in your invitation to RSVP." : closedMessage}</p>}
    </Card></div>
  </EventInvitation></main>;
}
