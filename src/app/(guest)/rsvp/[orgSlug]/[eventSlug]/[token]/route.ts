import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/email";
import { publicEvent, publicGuest, publicRateLimit } from "@/features/public-rsvp";
import { rsvpCookie, rsvpPath } from "@/features/tokens";

export async function GET(request: NextRequest, { params }: { params: Promise<{ orgSlug: string; eventSlug: string; token: string }> }) {
  const { orgSlug, eventSlug, token } = await params;
  const path = rsvpPath(encodeURIComponent(orgSlug), encodeURIComponent(eventSlug));
  const location = new URL(path, appUrl());
  try { await publicRateLimit(request.headers, "open"); }
  catch { return new NextResponse("Try opening your invitation again in a minute.", { status: 429, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } }); }
  const current = await publicEvent(orgSlug, eventSlug);
  const guest = current ? await publicGuest({ organizationId: current.org.id, eventId: current.event.id }, token) : null;
  if (!guest) location.searchParams.set("invitation", "invalid");
  const response = NextResponse.redirect(location, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  if (guest && current) response.cookies.set(rsvpCookie(current.event.id), token, { httpOnly: true, secure: appUrl().startsWith("https:"), sameSite: "lax", path, expires: guest.expiresAt ?? undefined });
  return response;
}
