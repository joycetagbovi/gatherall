"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "./ui";

export function PublicEventLink({ url }: { url: string }) {
  const [status, setStatus] = useState("");
  return <div>
    <label className="mb-1.5 block text-sm font-medium" htmlFor="public-event-url">Event URL</label>
    <div className="flex flex-wrap gap-2">
      <input id="public-event-url" readOnly value={url} className="field min-w-0 flex-1" onFocus={event => event.currentTarget.select()} />
      <Button type="button" variant="outline" onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setStatus("Event link copied.");
        } catch {
          setStatus("Select the event URL to copy it.");
        }
      }}><Copy size={16} aria-hidden="true" /> Copy link</Button>
    </div>
    {status && <p role="status" className="mt-2 text-xs text-muted">{status}</p>}
  </div>;
}
