import { and, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { dinnerTables, events, guests, responses } from "@/db/schema";
import { scoped, visibleEvents, type Scope, type Tenant } from "./access";
import { seating } from "./reservations";

export const reportTypes = ["guests", "confirmed", "pending", "declined", "cancelled", "allocations", "occupancy"] as const;
export const reportLabels = {
  guests: "Complete guest list", confirmed: "Confirmed attendance", pending: "Pending RSVPs", declined: "Declined attendance",
  cancelled: "Cancelled RSVPs", allocations: "Dinner table allocations", occupancy: "Table occupancy",
};

export async function eventAnalytics(scope: Scope) {
  const [[attendance], tables] = await Promise.all([
    db.select({ total: count(),
      confirmed: sql<number>`count(*) filter (where ${responses.status} = 'confirmed')`.mapWith(Number),
      declined: sql<number>`count(*) filter (where ${responses.status} = 'declined')`.mapWith(Number),
      pending: sql<number>`count(*) filter (where coalesce(${responses.status}, 'pending') = 'pending')`.mapWith(Number),
      cancelled: sql<number>`count(*) filter (where ${responses.status} = 'cancelled')`.mapWith(Number),
    }).from(guests).leftJoin(responses, and(eq(guests.organizationId, responses.organizationId), eq(guests.eventId, responses.eventId), eq(guests.id, responses.guestId)))
      .where(scoped(guests, scope)),
    seating(scope),
  ]);
  const capacity = tables.reduce((sum, table) => sum + table.capacity, 0);
  const reserved = tables.reduce((sum, table) => sum + table.occupied, 0);
  return { ...attendance, tables, capacity, reserved, available: capacity - reserved,
    responseRate: attendance.total ? Math.round(100 * (attendance.total - attendance.pending) / attendance.total) : 0,
    occupancy: capacity ? Math.round(100 * reserved / capacity) : 0 };
}

export function organizationAnalytics(tenant: Tenant, page = 1) {
  return db.select({
    id: events.id, name: events.name, startsAt: events.startsAt, timezone: events.timezone,
    invited: sql<number>`(select count(*) from ${guests} g where g.organization_id = "events"."organization_id" and g.event_id = "events"."id")`.mapWith(Number),
    confirmed: sql<number>`(select count(*) from ${responses} r where r.organization_id = "events"."organization_id" and r.event_id = "events"."id" and r.status = 'confirmed')`.mapWith(Number),
    replied: sql<number>`(select count(*) from ${responses} r where r.organization_id = "events"."organization_id" and r.event_id = "events"."id" and r.status <> 'pending')`.mapWith(Number),
    seats: sql<number>`(select coalesce(sum(t.capacity), 0) from ${dinnerTables} t where t.organization_id = "events"."organization_id" and t.event_id = "events"."id")`.mapWith(Number),
    reserved: sql<number>`(select count(*) from ${responses} r where r.organization_id = "events"."organization_id" and r.event_id = "events"."id" and r.dinner_table_id is not null)`.mapWith(Number),
  }).from(events).where(visibleEvents(tenant)).orderBy(desc(events.startsAt), events.id).limit(25).offset((page - 1) * 25);
}
