import type { ReactNode } from "react";
import { CalendarDays, Clock3, MapPin, Shirt } from "lucide-react";
import type { events, organization, settings } from "@/db/schema";
import { formatDate } from "@/lib/dates";
import { Brand } from "./ui";

export function EventInvitation({ event, org, branding, children, preview = false }: {
  event: Pick<typeof events.$inferSelect, "name" | "type" | "description" | "banner" | "color" | "startsAt" |
    "timezone" | "venue" | "location" | "deadline" | "dressCode" | "instructions">;
  org: Pick<typeof organization.$inferSelect, "name" | "logo">;
  branding: Pick<typeof settings.$inferSelect, "color" | "contact"> | null;
  children?: ReactNode; preview?: boolean;
}) {
  const accent = event.color || branding?.color || "#3c4b32";
  const facts = [
    { Icon: CalendarDays, label: "Date and time", value: `${formatDate(event.startsAt, event.timezone)} · ${event.timezone}` },
    { Icon: MapPin, label: "Venue", value: [event.venue, event.location].filter(Boolean).join(" · ") },
    { Icon: Clock3, label: "RSVP by", value: formatDate(event.deadline, event.timezone) },
    { Icon: Shirt, label: "Dress code", value: event.dressCode },
  ];
  return <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 font-semibold">
        {org.logo ? <img className="size-10 rounded object-contain" src={org.logo} alt="" referrerPolicy="no-referrer" /> : <span className="grid size-10 place-items-center rounded-lg text-white" style={{ backgroundColor: "#3c4b32", borderBottom: `3px solid ${accent}` }}>{org.name[0]}</span>}
        {org.name}
      </div>
      {preview && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs text-amber-900">Organiser preview</span>}
    </header>
    <article className="overflow-hidden rounded-2xl border border-line bg-white">
      {event.banner && <img src={event.banner} alt="" referrerPolicy="no-referrer" className="aspect-[3/1] w-full object-cover" fetchPriority="high" />}
      <div className="p-6 sm:p-10" style={{ borderTop: `5px solid ${accent}` }}>
        <p className="mb-3 text-xs font-semibold tracking-widest text-muted uppercase">{event.type}</p>
        <h1 className="font-display text-4xl leading-tight tracking-tight sm:text-6xl">{event.name}</h1>
        {event.description && <p className="mt-4 max-w-prose whitespace-pre-wrap text-sm leading-7 text-muted sm:text-base">{event.description}</p>}
        <dl className="mt-7 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">{facts.filter((fact) => fact.value).map(({ Icon, label, value }) => <div className="flex items-start gap-3" key={label}>
          <Icon size={18} className="mt-0.5 shrink-0 text-brand" /><div><dt className="text-xs font-semibold text-muted">{label}</dt><dd className="mt-1 text-sm font-medium">{value}</dd></div>
        </div>)}</dl>
        {event.instructions && <div className="mt-6 border-t border-line pt-5"><h2 className="mb-2 text-sm font-semibold">Guest instructions</h2><p className="whitespace-pre-wrap text-sm text-muted">{event.instructions}</p></div>}
      </div>
    </article>
    {children}
    <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">{branding?.contact && <p className="break-all">{branding.contact}</p>}<Brand /></footer>
  </div>;
}
