import { and, eq, isNotNull } from "drizzle-orm";
import Link from "next/link";
import { LayoutGrid, List, Plus } from "lucide-react";
import { ActionForm, Field, Select } from "@/components/forms";
import { PageHeading, Card, Empty, Badge, Button, MetricStrip, cn } from "@/components/ui";
import { Pagination, pageNumber } from "@/components/pagination";
import { SeatDiagram } from "@/components/rsvp-form";
import { PrintButton } from "@/components/print-button";
import { requireEvent, scoped } from "@/features/access";
import { guestList, guestRows } from "@/features/guests";
import { seating } from "@/features/reservations";
import { staffResponse } from "@/features/rsvp-actions";
import { saveTable } from "@/features/table-actions";
import { guests, responses } from "@/db/schema";

export default async function TablesPage({ params, searchParams }: { params: Promise<{ orgSlug: string; eventId: string }>; searchParams: Promise<Record<string, string>> }) {
  const { orgSlug, eventId } = await params;
  const { event, scope } = await requireEvent(orgSlug, eventId, "tables");
  const query = await searchParams;
  const page = pageNumber(query.page);
  const search = typeof query.search === "string" ? query.search : "";
  const [tables, assigned, { items, total }] = await Promise.all([
    seating(scope), guestRows().where(and(scoped(guests, scope), eq(responses.status, "confirmed"), isNotNull(responses.tableId))).orderBy(guests.name),
    guestList(scope, page, { search, status: "confirmed" }),
  ]);
  const list = query.view === "list";
  const viewHref = (view: string) => "?" + new URLSearchParams({ view, search, page: String(page) });
  const reserved = tables.reduce((sum, table) => sum + table.occupied, 0);
  const free = tables.reduce((sum, table) => sum + (table.status === "available" ? table.capacity - table.occupied : 0), 0);
  const placements = Map.groupBy(assigned, (guest) => guest.tableId);
  return <><PageHeading title="Dinner tables" description={event.name}><PrintButton /></PageHeading>
    <MetricStrip items={[{ label: "Tables", value: tables.length }, { label: "Reserved seats", value: reserved }, { label: "Open for self-selection", value: free }]} />
    <div className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Seating plan</h2>
      <nav className="print-hide flex rounded-lg border border-line p-1" aria-label="Seating view">
        {[{ value: "layout", Icon: LayoutGrid, label: "Layout" }, { value: "list", Icon: List, label: "List" }].map(({ value, Icon, label }) => {
          const active = value === (list ? "list" : "layout");
          return <Link key={value} aria-current={active ? "page" : undefined} href={viewHref(value)} className={cn("flex items-center gap-1.5 rounded px-3 py-1.5 text-sm", active && "bg-tint font-semibold text-brand")}><Icon size={14}/>{label}</Link>;
        })}
      </nav></div>
    {tables.length ? <div className={cn("grid gap-3", !list && "sm:grid-cols-2 xl:grid-cols-3")}>{tables.map((table) =>
      <Card key={table.id}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{table.name}</h2><Badge tone={table.status === "available" ? "green" : "neutral"}>{table.status === "available" && table.occupied >= table.capacity ? "Fully booked" : table.status}</Badge></div>
        <p className="mt-1 text-xs text-muted">{[table.category, table.shape].filter(Boolean).join(" · ")}</p>
        {!list && <SeatDiagram {...table} />}<p className={cn("text-sm text-muted", !list && "text-center")}>{table.occupied} of {table.capacity} reserved</p>
        <ul className="my-3 border-t border-line pt-2 text-sm">{(placements.get(table.id) || []).map((guest) => <li className="py-0.5" key={guest.id}>{guest.name}</li>)}</ul>
        <details className="print-hide"><summary className="cursor-pointer text-sm font-semibold text-brand">Edit table</summary><div className="mt-3 grid gap-3">
          <ActionForm action={saveTable.bind(null, orgSlug, eventId, table.id)} submit="Save table" variant="outline"><TableFields table={table} /></ActionForm>
          {!table.occupied && <ActionForm action={saveTable.bind(null, orgSlug, eventId, table.id)} submit="Remove empty table" variant="danger">
            <input name="operation" type="hidden" value="remove" /><input name="name" type="hidden" value={table.name} /><input name="category" type="hidden" value="" />
            <input name="capacity" type="hidden" value={table.capacity} /><input name="shape" type="hidden" value={table.shape} /><input name="status" type="hidden" value={table.status} /><input name="displayOrder" type="hidden" value="0" />
          </ActionForm>}
        </div></details>
      </Card>)}</div> : <Empty>Add a dinner table to start arranging seats.</Empty>}
    <div className="print-hide mt-6 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Card><h2 className="mb-4 flex items-center gap-2 font-semibold"><Plus size={18} /> Create dinner tables</h2>
        <ActionForm action={saveTable.bind(null, orgSlug, eventId, null)} submit="Create tables"><TableFields /><Field label="Number of tables" name="quantity" type="number" min={1} max={100} defaultValue={1} hint="If you add more than one, each table gets a number after its name." /></ActionForm>
      </Card>
      <Card><h2 className="mb-2 font-semibold">Assign confirmed guests</h2>
        <form className="mb-3 flex flex-wrap gap-2">{list && <input type="hidden" name="view" value="list"/>}<input className="field flex-1" aria-label="Search confirmed guests" name="search" maxLength={100} defaultValue={search} placeholder="Search confirmed guests" /><Button variant="outline">Search</Button></form>
        {!items.length ? <Empty>No confirmed guests match this view.</Empty> : <ul className="divide-y divide-line">{items.map((guest) => <li key={guest.id} className="grid items-end gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <span className="text-sm font-medium">{guest.name}</span>
          <ActionForm action={staffResponse.bind(null, orgSlug, eventId, guest.id)} submit="Save assignment" variant="outline">
            <input type="hidden" name="status" value="confirmed" />
            <Select label={`Table for ${guest.name}`} name="tableId" defaultValue={guest.tableId ?? ""}><option value="">Unassigned</option>{tables.filter((table) => table.status !== "disabled" || table.id === guest.tableId).map((table) =>
              <option key={table.id} value={table.id} disabled={table.id !== guest.tableId && table.occupied >= table.capacity}>{table.name} ({table.capacity - table.occupied} available)</option>)}</Select>
          </ActionForm>
        </li>)}</ul>}
        <Pagination page={page} total={total} size={20} filters={{ search, view: list ? "list" : undefined }} />
      </Card>
    </div>
  </>;
}
function TableFields({ table }: { table?: Awaited<ReturnType<typeof seating>>[number] }) {
  return <div className="grid gap-3 sm:grid-cols-2">
    <Field label="Table name" name="name" required maxLength={100} defaultValue={table?.name} />
    <Field label="Seat capacity" name="capacity" type="number" required min={1} max={100} defaultValue={table?.capacity ?? 8} />
    <Field label="Category" name="category" maxLength={100} defaultValue={table?.category ?? ""} />
    <Field label="Display order" name="displayOrder" type="number" min={0} max={100000} defaultValue={table?.displayOrder ?? 0} />
    <Select label="Shape" name="shape" defaultValue={table?.shape ?? "round"}><option value="round">Round</option><option value="rectangular">Rectangular</option></Select>
    <Select label="Reservations" name="status" defaultValue={table?.status ?? "available"}><option value="available">Available</option><option value="restricted">Staff assignment only</option><option value="disabled">Disabled</option></Select>
  </div>;
}
