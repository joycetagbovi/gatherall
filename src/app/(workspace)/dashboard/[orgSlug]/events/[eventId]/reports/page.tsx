import { and, isNotNull } from "drizzle-orm";
import { Download } from "lucide-react";
import { Card, Empty, PageHeading, buttonVariants } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { guests, responses } from "@/db/schema";
import { requireEvent, scoped } from "@/features/access";
import { guestRows } from "@/features/guests";
import { eventAnalytics, reportLabels, reportTypes } from "@/features/reporting";

export default async function ReportsPage({ params }: { params: Promise<{ orgSlug: string; eventId: string }> }) {
  const { orgSlug, eventId } = await params;
  const { scope, event } = await requireEvent(orgSlug, eventId, "reports");
  const [analytics, assigned] = await Promise.all([eventAnalytics(scope), guestRows().where(and(scoped(guests, scope), isNotNull(responses.tableId))).orderBy(guests.name)]);
  const placements = Map.groupBy(assigned, (guest) => guest.tableId);
  const overview = [
    ["Invited guests", analytics.total], ["Confirmed", analytics.confirmed], ["Declined", analytics.declined], ["Pending", analytics.pending],
    ["Cancelled RSVPs", analytics.cancelled], ["Response rate", `${analytics.responseRate}%`], ["Seating capacity", analytics.capacity],
    ["Reserved seats", analytics.reserved], ["Unreserved seats", analytics.available], ["Table occupancy", `${analytics.occupancy}%`],
  ];
  return <><PageHeading title="Reports" description={event.name}><PrintButton /></PageHeading>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{overview.map(([label, value]) => <Card key={label}><p className="text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></Card>)}</div>
    <Card className="print-hide mt-5"><h2 className="mb-3 font-semibold">Download CSV reports</h2><div className="flex flex-wrap gap-2">
      {reportTypes.map((type) => <a href={`/dashboard/${orgSlug}/events/${eventId}/exports/${type}`} className={buttonVariants({ variant: "outline" })} key={type}><Download size={15} /> {reportLabels[type]}</a>)}
    </div></Card>
    <section className="mt-6"><h2 className="mb-3 text-lg font-semibold">Seating arrangement</h2>
      {analytics.tables.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{analytics.tables.map((table) => <Card key={table.id}>
        <h3 className="font-semibold">{table.name}</h3><p className="my-2 text-xs text-muted">{table.occupied} of {table.capacity} reserved</p>
        {placements.get(table.id)?.length ? <ul className="list-inside list-disc space-y-1 text-sm">{placements.get(table.id)!.map((guest) => <li key={guest.id}>{guest.name}</li>)}</ul> : <p className="text-sm text-muted">No guests assigned.</p>}
      </Card>)}</div> : <Empty>No tables have been configured for this event.</Empty>}
    </section>
  </>;
}
