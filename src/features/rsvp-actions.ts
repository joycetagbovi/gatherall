"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { appUrl } from "@/lib/email";
import { AppError, formError, type FormState } from "@/lib/errors";
import { requireEvent, staffActor } from "./access";
import { publicEvent, publicGuest, publicRateLimit } from "./public-rsvp";
import { saveResponse } from "./reservations";
import { digest, invitationToken, rsvpCookie, rsvpPath } from "./tokens";

const responseSchema = z.object({
  status: z.enum(["pending", "confirmed", "declined", "cancelled"]),
  tableId: z.union([z.literal(""), z.uuid()]).optional().transform((value) => value || null),
});
export async function exchangeInvitation(orgSlug: string, eventSlug: string, token: string): Promise<FormState> {
  try {
    await publicRateLimit(await headers(), "open");
    if (!invitationToken.test(token)) throw new AppError("This invitation link is invalid or expired.");
    const current = await publicEvent(orgSlug, eventSlug);
    if (!current) throw new AppError("This invitation link is invalid or expired.");
    const guest = await publicGuest({ organizationId: current.org.id, eventId: current.event.id }, token);
    if (!guest) throw new AppError("This invitation link is invalid or expired.");
    (await cookies()).set(rsvpCookie(current.event.id), token, {
      httpOnly: true, secure: appUrl().startsWith("https:"), sameSite: "lax",
      path: rsvpPath(orgSlug, eventSlug), expires: guest.expiresAt ?? undefined,
    });
    return { success: "Invitation opened." };
  } catch (error) { return formError(error); }
}
export async function guestResponse(orgSlug: string, eventSlug: string, _: FormState, data: FormData): Promise<FormState> {
  try {
    await publicRateLimit(await headers(), "response");
    const input = responseSchema.parse(Object.fromEntries(data));
    if (input.status === "pending") throw new AppError("Choose an attendance response.");
    const current = await publicEvent(orgSlug, eventSlug);
    if (!current) throw new AppError("This invitation is unavailable.");
    const token = (await cookies()).get(rsvpCookie(current.event.id))?.value;
    if (!token || !invitationToken.test(token)) throw new AppError("Open your personal invitation link to respond.");
    await saveResponse({ organizationId: current.org.id, eventId: current.event.id }, input, { tokenHash: digest(token) });
    revalidatePath(rsvpPath(orgSlug, eventSlug));
    return { success: "Your RSVP was saved." };
  } catch (error) { return formError(error); }
}
export async function staffResponse(orgSlug: string, eventId: string, guestId: string, _: FormState, data: FormData): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId);
  try {
    const input = responseSchema.parse(Object.fromEntries(data));
    const id = z.uuid().parse(guestId);
    await saveResponse(ctx.scope, input, { ...staffActor(ctx), guestId: id });
    revalidatePath(`/dashboard/${orgSlug}`, "layout");
    return { success: "Attendance saved." };
  } catch (error) { return formError(error); }
}
