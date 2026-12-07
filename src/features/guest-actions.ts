"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { guests } from "@/db/schema";
import { appUrl } from "@/lib/email";
import { AppError, formError, type FormState } from "@/lib/errors";
import { uuid } from "@/lib/validation";
import { lockEvent, log, requireEvent, scoped, staffActor } from "./access";
import { guestInput, parseGuests } from "./guest-input";
import { digest, makeToken, rsvpPath } from "./tokens";

export async function saveGuest(orgSlug: string, eventId: string, guestId: string | null, _: FormState, data: FormData): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId, "guests");
  try {
    const input = guestInput.parse(Object.fromEntries(data));
    await db.transaction(async (tx) => {
      await lockEvent(tx, ctx.scope, { actor: staffActor(ctx), permission: "guests" });
      const [guest] = guestId
        ? await tx.update(guests).set({ ...input, updatedAt: new Date() }).where(and(scoped(guests, ctx.scope), eq(guests.id, uuid.parse(guestId)))).returning({ id: guests.id })
        : await tx.insert(guests).values({ ...input, ...ctx.scope }).returning({ id: guests.id });
      if (!guest) throw new AppError("Guest unavailable.");
      await log(tx, ctx.org.id, guestId ? "Guest updated" : "Guest added", "guest", { userId: ctx.user.id, eventId, resourceId: guest.id });
    });
    revalidatePath(`/dashboard/${orgSlug}`, "layout");
    return { success: guestId ? "Guest updated." : "Guest added." };
  } catch (error) { return formError(error); }
}
export async function importGuests(orgSlug: string, eventId: string, _: FormState, data: FormData): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId, "guests");
  try {
    const file = data.get("csv");
    if (!(file instanceof File) || file.size < 1 || file.size > 512_000) throw new AppError("Choose a CSV file up to 500 KB.");
    const rows = parseGuests(await file.text());
    await db.transaction(async (tx) => {
      await lockEvent(tx, ctx.scope, { actor: staffActor(ctx), permission: "guests" });
      await tx.insert(guests).values(rows.map((guest) => ({ ...guest, ...ctx.scope })));
      await log(tx, ctx.org.id, "Guest list imported", "guest", { userId: ctx.user.id, eventId, metadata: { count: rows.length } });
    });
    revalidatePath(`/dashboard/${orgSlug}`, "layout");
    return { success: `${rows.length} guest${rows.length === 1 ? "" : "s"} imported.` };
  } catch (error) { return formError(error); }
}
export async function manageGuest(orgSlug: string, eventId: string, guestId: string, operation: "issue" | "revoke" | "remove", _: FormState): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId, "guests");
  try {
    const token = operation === "issue" ? makeToken() : null;
    const label = { issue: "Guest invitation issued", revoke: "Guest invitation revoked", remove: "Guest removed" }[operation];
    if (!label) throw new AppError("Unknown guest operation.");
    const eventSlug = await db.transaction(async (tx) => {
      const event = await lockEvent(tx, ctx.scope, { actor: staffActor(ctx), permission: "guests" });
      const where = and(scoped(guests, ctx.scope), eq(guests.id, uuid.parse(guestId)));
      const end = new Date(Math.max(event.startsAt.getTime(), event.endsAt?.getTime() ?? 0) + 7 * 86400000);
      const [guest] = operation === "remove" ? await tx.delete(guests).where(where).returning({ id: guests.id })
        : await tx.update(guests).set({
          tokenHash: token ? digest(token) : null, tokenExpiresAt: token ? end : null, revokedAt: token ? null : new Date(), updatedAt: new Date(),
        }).where(where).returning({ id: guests.id });
      if (!guest) throw new AppError("Guest unavailable.");
      await log(tx, ctx.org.id, label, "guest", { userId: ctx.user.id, eventId, resourceId: guestId });
      return event.slug;
    });
    revalidatePath(`/dashboard/${orgSlug}`, "layout");
    return { success: label + ".", link: token ? `${appUrl()}${rsvpPath(orgSlug, eventSlug)}#invite=${token}` : undefined };
  } catch (error) { return formError(error); }
}
