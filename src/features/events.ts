import { and, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { activity, events, guests, responses } from "@/db/schema";
import { visibleEvents, type Tenant } from "./access";

export const statusLabel: Record<typeof events.$inferSelect.status, string> = {
  draft: "Draft", published: "Published", closed: "RSVP closed", completed: "Completed", cancelled: "Cancelled",
};
export const statusTone = { draft: "neutral", published: "green", closed: "amber", completed: "neutral", cancelled: "red" } as const;

export async function eventList(tenant: Tenant, page = 1, filters: { search?: string; status?: string } = {}, size = 20) {
  const status = events.status.enumValues.find((value) => value === filters.status);
  const where = and(visibleEvents(tenant), status ? eq(events.status, status) : undefined,
    filters.search ? sql`strpos(lower(${events.name}), lower(${filters.search.slice(0, 100)})) > 0` : undefined);
  const [items, [total]] = await Promise.all([
    db.select().from(events).where(where).orderBy(sql`${events.archivedAt} is not null`, desc(events.startsAt), events.id).limit(size).offset((page - 1) * size),
    db.select({ value: count() }).from(events).where(where),
  ]);
  return { items, total: total.value };
}
export async function dashboard(tenant: Tenant) {
  const visible = visibleEvents(tenant);
  const [eventRows, guestRows, recent] = await Promise.all([
    db.select({ total: count(), upcoming: sql<number>`count(*) filter (where ${events.startsAt} >= now() and ${events.status} in ('published', 'closed'))`.mapWith(Number),
      completed: sql<number>`count(*) filter (where ${events.status} = 'completed')`.mapWith(Number) }).from(events).where(visible),
    db.select({ total: count(), confirmed: sql<number>`count(*) filter (where ${responses.status} = 'confirmed')`.mapWith(Number),
      declined: sql<number>`count(*) filter (where ${responses.status} = 'declined')`.mapWith(Number),
      cancelled: sql<number>`count(*) filter (where ${responses.status} = 'cancelled')`.mapWith(Number),
      pending: sql<number>`count(*) filter (where coalesce(${responses.status}, 'pending') = 'pending')`.mapWith(Number),
    }).from(events).innerJoin(guests, and(eq(events.organizationId, guests.organizationId), eq(events.id, guests.eventId)))
      .leftJoin(responses, and(eq(responses.organizationId, guests.organizationId), eq(responses.eventId, guests.eventId), eq(responses.guestId, guests.id))).where(visible),
    db.select({ id: activity.id, action: activity.action, at: activity.createdAt, event: events.name })
      .from(activity).leftJoin(events, and(eq(activity.organizationId, events.organizationId), eq(activity.eventId, events.id)))
      .where(and(eq(activity.organizationId, tenant.org.id), tenant.member.role === "member" ? visible : undefined))
      .orderBy(desc(activity.createdAt)).limit(6),
  ]);
  return { event: eventRows[0], guest: guestRows[0], recent };
}
