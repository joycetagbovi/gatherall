import { requireEvent } from "@/features/access";
import { importTemplate } from "@/features/guest-input";
export async function GET(_: Request, { params }: { params: Promise<{ orgSlug: string; eventId: string }> }) {
  const { orgSlug, eventId } = await params;
  await requireEvent(orgSlug, eventId, "guests");
  return new Response(importTemplate, { headers: {
    "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="guests-template.csv"', "Cache-Control": "private, no-store",
  } });
}
