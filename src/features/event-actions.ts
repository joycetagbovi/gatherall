"use server";

import { randomBytes } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { eventMembers, events, member, responses } from "@/db/schema";
import { localInstant } from "@/lib/dates";
import { AppError, formError, type FormState } from "@/lib/errors";
import { color, imageUrl, slug, timezone } from "@/lib/validation";
import { assertActive, currentRole, eventKey, isLeadership, lockEvent, log, permissions, requireEvent, requireTenant, scoped, staffActor } from "./access";

const optionalNumber = z.union([z.literal(""), z.coerce.number().int().min(1).max(100000)]).transform((value) => value === "" ? null : value);
const eventInput = z.object({
  name: z.string().trim().min(2).max(150), slug: z.union([z.literal(""), slug]), type: z.string().trim().min(1).max(60), timezone,
  description: z.string().trim().max(5000), banner: imageUrl, color: z.union([z.literal(""), color]).transform((value) => value || null),
  startsAt: z.string(), endsAt: z.string(), deadline: z.string(), venue: z.string().trim().min(1).max(200),
  location: z.string().trim().max(300), dressCode: z.string().trim().max(150), instructions: z.string().trim().max(3000),
  capacity: optionalNumber, publicRsvp: z.literal("on").optional().transform(Boolean), seating: z.literal("on").optional().transform(Boolean),
});
function eventValues(data: FormData) {
  const input = eventInput.parse(Object.fromEntries(data));
  const values = { ...input, startsAt: localInstant(input.startsAt, input.timezone), endsAt: input.endsAt ? localInstant(input.endsAt, input.timezone) : null,
    deadline: localInstant(input.deadline, input.timezone) };
  if (values.deadline > values.startsAt || (values.endsAt && values.endsAt < values.startsAt)) throw new AppError("The RSVP deadline must be before the event, and the end must follow the start.");
  return values;
}
export async function createEvent(orgSlug: string, _: FormState, data: FormData): Promise<FormState> {
  const tenant = await requireTenant(orgSlug);
  if (!isLeadership(tenant.member.role)) return { error: "You cannot create events in this workspace." };
  let id: string;
  try {
    const values = eventValues(data);
    id = await db.transaction(async (tx) => {
      await assertActive(tx, tenant.org.id);
      if (!isLeadership(await currentRole(tx, tenant.org.id, staffActor(tenant)))) throw new AppError("You cannot create events in this workspace.");
      const prefix = values.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 45).replace(/^-+|-+$/g, "") || "event";
      const eventSlug = values.slug || `${prefix}-${randomBytes(10).toString("hex")}`;
      const [event] = await tx.insert(events).values({ ...values, slug: eventSlug, organizationId: tenant.org.id, createdBy: tenant.user.id }).returning({ id: events.id });
      await log(tx, tenant.org.id, "Event created", "event", { userId: tenant.user.id, eventId: event.id });
      return event.id;
    });
  } catch (error) { return formError(error); }
  redirect(`/dashboard/${orgSlug}/events/${id}`);
}
export async function editEvent(orgSlug: string, eventId: string, _: FormState, data: FormData): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId, "event");
  try {
    const values = eventValues(data);
    await db.transaction(async (tx) => {
      const event = await lockEvent(tx, ctx.scope, { actor: staffActor(ctx), permission: "event" });
      if (values.capacity !== null) {
        const [{ total }] = await tx.select({ total: count() }).from(responses).where(and(scoped(responses, ctx.scope), eq(responses.status, "confirmed")));
        if (total > values.capacity) throw new AppError("Capacity cannot be lower than confirmed attendance.");
      }
      await tx.update(events).set({ ...values, slug: values.slug || event.slug, updatedAt: new Date() }).where(eventKey(ctx.scope));
      await log(tx, ctx.org.id, "Event settings updated", "event", { userId: ctx.user.id, eventId });
    });
    revalidatePath(`/dashboard/${orgSlug}`, "layout");
    return { success: "Event saved." };
  } catch (error) { return formError(error); }
}
const lifecycle = {
  publish: { from: ["draft", "closed"], to: "published", label: "Event published" },
  unpublish: { from: ["published", "closed"], to: "draft", label: "Event unpublished" },
  close: { from: ["published"], to: "closed", label: "RSVP submissions closed" },
  complete: { from: ["published", "closed"], to: "completed", label: "Event completed" },
  cancel: { from: ["draft", "published", "closed"], to: "cancelled", label: "Event cancelled" },
  archive: { from: ["completed", "cancelled"], to: null, label: "Event archived" },
} as const;
export async function eventLifecycle(orgSlug: string, eventId: string, operation: keyof typeof lifecycle, _: FormState): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId, "event");
  try {
    const change = lifecycle[z.enum(["publish", "unpublish", "close", "complete", "cancel", "archive"]).parse(operation)];
    await db.transaction(async (tx) => {
      const event = await lockEvent(tx, ctx.scope, { actor: staffActor(ctx), permission: "event" });
      if (!(change.from as readonly string[]).includes(event.status) || event.archivedAt) throw new AppError("This event cannot transition to that state.");
      if (operation === "publish" && event.deadline <= new Date()) throw new AppError("Set a future RSVP deadline before publishing.");
      await tx.update(events).set({ status: change.to ?? event.status, publishedAt: operation === "publish" ? new Date() : operation === "unpublish" ? null : event.publishedAt, archivedAt: operation === "archive" ? new Date() : null, updatedAt: new Date() })
        .where(eventKey(ctx.scope));
      await log(tx, ctx.org.id, change.label, "event", { userId: ctx.user.id, eventId });
    });
    revalidatePath(`/dashboard/${orgSlug}`, "layout");
    return { success: change.label + "." };
  } catch (error) { return formError(error); }
}
export async function duplicateEvent(orgSlug: string, eventId: string, _: FormState): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId, "event");
  if (!isLeadership(ctx.member.role)) return { error: "You cannot create events in this workspace." };
  let id: string;
  try {
    id = await db.transaction(async (tx) => {
      const event = await lockEvent(tx, ctx.scope, { actor: staffActor(ctx), permission: "event", leadership: true });
      const { id: sourceId, createdAt, updatedAt, archivedAt, ...values } = event;
      const [copy] = await tx.insert(events).values({ ...values, name: `${event.name.slice(0, 143)} (copy)`, slug: `${event.slug.slice(0, 58).replace(/-+$/, "")}-${randomBytes(4).toString("hex")}`,
        status: "draft", publishedAt: null, createdBy: ctx.user.id }).returning({ id: events.id });
      await log(tx, ctx.org.id, "Event duplicated", "event", { userId: ctx.user.id, eventId: copy.id, metadata: { sourceId } });
      return copy.id;
    });
  } catch (error) { return formError(error); }
  redirect(`/dashboard/${orgSlug}/events/${id}/settings`);
}
export async function assignManager(orgSlug: string, eventId: string, _: FormState, data: FormData): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId, "event");
  if (!isLeadership(ctx.member.role)) return { error: "You cannot manage event access." };
  try {
    const memberId = z.string().min(1).max(150).parse(data.get("memberId"));
    const grants = z.array(z.enum(permissions)).max(4).parse(data.getAll("permission"));
    await db.transaction(async (tx) => {
      await lockEvent(tx, ctx.scope, { actor: staffActor(ctx), permission: "event", leadership: true });
      const [manager] = await tx.select({ id: member.id }).from(member)
        .where(and(eq(member.organizationId, ctx.org.id), eq(member.id, memberId), eq(member.role, "member")));
      if (!manager) throw new AppError("Choose an event manager from this workspace.");
      if (!grants.length) await tx.delete(eventMembers).where(and(scoped(eventMembers, ctx.scope), eq(eventMembers.memberId, manager.id)));
      else await tx.insert(eventMembers).values({ ...ctx.scope, memberId, permissions: grants })
        .onConflictDoUpdate({ target: [eventMembers.organizationId, eventMembers.eventId, eventMembers.memberId], set: { permissions: grants } });
      await log(tx, ctx.org.id, "Event permissions updated", "event", { userId: ctx.user.id, eventId, resourceId: memberId });
    });
    revalidatePath(`/dashboard/${orgSlug}/events/${eventId}/settings`);
    return { success: "Event permissions saved." };
  } catch (error) { return formError(error); }
}
