import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

export function appUrl() {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

export async function sendMail(to: string, subject: string, text: string) {
  if (process.env.LOCAL_EMAIL_OUTBOX === "1" && process.env.VERCEL !== "1") {
    await mkdir(".email-outbox", { recursive: true, mode: 0o700 });
    await writeFile(`.email-outbox/${randomUUID()}.json`, JSON.stringify({ to, subject, text }), { mode: 0o600 });
    return;
  }
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!apiKey || !from) {
    console.error("[email] Resend configuration is missing.", {
      hasApiKey: Boolean(apiKey), hasSender: Boolean(from),
    });
    throw new Error("Email delivery is unavailable.");
  }
  let result: Response;
  try {
    result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    console.error("[email] Could not reach Resend.");
    throw new Error("Email delivery failed.");
  }
  if (!result.ok) {
    console.error("[email] Resend rejected the request.", { status: result.status });
    throw new Error("Email delivery failed.");
  }
}
