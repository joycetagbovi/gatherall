import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge, Empty } from "./ui";
import type { events } from "@/db/schema";
import { statusLabel, statusTone } from "@/features/events";
import { formatDate } from "@/lib/dates";

type Event = typeof events.$inferSelect;

function EventDate({ event }: { event: Event }) {
  const parts = new Intl.DateTimeFormat("en-GB", { month: "short", day: "numeric", timeZone: event.timezone })
    .formatToParts(event.startsAt);
  return <span aria-hidden="true" className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg bg-tint leading-none text-brand">
    <span className="text-[10px] font-medium">{parts.find(part => part.type === "month")?.value}</span>
    <span className="text-sm font-semibold">{parts.find(part => part.type === "day")?.value}</span>
  </span>;
}

export function EventList({ items, base, suffix = "" }: { items: Event[]; base: string; suffix?: string }) {
  if (!items.length) return <Empty>No events match this view. Create an event or change the filters.</Empty>;
  return <div className="relative overflow-x-auto rounded-xl border border-line bg-surface">
    <table className="w-full sm:min-w-[590px]">
      <thead className="bg-paper"><tr><th>Event</th><th className="hidden sm:table-cell">Date</th>
        <th className="hidden sm:table-cell">Venue</th><th>Status</th><th className="hidden sm:table-cell"><span className="sr-only">Open</span></th></tr></thead>
      <tbody>{items.map(event => {
        const href = base + "/" + event.id + suffix;
        const date = formatDate(event.startsAt, event.timezone, false);
        return <tr key={event.id} className="hover:bg-paper/60">
          <td><div className="flex items-center gap-2 sm:gap-3"><EventDate event={event}/>
            <div><Link href={href} className="font-semibold hover:underline">{event.name}</Link>
              <p className="mt-0.5 text-xs text-muted"><span className="hidden sm:inline">{event.type}</span><span className="sm:hidden">{date} · {event.venue}</span></p>
            </div></div></td>
          <td className="hidden sm:table-cell">{date}</td><td className="hidden sm:table-cell">{event.venue}</td>
          <td><Badge tone={statusTone[event.status]}>{event.archivedAt ? "Archived" : statusLabel[event.status]}</Badge></td>
          <td className="hidden sm:table-cell"><Link aria-label={`Open ${event.name}`} href={href} className="inline-block rounded-md p-2 hover:bg-tint"><ChevronRight size={16}/></Link></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
