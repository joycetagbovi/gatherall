"use client";

import { useActionState, useState, useRef, useId, type ComponentProps, type ReactNode } from "react";
import { Button, cn } from "./ui";
import type { FormState } from "@/lib/errors";

export type Action = (state: FormState, data: FormData) => Promise<FormState>;
export function ActionForm({ action, children, submit, className, variant, submitDisabled = false }: {
  action: Action; children?: ReactNode; submit: string; submitDisabled?: boolean; className?: string; variant?: ComponentProps<typeof Button>["variant"];
}) {
  const [state, dispatch, busy] = useActionState(action, {});
  const [copied, setCopied] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const approved = useRef(false);
  const titleId = useId();
  return <form action={dispatch} onSubmit={event => {
    if (variant === "danger" && !approved.current) {
      event.preventDefault();
      dialog.current?.showModal();
    }
    approved.current = false;
  }} className={cn("space-y-4", className)}>
    {children}
    {state.error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{state.error}</p>}
    {state.success && <p className="text-sm text-green-800" role="status">{state.success}</p>}
    {state.link && <div className="flex flex-wrap items-center gap-2"><input className="field min-w-0 flex-1" aria-label="Invitation link" readOnly value={state.link} onFocus={(event) => event.currentTarget.select()} />
      <Button type="button" variant="outline" onClick={async () => {
        try { await navigator.clipboard.writeText(state.link!); setCopied(state.link!); }
        catch { setCopied(""); }
      }}>{copied === state.link ? "Copied" : "Copy link"}</Button></div>}
    <Button type="submit" disabled={busy || submitDisabled} variant={variant}>{busy ? "Working…" : submit}</Button>
    {variant === "danger" && <dialog ref={dialog} aria-labelledby={titleId} className="fixed inset-0 m-auto w-[min(26rem,90vw)] rounded-xl border border-line bg-surface p-6 text-ink backdrop:bg-black/40">
      <h2 id={titleId} className="text-lg font-semibold">{submit}?</h2>
      <div className="mt-5 flex justify-end gap-2"><Button type="button" variant="outline" autoFocus onClick={() => dialog.current?.close()}>Go back</Button>
        <Button type="button" variant="danger" onClick={event => {
          dialog.current?.close();
          approved.current = true;
          event.currentTarget.form?.requestSubmit();
        }}>{submit}</Button></div>
    </dialog>}
  </form>;
}
export function Field({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  if (props.type === "checkbox") return <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
    <input {...props} className={cn("size-4 accent-brand", props.className)}/>{label}</label>;
  return <label className="grid min-w-0 content-start gap-1.5 text-sm font-medium">{label}<input {...props} className={cn("field", props.className)} />{hint && <span className="text-xs font-normal text-muted">{hint}</span>}</label>;
}
export function Select({ label, children, ...props }: ComponentProps<"select"> & { label: string }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}<select {...props} className="field">{children}</select></label>;
}
export function TextArea({ label, ...props }: ComponentProps<"textarea"> & { label: string }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}<textarea {...props} className="field min-h-24 py-2.5" /></label>;
}
