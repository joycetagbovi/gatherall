import Link from "next/link";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { Badge, Empty } from "./ui";
import type { events } from "@/db/schema";
import { statusLabel, statusTone } from "@/features/events";
import { formatDate } from "@/lib/dates";

export function EventList({ items, base }: { items: (typeof events.$inferSelect)[]; base: string }) {
  if (!items.length) return <Empty>No events match this view.</Empty>;
  return <div className="overflow-x-auto rounded-xl border border-line bg-white"><table className="w-full min-w-[590px]">
    <thead className="bg-paper"><tr><th>Event</th><th>Date</th><th>Venue</th><th>Status</th><th><span className="sr-only">Open</span></th></tr></thead>
    <tbody>{items.map((event) => <tr key={event.id} className="hover:bg-paper/60">
      <td><div className="flex items-center gap-3"><div className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eaf0e3] text-brand"><CalendarDays size={16} /></div>
        <div><Link href={`${base}/${event.id}`} className="font-semibold hover:underline">{event.name}</Link><p className="mt-0.5 text-xs text-muted">{event.type}</p></div></div></td>
      <td>{formatDate(event.startsAt, event.timezone, false)}</td><td>{event.venue}</td><td><Badge tone={statusTone[event.status]}>{event.archivedAt ? "Archived" : statusLabel[event.status]}</Badge></td>
      <td><Link aria-label={`Open ${event.name}`} href={`${base}/${event.id}`} className="inline-block rounded-md p-2 hover:bg-[#eaf0e3]"><ArrowUpRight size={16} /></Link></td>
    </tr>)}</tbody>
  </table></div>;
}
