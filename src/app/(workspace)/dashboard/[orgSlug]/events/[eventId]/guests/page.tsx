import Link from "next/link";
import { Download, Upload, UserPlus } from "lucide-react";
import { ActionForm, Field, Select } from "@/components/forms";
import { GuestFields } from "@/components/guest-fields";
import { Pagination, pageNumber } from "@/components/pagination";
import { Badge, Button, Card, Empty, PageHeading, buttonVariants } from "@/components/ui";
import { requireEvent } from "@/features/access";
import { importGuests, manageGuest, saveGuest } from "@/features/guest-actions";
import { guestList } from "@/features/guests";
import { seating } from "@/features/reservations";
import { staffResponse } from "@/features/rsvp-actions";
import { attendanceStatus } from "@/db/schema";
import { formatDate } from "@/lib/dates";

const tone = { pending: "amber", confirmed: "green", declined: "red", cancelled: "neutral" } as const;
export default async function GuestsPage({ params, searchParams }: { params: Promise<{ orgSlug: string; eventId: string }>; searchParams: Promise<Record<string, string>> }) {
  const { orgSlug, eventId } = await params;
  const ctx = await requireEvent(orgSlug, eventId, "guests");
  const query = await searchParams;
  const page = pageNumber(query.page);
  const search = typeof query.search === "string" ? query.search : "";
  const status = typeof query.status === "string" ? query.status : "";
  const sort = query.sort === "descending" ? "descending" : "";
  const tablesPermission = ctx.grants.includes("tables");
  const [{ items, total }, tables] = await Promise.all([guestList(ctx.scope, page, { search, status, sort }), tablesPermission ? seating(ctx.scope) : []]);
  const base = `/dashboard/${orgSlug}/events/${eventId}`;
  return <><PageHeading title="Guests" description={ctx.event.name}>
    <div className="flex flex-wrap gap-2">{ctx.grants.includes("reports") && <Link href={base + "/exports/guests"} className={buttonVariants({ variant: "outline" })}><Download size={16} /> Export guests</Link>}
      <Link href="#add" className={buttonVariants()}><UserPlus size={16} /> Add guest</Link></div>
  </PageHeading>
    <form className="mb-4 flex flex-wrap gap-2"><input className="field w-full sm:w-60" aria-label="Search guests" name="search" placeholder="Search guests" maxLength={100} defaultValue={search} />
      <select className="field w-full sm:w-44" aria-label="Attendance status" name="status" defaultValue={status}><option value="">All responses</option>{attendanceStatus.enumValues.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select>
      <select className="field w-full sm:w-40" name="sort" aria-label="Guest sort order" defaultValue={sort}><option value="">Name (A–Z)</option><option value="descending">Name (Z–A)</option></select>
      <Button variant="outline">Filter</Button></form>
    {items.length ? <div className="overflow-x-auto rounded-xl border border-line bg-surface"><table className="w-full min-w-[690px]">
      <thead className="bg-paper"><tr><th>Guest</th><th>Category</th><th>RSVP</th><th>Dinner table</th><th>Invitation</th><th>Manage</th></tr></thead>
      <tbody>{items.map((guest) => <GuestRow key={guest.id} guest={guest} tables={tables} tablesPermission={tablesPermission} orgSlug={orgSlug} eventId={eventId} timeZone={ctx.event.timezone} />)}</tbody>
    </table></div> : <Empty>No guests match this view.</Empty>}
    <Pagination page={page} total={total} size={20} filters={{ search, status, sort }} />
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <div id="add"><Card><h2 className="mb-4 flex items-center gap-2 font-semibold"><UserPlus size={18} /> Add a guest</h2><ActionForm action={saveGuest.bind(null, orgSlug, eventId, null)} submit="Add guest"><GuestFields /></ActionForm></Card></div>
      <div id="import"><Card><h2 className="mb-4 flex items-center gap-2 font-semibold"><Upload size={18} /> Import guests</h2>
        <ActionForm action={importGuests.bind(null, orgSlug, eventId)} submit="Import CSV">
          <p className="text-sm text-muted">Upload up to 1,000 guests per file.</p>
          <Field label="Guest CSV" name="csv" type="file" accept=".csv,text/csv" required />
          <a href={base + "/guests/template"} className="inline-flex items-center gap-2 text-sm font-semibold text-brand underline"><Download size={15} /> Download CSV template</a>
        </ActionForm>
      </Card></div>
    </div>
  </>;
}
function GuestRow({ guest, orgSlug, eventId, tables, tablesPermission, timeZone }: {
  guest: Awaited<ReturnType<typeof guestList>>["items"][number]; orgSlug: string; eventId: string;
  tables: Awaited<ReturnType<typeof seating>>; tablesPermission: boolean; timeZone: string;
}) {
  const live = guest.tokenExpiresAt && guest.tokenExpiresAt > new Date();
  return <tr><td><p className="font-semibold">{guest.name}</p><p className="text-xs text-muted">{guest.email || guest.phone || ""}</p></td>
    <td>{guest.category || "—"}</td><td><Badge tone={tone[guest.status]}>{guest.status}</Badge>{guest.respondedAt && <p className="mt-1 text-xs text-muted">{formatDate(guest.respondedAt, timeZone)}</p>}</td>
    <td>{guest.table || "—"}</td><td>{guest.revokedAt ? "Revoked" : live ? "Link issued" : guest.tokenExpiresAt ? "Expired" : "Not issued"}</td>
    <td className="min-w-32 align-top"><details className="group"><summary className="cursor-pointer rounded-lg p-2 text-sm font-semibold text-brand group-open:bg-paper">Guest actions</summary>
      <div className="mt-3 grid min-w-64 gap-4 bg-surface">
        <ActionForm action={manageGuest.bind(null, orgSlug, eventId, guest.id, "issue")} submit={live ? "Replace invitation link" : "Generate invitation link"} variant="outline" />
        {live && <ActionForm action={manageGuest.bind(null, orgSlug, eventId, guest.id, "revoke")} submit="Revoke link" variant="outline" />}
        <ActionForm action={staffResponse.bind(null, orgSlug, eventId, guest.id)} submit="Save attendance" variant="outline">
          <Select label="Attendance" name="status" defaultValue={guest.status}>{attendanceStatus.enumValues.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</Select>
          {tablesPermission && <Select label="Dinner table" name="tableId" defaultValue={guest.tableId ?? ""}><option value="">Unassigned</option>{tables.filter((table) => table.status !== "disabled" || table.id === guest.tableId).map((table) => <option key={table.id} value={table.id} disabled={table.id !== guest.tableId && table.occupied >= table.capacity}>{table.name} ({table.capacity - table.occupied} available)</option>)}</Select>}
        </ActionForm>
        <ActionForm action={saveGuest.bind(null, orgSlug, eventId, guest.id)} submit="Save guest details" variant="outline"><GuestFields guest={guest} /></ActionForm>
        <ActionForm action={manageGuest.bind(null, orgSlug, eventId, guest.id, "remove")} submit="Remove guest" variant="danger" />
      </div>
    </details></td></tr>;
}
