import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { appUrl } from "@/lib/email";
import { AppError, formError, type FormState } from "@/lib/errors";
import { publicEvent, publicRateLimit } from "./public-rsvp";
import { saveResponse } from "./reservations";
import { digest, invitationToken, rsvpCookie, rsvpPath } from "./tokens";

export const optionalRsvpTable = z.union([z.literal(""), z.uuid()]).optional().transform(value => value || null);

const publicResponseSchema = z.object({
  status: z.enum(["confirmed", "declined"]),
  tableId: optionalRsvpTable,
  name: z.string().trim().min(1, "Enter your name.").max(150),
  phone: z.string({ error: "Enter your phone number." }).trim().min(1, "Enter your phone number.").max(60)
    .refine(value => /^\+?\d{4,15}$/.test(value.replace(/[\s().-]/g, "")), "Enter a valid phone number."),
});

export async function setRsvpCookie(eventId: string, orgSlug: string, eventSlug: string, token: string, expiresAt: Date | null) {
  (await cookies()).set(rsvpCookie(eventId), token, {
    httpOnly: true, secure: appUrl().startsWith("https:"), sameSite: "lax",
    path: rsvpPath(orgSlug, eventSlug), expires: expiresAt ?? undefined,
  });
}

export async function submitPublicResponse(
  orgSlug: string, eventSlug: string, eventId: string, token: string, data: FormData,
): Promise<FormState> {
  try {
    await publicRateLimit(await headers(), "response");
    const { name, phone, ...input } = publicResponseSchema.parse(Object.fromEntries(data));
    const current = await publicEvent(orgSlug, eventSlug);
    if (current?.event.id !== eventId || !invitationToken.test(token)) {
      throw new AppError("This event link is unavailable. Open the latest link to respond.");
    }
    const result = await saveResponse(
      { organizationId: current.org.id, eventId }, input, { tokenHash: digest(token), publicGuest: { name, phone } },
    );
    await setRsvpCookie(eventId, orgSlug, eventSlug, token, result.expiresAt);
    revalidatePath(rsvpPath(orgSlug, eventSlug));
    return { success: "Your RSVP was saved." };
  } catch (error) { return formError(error); }
}

