import { and, count, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { db, type Transaction } from "@/db";
import { dinnerTables, guests, responses } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { currentEventGrants, lockEvent, log, scoped, type Scope, type StaffActor } from "./access";

export type ResponseInput = { status: "pending" | "confirmed" | "declined" | "cancelled"; tableId: string | null };
type Actor = (StaffActor & { guestId: string }) | { tokenHash: string; publicGuest?: { name: string; phone: string } };

export async function saveResponse(scope: Scope, input: ResponseInput, actor: Actor) {
  return db.transaction(async (tx) => {
    const event = await lockEvent(tx, scope);
    const now = new Date();
    const organizer = "userId" in actor;
    const grants = organizer ? await currentEventGrants(tx, scope, actor) : [];
    if (organizer && !grants.includes("guests") && !grants.includes("tables")) throw new AppError("You cannot update attendance.");
    if (organizer && input.tableId && !grants.includes("tables")) throw new AppError("You cannot assign dinner tables.");
    if (event.status === "cancelled" || event.archivedAt || (!organizer && (event.status !== "published" || event.deadline <= now))) {
      throw new AppError("RSVP submissions are closed.");
    }
    const publicGuest = organizer ? undefined : actor.publicGuest;
    if (publicGuest && !event.publicRsvp) throw new AppError("This event requires a personal invitation.");
    let [guest] = await tx.select({ id: guests.id, expiresAt: guests.tokenExpiresAt }).from(guests).where(and(scoped(guests, scope),
      organizer ? eq(guests.id, actor.guestId) : and(eq(guests.tokenHash, actor.tokenHash), isNull(guests.revokedAt), gt(guests.tokenExpiresAt, now))));
    if (!guest && !organizer && publicGuest) {
      const expiresAt = new Date((event.endsAt ?? event.startsAt).getTime() + 7 * 86400000);
      [guest] = await tx.insert(guests).values({
        ...scope, ...publicGuest, tokenHash: actor.tokenHash, tokenExpiresAt: expiresAt,
      }).returning({ id: guests.id, expiresAt: guests.tokenExpiresAt });
    }
    if (!guest) throw new AppError("This invitation is unavailable.");
    const where = and(scoped(responses, scope), eq(responses.guestId, guest.id));
    const [current] = await tx.select().from(responses).where(where);
    if (organizer && !grants.includes("guests") && current?.status !== input.status) throw new AppError("Only confirmed guests can be assigned to a table.");
    const keepCurrentTable = (organizer && !grants.includes("tables")) || (!organizer && !event.seating && !input.tableId);
    const tableId = input.status === "confirmed" ? (keepCurrentTable ? current?.tableId ?? null : input.tableId) : null;
    if (!organizer && event.seating && input.status === "confirmed" && !tableId) throw new AppError("Choose a dinner table to confirm attendance.");
    if (current?.status === input.status && current.tableId === tableId) return { ...current, expiresAt: guest.expiresAt };
    if (!organizer && input.status === "cancelled" && current?.status !== "confirmed") throw new AppError("There is no confirmed RSVP to cancel.");
    if (input.status === "confirmed" && current?.status !== "confirmed" && event.capacity !== null) {
      const [{ total }] = await tx.select({ total: count() }).from(responses)
        .where(and(scoped(responses, scope), eq(responses.status, "confirmed")));
      if (total >= event.capacity) throw new AppError("This event has reached its attendance limit.");
    }
    if (tableId && tableId !== current?.tableId) {
      if (!organizer && !event.seating) throw new AppError("This event does not offer guest table selection.");
      const [table] = await tx.select().from(dinnerTables).where(and(scoped(dinnerTables, scope), eq(dinnerTables.id, tableId)));
      if (!table || table.status === "disabled" || (!organizer && table.status === "restricted")) throw new AppError("This table is unavailable.");
      const occupied = await tableOccupancy(tx, scope, tableId, guest.id);
      if (occupied >= table.capacity) throw new AppError("This table is fully booked. Choose another table.");
    }
    const values = { ...input, tableId, respondedAt: now, updatedAt: now };
    const [result] = await tx.insert(responses).values({ ...scope, guestId: guest.id, ...values })
      .onConflictDoUpdate({ target: [responses.organizationId, responses.eventId, responses.guestId], set: values }).returning();
    await log(tx, scope.organizationId, organizer ? "Attendance updated by staff" : "Guest RSVP updated", "rsvp",
      { userId: organizer ? actor.userId : undefined, eventId: scope.eventId, resourceId: guest.id });
    return { ...result, expiresAt: guest.expiresAt };
  });
}
export async function tableOccupancy(tx: Transaction, scope: Scope, tableId: string, excludeGuest?: string) {
  const [{ occupied }] = await tx.select({ occupied: count() }).from(responses).where(and(scoped(responses, scope),
    eq(responses.tableId, tableId), eq(responses.status, "confirmed"), excludeGuest ? ne(responses.guestId, excludeGuest) : undefined));
  return occupied;
}
export function seating(scope: Scope) {
  return db.select({
    id: dinnerTables.id, name: dinnerTables.name, capacity: dinnerTables.capacity, shape: dinnerTables.shape,
    status: dinnerTables.status, category: dinnerTables.category, displayOrder: dinnerTables.displayOrder,
    occupied: sql<number>`count(${responses.id})`.mapWith(Number),
  }).from(dinnerTables).leftJoin(responses, and(eq(responses.organizationId, dinnerTables.organizationId),
    eq(responses.eventId, dinnerTables.eventId), eq(responses.tableId, dinnerTables.id), eq(responses.status, "confirmed")))
    .where(scoped(dinnerTables, scope)).groupBy(dinnerTables.id).orderBy(dinnerTables.displayOrder, dinnerTables.name);
}
