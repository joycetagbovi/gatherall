import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { Card, Empty, PageHeading, buttonVariants } from "@/components/ui";
import { Pagination, pageNumber } from "@/components/pagination";
import { PrintButton } from "@/components/print-button";
import { isLeadership, requireTenant } from "@/features/access";
import { dashboard } from "@/features/events";
import { organizationAnalytics } from "@/features/reporting";
import { formatDate } from "@/lib/dates";

export default async function WorkspaceReports({ params, searchParams }: { params: Promise<{ orgSlug: string }>; searchParams: Promise<Record<string, string>> }) {
  const { orgSlug } = await params;
  const tenant = await requireTenant(orgSlug);
  if (!isLeadership(tenant.member.role)) notFound();
  const page = pageNumber((await searchParams).page);
  const [{ event, guest }, rows] = await Promise.all([dashboard(tenant), organizationAnalytics(tenant, page)]);
  const stats = [["Events", event.total], ["Guests invited", guest.total], ["Confirmed", guest.confirmed], ["Pending", guest.pending], ["Declined", guest.declined]];
  return <><PageHeading title="Workspace reports" description={tenant.org.name}>
    <div className="print-hide flex flex-wrap gap-2"><a href={`/dashboard/${orgSlug}/reports/export`} className={buttonVariants({ variant: "outline" })}><Download size={16} /> Export CSV</a><PrintButton /></div>
  </PageHeading>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{stats.map(([label, value]) => <Card key={label}><p className="text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></Card>)}</div>
    <section className="mt-6"><h2 className="mb-3 text-lg font-semibold">Attendance by event</h2>
    {rows.length ? <div className="overflow-x-auto rounded-xl border border-line bg-surface"><table className="w-full min-w-[630px]">
      <thead className="bg-paper"><tr><th>Event</th><th>Date</th><th>Invited</th><th>Confirmed</th><th>Response rate</th><th>Seats reserved</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}><td><Link href={`/dashboard/${orgSlug}/events/${row.id}/reports`} className="font-semibold text-brand hover:underline">{row.name}</Link></td>
        <td>{formatDate(row.startsAt, row.timezone, false)}</td><td>{row.invited}</td><td>{row.confirmed}</td>
        <td>{row.invited ? Math.round(100 * row.replied / row.invited) : 0}%</td><td>{row.reserved} / {row.seats}</td></tr>)}</tbody>
    </table></div> : <Empty>No events are available for this report.</Empty>}
    <Pagination page={page} total={event.total} size={25} filters={{}} /></section>
  </>;
}
