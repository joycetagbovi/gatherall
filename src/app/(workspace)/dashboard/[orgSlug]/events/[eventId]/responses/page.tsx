import { Badge, Empty, PageHeading } from "@/components/ui";
import { Pagination, pageNumber } from "@/components/pagination";
import { requireEvent } from "@/features/access";
import { guestList } from "@/features/guests";
import { formatDate } from "@/lib/dates";

export default async function Responses({ params, searchParams }: {
  params: Promise<{ orgSlug: string; eventId: string }>; searchParams: Promise<{ page?: string }>;
}) {
  const { orgSlug, eventId } = await params;
  const { scope, event } = await requireEvent(orgSlug, eventId, "guests");
  const page = pageNumber((await searchParams).page);
  const { items, total } = await guestList(scope, page, { repliesOnly: true });
  return <><PageHeading title="RSVP responses" description={event.name}/>
    {total ? <div className="overflow-x-auto rounded-xl border border-line bg-surface"><table className="w-full min-w-[520px]">
      <thead className="bg-paper"><tr><th>Guest</th><th>Response</th><th>Dinner table</th><th>Responded</th></tr></thead>
      <tbody>{items.map(guest => <tr key={guest.id}><td className="font-medium">{guest.name}</td>
        <td><Badge tone={guest.status === "confirmed" ? "green" : guest.status === "declined" ? "red" : "neutral"}>{guest.status}</Badge></td>
        <td>{guest.table || "—"}</td><td>{guest.respondedAt ? formatDate(guest.respondedAt, event.timezone) : "—"}</td></tr>)}</tbody>
    </table></div> : <Empty>Guest responses will appear here once invitations are answered.</Empty>}
    <Pagination page={page} total={total} size={20} filters={{}}/></>;
}
