import Link from "next/link";
import { EventTabs } from "@/components/event-tabs";
import { ArrowLeft } from "lucide-react";
import { requireEvent } from "@/features/access";

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ orgSlug: string; eventId: string }> }) {
  const { orgSlug, eventId } = await params;
  const ctx = await requireEvent(orgSlug, eventId);
  const base = `/dashboard/${orgSlug}/events/${eventId}`;
  const tabs = [{ label: "Overview", route: "", grant: null }, { label: "Guests", route: "/guests", grant: "guests" },
    { label: "RSVP responses", route: "/responses", grant: "guests" },
    { label: "Dinner tables", route: "/tables", grant: "tables" }, { label: "Reports", route: "/reports", grant: "reports" }, { label: "Settings", route: "/settings", grant: "event" }];
  return <><div className="print-hide mb-6">
    <Link className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-brand" href={`/dashboard/${orgSlug}/events`}><ArrowLeft size={15} /> All events</Link>
    <EventTabs tabs={tabs.filter(tab => !tab.grant || ctx.grants.includes(tab.grant)).map(tab => ({ href: base + tab.route, label: tab.label }))} /></div>
    {children}</>;
}
