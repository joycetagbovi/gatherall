import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db";
import { dinnerTables, eventMembers, events, guests, member, organization, responses, settings, user } from "@/db/schema";
import { resolveMembership, scoped } from "@/features/access";
import { publicEvent, publicGuest } from "@/features/public-rsvp";
import { saveResponse, seating } from "@/features/reservations";
import { digest, makeToken } from "@/features/tokens";

describe.skipIf(!process.env.DATABASE_URL)("PostgreSQL tenant and reservation invariants", () => {
  const suffix = randomUUID();
  const orgId = randomUUID();
  const otherOrg = randomUUID();
  const actorId = randomUUID();
  const tokens = [makeToken(), makeToken(), makeToken()];
  let eventId: string;
  let foreignId: string;
  let people: string[];
  let tables: string[];
  let foreignTable: string;
  const scope = () => ({ organizationId: orgId, eventId });
  const guestActor = (index: number) => ({ tokenHash: digest(tokens[index]) });

  beforeAll(async () => {
    const future = new Date(Date.now() + 3600000);
    const startsAt = new Date(+future + 3600000);
    await db.insert(organization).values([
      { id: orgId, name: "Reservation test", slug: `test-${suffix}`, createdAt: new Date() },
      { id: otherOrg, name: "Foreign workspace", slug: `other-${suffix}`, createdAt: new Date() },
    ]);
    await db.insert(user).values({ id: actorId, name: "Operator", email: `${suffix}@example.org`, emailVerified: true });
    await db.insert(member).values({ id: actorId, organizationId: orgId, userId: actorId, role: "owner", createdAt: new Date() });
    const base = { name: "Reservation test", venue: "Hall", startsAt, deadline: future, timezone: "UTC", status: "published" as const, seating: true };
    const [first, second] = await db.insert(events).values([
      { ...base, organizationId: orgId, slug: "test-event", capacity: 3 },
      { ...base, organizationId: otherOrg, slug: "foreign-event" },
    ]).returning();
    eventId = first.id;
    foreignId = second.id;
    people = (await db.insert(guests).values(tokens.map((token, index) => ({
      ...scope(), name: `Guest ${index}`, tokenHash: digest(token), tokenExpiresAt: future,
    }))).returning()).map((guest) => guest.id);
    const result = await db.insert(dinnerTables).values([
      { ...scope(), name: "Single", capacity: 1 },
      { ...scope(), name: "Double", capacity: 2 },
      { ...scope(), name: "Restricted", capacity: 2, status: "restricted" },
      { organizationId: otherOrg, eventId: foreignId, name: "Foreign", capacity: 2 },
    ]).returning();
    tables = result.slice(0, 3).map((table) => table.id);
    foreignTable = result[3].id;
  });
  afterAll(async () => {
    for (const id of [orgId, otherOrg]) await db.delete(organization).where(eq(organization.id, id));
    await db.delete(user).where(eq(user.id, actorId));
  });
  it("authorises only matching memberships and rejects cross-scope entity foreign keys", async () => {
    await expect(resolveMembership(actorId, `test-${suffix}`)).resolves.toMatchObject({ org: { id: orgId } });
    await expect(resolveMembership(actorId, `other-${suffix}`)).resolves.toBeNull();
    await expect(db.insert(guests).values({ organizationId: otherOrg, eventId, name: "Foreign guest" })).rejects.toThrow();
    await expect(db.insert(eventMembers).values({ organizationId: otherOrg, eventId: foreignId, memberId: actorId, permissions: ["guests"] })).rejects.toThrow();
    await expect(db.insert(responses).values({ ...scope(), guestId: people[0], tableId: foreignTable, status: "confirmed" })).rejects.toThrow();
    await expect(saveResponse(scope(), { status: "confirmed", tableId: foreignTable }, guestActor(0))).rejects.toThrow("unavailable");
  });
  it("rejects a token used in another workspace and returns no PII from seating", async () => {
    await expect(publicGuest(scope(), tokens[0])).resolves.toMatchObject({ name: "Guest 0" });
    await expect(publicGuest({ organizationId: otherOrg, eventId: foreignId }, tokens[0])).resolves.toBeNull();
    await expect(publicGuest(scope(), "bad")).resolves.toBeNull();
    expect((await seating(scope()))[0]).not.toHaveProperty("guestId");
  });
  it("serialises guest and staff attempts at the final seat and keeps the old table when a move fails", async () => {
    const results = await Promise.allSettled([
      saveResponse(scope(), { status: "confirmed", tableId: tables[0] }, guestActor(0)),
      saveResponse(scope(), { status: "confirmed", tableId: tables[0] }, { userId: actorId, memberId: actorId, guestId: people[1] }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const winner = results[0].status === "fulfilled" ? 0 : 1;
    const loser = 1 - winner;
    await saveResponse(scope(), { status: "confirmed", tableId: tables[1] }, guestActor(loser));
    await expect(saveResponse(scope(), { status: "confirmed", tableId: tables[0] }, guestActor(loser))).rejects.toThrow("fully booked");
    expect((await publicGuest(scope(), tokens[loser]))?.tableId).toBe(tables[1]);
    await saveResponse(scope(), { status: "cancelled", tableId: null }, guestActor(winner));
    await saveResponse(scope(), { status: "confirmed", tableId: tables[0] }, guestActor(loser));
    await saveResponse(scope(), { status: "confirmed", tableId: tables[0] }, guestActor(loser));
    const rows = await db.select().from(responses).where(scoped(responses, scope()));
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.guestId === people[winner])?.tableId).toBeNull();
    await expect(saveResponse(scope(), { status: "confirmed", tableId: tables[2] }, guestActor(2))).rejects.toThrow("unavailable");
  });
  it("allows public responses only when enabled and leaves no guest after a failed reservation", async () => {
    const token = makeToken();
    const actor = { tokenHash: digest(token), publicGuest: { name: "Public guest", phone: "+1 (202) 555-0100" } };
    const decline = { status: "declined", tableId: null } as const;
    await expect(saveResponse(scope(), decline, actor)).rejects.toThrow("personal invitation");
    await db.update(events).set({ publicRsvp: true }).where(eq(events.id, eventId));
    try {
      await expect(saveResponse(scope(), { status: "confirmed", tableId: tables[2] }, actor)).rejects.toThrow("unavailable");
      await expect(publicGuest(scope(), token)).resolves.toBeNull();
      const saved = await saveResponse(scope(), decline, actor);
      const retried = await saveResponse(scope(), decline, actor);
      expect(retried.id).toBe(saved.id);
      await expect(publicGuest(scope(), token)).resolves.toMatchObject({ name: actor.publicGuest.name, status: "declined" });
      expect(await db.select({ phone: guests.phone }).from(guests).where(eq(guests.id, saved.guestId)))
        .toEqual([{ phone: actor.publicGuest.phone }]);
    } finally {
      await db.delete(guests).where(and(scoped(guests, scope()), eq(guests.tokenHash, actor.tokenHash)));
      await db.update(events).set({ publicRsvp: false }).where(eq(events.id, eventId));
    }
  });
  it("enforces attendance limits, expiry, revocation, deadline and suspension", async () => {
    await db.update(events).set({ capacity: 1 }).where(eq(events.id, eventId));
    await expect(saveResponse(scope(), { status: "confirmed", tableId: tables[1] }, guestActor(2))).rejects.toThrow("attendance limit");
    await db.update(guests).set({ revokedAt: new Date() }).where(and(scoped(guests, scope()), eq(guests.id, people[2])));
    await expect(publicGuest(scope(), tokens[2])).resolves.toBeNull();
    await db.update(guests).set({ tokenExpiresAt: new Date(0) }).where(and(scoped(guests, scope()), eq(guests.id, people[0])));
    await expect(publicGuest(scope(), tokens[0])).resolves.toBeNull();
    await db.update(events).set({ deadline: new Date(0) }).where(eq(events.id, eventId));
    await expect(saveResponse(scope(), { status: "declined", tableId: null }, guestActor(1))).rejects.toThrow("closed");
    await db.insert(settings).values({ organizationId: orgId, suspendedAt: new Date() });
    await expect(publicEvent(`test-${suffix}`, "test-event")).resolves.toBeNull();
    await expect(resolveMembership(actorId, `test-${suffix}`)).resolves.toBeNull();
    await expect(saveResponse(scope(), { status: "declined", tableId: null }, { userId: actorId, memberId: actorId, guestId: people[0] })).rejects.toThrow("suspended");
  });
});
