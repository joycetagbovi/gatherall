import { and, eq } from "drizzle-orm";
import { ActionForm, Field } from "@/components/forms";
import { EventFields } from "@/components/event-form";
import { Card, PageHeading } from "@/components/ui";
import { db } from "@/db";
import { eventMembers, member, user } from "@/db/schema";
import { isLeadership, permissions, requireEvent, scoped } from "@/features/access";
import { assignManager, editEvent } from "@/features/event-actions";

export default async function EventSettings({ params }: { params: Promise<{ orgSlug: string; eventId: string }> }) {
  const { orgSlug, eventId } = await params;
  const ctx = await requireEvent(orgSlug, eventId, "event");
  const managers = isLeadership(ctx.member.role) ? await db.select({ id: member.id, name: user.name, permissions: eventMembers.permissions })
    .from(member).innerJoin(user, eq(user.id, member.userId))
    .leftJoin(eventMembers, and(scoped(eventMembers, ctx.scope), eq(eventMembers.memberId, member.id)))
    .where(and(eq(member.organizationId, ctx.org.id), eq(member.role, "member"))).orderBy(user.name) : [];
  return <><PageHeading title="Event settings" description={ctx.event.name} />
    <Card className="max-w-4xl"><ActionForm action={editEvent.bind(null, orgSlug, eventId)} submit="Save event"><EventFields event={ctx.event} timezone={ctx.event.timezone} /></ActionForm></Card>
    {isLeadership(ctx.member.role) && <Card className="mt-4 max-w-4xl"><h2 className="mb-4 font-semibold">Event manager permissions</h2>
      {managers.length ? <div className="grid gap-4 sm:grid-cols-2">{managers.map((manager) => <ActionForm key={manager.id} action={assignManager.bind(null, orgSlug, eventId)} submit="Save permissions" variant="outline" className="rounded-lg border border-line p-4">
        <input type="hidden" name="memberId" value={manager.id} /><h3 className="text-sm font-semibold">{manager.name}</h3>
        <div className="grid grid-cols-2 gap-3">{permissions.map((permission) => <Field key={permission} label={{ event: "Event settings", guests: "Guests", tables: "Tables", reports: "Reports" }[permission]} name="permission" value={permission} type="checkbox" defaultChecked={manager.permissions?.includes(permission)} />)}</div>
      </ActionForm>)}</div> : <p className="text-sm text-muted">Invite event managers from Team members to assign them here.</p>}
    </Card>}
  </>;
}
