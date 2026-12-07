"use client";
import { Button } from "@/components/ui";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main id="main" className="mx-auto max-w-lg px-5 py-20">
    <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
    <p className="my-4 text-sm text-muted">Try again to reload the page.</p><Button onClick={reset}>Try again</Button>
  </main>;
}
