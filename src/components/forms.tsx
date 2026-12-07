"use client";

import { useActionState, useState, type ComponentProps, type ReactNode } from "react";
import { Button, cn } from "./ui";
import type { FormState } from "@/lib/errors";

export type Action = (state: FormState, data: FormData) => Promise<FormState>;
export function ActionForm({ action, children, submit, className, variant }: {
  action: Action; children?: ReactNode; submit: string; className?: string; variant?: ComponentProps<typeof Button>["variant"];
}) {
  const [state, dispatch, busy] = useActionState(action, {});
  const [copied, setCopied] = useState("");
  return <form action={dispatch} className={cn("space-y-4", className)}>
    {children}
    {state.error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{state.error}</p>}
    {state.success && <p className="text-sm text-green-800" role="status">{state.success}</p>}
    {state.link && <div className="flex flex-wrap items-center gap-2"><input className="field min-w-0 flex-1" aria-label="Invitation link" readOnly value={state.link} onFocus={(event) => event.currentTarget.select()} />
      <Button type="button" variant="outline" onClick={async () => {
        try { await navigator.clipboard.writeText(state.link!); setCopied(state.link!); }
        catch { setCopied(""); }
      }}>{copied === state.link ? "Copied" : "Copy link"}</Button></div>}
    <Button type="submit" disabled={busy} variant={variant}>{busy ? "Working…" : submit}</Button>
  </form>;
}
export function Field({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}<input {...props} className={cn(props.type === "checkbox" ? "size-4 accent-brand" : "field", props.className)} />{hint && <span className="text-xs font-normal text-muted">{hint}</span>}</label>;
}
export function Select({ label, children, ...props }: ComponentProps<"select"> & { label: string }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}<select {...props} className="field">{children}</select></label>;
}
export function TextArea({ label, ...props }: ComponentProps<"textarea"> & { label: string }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}<textarea {...props} className="field min-h-24 py-2.5" /></label>;
}
