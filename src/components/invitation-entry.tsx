"use client";

import { useEffect, useRef, useState } from "react";
import { exchangeInvitation } from "@/features/rsvp-actions";

export function InvitationEntry({ orgSlug, eventSlug }: { orgSlug: string; eventSlug: string }) {
  const [message, setMessage] = useState("");
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !window.location.hash.startsWith("#invite=")) return;
    started.current = true;
    const token = window.location.hash.slice(8);
    const cleanUrl = window.location.pathname + window.location.search;
    window.history.replaceState(null, "", cleanUrl);
    setMessage("Opening your invitation…");
    exchangeInvitation(orgSlug, eventSlug, token).then((result) => {
      if (result.error) setMessage(result.error);
      else window.location.replace(cleanUrl);
    }).catch(() => setMessage("Unable to open the invitation. Try opening your original link again."));
  }, [orgSlug, eventSlug]);
  return message ? <p className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm" role="status">{message}</p> : null;
}
