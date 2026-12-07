import { createHash, randomBytes } from "node:crypto";

export const invitationToken = /^[A-Za-z0-9_-]{43}$/;
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const makeToken = () => randomBytes(32).toString("base64url");
export const rsvpPath = (orgSlug: string, eventSlug: string) => `/rsvp/${orgSlug}/${eventSlug}`;
export const rsvpCookie = (eventId: string) => `gather_rsvp_${eventId.replace(/-/g, "")}`;
