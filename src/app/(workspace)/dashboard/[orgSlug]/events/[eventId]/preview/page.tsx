import { EventInvitation } from "@/components/event-invitation";
import { requireEvent } from "@/features/access";

export default async function Preview({ params }: { params: Promise<{ orgSlug: string; eventId: string }> }) {
  const { orgSlug, eventId } = await params;
  const ctx = await requireEvent(orgSlug, eventId, "event");
  return <EventInvitation event={ctx.event} org={ctx.org} branding={ctx.settings} preview />;
}
