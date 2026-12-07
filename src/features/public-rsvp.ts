import { and, count, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { dinnerTables, events, guests, organization, publicLimits, responses, settings } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { slug } from "@/lib/validation";
import { scoped, type Scope } from "./access";
import { digest, invitationToken } from "./tokens";

const published = or(inArray(events.status, ["published", "closed", "completed"]),
  and(eq(events.status, "cancelled"), isNotNull(events.publishedAt)));
const publicScope = (orgSlug: string, eventSlug: string) => and(eq(organization.slug, orgSlug), eq(events.slug, eventSlug),
  isNull(settings.suspendedAt), isNull(events.archivedAt), published);

export async function publicEvent(orgSlug: string, eventSlug: string) {
  if (!slug.safeParse(orgSlug).success || !slug.safeParse(eventSlug).success) return null;
  return (await db.select({ event: events, org: organization, branding: settings }).from(events)
    .innerJoin(organization, eq(organization.id, events.organizationId)).leftJoin(settings, eq(settings.organizationId, organization.id))
    .where(publicScope(orgSlug, eventSlug)).limit(1))[0] ?? null;
}

const serializedDateFields = new Set(["startsAt", "endsAt", "deadline", "updatedAt", "createdAt", "archivedAt", "publishedAt", "suspendedAt"]);

export async function publicEventPresentation(orgSlug: string, eventSlug: string) {
  if (!slug.safeParse(orgSlug).success || !slug.safeParse(eventSlug).success) return null;
  const [version] = await db.select({ eventId: events.id, eventVersion: events.updatedAt, brandingVersion: settings.updatedAt })
    .from(events).innerJoin(organization, eq(organization.id, events.organizationId)).leftJoin(settings, eq(settings.organizationId, organization.id))
    .where(publicScope(orgSlug, eventSlug)).limit(1);
  if (!version) return null;
  // Only the public presentation is cached. The live lookup above checks visibility and workspace status.
  const cached = await unstable_cache(async () => {
    const [presentation] = await db.select({
      event: {
        capacity: events.capacity, id: events.id, name: events.name, type: events.type, description: events.description, banner: events.banner,
        color: events.color, startsAt: events.startsAt, timezone: events.timezone, venue: events.venue,
        location: events.location, deadline: events.deadline, dressCode: events.dressCode, instructions: events.instructions,
        status: events.status, seating: events.seating, publicRsvp: events.publicRsvp, archivedAt: events.archivedAt,
      },
      org: { id: organization.id, name: organization.name, logo: organization.logo },
      branding: { color: settings.color, contact: settings.contact },
    }).from(events).innerJoin(organization, eq(organization.id, events.organizationId))
      .leftJoin(settings, eq(settings.organizationId, organization.id)).where(publicScope(orgSlug, eventSlug)).limit(1);
    return presentation ? JSON.stringify(presentation) : null;
  }, ["public-event", orgSlug, eventSlug, version.eventId, version.eventVersion.toISOString(), version.brandingVersion?.toISOString() ?? ""], {
    revalidate: 120,
  })();
  if (!cached) return null;
  type Event = typeof events.$inferSelect;
  type Presentation = {
    event: Pick<Event, "capacity" | "id" | "name" | "type" | "description" | "banner" | "color" | "startsAt" | "timezone" |
      "venue" | "location" | "deadline" | "dressCode" | "instructions" | "status" | "seating" | "publicRsvp" | "archivedAt">;
    org: Pick<typeof organization.$inferSelect, "id" | "name" | "logo">;
    branding: Pick<typeof settings.$inferSelect, "color" | "contact"> | null;
  };
  return JSON.parse(cached, (key, value: unknown) => serializedDateFields.has(key) && typeof value === "string" ? new Date(value) : value) as Presentation;
}
export async function publicGuest(scope: Scope, token: string) {
  if (!invitationToken.test(token)) return null;
  return (await db.select({ id: guests.id, name: guests.name, expiresAt: guests.tokenExpiresAt,
    status: responses.status, tableId: responses.tableId, table: dinnerTables.name, respondedAt: responses.respondedAt })
    .from(guests).leftJoin(responses, and(eq(responses.organizationId, guests.organizationId), eq(responses.eventId, guests.eventId), eq(responses.guestId, guests.id)))
    .leftJoin(dinnerTables, and(eq(dinnerTables.organizationId, guests.organizationId), eq(dinnerTables.eventId, guests.eventId), eq(dinnerTables.id, responses.tableId)))
    .where(and(scoped(guests, scope), eq(guests.tokenHash, digest(token)), isNull(guests.revokedAt), gt(guests.tokenExpiresAt, new Date())))
    .limit(1))[0] ?? null;
}
export async function attendanceLimitReached(scope: Scope, capacity: number | null) {
  if (capacity == null) return false;
  const [confirmed] = await db.select({ total: count() }).from(responses)
    .where(and(scoped(responses, scope), eq(responses.status, "confirmed")));
  return confirmed.total >= capacity;
}
export function rsvpOpen(event: Pick<typeof events.$inferSelect, "status" | "deadline" | "archivedAt">) {
  return event.status === "published" && !event.archivedAt && event.deadline > new Date();
}
export async function publicRateLimit(headers: Headers, operation: "open" | "response") {
  const source = process.env.VERCEL === "1" ? headers.get("x-vercel-forwarded-for") : headers.get("x-forwarded-for");
  const key = digest(`${operation}:${source?.split(",")[0]?.trim() ?? "local"}`);
  const bucket = Math.floor(Date.now() / 60000);
  const [counter] = await db.insert(publicLimits).values({ key, bucket, hits: 1 }).onConflictDoUpdate({
    target: publicLimits.key,
    set: { bucket, hits: sql`case when ${publicLimits.bucket} = ${bucket} then ${publicLimits.hits} + 1 else 1 end` },
  }).returning({ hits: publicLimits.hits });
  if (counter.hits > (operation === "open" ? 45 : 20)) throw new AppError("Too many requests. Try again in a minute.");
  if (counter.hits === 1 && Math.random() < 0.02) await db.delete(publicLimits).where(lt(publicLimits.bucket, bucket - 1440));
}
