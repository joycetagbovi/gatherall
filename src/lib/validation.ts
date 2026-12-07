import { z } from "zod";

export const slug = z.string().trim().min(2).max(70).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.");
export const timezone = z.string().max(100).refine((value) => {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; }
  catch { return false; }
}, "Enter an IANA timezone such as Africa/Accra.");
export const color = z.string().regex(/^#[a-f0-9]{6}$/i, "Enter a six-digit hex colour.");
export const imageUrl = z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(2048)]).transform((value) => value || null);
export const uuid = z.uuid();
export function safeRedirect(value: string | null | undefined, fallback = "/dashboard") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\x00-\x20]/.test(value)) return fallback;
  const url = new URL(value, "https://example.invalid");
  if (url.origin !== "https://example.invalid") return fallback;
  return url.pathname + url.search;
}
