import { and, asc, count, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { attendanceStatus, dinnerTables, guests, responses } from "@/db/schema";
import { scoped, type Scope } from "./access";

export const guestRows = () => db.select({
  id: guests.id, name: guests.name, email: guests.email, phone: guests.phone, category: guests.category,
  tokenExpiresAt: guests.tokenExpiresAt, revokedAt: guests.revokedAt,
  status: sql<typeof attendanceStatus.enumValues[number]>`coalesce(${responses.status}, 'pending')`,
  tableId: responses.tableId, table: dinnerTables.name, respondedAt: responses.respondedAt,
}).from(guests)
  .leftJoin(responses, and(eq(guests.organizationId, responses.organizationId), eq(guests.eventId, responses.eventId), eq(guests.id, responses.guestId)))
  .leftJoin(dinnerTables, and(eq(dinnerTables.organizationId, guests.organizationId), eq(dinnerTables.eventId, guests.eventId), eq(dinnerTables.id, responses.tableId)))
  .$dynamic();

export async function guestList(scope: Scope, page: number, filters: { search?: string; status?: string }) {
  const status = attendanceStatus.enumValues.find((value) => value === filters.status);
  const search = filters.search?.slice(0, 100);
  const where = and(scoped(guests, scope),
    search ? or(...[guests.name, guests.email, guests.phone, guests.category].map((column) => sql`strpos(lower(${column}), lower(${search})) > 0`)) : undefined,
    status ? sql`coalesce(${responses.status}, 'pending') = ${status}` : undefined);
  const [items, [total]] = await Promise.all([
    guestRows().where(where).orderBy(asc(guests.name), guests.id).limit(20).offset((page - 1) * 20),
    db.select({ value: count() }).from(guests).leftJoin(responses, and(eq(guests.organizationId, responses.organizationId),
      eq(guests.eventId, responses.eventId), eq(guests.id, responses.guestId))).where(where),
  ]);
  return { items, total: total.value };
}
