import { notFound } from "next/navigation";
import { isLeadership, requireTenant } from "@/features/access";
import { organizationAnalytics } from "@/features/reporting";
import { csvDownload, csvRow } from "@/lib/csv";

export async function GET(_: Request, { params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const tenant = await requireTenant(orgSlug);
  if (!isLeadership(tenant.member.role)) notFound();
  const encoder = new TextEncoder();
  let page = 0;
  return csvDownload(`${orgSlug}-attendance`, new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (page++ === 0) {
        controller.enqueue(encoder.encode(csvRow(["Event", "Starts at (UTC)", "Invited", "Confirmed", "Responded", "Seat capacity", "Seats reserved"])));
        return;
      }
      const rows = await organizationAnalytics(tenant, page - 1);
      if (rows.length) controller.enqueue(encoder.encode(rows.map((row) => csvRow([row.name, row.startsAt, row.invited, row.confirmed, row.replied, row.seats, row.reserved])).join("")));
      if (rows.length < 25) controller.close();
    },
  }));
}
