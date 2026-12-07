"use client";

import { useState } from "react";
import { Check, CircleHelp } from "lucide-react";
import { ActionForm } from "./forms";
import type { Action } from "./forms";
import { Badge, cn } from "./ui";

type Table = { id: string; name: string; capacity: number; occupied: number; shape: "round" | "rectangular"; status: "available" | "restricted" | "disabled"; category: string | null };
export function SeatDiagram({ capacity, occupied, shape }: Pick<Table, "capacity" | "occupied" | "shape">) {
  if (capacity > 24) return <div aria-hidden="true" className="mx-auto my-3 grid max-w-36 grid-cols-10 gap-1 rounded-lg border border-[#c9d1bf] bg-[#e9eee3] p-2">
    {Array.from({ length: capacity }, (_, index) => <span key={index} className={cn("aspect-square rounded-full border border-sage", index < occupied ? "bg-brand" : "bg-white")} />)}
  </div>;
  return <div className="relative mx-auto my-3 h-20 w-28" aria-hidden="true">
    <span className={cn("absolute inset-x-[24%] inset-y-[19%] border border-[#c9d1bf] bg-[#e9eee3]", shape === "round" ? "rounded-[50%]" : "rounded-md")} />
    {Array.from({ length: capacity }, (_, index) => {
      const angle = index * 2 * Math.PI / capacity - Math.PI / 2;
      return <span className={cn("absolute size-2 -translate-1/2 rounded-full border border-sage", index < occupied ? "bg-brand" : "bg-white")}
        key={index} style={{ left: `${50 + 39 * Math.cos(angle)}%`, top: `${50 + 46 * Math.sin(angle)}%` }} />;
    })}
  </div>;
}
export function RsvpForm({ action, name, status, tableId, tables, seating }: {
  action: Action; name: string; status?: string | null; tableId?: string | null; tables: Table[]; seating: boolean;
}) {
  const [choice, setChoice] = useState(status === "confirmed" ? "confirmed" : status === "declined" ? "declined" : "");
  const [selected, setSelected] = useState(tableId ?? "");
  const selectedTable = tables.find((table) => table.id === selected);
  return <ActionForm action={action} submit="Submit RSVP" className="space-y-5" >
    <input name="status" type="hidden" value={choice} />
    <input name="tableId" type="hidden" value={choice === "confirmed" && seating ? selected : ""} />
    <fieldset className="space-y-3"><legend className="mb-2 font-semibold">Will you attend, {name}?</legend>
      <div className="flex flex-wrap gap-2">{[{ value: "confirmed", label: "I’ll attend" }, { value: "declined", label: "I can’t attend" }].map(({ value, label }) =>
        <label key={value} className={cn("cursor-pointer rounded-lg border px-4 py-2.5 text-sm font-medium", choice === value ? "border-brand bg-[#edf2e8]" : "border-line bg-white")}>
          <input type="radio" className="mr-2 accent-brand" name="attendanceChoice" value={value} checked={choice === value} required onChange={() => { setChoice(value); }} />{label}</label>)}</div>
    </fieldset>
    {choice === "confirmed" && seating && <fieldset><legend className="mb-3 font-semibold">Select a dinner table</legend>
      <p className="mb-3 text-sm text-muted">Choose one available seat at a table.</p>
      {!selected && !tables.some((table) => table.status === "available" && table.occupied < table.capacity) && <p className="mb-3 text-sm text-muted">No tables are currently available. Contact the organiser for help with seating.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{tables.map((table) => {
        const available = Math.max(0, table.capacity - table.occupied);
        const disabled = table.id !== tableId && (table.status !== "available" || available === 0);
        return <label key={table.id} className={cn("relative flex min-h-36 flex-col items-center rounded-xl border p-3 text-center", selected === table.id ? "border-brand bg-[#edf2e8]" : "border-line bg-white", disabled ? "opacity-70" : "cursor-pointer")}>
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
