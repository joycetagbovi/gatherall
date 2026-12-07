"use client";

import { useState } from "react";
import { Check, CircleHelp } from "lucide-react";
import { ActionForm, Field } from "./forms";
import type { Action } from "./forms";
import { Badge, cn } from "./ui";

type Table = { id: string; name: string; capacity: number; occupied: number; shape: "round" | "rectangular"; status: "available" | "restricted" | "disabled"; category: string | null };
export function SeatDiagram({ capacity, occupied, shape }: Pick<Table, "capacity" | "occupied" | "shape">) {
  const dot = (index: number) => cn("grid place-items-center border border-sage",
    index < occupied ? "rounded-sm bg-brand text-on-brand" : "rounded-full bg-surface");
  if (capacity > 24) return <div aria-hidden="true" className="mx-auto my-4 grid w-32 grid-cols-10 gap-1">
    {Array.from({ length: capacity }, (_, index) => <span key={index} className={cn("aspect-square", dot(index))} />)}
  </div>;
  return <div className="relative mx-auto my-4 h-[88px] w-28" aria-hidden="true">
    <span className={cn("absolute inset-x-[19%] inset-y-[16%] border border-sage/60 bg-tint", shape === "round" ? "mx-auto aspect-square rounded-full" : "rounded-md")} />
    {Array.from({ length: capacity }, (_, index) => {
      const angle = index * 2 * Math.PI / capacity - Math.PI / 2;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const edge = shape === "round" ? 1 : Math.max(Math.abs(x), Math.abs(y));
      return <span key={index} className={cn("absolute size-2.5 -translate-1/2", dot(index))}
        style={{ left: `${50 + (shape === "round" ? 33 : 40) * x / edge}%`, top: `${50 + 45 * y / edge}%` }} />;
    })}
  </div>;
}
export function RsvpForm({ action, name, status, tableId, tables, seating, fullyBooked }: {
  action: Action; name?: string; status?: string | null; tableId?: string | null; tables: Table[]; seating: boolean; fullyBooked: boolean;
}) {
  const [choice, setChoice] = useState(status === "confirmed" ? "confirmed" : status === "declined" ? "declined" : "");
  const [selected, setSelected] = useState(tableId ?? "");
  const [publicName, setPublicName] = useState("");
  const [phone, setPhone] = useState("");
  const selectedTable = tables.find((table) => table.id === selected);
  return <ActionForm action={action} submit="Submit RSVP" className="space-y-5" submitDisabled={choice === "confirmed" && seating && !selected}>
    <input name="status" type="hidden" value={choice} />
    <input name="tableId" type="hidden" value={choice === "confirmed" && seating ? selected : ""} />
    {!name && <>
      <Field label="Full name" name="name" autoComplete="name" required maxLength={150}
        value={publicName} onChange={event => setPublicName(event.target.value)} />
      <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required maxLength={60}
        value={phone} onChange={event => setPhone(event.target.value)} />
    </>}
    <fieldset className="space-y-3"><legend className="mb-2 font-semibold">{name ? `Will you attend, ${name}?` : "Will you attend?"}</legend>
      {fullyBooked && <p className="text-sm text-muted">This event is fully booked. Contact the organiser about availability.</p>}
      <div className="flex flex-wrap gap-2">{[{ value: "confirmed", label: "I’ll attend" }, { value: "declined", label: "I can’t attend" }].map(({ value, label }) =>
        <label key={value} className={cn("cursor-pointer rounded-lg border has-disabled:cursor-default has-disabled:opacity-65 px-4 py-2.5 text-sm font-medium", choice === value ? "border-brand bg-tint" : "border-line bg-surface")}>
          <input type="radio" className="mr-2 accent-brand" name="attendanceChoice" disabled={fullyBooked && value === "confirmed"} value={value} checked={choice === value} required onChange={() => { setChoice(value); }} />{label}</label>)}</div>
    </fieldset>
    {choice === "confirmed" && seating && <fieldset><legend className="mb-3 font-semibold">Select a dinner table</legend>
      <p className="mb-3 text-sm text-muted">Choose one available seat at a table.</p>
      {!selected && !tables.some((table) => table.status === "available" && table.occupied < table.capacity) && <p className="mb-3 text-sm text-muted">No tables are currently available. Contact the organiser for help with seating.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{tables.map((table) => {
        const available = Math.max(0, table.capacity - table.occupied);
        const disabled = table.id !== tableId && (table.status !== "available" || available === 0);
        return <label key={table.id} className={cn("relative flex min-h-36 flex-col items-center rounded-xl border p-3 text-center", selected === table.id ? "border-brand bg-tint" : "border-line bg-surface", disabled ? "opacity-70" : "cursor-pointer")}>
          <input type="radio" name="visual-table" className="absolute top-3 left-3 accent-brand" required={!disabled} disabled={disabled} checked={selected === table.id} onChange={() => { setSelected(table.id); }} />
          <span className="pl-4 text-sm font-semibold">{table.name}</span><SeatDiagram {...table} />
          <span className="text-xs text-muted">{table.occupied} reserved · {available} available</span>
          <span className="mt-1"><Badge tone={table.status !== "available" || !available ? "neutral" : table.occupied ? "amber" : "green"}>
            {selected === table.id ? "Selected" : table.status === "restricted" ? "Restricted" : table.status === "disabled" ? "Unavailable" : !available ? "Fully booked" : table.occupied ? "Partially occupied" : "Available"}
          </Badge></span>
        </label>;
      })}</div>
    </fieldset>}
    {choice && <div className="rounded-lg bg-paper p-3 text-sm" role="status">
      <p className="font-semibold">Review your response</p>
      <p className="mt-1 flex items-center gap-2 text-muted">{choice === "confirmed" ? <Check size={16} /> : <CircleHelp size={16} />}
        {choice === "confirmed" ? `Attending${seating && selectedTable ? ` · ${selectedTable.name}` : ""}` : "Declining this invitation"}</p>
    </div>}
  </ActionForm>;
}
