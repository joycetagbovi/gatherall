import { and, eq, gt, isNotNull, or, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { guests, responses } from "@/db/schema";
import { requireEvent, scoped } from "@/features/access";
import { guestRows } from "@/features/guests";
import { reportTypes } from "@/features/reporting";
import { seating } from "@/features/reservations";
import { csvDownload, csvRow } from "@/lib/csv";

export async function GET(_: Request, { params }: { params: Promise<{ orgSlug: string; eventId: string; report: string }> }) {
  const { orgSlug, eventId, report } = await params;
  const { scope, event } = await requireEvent(orgSlug, eventId, "reports");
  const result = z.enum(reportTypes).safeParse(report);
  if (!result.success) notFound();
  const type = result.data;
  if (type === "occupancy") {
    const tables = await seating(scope);
    return csvDownload(`${event.slug}-${type}`, csvRow(["Table", "Category", "Status", "Capacity", "Reserved", "Available"]) +
      tables.map((table) => csvRow([table.name, table.category, table.status, table.capacity, table.occupied, table.capacity - table.occupied])).join(""));
  }
  let cursor: { name: string; id: string } | undefined;
  let headerWritten = false;
  const filter = type === "guests" ? undefined : type === "allocations" ? isNotNull(responses.tableId) : sql`coalesce(${responses.status}, 'pending') = ${type}`;
  const encoder = new TextEncoder();
  return csvDownload(`${event.slug}-${type}`, new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!headerWritten) {
        headerWritten = true;
        controller.enqueue(encoder.encode(csvRow(["Guest", "Email", "Phone", "Category", "Status", "Dinner table", "Responded at (UTC)"])));
        return;
      }
      const rows = await guestRows().where(and(scoped(guests, scope), filter, cursor
        ? or(gt(guests.name, cursor.name), and(eq(guests.name, cursor.name), gt(guests.id, cursor.id))) : undefined))
        .orderBy(guests.name, guests.id).limit(500);
      if (rows.length) controller.enqueue(encoder.encode(rows.map((row) => csvRow([row.name, row.email, row.phone, row.category, row.status, row.table, row.respondedAt])).join("")));
      if (rows.length < 500) controller.close();
      else cursor = rows[rows.length - 1];
    },
  }));
}
